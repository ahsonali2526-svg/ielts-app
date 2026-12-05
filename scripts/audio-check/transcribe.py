"""Transcribe recorded clips with faster-whisper (free, open source; models from Hugging Face), one shard at a time.

    python3 scripts/audio-check/transcribe.py first --shard 3 --of 16 --model small.en
        every clip of shard 3 (clips are spread by length so shards take about as long) -> .audio/check/first-3.jsonl
    python3 scripts/audio-check/transcribe.py recheck --ids flagged.json --shard 0 --of 4 --model medium.en
        each flagged clip again with a larger model, and the same text voiced by two other voices
        (Piper, from scripts/audio/synth.py) -> .audio/check/recheck-0.jsonl
    python3 scripts/audio-check/transcribe.py probe --texts scripts/audio-check/probe.json --shard 0 --of 4
        before changing how something is written for speech: each text of probe.json ({"name", "text", "expect"})
        voiced by every voice of shard 0, encoded like a real clip, and transcribed -> .audio/check/probe-0.jsonl
    python3 scripts/audio-check/transcribe.py summary .audio/check/probe-*.jsonl
        how often each probe text was heard as expected, over all voices

A word that a larger model hears right in the clip was the small model's mistake. A word that is wrong in the clip
but right in other voices is that voice's problem; wrong in every voice, it is the text (how it is written for speech).
Each output line: {"id", "variant": "clip" | "voice:<id>", "model", "text", "seconds"}.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Dict, Iterable, List, Optional

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / ".audio"
CHECK = WORK / "check"

# Other voices for the cross-check: different models, so one voice's quirk does not hide in another of the same model.
ALT_VOICES = ["alba", "northern-male", "cori", "joe", "kristin"]

PAD_SECONDS = 0.5  # silence added before and after each clip for the recogniser (see load_audio)


def shard_of(items: List[dict], shard: int, of: int, weight=lambda c: len(c["text"])) -> List[dict]:
    """Greedy split by weight (longest first, each to the lightest shard): every shard gets about the same work."""
    loads = [0] * of
    mine: List[dict] = []
    for item in sorted(items, key=lambda c: (-weight(c), c["id"])):
        k = min(range(of), key=lambda i: (loads[i], i))
        loads[k] += weight(item)
        if k == shard:
            mine.append(item)
    return mine


def alt_voices(plan_voices: Dict[str, dict], voice: str, count: int = 2) -> List[str]:
    model = plan_voices.get(voice, {}).get("model")
    out: List[str] = []
    for v in ALT_VOICES:
        if v != voice and v in plan_voices and plan_voices[v]["model"] != model and plan_voices[v]["model"] not in {plan_voices[o]["model"] for o in out}:
            out.append(v)
        if len(out) == count:
            break
    return out


def load_audio(source) -> "object":
    """A clip file or WAV bytes as 16 kHz mono float32 samples, decoded by ffmpeg (as Whisper itself does)."""
    import numpy as np  # noqa: PLC0415

    data = None if isinstance(source, (str, Path)) else source
    command = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-i", "pipe:0" if data is not None else str(source),
               "-f", "f32le", "-ac", "1", "-ar", "16000", "-"]
    result = subprocess.run(command, input=data, capture_output=True, check=False)
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg could not decode {source if data is None else 'audio'}: {result.stderr.decode(errors='replace')[-300:]}")
    # Half a second of silence either side: Whisper often skips words said in the very first moment of a recording
    # (a clip that starts "Q, V, I, S, T" came back as "Got it"), which a listener, hearing the turn before, does not.
    pad = np.zeros(int(16000 * PAD_SECONDS), dtype=np.float32)
    return np.concatenate([pad, np.frombuffer(result.stdout, dtype=np.float32), pad])


def as_clip(wav: bytes, bitrate: int) -> bytes:
    """WAV bytes encoded exactly as a real clip is (Ogg Opus at the plan's bitrate), so other voices are heard
    through the same codec as the clip they are compared with."""
    import tempfile  # noqa: PLC0415

    sys.path.insert(0, str(ROOT / "scripts" / "audio"))
    import synth  # noqa: PLC0415

    with tempfile.TemporaryDirectory() as folder:
        dest = Path(folder) / "clip.ogg"
        synth.encode(wav, dest, bitrate)
        return dest.read_bytes()


class Recogniser:
    def __init__(self, model: str) -> None:
        from faster_whisper import WhisperModel  # noqa: PLC0415

        self.name = model
        threads = os.cpu_count() or 2
        self.model = WhisperModel(model, device="cpu", compute_type="int8", cpu_threads=threads, num_workers=1)

    def __call__(self, audio) -> tuple:
        segments, info = self.model.transcribe(
            load_audio(audio),
            language="en",
            beam_size=5,
            temperature=0.0,
            condition_on_previous_text=False,
            without_timestamps=True,
            vad_filter=False,
        )
        text = " ".join(s.text.strip() for s in segments).strip()
        return text, max(0.0, float(info.duration) - 2 * PAD_SECONDS)


def write_line(out, row: dict) -> None:
    out.write(json.dumps(row, ensure_ascii=False) + "\n")
    out.flush()


def done_ids(path: Path) -> set:
    if not path.exists():
        return set()
    seen = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        try:
            row = json.loads(line)
            seen.add((row["id"], row["variant"]))
        except (ValueError, KeyError):
            continue
    return seen


def run_first(plan: dict, shard: int, of: int, model: str, clips_dir: Path, out_path: Path) -> None:
    mine = shard_of(plan["clips"], shard, of)
    seen = done_ids(out_path)
    rec = Recogniser(model)
    started = time.time()
    audio_s = 0.0
    with open(out_path, "a", encoding="utf-8") as out:
        for n, clip in enumerate(mine, 1):
            if (clip["id"], "clip") in seen:
                continue
            path = clips_dir / f"{clip['id']}.ogg"
            if not path.exists():
                write_line(out, {"id": clip["id"], "variant": "clip", "model": model, "text": None, "seconds": 0, "error": "clip missing"})
                continue
            text, secs = rec(path)
            audio_s += secs
            write_line(out, {"id": clip["id"], "variant": "clip", "model": model, "text": text, "seconds": round(secs, 2)})
            if n % 100 == 0 or n == len(mine):
                el = time.time() - started
                print(f"  {n}/{len(mine)} clips, {audio_s / 60:.1f} min of audio in {el / 60:.1f} min ({audio_s / max(el, 1e-6):.1f}x real time)", flush=True)
    print(f"Shard {shard}/{of}: {len(mine)} clips with {model} in {(time.time() - started) / 60:.1f} min", flush=True)


def run_recheck(plan: dict, ids: List[str], shard: int, of: int, model: str, clips_dir: Path, out_path: Path, voices: int) -> None:
    sys.path.insert(0, str(ROOT / "scripts" / "audio"))
    import synth  # noqa: PLC0415 - the generator itself, so the cross-check voices are made exactly like the clips
    by_id = {c["id"]: c for c in plan["clips"]}
    wanted = [by_id[i] for i in ids if i in by_id]
    mine = shard_of(wanted, shard, of, weight=lambda c: len(c["text"]) * (1 + voices))
    seen = done_ids(out_path)
    rec = Recogniser(model)
    piper: Optional[object] = synth.PiperSynth(plan) if voices else None
    started = time.time()
    with open(out_path, "a", encoding="utf-8") as out:
        for n, clip in enumerate(mine, 1):
            if (clip["id"], "clip") not in seen:
                text, secs = rec(clips_dir / f"{clip['id']}.ogg")
                write_line(out, {"id": clip["id"], "variant": "clip", "model": model, "text": text, "seconds": round(secs, 2)})
            for voice in alt_voices(plan["voices"], clip["voice"], voices):
                if (clip["id"], f"voice:{voice}") in seen:
                    continue
                wav, _rate = piper(voice, clip["text"])  # type: ignore[misc]
                text, secs = rec(as_clip(wav, int(plan.get("bitrate", 24))))
                write_line(out, {"id": clip["id"], "variant": f"voice:{voice}", "model": model, "text": text, "seconds": round(secs, 2)})
            if n % 20 == 0 or n == len(mine):
                print(f"  {n}/{len(mine)} clips rechecked in {(time.time() - started) / 60:.1f} min", flush=True)
    print(f"Recheck shard {shard}/{of}: {len(mine)} clips with {model} in {(time.time() - started) / 60:.1f} min", flush=True)


def run_probe(plan: dict, probes: List[dict], shard: int, of: int, model: str, out_path: Path) -> None:
    sys.path.insert(0, str(ROOT / "scripts" / "audio"))
    import synth  # noqa: PLC0415

    voices = sorted(plan["voices"])
    mine = [v for i, v in enumerate(sorted(voices, key=lambda v: (plan["voices"][v]["model"], v))) if i % of == shard]
    rec = Recogniser(model)
    piper = synth.PiperSynth(plan, keep=1)
    started = time.time()
    with open(out_path, "a", encoding="utf-8") as out:
        for voice in mine:
            for probe in probes:
                wav, _rate = piper(voice, probe["text"])
                text, secs = rec(as_clip(wav, int(plan.get("bitrate", 24))))
                write_line(out, {"name": probe["name"], "voice": voice, "expect": probe["expect"], "model": model, "text": text, "seconds": round(secs, 2)})
            print(f"  {voice} done, {(time.time() - started) / 60:.1f} min", flush=True)


def summarise_probes(paths: List[Path]) -> str:
    from normalise import compact, count_in  # noqa: PLC0415

    rows = [json.loads(line) for p in paths for line in p.read_text(encoding="utf-8").splitlines() if line.strip()]
    lines = []
    by_name: Dict[str, List[dict]] = {}
    for row in rows:
        by_name.setdefault(row["name"], []).append(row)
    for name, group in by_name.items():
        good = [r for r in group if count_in(compact(r["expect"]), compact(r["text"] or "")) > 0]
        bad = sorted(f"{r['voice']}: {r['text']}" for r in group if r not in good)
        lines.append(f"{name}: heard as expected in {len(good)}/{len(group)} voices")
        lines.extend(f"    {b}" for b in bad)
    return "\n".join(lines)


def main(argv: Optional[Iterable[str]] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("mode", choices=["first", "recheck", "probe", "summary"])
    parser.add_argument("files", nargs="*", help="summary: probe .jsonl files")
    parser.add_argument("--shard", type=int, default=0)
    parser.add_argument("--of", type=int, default=1)
    parser.add_argument("--model", default="small.en")
    parser.add_argument("--plan", default=str(WORK / "plan.json"))
    parser.add_argument("--clips", default=str(WORK / "clips"))
    parser.add_argument("--ids", help="recheck: JSON list of clip ids")
    parser.add_argument("--voices", type=int, default=2, help="recheck: other voices per clip")
    parser.add_argument("--texts", help="probe: JSON list of {name, text, expect}")
    parser.add_argument("--out", help="output .jsonl (appended to, so a re-run carries on)")
    args = parser.parse_args(list(argv) if argv is not None else None)
    if not 0 <= args.shard < args.of:
        parser.error("--shard must be 0 .. --of - 1")
    if args.mode == "summary":
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        print(summarise_probes([Path(f) for f in args.files]))
        return 0
    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    CHECK.mkdir(parents=True, exist_ok=True)
    out = Path(args.out or CHECK / f"{args.mode}-{args.shard}.jsonl")
    print(f"CPU cores: {os.cpu_count()}", flush=True)
    if args.mode == "first":
        run_first(plan, args.shard, args.of, args.model, Path(args.clips), out)
    elif args.mode == "probe":
        run_probe(plan, json.loads(Path(args.texts).read_text(encoding="utf-8")), args.shard, args.of, args.model, out)
    else:
        ids = json.loads(Path(args.ids).read_text(encoding="utf-8"))
        run_recheck(plan, ids, args.shard, args.of, args.model, Path(args.clips), out, args.voices)
    return 0


if __name__ == "__main__":
    sys.exit(main())

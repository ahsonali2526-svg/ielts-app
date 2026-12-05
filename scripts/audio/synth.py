#!/usr/bin/env python3
"""Step 2 of the recorded audio: voice every clip in .audio/plan.json with Piper and write the app's manifest.

    python3 scripts/audio/synth.py fetch      # download the voice models (and check each MODEL_CARD's licence)
    python3 scripts/audio/synth.py synth      # voice the clips that are not in .audio/clips yet (all CPU cores)
    python3 scripts/audio/synth.py finalise   # copy the clips to public/audio/c/ and write public/audio/manifest.json
    python3 scripts/audio/synth.py all        # the three in order

Runs in GitHub Actions (huggingface.co, where the voices live, is not reachable from every machine). Clips are
content-addressed (their file name is a hash of voice + text + generator version, made by plan.ts), so the CI cache
of .audio/clips means only new or changed text is ever voiced again.

Each clip: Piper -> 16-bit WAV in memory -> ffmpeg -> mono Ogg Opus (AUDIO_BITRATE from the plan, default 24 kbit/s).
"""
from __future__ import annotations

import io
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request
import wave
from collections import OrderedDict
from pathlib import Path
from typing import Callable, Dict, Iterable, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[2]
WORK = Path(os.environ.get("AUDIO_WORK_DIR", ROOT / ".audio"))
PLAN = WORK / "plan.json"
VOICES_DIR = WORK / "voices"
CLIPS_DIR = WORK / "clips"
PUBLIC = Path(os.environ.get("AUDIO_PUBLIC_DIR", ROOT / "public" / "audio"))

# Silence between sentences inside one clip, and the peak level (a little headroom for the encoder).
SENTENCE_SILENCE = 0.3
VOLUME = 0.9


def log(message: str) -> None:
    print(message, flush=True)


def load_plan(path: Path = PLAN) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


# ---------------------------------------------------------------------------------------------------------------
# fetch: models and licences


def _download(url: str, dest: Path, attempts: int = 4) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    last: Optional[Exception] = None
    for attempt in range(1, attempts + 1):
        tmp = dest.with_suffix(dest.suffix + ".part")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "cloud-nine-audio-build"})
            with urllib.request.urlopen(req, timeout=120) as response, open(tmp, "wb") as out:
                expected = response.headers.get("Content-Length")
                shutil.copyfileobj(response, out, 1 << 20)
            if expected is not None and tmp.stat().st_size != int(expected):
                raise IOError(f"cut short: {tmp.stat().st_size} of {expected} bytes")
            tmp.replace(dest)
            return
        except Exception as error:  # noqa: BLE001 - retried, then reported
            last = error
            tmp.unlink(missing_ok=True)
            log(f"  download failed ({attempt}/{attempts}): {url}: {error}")
            time.sleep(5 * attempt)
    raise RuntimeError(f"Could not download {url}: {last}")


def model_dir(model: str) -> Path:
    return VOICES_DIR / model


def licence_lines(card: str) -> List[str]:
    return [line.strip() for line in card.splitlines() if line.strip().lstrip("*- ").lower().startswith(("url", "license", "licence"))]


def check_card(model: str, info: dict, card: str) -> None:
    """Stop the build if the model card no longer states the licence the catalogue was checked against."""
    needle = info["cardMustContain"].lower()
    if needle not in card.lower():
        raise SystemExit(
            f"Licence check failed for {model}: its MODEL_CARD no longer contains '{info['cardMustContain']}'.\n"
            f"Card says: {' | '.join(licence_lines(card)) or '(no licence line)'}\n"
            "Check the new licence before using this voice, then update scripts/audio/voices.json and VOICES.md."
        )


def fetch(plan: dict) -> None:
    source = os.environ.get("PIPER_VOICES_URL", plan["source"]).rstrip("/")
    for model, info in sorted(plan["models"].items()):
        folder = model_dir(model)
        files = {
            f"{model}.onnx": f"{source}/{info['path']}/{model}.onnx?download=true",
            f"{model}.onnx.json": f"{source}/{info['path']}/{model}.onnx.json?download=true",
            "MODEL_CARD": f"{source}/{info['path']}/MODEL_CARD?download=true",
        }
        for name, url in files.items():
            if not (folder / name).exists() or (folder / name).stat().st_size == 0:
                log(f"Downloading {model}/{name}")
                _download(url, folder / name)
        card = (folder / "MODEL_CARD").read_text(encoding="utf-8", errors="replace")
        check_card(model, info, card)
        log(f"Licence OK  {model}: {info['licence']}  [{' | '.join(licence_lines(card))}]")
        config = json.loads((folder / f"{model}.onnx.json").read_text(encoding="utf-8"))
        speakers = config.get("speaker_id_map") or {}
        for voice_id, voice in sorted(plan["voices"].items()):
            if voice["model"] == model and voice.get("speaker") and voice["speaker"] not in speakers:
                raise SystemExit(f"Voice {voice_id}: speaker {voice['speaker']} is not in {model} ({len(speakers)} speakers)")


# ---------------------------------------------------------------------------------------------------------------
# synth: voice the missing clips

Synth = Callable[[str, str], Tuple[bytes, int]]
"""(voice id, text) -> (16-bit mono WAV bytes, sample rate)."""


class PiperSynth:
    """Loads Piper voices on demand (one ONNX thread each, so one process per core is fastest) and keeps the last few."""

    def __init__(self, plan: dict, keep: int = 3) -> None:
        self.plan = plan
        self.keep = keep
        self.loaded: "OrderedDict[str, object]" = OrderedDict()

    def _voice(self, model: str):
        if model in self.loaded:
            self.loaded.move_to_end(model)
            return self.loaded[model]
        import onnxruntime  # noqa: PLC0415 - only needed in the workers
        from piper_tts import PiperVoice  # noqa: PLC0415
        from piper_tts.config import PiperConfig  # noqa: PLC0415

        folder = model_dir(model)
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        config = json.loads((folder / f"{model}.onnx.json").read_text(encoding="utf-8"))
        session = onnxruntime.InferenceSession(str(folder / f"{model}.onnx"), sess_options=options, providers=["CPUExecutionProvider"])
        voice = PiperVoice(session=session, config=PiperConfig.from_dict(config))
        self.loaded[model] = voice
        while len(self.loaded) > self.keep:
            self.loaded.popitem(last=False)
        return voice

    def __call__(self, voice_id: str, text: str) -> Tuple[bytes, int]:
        from piper_tts import SynthesisConfig  # noqa: PLC0415

        spec = self.plan["voices"][voice_id]
        voice = self._voice(spec["model"])
        speaker_id = None
        if spec.get("speaker"):
            speaker_id = voice.config.speaker_id_map[spec["speaker"]]
        length = float(self.plan.get("lengthScale", 1.0)) * float(voice.config.length_scale or 1.0)
        config = SynthesisConfig(speaker_id=speaker_id, length_scale=length, sentence_silence=SENTENCE_SILENCE, volume=VOLUME)
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as wav:
            voice.synthesize_wav(text, wav, syn_config=config)
        return buffer.getvalue(), voice.config.sample_rate


def encode(wav: bytes, dest: Path, bitrate: int) -> None:
    """WAV bytes -> mono Ogg Opus at `bitrate` kbit/s, written atomically (a cache never holds half a clip)."""
    tmp = dest.with_name(dest.name + ".part")
    command = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "wav", "-i", "pipe:0",
        "-ac", "1", "-c:a", "libopus", "-b:a", f"{bitrate}k", "-vbr", "on",
        "-application", "voip", "-frame_duration", "20",
        "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
        "-f", "ogg", str(tmp),
    ]
    result = subprocess.run(command, input=wav, capture_output=True, check=False)
    if result.returncode != 0 or not tmp.exists() or tmp.stat().st_size == 0:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg failed for {dest.name}: {result.stderr.decode(errors='replace')[-400:]}")
    tmp.replace(dest)


def missing_clips(plan: dict, clips_dir: Path = CLIPS_DIR) -> List[dict]:
    return [clip for clip in plan["clips"] if not (clips_dir / f"{clip['id']}.ogg").exists()]


def batches(clips: Iterable[dict], size: int) -> List[List[dict]]:
    """Clips grouped by voice (so a worker keeps one model loaded), then cut into batches."""
    by_voice: Dict[str, List[dict]] = {}
    for clip in clips:
        by_voice.setdefault(clip["voice"], []).append(clip)
    out: List[List[dict]] = []
    for voice in sorted(by_voice):
        group = by_voice[voice]
        out.extend(group[i : i + size] for i in range(0, len(group), size))
    # Longest first, so the slowest batches do not finish last.
    out.sort(key=lambda b: -sum(len(c["text"]) for c in b))
    return out


_worker_synth: Optional[Synth] = None
_worker_bitrate = 24
_worker_clips_dir = CLIPS_DIR


def _init_worker(plan: dict, clips_dir: str) -> None:
    global _worker_synth, _worker_bitrate, _worker_clips_dir  # noqa: PLW0603
    _worker_synth = PiperSynth(plan)
    _worker_bitrate = int(plan["bitrate"])
    _worker_clips_dir = Path(clips_dir)


def run_batch(batch: List[dict], synth: Optional[Synth] = None, bitrate: Optional[int] = None, clips_dir: Optional[Path] = None) -> Tuple[int, float]:
    """Voice and encode one batch. Returns (clips made, seconds of audio)."""
    synth = synth or _worker_synth
    assert synth is not None
    bitrate = bitrate or _worker_bitrate
    clips_dir = clips_dir or _worker_clips_dir
    made = 0
    seconds = 0.0
    for clip in batch:
        dest = clips_dir / f"{clip['id']}.ogg"
        if dest.exists():
            continue
        wav, rate = synth(clip["voice"], clip["text"])
        with wave.open(io.BytesIO(wav), "rb") as w:
            frames = w.getnframes()
        if frames == 0:
            raise RuntimeError(f"No audio for clip {clip['id']} ({clip['voice']}): {clip['text'][:80]}")
        encode(wav, dest, bitrate)
        made += 1
        seconds += frames / float(rate)
    return made, seconds


def prune(plan: dict, clips_dir: Path = CLIPS_DIR) -> int:
    """Delete cached clips the plan no longer uses (changed or removed text), so the cache does not grow forever."""
    wanted = {f"{clip['id']}.ogg" for clip in plan["clips"]}
    removed = 0
    for path in clips_dir.glob("*"):
        if path.name not in wanted:
            path.unlink()
            removed += 1
    if removed:
        log(f"Removed {removed} cached clips that the plan no longer uses")
    return removed


def synth_all(plan: dict, synth: Optional[Synth] = None, processes: Optional[int] = None, clips_dir: Path = CLIPS_DIR) -> Tuple[int, float]:
    clips_dir.mkdir(parents=True, exist_ok=True)
    prune(plan, clips_dir)
    todo = missing_clips(plan, clips_dir)
    total = len(plan["clips"])
    log(f"Clips: {total} in the plan, {total - len(todo)} already made (cache), {len(todo)} to voice")
    if not todo:
        return 0, 0.0
    started = time.time()
    made = 0
    seconds = 0.0
    if synth is not None or processes == 1:
        # In-process (tests, or a single core).
        for batch in batches(todo, 40):
            m, s = run_batch(batch, synth or PiperSynth(plan), int(plan["bitrate"]), clips_dir)
            made += m
            seconds += s
        return made, seconds
    import multiprocessing  # noqa: PLC0415

    workers = processes or os.cpu_count() or 2
    jobs = batches(todo, 25)
    log(f"Voicing on {workers} processes, {len(jobs)} batches")
    with multiprocessing.get_context("spawn").Pool(workers, initializer=_init_worker, initargs=(plan, str(clips_dir))) as pool:
        last = 0.0
        for m, s in pool.imap_unordered(run_batch, jobs):
            made += m
            seconds += s
            now = time.time()
            if now - last > 30 or made == len(todo):
                last = now
                elapsed = now - started
                rate = made / elapsed if elapsed > 0 else 0
                eta = (len(todo) - made) / rate / 60 if rate > 0 else 0
                log(f"  {made}/{len(todo)} clips, {seconds / 60:.1f} min of speech, {elapsed / 60:.1f} min so far, about {eta:.0f} min left")
    log(f"Voiced {made} clips ({seconds / 60:.1f} min of speech) in {(time.time() - started) / 60:.1f} min")
    return made, seconds


# ---------------------------------------------------------------------------------------------------------------
# finalise: manifest for the app


def ogg_opus_ms(path: Path) -> int:
    """Length of an Ogg Opus file in ms: the last page's granule position minus the pre-skip, at 48 kHz."""
    data = path.read_bytes()
    if not data.startswith(b"OggS"):
        raise ValueError(f"{path.name} is not an Ogg file")
    head = data.find(b"OpusHead")
    if head < 0:
        raise ValueError(f"{path.name} is not Ogg Opus")
    pre_skip = struct.unpack_from("<H", data, head + 10)[0]
    last = data.rfind(b"OggS")
    granule = struct.unpack_from("<q", data, last + 6)[0]
    return max(1, round((granule - pre_skip) / 48.0))


def finalise(plan: dict, clips_dir: Path = CLIPS_DIR, public: Path = PUBLIC) -> dict:
    manifest = plan["manifest"]
    folder = public / manifest["base"].rstrip("/")
    if public.exists():
        shutil.rmtree(public)
    folder.mkdir(parents=True)
    lengths: Dict[str, int] = {}
    size = 0

    def entry(clip_id: str) -> list:
        if clip_id not in lengths:
            source = clips_dir / f"{clip_id}.ogg"
            if not source.exists():
                raise SystemExit(f"Clip {clip_id} is missing: run 'synth' first")
            lengths[clip_id] = ogg_opus_ms(source)
            target = folder / f"{clip_id}.ogg"
            shutil.copyfile(source, target)
            nonlocal size
            size += target.stat().st_size
        return [f"{clip_id}.ogg", lengths[clip_id]]

    out = {
        "v": 1,
        "base": manifest["base"],
        "generator": plan["generator"],
        "voices": manifest["voices"],
        "scripts": {key: {"voices": s["voices"], "clips": [entry(c) for c in s["clips"]]} for key, s in sorted(manifest["scripts"].items())},
        "phrases": {key: entry(c) for key, c in sorted(manifest["phrases"].items())},
    }
    text = json.dumps(out, separators=(",", ":"), sort_keys=True)
    (public / "manifest.json").write_text(text, encoding="utf-8")
    minutes = sum(lengths.values()) / 60000.0
    listening = sum(ms for key, s in out["scripts"].items() for _, ms in s["clips"]) / 60000.0
    stats = {
        "clips": len(lengths),
        "minutes": round(minutes, 1),
        "listeningMinutes": round(listening, 1),
        "bytes": size + len(text),
        "megabytes": round((size + len(text)) / 1e6, 1),
        "kbps": round(size * 8 / 1000 / (sum(lengths.values()) / 1000), 1) if lengths else 0,
    }
    log(
        f"Recorded audio: {stats['clips']} clips, {stats['minutes']} min of speech "
        f"({stats['listeningMinutes']} min in listening scripts), {stats['megabytes']} MB at {stats['kbps']} kbit/s average"
    )
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(f"### Recorded audio\n\n{stats['clips']} clips, {stats['minutes']} min of speech, {stats['megabytes']} MB ({stats['kbps']} kbit/s average)\n")
    return stats


def main(argv: List[str]) -> int:
    command = argv[1] if len(argv) > 1 else "all"
    plan = load_plan()
    if command in ("fetch", "all"):
        fetch(plan)
    if command in ("synth", "all"):
        synth_all(plan)
    if command in ("finalise", "all"):
        finalise(plan)
    if command not in ("fetch", "synth", "finalise", "all"):
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))

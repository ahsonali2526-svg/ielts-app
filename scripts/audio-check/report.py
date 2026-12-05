"""Compare transcripts with what each clip should say, and write the audio check report.

    python3 scripts/audio-check/report.py triage   # first pass -> .audio/check/flagged.json + recheck matrix
    python3 scripts/audio-check/report.py final    # with the recheck -> report.md, report.csv, summary.json

Checks per clip (see normalise.py for how both texts are made comparable):
  * word error rate (WER) over normalised words,
  * gap answers said in the clip (targets.py) must be heard as often as they are said: ALWAYS a problem if not,
  * numbers (prices, times, dates, years, phone numbers), letters spelled one by one, web/email addresses: same,
  * names (capitalised words inside a sentence): a near spelling ("Calum" for "Callum") is noted, a different
    word is flagged.
A flagged clip is heard again by a larger model and voiced by two other voices (transcribe.py recheck), which
separates the recogniser's mistakes from real speech problems.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

from normalise import compact, count_in, edit_ops, similarity, tagged, tokens

ROOT = Path(__file__).resolve().parents[2]
CHECK = ROOT / ".audio" / "check"

HIGH_WER = 0.25
CRITICAL = ("answer", "number", "spelled", "address")

# Words that start sentences or are capitalised for other reasons, not names.
NOT_NAMES = set(
    """i i'm i'd i'll i've ok okay oh mr mrs ms dr mum dad english british tv uk us""".split()
)


def names_in(text: str) -> List[str]:
    """Capitalised words inside a sentence ("so you changed planes in Singapore" -> Singapore)."""
    out: List[str] = []
    for m in re.finditer(r"\b([A-Z][a-z]+)(?:'s)?\b", text):
        start = m.start()
        before = text[:start].rstrip()
        if not before or before[-1] in ".!?:\"'(":
            continue
        word = m.group(1)
        if word.lower() in NOT_NAMES:
            continue
        out.append(word)
    return out


def evaluate(target: dict, hyp: Optional[str]) -> dict:
    ref_tagged = tagged(target["text"])
    ref = [t for t, _ in ref_tagged]
    if hyp is None:
        return {"wer": 1.0, "edits": len(ref), "words": len(ref), "issues": [{"kind": "missing", "key": "", "detail": "no transcript (clip missing)"}], "near": []}
    hyp_toks = tokens(hyp)
    hyp_c = compact(hyp_toks)
    edits, _ops = edit_ops(ref, hyp_toks)
    issues: List[dict] = []
    hyp_spelled = Counter(t for t, k in tagged(hyp) if k == "spelled")
    ref_spelled = Counter(t for t, k in ref_tagged if k == "spelled")
    for a in target.get("answers", []):
        heard = count_in(a["key"], hyp_c)
        if heard >= a["count"]:
            continue
        spelled = ref_spelled.get(a["key"], 0)
        if spelled and hyp_spelled.get(a["key"], 0) >= spelled:
            # The name is spelled out in the clip and every spelling was heard letter for letter: that is what the
            # learner writes down. Only the name said as a word was missed (rare names defeat the recogniser).
            issues.append({"kind": "name", "key": a["key"], "detail": f"{a['q']}: answer '{a['answer']}' heard when spelled, not when said as a word"})
            continue
        issues.append({"kind": "answer", "key": a["key"], "detail": f"{a['q']}: answer '{a['answer']}' said {a['count']}x, heard {heard}x"})
    hyp_count = Counter(hyp_toks)
    ref_count = Counter((t, k) for t, k in ref_tagged if k in ("number", "spelled"))
    answer_keys = {a["key"] for a in target.get("answers", [])}
    for (tok, kind), n in sorted(ref_count.items()):
        if tok in answer_keys:
            continue  # already checked as an answer
        heard = max(hyp_count.get(tok, 0), count_in(tok, hyp_c))
        if heard < n:
            issues.append({"kind": kind, "key": tok, "detail": f"{kind} '{tok}' said {n}x, heard {heard}x"})
    ref_c = compact(ref)
    for m in re.finditer(r"([a-z0-9]+(?: [a-z0-9]+)?) dot ([a-z]+(?: dot [a-z]+)?)", " ".join(ref)):
        key = m.group(0).replace(" ", "").replace("dot", "")
        if key and key not in hyp_c.replace("dot", ""):
            issues.append({"kind": "address", "key": key, "detail": f"address '{m.group(0)}' not heard"})
    near: List[str] = []
    hyp_set = set(hyp_toks)
    for name in dict.fromkeys(names_in(target["text"])):
        for tok in tokens(name):
            if len(tok) < 3 or tok in hyp_set or tok in hyp_c or not tok.isalpha():
                continue
            best = max((similarity(tok, h) for h in hyp_set), default=0.0)
            if best >= 0.7:
                near.append(tok)
            elif count_in(tok, ref_c) and tok not in answer_keys:
                issues.append({"kind": "name", "key": tok, "detail": f"name '{name}' not heard"})
    return {"wer": edits / max(1, len(ref)), "edits": edits, "words": len(ref), "issues": issues, "near": near}


def read_jsonl(paths: Iterable[Path]) -> List[dict]:
    rows: List[dict] = []
    for path in paths:
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rows.append(json.loads(line))
    return rows


def label(target: dict) -> Tuple[str, str, str]:
    uses = target["uses"]
    if not uses:
        return ("?", "", "")
    u = uses[0]
    script = u["script"] + (f" (+{len(uses) - 1} more)" if len(uses) > 1 else "")
    turn = "sentence" if u["script"] == "examiner" else str(u["turn"])
    return script, turn, u["speaker"]


def triage(targets: List[dict], first: Dict[str, dict], max_shards: int, per_shard_seconds: float) -> dict:
    flagged: List[str] = []
    seconds = 0.0
    for t in targets:
        row = first.get(t["id"])
        result = evaluate(t, row["text"] if row else None)
        if any(i["kind"] in CRITICAL + ("name",) for i in result["issues"]) or result["wer"] >= HIGH_WER:
            flagged.append(t["id"])
            seconds += (row or {}).get("seconds", 10) or 10
    # Each flagged clip is heard three times (clip + two voices) by a model about 3x slower than the first one.
    shards = max(1, min(max_shards, math.ceil(seconds * 3 / per_shard_seconds)))
    return {"flagged": flagged, "seconds": seconds, "shards": shards}


def verdict(issue: dict, recheck: Dict[str, dict], target: dict) -> str:
    """recogniser | voice | text | unchecked, for one issue of the first pass."""
    if not recheck:
        return "unchecked"
    def has(variant: str) -> Optional[bool]:
        row = recheck.get(variant)
        if not row:
            return None
        res = evaluate(target, row["text"])
        return any(i["kind"] == issue["kind"] and i["key"] == issue["key"] for i in res["issues"])
    in_clip = has("clip")
    others = [has(v) for v in recheck if v != "clip"]
    others = [o for o in others if o is not None]
    if in_clip is False:
        return "recogniser"
    if in_clip is None:
        return "unchecked"
    if others and not all(others):
        return "voice"
    return "text" if others else "unconfirmed"


def esc(text: str) -> str:
    return (text or "").replace("|", "\\|").replace("\n", " ")


def final(targets: List[dict], first: Dict[str, dict], recheck: Dict[str, Dict[str, dict]], models: Tuple[str, str], timing: dict, out_dir: Path) -> dict:
    rows: List[dict] = []
    total_edits = total_words = 0
    by_voice: Dict[str, List[int]] = defaultdict(lambda: [0, 0, 0])
    kinds = Counter()
    verdicts = Counter()
    answer_verdicts = Counter()
    for t in targets:
        hyp = first.get(t["id"], {}).get("text")
        res = evaluate(t, hyp)
        total_edits += res["edits"]
        total_words += res["words"]
        v = by_voice[t["voice"]]
        v[0] += res["edits"]
        v[1] += res["words"]
        v[2] += 1
        re_rows = recheck.get(t["id"], {})
        issues = []
        for issue in res["issues"]:
            issue = {**issue, "verdict": verdict(issue, re_rows, t)}
            issues.append(issue)
            kinds[issue["kind"]] += 1
            verdicts[(issue["kind"], issue["verdict"])] += 1
            if issue["kind"] == "answer":
                answer_verdicts[issue["verdict"]] += 1
        big = re_rows.get("clip")
        big_res = evaluate(t, big["text"]) if big else None
        script, turn, speaker = label(t)
        rows.append({
            "id": t["id"], "script": script, "turn": turn, "speaker": speaker, "voice": t["voice"], "source": t["text"],
            "transcript": hyp or "", "wer": round(res["wer"], 3), "issues": issues, "near": res["near"],
            "recheck": big["text"] if big else "", "recheck_wer": round(big_res["wer"], 3) if big_res else "",
            "others": {k: r["text"] for k, r in re_rows.items() if k != "clip"}, "notes": t.get("notes", []),
            "answers": len(t.get("answers", [])),
        })

    out_dir.mkdir(parents=True, exist_ok=True)
    with open(out_dir / "report.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["clip", "script", "turn", "speaker", "voice", "source_text", "transcript", "wer", "answer_token_mismatches",
                    "other_critical_mismatches", "name_mismatches", "verdicts", f"recheck_{models[1]}", "recheck_wer", "other_voices"])
        for r in rows:
            pick = lambda kinds_: "; ".join(i["detail"] for i in r["issues"] if i["kind"] in kinds_)  # noqa: E731
            w.writerow([r["id"], r["script"], r["turn"], r["speaker"], r["voice"], r["source"], r["transcript"], r["wer"],
                        pick(("answer",)), pick(("number", "spelled", "address", "missing")), pick(("name",)),
                        "; ".join(f"{i['kind']}:{i['key']}={i['verdict']}" for i in r["issues"]), r["recheck"], r["recheck_wer"],
                        " || ".join(f"{k}: {v}" for k, v in r["others"].items())])

    overall = total_edits / max(1, total_words)
    summary = {
        "clips": len(rows),
        "minutes": round(sum((first.get(r["id"]) or {}).get("seconds", 0) or 0 for r in rows) / 60, 1),
        "words": total_words,
        "wer": round(overall, 4),
        "answers_checked": sum(r["answers"] for r in rows),
        "issues": dict(kinds),
        "verdicts": {f"{k}/{v}": n for (k, v), n in sorted(verdicts.items())},
        "answer_verdicts": dict(answer_verdicts),
        "real_answer_problems": answer_verdicts.get("text", 0) + answer_verdicts.get("voice", 0) + answer_verdicts.get("unconfirmed", 0),
        "real_critical_problems": sum(n for (k, v), n in verdicts.items() if k in CRITICAL and v in ("text", "voice", "unconfirmed")),
        "high_wer_clips": sum(1 for r in rows if r["wer"] >= HIGH_WER),
        "rechecked": len(recheck),
        "models": list(models),
        "timing": timing,
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=1), encoding="utf-8")

    md: List[str] = []
    md.append("# Recorded audio check\n")
    md.append(f"Every recorded clip was transcribed with faster-whisper `{models[0]}`; clips with a problem were heard again with `{models[1]}` "
              "and voiced again by two other voices. Texts are compared after normalisation (case, punctuation, number words, "
              "British and American spelling, spelled letters run together).\n")
    md.append("## Summary\n")
    md.append(f"- Clips checked: **{summary['clips']}** ({summary['minutes']} min of speech, {total_words} words)")
    md.append(f"- Overall word error rate: **{overall:.2%}**")
    md.append(f"- Gap answers checked in the audio: {summary['answers_checked']}")
    md.append(f"- Answer-token mismatches: {kinds.get('answer', 0)} (verdicts: {dict(answer_verdicts) or 'none'})")
    md.append(f"- Other critical mismatches (numbers, spelled letters, addresses): {sum(kinds.get(k, 0) for k in ('number', 'spelled', 'address'))}")
    md.append(f"- Name mismatches: {kinds.get('name', 0)}; clips with WER of {HIGH_WER:.0%} or more: {summary['high_wer_clips']}")
    md.append(f"- Clips rechecked: {len(recheck)}")
    md.append(f"- **Real answer-token problems left (text or voice): {summary['real_answer_problems']}**; real critical problems of any kind: {summary['real_critical_problems']}")
    if timing:
        md.append(f"- Timing: {', '.join(f'{k} {v}' for k, v in timing.items())}")
    md.append("\nVerdicts: *recogniser* = the larger model heard it right in the same clip; *voice* = wrong in this clip but right in another voice; "
              "*text* = wrong in every voice (how the text is written for speech); *unchecked* = not rechecked.\n")

    def table(title: str, kinds_: Tuple[str, ...], limit: int) -> None:
        sel = [(r, i) for r in rows for i in r["issues"] if i["kind"] in kinds_]
        sel.sort(key=lambda ri: (ri[1]["verdict"] == "recogniser", ri[0]["script"], ri[0]["turn"]))
        md.append(f"## {title} ({len(sel)})\n")
        if not sel:
            md.append("None.\n")
            return
        md.append("| Verdict | Script | Turn | Voice | Problem | Said (source) | Heard | Heard by larger model |")
        md.append("|---|---|---|---|---|---|---|---|")
        for r, i in sel[:limit]:
            md.append(f"| {i['verdict']} | {r['script']} | {r['turn']} | {r['voice']} | {esc(i['detail'])} | {esc(r['source'])} | {esc(r['transcript'])} | {esc(r['recheck'])} |")
        if len(sel) > limit:
            md.append(f"\n({len(sel) - limit} more in report.csv)")
        md.append("")

    table("Answer-token mismatches", ("answer",), 400)
    table("Numbers, spelled letters and addresses", ("number", "spelled", "address", "missing"), 400)
    table("Names", ("name",), 150)

    md.append("## Highest word error rates\n")
    md.append("| WER | Script | Turn | Voice | Said | Heard | Larger model |")
    md.append("|---|---|---|---|---|---|---|")
    for r in sorted(rows, key=lambda r: -r["wer"])[:40]:
        md.append(f"| {r['wer']:.0%} | {r['script']} | {r['turn']} | {r['voice']} | {esc(r['source'])} | {esc(r['transcript'])} | {esc(r['recheck'])} |")
    md.append("\n## Word error rate by voice\n")
    md.append("| Voice | Clips | Words | WER |")
    md.append("|---|---|---|---|")
    for voice, (e, w_, n) in sorted(by_voice.items(), key=lambda kv: -kv[1][0] / max(1, kv[1][1])):
        md.append(f"| {voice} | {n} | {w_} | {e / max(1, w_):.1%} |")
    notes = [n for r in rows for n in r["notes"]]
    if notes:
        md.append("\n## Answers not said word for word (content notes, not audio problems)\n")
        md.extend(f"- {n}" for n in notes)
    (out_dir / "report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    return summary


def load_first(folder: Path) -> Dict[str, dict]:
    return {r["id"]: r for r in read_jsonl(sorted(folder.glob("first-*.jsonl"))) if r.get("variant") == "clip"}


def load_recheck(folder: Path) -> Dict[str, Dict[str, dict]]:
    out: Dict[str, Dict[str, dict]] = defaultdict(dict)
    for r in read_jsonl(sorted(folder.glob("recheck-*.jsonl"))):
        out[r["id"]][r["variant"]] = r
    return dict(out)


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("mode", choices=["triage", "final"])
    parser.add_argument("--targets", default=str(CHECK / "targets.json"))
    parser.add_argument("--results", default=str(CHECK), help="folder with first-*.jsonl and recheck-*.jsonl")
    parser.add_argument("--out", default=str(CHECK / "report"))
    parser.add_argument("--max-shards", type=int, default=12)
    parser.add_argument("--shard-seconds", type=float, default=2400, help="seconds of audio one recheck job takes on")
    parser.add_argument("--models", default="small.en,medium.en")
    parser.add_argument("--timing", default="{}", help="JSON object of timings to print in the report")
    args = parser.parse_args(argv)
    targets = json.loads(Path(args.targets).read_text(encoding="utf-8"))
    first = load_first(Path(args.results))
    missing = [t["id"] for t in targets if t["id"] not in first]
    if missing:
        print(f"Warning: {len(missing)} clips have no transcript")
    if args.mode == "triage":
        result = triage(targets, first, args.max_shards, args.shard_seconds)
        Path(args.out).mkdir(parents=True, exist_ok=True)
        (Path(args.out) / "flagged.json").write_text(json.dumps(result["flagged"]), encoding="utf-8")
        print(f"Flagged {len(result['flagged'])} clips ({result['seconds'] / 60:.1f} min) for a recheck on {result['shards']} jobs")
        print(f"shards={json.dumps(list(range(result['shards'])))}")
        print(f"count={result['shards']}")
        return 0
    models = tuple(args.models.split(","))  # type: ignore[assignment]
    summary = final(targets, first, load_recheck(Path(args.results)), (models[0], models[-1]), json.loads(args.timing), Path(args.out))
    print(json.dumps(summary, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

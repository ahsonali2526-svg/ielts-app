"""What each recorded clip must say, and which of its words matter most (pure, unit-tested).

Reads .audio/plan.json (made by scripts/audio/plan.ts: every clip's spoken text and which script turn or examiner
sentence uses it) and the listening content (answers and the evidence quote for each question), and returns one
target per clip:

    {id, voice, text, uses: [{script, turn, speaker}], answers: [{q, answer, key, count}], notes: [...]}

`answers` are the gap answers that are said in this clip: the question's evidence quote is found in the script,
then the accepted answer that is actually spoken there (its compact form: "Y, A, double R, O, W" -> yarrow,
"96 pounds" -> 96). Multiple-choice and matching answers are letters, not words in the audio, so they have none.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, Iterable, List, Optional

from normalise import compact, count_in, tokens

LETTER_KEY = re.compile(r"^[A-Z]$")


def walk_json(folder: Path) -> Iterable[Path]:
    return sorted(p for p in folder.rglob("*.json") if p.is_file())


def read_listening(data_dir: Path) -> Dict[str, dict]:
    out: Dict[str, dict] = {}
    for path in walk_json(data_dir):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(data, dict) and data.get("kind") == "listening":
            out[data["id"]] = data
    return out


def evidence_parts(evidence: str) -> List[str]:
    """An evidence quote may skip words ("so it's... now £875"): its longest parts, longest first."""
    parts = [p.strip(" '\"") for p in re.split(r"\.\.\.|…|\s/\s", evidence or "")]
    return sorted((p for p in parts if len(p) >= 4), key=len, reverse=True)


def find_turns(evidence: str, turn_compacts: List[str], turn_tokens: List[List[str]]) -> List[int]:
    """Indexes of the turns that contain the evidence quote (best guess when no turn has it word for word)."""
    for part in evidence_parts(evidence):
        key = compact(part)
        hits = [i for i, c in enumerate(turn_compacts) if key and key in c]
        if hits:
            return hits
    # No exact match: the turn sharing the most of the quote's words.
    words = set(tokens(evidence))
    if not words:
        return []
    best = max(((len(words & set(t)), i) for i, t in enumerate(turn_tokens)), default=(0, -1))
    return [best[1]] if best[0] >= max(2, len(words) // 2) else []


def spoken_answer(answers: List[str], text_compact: str) -> Optional[dict]:
    """The accepted answer that is said in this text (the longest, so "6:30 pm" beats "6:30"), with its count."""
    best: Optional[dict] = None
    for answer in answers:
        key = compact(answer)
        if not key:
            continue
        n = count_in(key, text_compact)
        if n and (best is None or len(key) > len(best["key"])):
            best = {"answer": answer, "key": key, "count": n}
    return best


def build_targets(plan: dict, listening: Dict[str, dict]) -> List[dict]:
    clips = {c["id"]: c for c in plan["clips"]}
    targets: Dict[str, dict] = {
        cid: {"id": cid, "voice": c["voice"], "text": c["text"], "uses": [], "answers": [], "notes": []} for cid, c in clips.items()
    }
    manifest = plan["manifest"]
    for script in manifest["scripts"].values():
        sid = script["id"]
        data = listening.get(sid)
        ids: List[str] = script["clips"]
        turns = data["script"] if data else []
        offset = len(ids) - len(turns)  # 1 when a narrator reads the scenario first
        for k, cid in enumerate(ids):
            turn = k - offset
            use = {"script": sid, "turn": "scenario" if turn < 0 else turn + 1, "speaker": "narrator" if turn < 0 else turns[turn]["speaker"]}
            targets[cid]["uses"].append(use)
        if not data:
            continue
        turn_ids = ids[offset:]
        turn_tokens = [tokens(clips[cid]["text"]) for cid in turn_ids]
        turn_compacts = [compact(t) for t in turn_tokens]
        for group in data.get("groups", []):
            for item in group.get("items", []):
                answers = [a for a in item.get("answer", []) if isinstance(a, str)]
                if not answers or all(LETTER_KEY.match(a.strip()) for a in answers):
                    continue
                q = f"{sid} Q{item.get('n')}"
                hits = find_turns(item.get("evidence", ""), turn_compacts, turn_tokens)
                placed = False
                # The evidence turn first, then its neighbours (a name is often spelled in the next turn).
                for i in hits + [j for h in hits for j in (h + 1, h - 1)]:
                    if not 0 <= i < len(turn_ids):
                        continue
                    found = spoken_answer(answers, turn_compacts[i])
                    if found:
                        target = targets[turn_ids[i]]
                        if not any(a["q"] == q for a in target["answers"]):
                            target["answers"].append({"q": q, **found})
                        placed = True
                        break
                if not placed:
                    # Not said in an accepted form near the evidence (paraphrased); look in the whole script.
                    for i, c in enumerate(turn_compacts):
                        found = spoken_answer(answers, c)
                        if found:
                            targets[turn_ids[i]]["answers"].append({"q": q, **found})
                            placed = True
                            break
                if not placed:
                    first = turn_ids[hits[0]] if hits else turn_ids[0]
                    targets[first]["notes"].append(f"{q}: no accepted answer ({' / '.join(answers[:3])}) is said word for word")
    for key, cid in manifest.get("phrases", {}).items():
        if not targets[cid]["uses"]:
            targets[cid]["uses"].append({"script": "examiner", "turn": key, "speaker": "examiner"})
    return [targets[cid] for cid in sorted(targets)]


def main() -> None:  # pragma: no cover - CLI
    import argparse

    root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", default=str(root / ".audio/plan.json"))
    parser.add_argument("--data", default=str(root / "src/content/data"))
    parser.add_argument("--out", default=str(root / ".audio/check/targets.json"))
    args = parser.parse_args()
    plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))
    targets = build_targets(plan, read_listening(Path(args.data)))
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(targets, indent=1), encoding="utf-8")
    answers = sum(len(t["answers"]) for t in targets)
    notes = [n for t in targets for n in t["notes"]]
    print(f"{len(targets)} clips, {answers} gap answers placed in clips, {len(notes)} answers not said word for word")
    for n in notes:
        print("  " + n)


if __name__ == "__main__":
    main()

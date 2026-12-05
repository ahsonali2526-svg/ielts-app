"""Tests for the audio check (no models needed; whisper-normalizer must be installed).

    python3 -m unittest discover -s scripts/audio-check -p 'test_*.py'
"""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from normalise import compact, count_in, edit_ops, tagged, tokens  # noqa: E402
from report import evaluate, names_in, verdict  # noqa: E402
from targets import build_targets  # noqa: E402
from transcribe import alt_voices, shard_of  # noqa: E402


class Normalise(unittest.TestCase):
    def same(self, a: str, b: str) -> None:
        self.assertEqual(tokens(a), tokens(b), f"{a!r} vs {b!r}")

    def test_phone_numbers_keep_leading_zeros(self):
        self.same("My mobile is oh seven seven double oh, nine double oh, one four six.", "My mobile is 07700 900146.")
        self.assertEqual(tokens("07700 900 146"), ["07700900146"])

    def test_spelled_names(self):
        self.assertEqual(tagged("It's D, E, V, E, R, E, double L.")[-1], ("deverell", "spelled"))
        self.assertEqual(compact("It's Devere, double L."), compact("It's D-E-V-E-R-E, double L."))
        self.same("Yarrow is spelt Y, A, double R, O, W.", "Yarrow is spelt Y-A-double R-O-W.")
        self.assertEqual(tokens("I am a student"), ["i", "am", "a", "student"])

    def test_prices_times_dates_years(self):
        self.same("which brings it down to 96 pounds", "which brings it down to £96")
        self.same("12 pounds 50", "£12.50")
        self.same("we pushed it back to 6:30", "we pushed it back to 6.30")
        self.same("it starts at 8 o'clock", "it starts at 8:00")
        self.same("it starts at eight o'clock", "it starts at 8 oclock")
        self.same("the ninth of May", "the 9th of May")
        self.assertEqual(tokens("the 9th of May"), ["the", "9", "may"])
        self.same("19 99", "1999")
        self.same("19 oh 3", "1903")
        self.same("twenty per cent", "20%")
        self.same("after six to twelve months", "after 6-12 months")
        self.same("It's B, A, 2, 7, R, M.", "It's B-A-2-7-R-M.")

    def test_words_that_only_look_like_numbers(self):
        self.assertEqual(tokens("without any one bee"), ["without", "any", "one", "bee"])
        self.assertEqual(tokens("Oh, you're right"), ["oh", "you", "are", "right"])
        self.assertEqual(tokens("Napoleon the Third")[-1], tokens("Napoleon III")[-1])
        self.same("December the second", "December 2")
        self.assertEqual(tagged("No, not one.")[-1], ("one", "word"))

    def test_dictated_letters(self):
        self.same("It's D. E. V. E. R. E. Double L.", "It's D-E-V-E-R-E-L-L.")
        say, heard = compact("M. A. R. I. S. A. Dot. T, at hilltopmail dot com."), compact("M-A-R-I-S-A.T at hilltopmail.com")
        self.assertEqual(say.replace("dot", ""), heard.replace("dot", ""))

    def test_raw_phonemes_in_a_clip_text(self):
        self.same("It's L, I, N, D, Q,[[vvˈiː,]] I, S, T.", "It's L-I-N-D-Q-V-I-S-T.")

    def test_british_and_american_spelling(self):
        self.same("the colour of the centre", "the color of the center")

    def test_addresses(self):
        self.same("anna at hilltopmail dot com", "anna@hilltopmail.com")

    def test_count_in_respects_digit_boundaries(self):
        self.assertEqual(count_in("75", compact("it costs 875 now")), 0)
        self.assertEqual(count_in("875", compact("it was 895 but it's now 875")), 1)
        self.assertEqual(count_in("yarrow", compact("Y, A, double R, O, W")), 1)

    def test_edit_ops(self):
        dist, ops = edit_ops(["a", "b", "c"], ["a", "x", "c", "d"])
        self.assertEqual(dist, 2)
        self.assertEqual([o for o, _, _ in ops], ["=", "S", "=", "I"])


class Evaluate(unittest.TestCase):
    target = {
        "id": "x",
        "voice": "cori",
        "text": "The rent was 895 pounds, but it's now 875 pounds. It's at 18 Yarrow Close, that's Y, A, double R, O, W. Ask for Callum.",
        "answers": [{"q": "t Q1", "answer": "£875", "key": "875", "count": 1}, {"q": "t Q2", "answer": "Yarrow", "key": "yarrow", "count": 2}],
        "uses": [],
    }

    def test_exact_transcript_is_clean(self):
        result = evaluate(self.target, self.target["text"])
        self.assertEqual(result["issues"], [])
        self.assertEqual(result["wer"], 0)

    def test_a_recogniser_style_transcript_is_clean(self):
        hyp = "The rent was £895, but it's now £875. It's at 18 Yarrow Close, that's YARROW. Ask for Calum."
        result = evaluate(self.target, hyp)
        self.assertEqual([i for i in result["issues"] if i["kind"] != "name"], [])
        self.assertIn("callum", result["near"])

    def test_wrong_answer_and_number_are_flagged(self):
        hyp = "The rent was £895, but it's now £895. It's at 80 Yarrow Close, that's Y, A, R, O, W. Ask for Callum."
        kinds = {(i["kind"], i["key"]) for i in evaluate(self.target, hyp)["issues"]}
        self.assertIn(("answer", "875"), kinds)
        self.assertIn(("answer", "yarrow"), kinds)
        self.assertIn(("number", "18"), kinds)

    def test_a_spelled_answer_heard_letter_for_letter_is_not_an_answer_mistake(self):
        t = {"id": "y", "voice": "cori", "text": "Ingrid Lindqvist. It's L, I, N, D, Q, V, I, S, T.", "uses": [],
             "answers": [{"q": "t Q1", "answer": "Lindqvist", "key": "lindqvist", "count": 2}]}
        issues = evaluate(t, "Ingrid Lindkus. It's L-I-N-D-Q-V-I-S-T.")["issues"]
        self.assertEqual([i["kind"] for i in issues if i["key"] == "lindqvist"], ["name"])
        issues = evaluate(t, "Ingrid Lindqvist. It's L-I-N-E-Q-V-I-S-T.")["issues"]
        self.assertIn("answer", [i["kind"] for i in issues if i["key"] == "lindqvist"])

    def test_missing_name_is_flagged(self):
        hyp = "The rent was £895, but it's now £875. It's at 18 Yarrow Close, that's Y, A, double R, O, W. Ask for him."
        self.assertIn("name", {i["kind"] for i in evaluate(self.target, hyp)["issues"]})

    def test_names_in(self):
        self.assertEqual(names_in("So you changed planes in Singapore. Then I flew to Perth with Dr Lee."), ["Singapore", "Perth", "Lee"])

    def test_verdict(self):
        issue = {"kind": "answer", "key": "875"}
        good = {"text": "it's now £875"}
        bad = {"text": "it's now £895"}
        t = {**self.target, "text": "it's now 875 pounds", "answers": [self.target["answers"][0]]}
        self.assertEqual(verdict(issue, {"clip": good, "voice:alba": bad}, t), "recogniser")
        self.assertEqual(verdict(issue, {"clip": bad, "voice:alba": good, "voice:joe": bad}, t), "voice")
        self.assertEqual(verdict(issue, {"clip": bad, "voice:alba": bad, "voice:joe": bad}, t), "text")
        self.assertEqual(verdict(issue, {}, t), "unchecked")


class Targets(unittest.TestCase):
    def test_answers_are_placed_in_the_turn_that_says_them(self):
        plan = {
            "clips": [
                {"id": "s", "voice": "cori", "text": "You will hear a phone call."},
                {"id": "a", "voice": "alba", "text": "What's the name of the street?"},
                {"id": "b", "voice": "joe", "text": "It's Yarrow Close. That's Y, A, double R, O, W."},
                {"id": "c", "voice": "alba", "text": "And the fee is 96 pounds."},
                {"id": "e", "voice": "cori", "text": "Good morning."},
            ],
            "manifest": {"scripts": {"k": {"id": "ls-x", "clips": ["s", "a", "b", "c"]}}, "phrases": {"p": "e"}},
        }
        listening = {
            "ls-x": {
                "id": "ls-x",
                "script": [{"speaker": "A", "text": "What's the name of the street?"}, {"speaker": "B", "text": "It's Yarrow Close. That's Y-A-double R-O-W."}, {"speaker": "A", "text": "And the fee is £96."}],
                "groups": [
                    {"items": [
                        {"n": 1, "answer": ["Yarrow"], "evidence": "That's Y-A-double R-O-W."},
                        {"n": 2, "answer": ["£96", "96"], "evidence": "the fee is £96"},
                        {"n": 3, "answer": ["B"], "evidence": "It's Yarrow Close."},
                    ]}
                ],
            }
        }
        by_id = {t["id"]: t for t in build_targets(plan, listening)}
        self.assertEqual(by_id["s"]["uses"][0]["turn"], "scenario")
        self.assertEqual(by_id["b"]["uses"][0], {"script": "ls-x", "turn": 2, "speaker": "B"})
        self.assertEqual([(a["q"], a["key"], a["count"]) for a in by_id["b"]["answers"]], [("ls-x Q1", "yarrow", 2)])
        self.assertEqual([a["key"] for a in by_id["c"]["answers"]], ["96"])
        self.assertEqual(by_id["a"]["answers"], [])
        self.assertEqual(by_id["e"]["uses"][0]["speaker"], "examiner")


class Sharding(unittest.TestCase):
    def test_every_clip_once_and_balanced(self):
        clips = [{"id": f"c{i}", "text": "x" * (i % 37 + 1)} for i in range(500)]
        shards = [shard_of(clips, k, 7) for k in range(7)]
        ids = [c["id"] for s in shards for c in s]
        self.assertEqual(sorted(ids), sorted(c["id"] for c in clips))
        loads = [sum(len(c["text"]) for c in s) for s in shards]
        self.assertLess(max(loads) - min(loads), 40)

    def test_alt_voices_use_other_models(self):
        voices = {"cori": {"model": "m1"}, "alba": {"model": "m2"}, "northern-male": {"model": "m3"}, "joe": {"model": "m4"}, "kristin": {"model": "m5"}}
        self.assertEqual(alt_voices(voices, "alba"), ["northern-male", "cori"])
        self.assertEqual(alt_voices({**voices, "vctk-p1": {"model": "m2"}}, "vctk-p1"), ["northern-male", "cori"])


if __name__ == "__main__":
    unittest.main()

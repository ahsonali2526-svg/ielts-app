"""Tests for synth.py with a fake synthesiser (no Piper or voice models needed; ffmpeg with libopus is).

    python3 -m unittest discover -s scripts/audio -p 'test_*.py'
"""
from __future__ import annotations

import io
import json
import math
import shutil
import struct
import sys
import tempfile
import unittest
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import synth  # noqa: E402

RATE = 22050


def fake_synth(calls: list):
    """A tone whose length depends on the text: 50 ms per character."""

    def run(voice: str, text: str):
        calls.append((voice, text))
        frames = int(RATE * 0.05 * len(text))
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(b"".join(struct.pack("<h", int(8000 * math.sin(i / 10))) for i in range(frames)))
        return buffer.getvalue(), RATE

    return run


def make_plan() -> dict:
    clips = [
        {"id": "aaaa000000000001", "voice": "cori", "text": "You will hear a conversation."},
        {"id": "aaaa000000000002", "voice": "vctk-p231", "text": "Hello there."},
        {"id": "aaaa000000000003", "voice": "vctk-p326", "text": "Hi, how can I help?"},
        {"id": "aaaa000000000004", "voice": "cori", "text": "Good morning."},
    ]
    return {
        "generator": "test",
        "bitrate": 24,
        "source": "https://example.invalid",
        "models": {},
        "voices": {"cori": {"model": "m1"}, "vctk-p231": {"model": "m2", "speaker": "p231"}, "vctk-p326": {"model": "m2", "speaker": "p326"}},
        "clips": clips,
        "manifest": {
            "v": 1,
            "base": "c/",
            "voices": {"cori": {"accent": "british", "gender": "female"}},
            "scripts": {"k1": {"id": "ls-1", "voices": {"A": "vctk-p231", "B": "vctk-p326", "narrator": "cori"}, "clips": ["aaaa000000000001", "aaaa000000000002", "aaaa000000000003"]}},
            "phrases": {"p1": "aaaa000000000004"},
        },
    }


@unittest.skipUnless(shutil.which("ffmpeg"), "ffmpeg is needed")
class SynthTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = Path(tempfile.mkdtemp())
        self.clips = self.tmp / "clips"
        self.public = self.tmp / "public" / "audio"

    def tearDown(self) -> None:
        shutil.rmtree(self.tmp)

    def test_voices_only_missing_clips_and_writes_the_manifest(self) -> None:
        plan = make_plan()
        calls: list = []
        made, seconds = synth.synth_all(plan, synth=fake_synth(calls), clips_dir=self.clips)
        self.assertEqual(made, 4)
        self.assertAlmostEqual(seconds, sum(0.05 * len(c["text"]) for c in plan["clips"]), places=2)
        self.assertEqual(sorted(p.name for p in self.clips.iterdir()), sorted(f"{c['id']}.ogg" for c in plan["clips"]))

        # A second run finds everything in the cache and voices nothing.
        calls.clear()
        made, _ = synth.synth_all(plan, synth=fake_synth(calls), clips_dir=self.clips)
        self.assertEqual((made, calls), (0, []))

        # A clip the plan dropped is removed from the cache; a new one is the only one voiced.
        (self.clips / "ffff000000000000.ogg").write_bytes(b"old")
        # A new clip in the plan: only that one is voiced.
        plan["clips"].append({"id": "aaaa000000000005", "voice": "cori", "text": "Thank you."})
        made, _ = synth.synth_all(plan, synth=fake_synth(calls), clips_dir=self.clips)
        self.assertEqual((made, calls), (1, [("cori", "Thank you.")]))
        self.assertFalse((self.clips / "ffff000000000000.ogg").exists())

        stats = synth.finalise(plan, clips_dir=self.clips, public=self.public)
        manifest = json.loads((self.public / "manifest.json").read_text())
        self.assertEqual(manifest["v"], 1)
        self.assertEqual(manifest["base"], "c/")
        script = manifest["scripts"]["k1"]
        self.assertEqual([c[0] for c in script["clips"]], ["aaaa000000000001.ogg", "aaaa000000000002.ogg", "aaaa000000000003.ogg"])
        # Lengths read back from the Ogg files match what was voiced (within one Opus frame).
        for (file, ms), clip in zip(script["clips"], plan["clips"]):
            self.assertAlmostEqual(ms, 50 * len(clip["text"]), delta=25, msg=file)
        self.assertEqual(manifest["phrases"]["p1"][0], "aaaa000000000004.ogg")
        # Only clips the manifest uses are shipped (the extra one is cached but not copied).
        self.assertEqual(len(list((self.public / "c").iterdir())), 4)
        self.assertEqual(stats["clips"], 4)
        self.assertGreater(stats["bytes"], 1000)

    def test_files_are_ogg_opus_mono(self) -> None:
        plan = make_plan()
        synth.synth_all(plan, synth=fake_synth([]), clips_dir=self.clips)
        data = (self.clips / "aaaa000000000002.ogg").read_bytes()
        self.assertTrue(data.startswith(b"OggS"))
        head = data.find(b"OpusHead")
        self.assertGreater(head, 0)
        self.assertEqual(data[head + 9], 1)  # one channel

    def test_missing_clip_stops_finalise(self) -> None:
        with self.assertRaises(SystemExit):
            synth.finalise(make_plan(), clips_dir=self.clips, public=self.public)


class PlanHelpers(unittest.TestCase):
    def test_batches_keep_one_voice_each(self) -> None:
        clips = [{"id": str(i), "voice": "a" if i % 2 else "b", "text": "x" * i} for i in range(10)]
        out = synth.batches(clips, 3)
        self.assertEqual(sum(len(b) for b in out), 10)
        for batch in out:
            self.assertEqual(len({c["voice"] for c in batch}), 1)

    def test_licence_check(self) -> None:
        card = "# Model card\n\n* URL: https://example.org\n* License: https://creativecommons.org/licenses/by/4.0/\n"
        synth.check_card("m", {"cardMustContain": "creativecommons.org/licenses/by/4.0"}, card)
        with self.assertRaises(SystemExit):
            synth.check_card("m", {"cardMustContain": "CC0"}, card)
        self.assertEqual(synth.licence_lines(card), ["* URL: https://example.org", "* License: https://creativecommons.org/licenses/by/4.0/"])


if __name__ == "__main__":
    unittest.main()

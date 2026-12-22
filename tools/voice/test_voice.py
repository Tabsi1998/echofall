"""Tests der Stimmen-Pipeline (#20) ohne Sprachmodell. Aufruf: python -m unittest discover -s tools -p "test_*.py"
Der Durchlauf mit ffmpeg nutzt den Weg „echte Aufnahme“ (eine erzeugte WAV-Datei), braucht also kein torch.
"""
import json
import math
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_voice as bv  # noqa: E402

CFG = json.loads((Path(bv.HERE) / "voices.json").read_text(encoding="utf-8"))


def has_vorbis():
    if not shutil.which("ffmpeg"):
        return False
    out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
    return "libvorbis" in out


class Lines(unittest.TestCase):
    def setUp(self):
        self.all = bv.texts()
        self.lines = bv.spoken(self.all, CFG)

    def test_jede_zeile_hat_eine_figur(self):
        self.assertGreater(len(self.lines), 15)
        for key, (who, text) in self.lines.items():
            self.assertIsNotNone(bv.figure(CFG, who)[1], key)
            self.assertTrue(text.strip(), key)

    def test_bildschirmtexte_sind_keine_sprache(self):
        for key in ("intro.tag", "intro.skip", "intro.label", "radio.tag"):
            self.assertNotIn(key, self.lines)
        self.assertIn("intro.emma", self.lines)
        self.assertEqual(self.lines["line.marcus.cover"][0], "marcus")

    def test_jede_figur_hat_zeilen(self):
        # --all darf keine freigegebene Figur ohne Zeilen lassen (Jonas spricht seine Antworten talk.*)
        for who in ("elena", "marcus", "emma", "jonas"):
            self.assertTrue(any(w == who for w, _ in self.lines.values()), who)
        self.assertEqual(self.lines["talk.elena.accept"][0], "jonas")
        self.assertNotIn("talk.elena.tag", self.lines)

    def test_alter_name_daniel(self):
        self.assertEqual(bv.figure(CFG, "daniel")[0], "jonas")

    def test_hoerprobe_drei_zeilen_je_figur(self):
        for who in ("elena", "marcus", "emma", "jonas"):
            p = bv.probes(CFG, self.all, who)
            self.assertEqual(len(p), 3, who)
            self.assertTrue(all(t.strip() for _, t in p), who)

    def test_freigabe_noch_offen(self):
        # Erst Fabian gibt frei (approved: true), bis dahin erzeugt --all nichts
        for who in ("elena", "marcus", "emma", "jonas"):
            self.assertIn("approved", CFG["figures"][who])

    def test_fingerabdruck(self):
        v = CFG["figures"]["marcus"]
        a = bv.digest("chatterbox", v, "Hallo")
        self.assertEqual(a, bv.digest("chatterbox", dict(v), "Hallo"))
        self.assertNotEqual(a, bv.digest("chatterbox", v, "Hallo!"))
        self.assertNotEqual(a, bv.digest("piper", v, "Hallo"))
        self.assertNotEqual(a, bv.digest("chatterbox", {**v, "seed": 1}, "Hallo"))

    def test_funkfilter_schmaler(self):
        v = CFG["figures"]["marcus"]
        self.assertNotIn("lowpass=f=3400", bv.chain(v))
        self.assertIn("lowpass=f=3400", bv.chain(v, True))
        self.assertIn("loudnorm", bv.chain(v))


@unittest.skipUnless(has_vorbis(), "ffmpeg mit libvorbis fehlt")
class Pipeline(unittest.TestCase):
    def test_aufnahme_ersetzt_ki_und_zweiter_lauf_ueberspringt(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            cfg = json.loads(json.dumps(CFG))
            for f in cfg["figures"].values():
                f["approved"] = False
            cfg["figures"]["emma"]["approved"] = True
            (tmp / "voices.json").write_text(json.dumps(cfg), encoding="utf-8")
            takes = tmp / "tools" / "voice" / "aufnahmen"
            takes.mkdir(parents=True)
            for key in ("intro.emma", "line.emma.tape"):
                with wave.open(str(takes / f"{key}.wav"), "wb") as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
                    w.writeframes(b"".join(int(8000 * math.sin(i * .07) * math.sin(i / 22050 * 3)).to_bytes(2, "little", signed=True) for i in range(22050)))
            out = tmp / "out"
            args = ["--all", "--config", str(tmp / "voices.json"), "--tools", str(tmp / "tools"), "--out", str(out), "--engine", "piper"]
            self.assertEqual(bv.main(args), 0)
            idx = json.loads((out / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(sorted(idx), ["intro.emma", "line.emma.tape"])
            for key in idx:
                self.assertTrue((out / f"{key}.ogg").is_file())
                self.assertTrue((out / f"{key}.funk.ogg").is_file())
                self.assertEqual(idx[key]["take"], "aufnahme")
                self.assertGreater(idx[key]["seconds"], .5)
            stamp = (out / "intro.emma.ogg").stat().st_mtime_ns
            self.assertEqual(bv.main(args), 0)
            self.assertEqual((out / "intro.emma.ogg").stat().st_mtime_ns, stamp, "unverändert: nicht neu erzeugt")


if __name__ == "__main__":
    unittest.main()

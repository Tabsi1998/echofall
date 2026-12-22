#!/usr/bin/env python3
"""Stimme von MORPHEUS beim Tod und Störklänge des Implantats (#59).

Aufruf: python tools/audio/build_morpheus.py <piper-stimmmodell.onnx>
Braucht numpy, ffmpeg und piper im PATH. Stimme: Piper (MIT) mit dem Modell de_DE-thorsten-high
(Datensatz Thorsten, CC0), danach verfremdet: tiefer, metallischer Kammfilter, kurzes Echo.
Die Sätze kommen aus src/text/de.ts (line.morpheus.death_1…3), damit Untertitel und Ton gleich bleiben.
Schreibt nach public/assets/audio:
  morpheus_death_1..3.ogg   gesprochene Zeile im Traumbild nach dem Ausschalten
  implant_glitch.ogg        kurzes digitales Knistern, wenn MORPHEUS die Anzeige stört
  implant_dream.ogg         dumpfes Anschwellen beim Traumbild
"""
import json
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def lines():
    text = (ROOT / "src/text/de.ts").read_text(encoding="utf-8")
    return {m[1]: json.loads('"' + m[2] + '"') for m in re.finditer(r'"(line\.morpheus\.death_\d)":\s*"((?:[^"\\]|\\.)*)"', text)}


def speak(model, sentence):
    with tempfile.TemporaryDirectory() as tmp:
        raw, out = Path(tmp) / "raw.wav", Path(tmp) / "out.wav"
        subprocess.run(["piper", "--model", model, "--output_file", str(raw), "--length_scale", "1.18", "--noise_scale", ".4"],
                       input=sentence.encode("utf-8"), check=True, capture_output=True)
        # tiefer (ohne langsamer zu werden), Kammfilter für den Maschinenklang, kurzes Echo im Kopf
        chain = "asetrate=22050*0.86,aresample=44100,atempo=1.163,flanger=delay=2:depth=1.5:regen=40:speed=.3,aecho=0.8:0.6:70|140:0.35|0.2,highpass=f=110,lowpass=f=6500"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", chain, "-ac", "1", "-ar", str(SR), str(out)], check=True)
        with wave.open(str(out)) as w:
            mono = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float) / 32767
    pad = np.zeros(int(.25 * SR))
    mono = np.concatenate([pad, mono, np.zeros(int(.6 * SR))])
    return stereo(mono * fade(len(mono), .01, .4))


def glitch():
    r = np.random.default_rng(591)
    tt = secs(.42)
    gate = (np.floor(tt * 90) % 3 != 0) * (r.random(len(tt)) > .2)  # zerhackt wie ein Bildaussetzer
    crackle = bandpass(r.normal(size=len(tt)), 1200, 9000) * np.repeat(r.random(len(tt) // 400 + 1) > .45, 400)[:len(tt)]
    tone = np.sign(np.sin(TWO_PI * 1760 * tt)) * .12 * env(tt, 9)
    return stereo((crackle * .5 + tone) * gate * fade(len(tt), .002, .12))


def dream():
    r = np.random.default_rng(592)
    tt = secs(2.4)
    swell = np.exp(-((tt - 1.0) / .6) ** 2)
    low = (np.sin(TWO_PI * 55 * tt) + .5 * np.sin(TWO_PI * 82.4 * tt + np.sin(TWO_PI * .7 * tt))) * swell
    air = bandpass(r.normal(size=len(tt)), 300, 2400) * swell * .35
    bell = np.sin(TWO_PI * 659 * tt) * env(tt, 2.2, .35) * .18
    return stereo((low * .6 + air + bell) * fade(len(tt), .05, .8), .45)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    found = lines()
    if not found:
        sys.exit("Keine Zeilen line.morpheus.death_* in src/text/de.ts")
    for key, sentence in sorted(found.items()):
        write("morpheus_death_" + key[-1], speak(sys.argv[1], sentence), .7, 96)
    write("implant_glitch", glitch(), .5, 80)
    write("implant_dream", dream(), .6, 80)


if __name__ == "__main__":
    main()

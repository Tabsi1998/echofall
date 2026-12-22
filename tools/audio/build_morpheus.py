#!/usr/bin/env python3
"""MORPHEUS-Stimme (#42): Piper-TTS (Stimme „Thorsten“, CC0) mit Nachbearbeitung, drei Fassungen zur Auswahl.

Aufruf: python tools/audio/build_morpheus.py <stimmmodell.onnx> [--fassung a|b|c]
Braucht numpy, ffmpeg und piper (pip install piper-tts) im PATH. Das Modell de_DE-thorsten-high
kommt aus rhasspy/piper-voices (Datensatz Thorsten-Voice, CC0) und liegt nicht im Repo.

Die Sätze stehen unter line.morpheus.* in src/text/de.ts (ein Ort für Untertitel und Aufnahme).
Langsam und flach gesprochen (length-scale 1.12, wenig Rauschen), dann je Fassung:
  a  Durchsage   leicht gedoppelt (zweite Stimme minimal verstimmt und versetzt), Lautsprecher-Band,
                 seltene kurze Aussetzer, Bahnhofshall
  b  Kalt        enger gedoppelt, leichte Ringmodulation (metallisch), gröbere Abtastung, häufigere Störungen
  c  Viele Lautsprecher  wie a, dazu vier Lautsprecher in 0–47 m Abstand nacheinander, links und rechts verteilt

Schreibt nach docs/hoerproben: morpheus_a.ogg, morpheus_b.ogg, morpheus_c.ogg (zwei Durchsagen je Fassung)
und nach public/assets/audio: morpheus_<satz>.ogg in der gewählten Fassung (Vorgabe a), ohne Lautsprecher-
Verteilung – die verteilt das Spiel selbst auf die Bahnhofslautsprecher bzw. spielt sie an der Maschine.
"""
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import build_menu  # noqa: E402
from build_menu import SR, TWO_PI, bandpass, fade, stereo, write  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def lines():
    text = (ROOT / "src" / "text" / "de.ts").read_text(encoding="utf8")
    return dict(re.findall(r'"line\.morpheus\.(\w+)": "([^"]+)"', text))


def speak(model, text):
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "v.wav"
        subprocess.run(["piper", "-m", model, "-f", str(out), "--length-scale", "1.12", "--noise-scale", ".35",
                        "--noise-w-scale", ".3", "--sentence-silence", ".45"], input=text.encode("utf8"), check=True,
                       capture_output=True)
        with wave.open(str(out)) as w:
            rate, raw = w.getframerate(), w.readframes(w.getnframes())
    x = np.frombuffer(raw, "<i2").astype(float) / 32768
    # auf 44,1 kHz bringen (lineare Interpolation reicht für Sprache im Lautsprecherband)
    n = int(len(x) * SR / rate)
    return np.interp(np.arange(n) * rate / SR, np.arange(len(x)), x)


def shift(x, ratio):
    """Minimal verstimmte Kopie gleicher Länge (Tonhöhe und Tempo um ratio, am Ende aufgefüllt)."""
    idx = np.arange(len(x)) * ratio
    return np.interp(idx, np.arange(len(x)), x, right=0)


def delay(x, s):
    n = int(s * SR)
    return np.concatenate([np.zeros(n), x])[:len(x)]


def glitches(x, rng, every):
    """Kurze Störungen: ein Stück wiederholt sich (Stottern) oder fällt kurz aus."""
    y = x.copy()
    t = rng.uniform(.6, every)
    while t < len(x) / SR - .3:
        i, n = int(t * SR), int(rng.uniform(.025, .06) * SR)
        if rng.random() < .5:
            y[i:i + 3 * n] = np.tile(x[i:i + n], 3)[:len(y[i:i + 3 * n])]
        else:
            y[i:i + n] *= .08
        t += rng.uniform(every * .6, every * 1.4)
    return y


def hall(x, taps):
    out = x.copy()
    for d, g in taps:
        out += delay(bandpass(x, 300, 2500), d) * g
    return out


def speaker(x, low=380, high=4200, drive=1.8):
    """Lautsprecher: schmales Band, etwas Sättigung."""
    return np.tanh(bandpass(x, low, high) * drive) / np.tanh(drive)


STATION = [(.09, .32), (.17, .22), (.29, .15), (.46, .1), (.71, .06)]


def core(x, kind, seed=1):
    rng = np.random.default_rng(seed)
    x = np.concatenate([x, np.zeros(int(1.0 * SR))])  # Platz für den Hall
    if kind == "b":
        doubled = x + .55 * delay(shift(x, .9965), .007)
        tt = np.arange(len(x)) / SR
        metal = doubled * (.78 + .22 * np.sin(TWO_PI * 47 * tt))
        crushed = np.round(metal * 48) / 48
        return hall(speaker(glitches(crushed, rng, 2.2), 450, 3600, 2.4), STATION[:3])
    doubled = x + .42 * delay(shift(x, .9975), .018)
    return hall(speaker(glitches(doubled, rng, 3.6)), STATION)


def spread(mono):
    """Fassung c: vier Bahnhofslautsprecher, je weiter, desto später, leiser und dumpfer."""
    out = np.zeros((len(mono) + int(.3 * SR), 2))
    for d, pan, low, high, g in ((0, .45, 380, 4200, 1), (14, .15, 350, 3600, .55), (29, .85, 320, 3000, .38), (47, .3, 300, 2400, .25)):
        x = bandpass(mono, low, high) * g
        i = int(d / 343 * SR)
        out[i:i + len(x)] += stereo(x, pan)[:len(out) - i]
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit(__doc__)
    pick = sys.argv[sys.argv.index("--fassung") + 1] if "--fassung" in sys.argv else "a"
    model, said = args[0], lines()
    raw = {k: speak(model, v) for k, v in said.items()}
    pause = np.zeros((int(1.2 * SR), 2))
    docs = ROOT / "docs" / "hoerproben"
    docs.mkdir(exist_ok=True)
    keep = build_menu.OUT
    for kind in "abc":
        parts = []
        for k in ("station", "station2"):
            c = core(raw[k], "b" if kind == "b" else "a", seed=len(k))
            parts += [spread(c) if kind == "c" else stereo(c), pause]
        build_menu.OUT = docs
        write(f"morpheus_{kind}", np.concatenate(parts), .7, 96)
    build_menu.OUT = keep
    for k, x in raw.items():
        c = core(x, "b" if pick == "b" else "a", seed=len(k))
        write(f"morpheus_{k}", stereo(c * fade(len(c), .005, .3)), .7, 80)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Eigene Schritte, Tropfen an der Dachkante und Singen der Oberleitung für Grayford.

Aufruf: python tools/audio/build_steps.py C:/Programmieren/echofall-tools/audio-src/oga-different-steps/raw
Schritte: „Different steps on wood, stone, leaves, gravel and mud“ von TinyWorlds (CC0, opengameart.org), je Untergrund
drei Varianten in leicht anderer Tonhöhe. Tropfen und Oberleitung entstehen rechnerisch (numpy). Braucht ffmpeg im PATH.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import OUT, SR, TWO_PI, bandpass, fade, rng, secs, stereo, write  # noqa: E402

# name: (Datei, Tonhöhe, Lautstärke dB, Filter). Stein = Bahnsteig, Schotter = Gleisfeld, Holz = Innenräume.
STEPS = {
    "step_stone_1": ("stone01", .92, -3, "highpass=f=70"), "step_stone_2": ("stone01", 1.0, -3, "highpass=f=70"), "step_stone_3": ("stone01", 1.09, -3, "highpass=f=70"),
    "step_gravel_1": ("gravel", .9, 2, "highpass=f=90"), "step_gravel_2": ("gravel", 1.0, 2, "highpass=f=90"), "step_gravel_3": ("gravel", 1.12, 2, "highpass=f=90"),
    "step_wood_1": ("wood01", 1.0, 6, "highpass=f=60"), "step_wood_2": ("wood02", 1.0, 10, "highpass=f=60"), "step_wood_3": ("wood03", .95, -1, "highpass=f=60"),
}


def steps(src: Path):
    for name, (file, pitch, db, extra) in STEPS.items():
        # asetrate ändert Tonhöhe und Tempo zusammen, wie ein schwererer oder leichterer Tritt
        chain = f"aresample=44100,asetrate={int(44100 * pitch)},aresample=44100,{extra},volume={db}dB,afade=t=in:d=0.003,areverse,afade=t=in:d=0.04,areverse"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src / f"{file}.ogg"), "-af", chain, "-ac", "1", "-c:a", "libvorbis", "-b:a", "64k", str(OUT / f"{name}.ogg")], check=True)
        print(name + ".ogg")


def drips():
    """Tropfen in eine Pfütze: kurzer aufsteigender Ton (Luftblase) plus feiner Spritzer."""
    for i, (f0, f1, dur) in enumerate(((700, 1500, .09), (900, 2100, .07), (560, 1200, .12), (1100, 2400, .06)), 1):
        tt = secs(.3)
        f = f0 + (f1 - f0) * np.minimum(1, tt / dur)
        plink = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-tt * 38) * (tt < dur * 1.6)
        splash = bandpass(rng.normal(size=len(tt)), 2500, 9000) * np.exp(-tt * 55) * .5
        write(f"drip_{i}", stereo((plink + splash) * fade(len(tt), .002, .1)), .35, 64)


def wire():
    """Oberleitung im Wind: tiefes Brummen und ein hohes, schwankendes Singen. 16 s, nahtlos (alle Schwingungen gehen auf)."""
    dur = 16
    tt = secs(dur)
    hum = sum(np.sin(TWO_PI * f * tt + rng.uniform(0, TWO_PI)) * a for f, a in ((50, .5), (100, .9), (150, .35), (250, .2)))
    sway = .5 + .5 * np.sin(TWO_PI * tt / 8) * np.sin(TWO_PI * tt / 16 * 3)
    sing = sum(np.sin(TWO_PI * (f + 6 * np.sin(TWO_PI * tt / 4 + p)) * tt) for f, p in ((1840, 0), (2475, 2), (3110, 4))) * (.25 + .75 * sway ** 2)
    # Rauschen im Kreis filtern, damit auch das Zischen nahtlos ist
    hiss = bandpass(rng.normal(size=len(tt)), 1500, 4200) * .6 * (.4 + .6 * sway)
    write("amb_wire", np.stack([hum * .5 + sing * .12 + hiss * .05, hum * .5 + np.roll(sing, 900) * .12 + np.roll(hiss, 1700) * .05], axis=1), .3, 80)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    steps(Path(sys.argv[1]))
    drips()
    wire()

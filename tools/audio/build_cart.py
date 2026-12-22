#!/usr/bin/env python3
"""Klänge der Draisine (#51), rein rechnerisch (numpy, keine fremden Aufnahmen).

Aufruf: python tools/audio/build_cart.py      Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  cart_roll.ogg    2 s nahtlose Schleife: Räder auf der Schiene, Schienenstöße im Takt, leises Singen; Lautstärke folgt dem Tempo
  cart_pump.ogg    Pumphebel kippt: Lager knarzt, Gestänge schlägt an (einmal je Halbhub)
  cart_bump.ogg    Draisine stößt an (Prellbock oder Maschine): dumpfer Schlag mit Klirren
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, rng, secs, stereo, write  # noqa: E402
from build_interact import clack, mix  # noqa: E402


def roll():
    tt = secs(2.0)
    n = len(tt)
    # Grundrauschen der Räder, leicht moduliert (Unrundheit, 2 Umdrehungen je Schleife, damit die Naht nicht hörbar ist)
    wheel = bandpass(rng.normal(size=n), 120, 1400) * (.75 + .25 * np.sin(TWO_PI * 2 * tt / 2.0))
    sing = (np.sin(TWO_PI * 1870 * tt) * .5 + np.sin(TWO_PI * 2630 * tt) * .3) * (.5 + .5 * np.sin(TWO_PI * tt / 2.0) ** 2) * .05
    out = wheel + sing
    # Schienenstöße: zwei Achsen, zweimal je Schleife (ta-tamm ... ta-tamm)
    for at in (.1, .28, 1.1, 1.28):
        k = clack(.16, 140, 1800, 32) * 1.4
        i = int(at * SR)
        out[i:i + len(k)] += k[:n - i]
    # Naht glätten: Anfang und Ende überblenden
    x = int(.05 * SR)
    out[:x] = out[:x] * np.linspace(0, 1, x) + out[-x:] * np.linspace(1, 0, x)
    write("cart_roll", stereo(out[:n - x]), .35, 64)


def pump():
    creak = bandpass(rng.normal(size=len(secs(.22))), 500, 2400) * np.sin(np.linspace(0, np.pi, len(secs(.22)))) ** 2 * .35
    buf = mix(.4, [(0, creak), (.15, clack(.12, 300, 3200, 45))])
    write("cart_pump", stereo(buf * fade(len(buf), .002, .08)), .45, 64)


def bump():
    tt = secs(.7)
    thud = np.sin(TWO_PI * np.cumsum(60 + 50 * np.exp(-tt * 18)) / SR) * np.exp(-tt * 9)
    buf = mix(.7, [(0, thud), (0, bandpass(rng.normal(size=len(tt)), 80, 900) * np.exp(-tt * 14) * .6), (.03, clack(.3, 900, 6000, 18) * .5)])
    write("cart_bump", stereo(buf * fade(len(buf), .001, .2)), .6, 80)


if __name__ == "__main__":
    roll()
    pump()
    bump()

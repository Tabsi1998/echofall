#!/usr/bin/env python3
"""Fehlende Schichten für Spieler- und Waffenklang (#19, #26), rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_layers.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio (die übrigen Dateien bleiben unberührt):
  step_metal_1..3.ogg       Schritt auf Stahl (Schiene, Platte im Depot): heller Anschlag, kurzes Nachklingen
  step_water_1..3.ogg       Schritt in eine Pfütze: Platschen, Tropfen fallen nach
  gun_mech_1..2.ogg         Mechanik der eigenen Pistole aus der Nähe: Verschluss zurück, Hülse raus, Feder, Verschluss vor
  gun_suppressed_1..2.ogg   Schuss mit Dämpfer: dumpfer Stoß ohne Knall, die Mechanik ist deutlicher zu hören
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env, sweep  # noqa: E402
from build_gun import click  # noqa: E402


def step_metal(seed):
    r = np.random.default_rng(seed)
    tt = secs(.55)
    # Stahl klingt unharmonisch nach; Absatz zuerst, Ballen kurz danach
    modes = [f * (1 + .03 * r.normal()) for f in (740, 1310, 2080, 3170)]
    ring = sum(np.sin(TWO_PI * f * tt + r.uniform(0, TWO_PI)) / (i + 1) for i, f in enumerate(modes)) * env(tt, 16)
    heel = bandpass(r.normal(size=len(tt)), 300, 5000) * env(tt, 70) * 1.2
    ball = bandpass(r.normal(size=len(tt)), 900, 7000) * env(tt, 90, .07) * .6
    grit = bandpass(r.normal(size=len(tt)), 2500, 9000) * np.exp(-((tt - .1) / .04) ** 2) * .25
    return stereo((ring * .35 + heel + ball + grit) * fade(len(tt), .001, .2))


def step_water(seed):
    r = np.random.default_rng(seed)
    tt = secs(.7)
    splash = bandpass(r.normal(size=len(tt)), 350, 6500) * env(tt, 13, .005) * np.clip(tt / .01, 0, 1)
    slap = bandpass(r.normal(size=len(tt)), 150, 1200) * env(tt, 35) * .8
    drops = np.zeros(len(tt))
    for _ in range(9):
        at = r.uniform(.04, .45)
        f0 = r.uniform(700, 1500)
        u = np.maximum(0, tt - at)
        drops += np.sin(TWO_PI * (f0 * u + f0 * 1.6 * u * u / .04)) * env(tt, 70, at) * r.uniform(.15, .35)  # Blase: steigender Ton
    return stereo((splash * .8 + slap + drops) * fade(len(tt), .002, .25))


def mech(seed):
    r = np.random.default_rng(seed)
    tt = secs(.32)
    sig = click(r, tt, .0, (2300, 3400, 5100), 110, .8)          # Verschluss schlägt hinten an
    sig += click(r, tt, .024, (4200, 6100), 160, .35, .7)        # Hülse fliegt aus dem Fenster
    sig += bandpass(r.normal(size=len(tt)), 3000, 9000) * np.exp(-((tt - .045) / .012) ** 2) * .3 * (.7 + .3 * r.random())  # Feder
    sig += click(r, tt, .058, (1800, 2700, 3900), 85, .75)       # Verschluss vor, verriegelt
    sig += sweep(tt, 260, 140, 40) * env(tt, 50, .058) * .25     # Griffstück trägt den Stoß in die Hand
    return stereo(sig * fade(len(tt), .0005, .08))


def suppressed(seed, pitch):
    r = np.random.default_rng(seed)
    tt = secs(.6)
    n = lambda: r.normal(size=len(tt))  # noqa: E731
    puff = bandpass(n(), 180 * pitch, 2200 * pitch) * env(tt, 48) * 1.1
    thump = sweep(tt, 150 * pitch, 60 * pitch, 32) * env(tt, 22) * .9
    hiss = bandpass(n(), 2500, 8000) * env(tt, 70, .002) * .2   # Gas aus den Kammern des Dämpfers
    action = click(r, tt, .02, (2300, 3400, 5100), 110, .5) + click(r, tt, .062, (1800, 2700, 3900), 85, .45)
    sig = np.tanh((puff + thump + hiss + action) * 1.4)
    return stereo(sig * fade(len(tt), .0006, .15))


if __name__ == "__main__":
    for i, seed in enumerate((271, 272, 273), 1):
        write(f"step_metal_{i}", step_metal(seed), .5, 96)
    for i, seed in enumerate((274, 275, 276), 1):
        write(f"step_water_{i}", step_water(seed), .5, 96)
    for i, seed in enumerate((197, 198), 1):
        write(f"gun_mech_{i}", mech(seed), .4, 96)
    for i, (seed, pitch) in enumerate(((199, 1.0), (200, .93)), 1):
        write(f"gun_suppressed_{i}", suppressed(seed, pitch), .6, 96)

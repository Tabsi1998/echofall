#!/usr/bin/env python3
"""Klänge des ECHO-Scans (#25), rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_echo.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  echo_scan.ogg   Scan auslösen: kurzer Anschlag, aufsteigender Suchton, Welle läuft weg
  echo_ping.ogg   Scan hat eine Maschine gefunden: zwei helle Rückmeldetöne mit Nachklang
  echo_mode.ogg   Modus am Gerät umschalten: leiser Rastklick mit Ton
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env, sweep  # noqa: E402


def scan():
    r = np.random.default_rng(251)
    tt = secs(1.5)
    click = bandpass(r.normal(size=len(tt)), 1800, 9000) * env(tt, 160) * .5
    rise = sweep(tt, 320, 1900, 3.2) * np.exp(-((tt - .28) / .3) ** 2) * .55
    shimmer = np.sin(TWO_PI * 2637 * tt) * np.sin(TWO_PI * 11 * tt) ** 2 * env(tt, 3.5, .15) * .18
    wash = bandpass(r.normal(size=len(tt)), 500, 4200) * np.exp(-((tt - .55) / .42) ** 2) * .32
    sub = np.sin(TWO_PI * 62 * tt) * env(tt, 7) * .4
    return stereo((click + rise + shimmer + wash + sub) * fade(len(tt), .003, .4))


def ping():
    tt = secs(1.1)
    tone = lambda f, at, rate: (np.sin(TWO_PI * f * (tt - at)) + .35 * np.sin(TWO_PI * f * 2.01 * (tt - at))) * env(tt, rate, at)  # noqa: E731
    return stereo((tone(1568, 0, 9) * .6 + tone(2093, .13, 6) * .5) * fade(len(tt), .002, .3))


def mode():
    r = np.random.default_rng(252)
    tt = secs(.22)
    tick = bandpass(r.normal(size=len(tt)), 2500, 9500) * env(tt, 220) * .7
    tone = np.sin(TWO_PI * 1245 * tt) * env(tt, 38, .012) * .45
    return stereo((tick + tone) * fade(len(tt), .001, .05))


if __name__ == "__main__":
    write("echo_scan", scan(), .5, 96)
    write("echo_ping", ping(), .4, 96)
    write("echo_mode", mode(), .3, 80)

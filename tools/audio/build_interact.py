#!/usr/bin/env python3
"""Klänge der Live-Interaktionen (Halten, Zelle, Schaltwarte, Mast, Fundstück), rein rechnerisch (numpy).

Aufruf: python tools/audio/build_interact.py      Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  int_hold.ogg      2 s Schleife: ECHO-Gerät koppelt an (Brummen, leises Zirpen), läuft solange E gehalten wird
  int_latch.ogg     Energiezelle rastet aus: Riegel, Druckausgleich, kurzer Anlauf
  int_switch.ogg    Schaltwarte: drei Hebel, danach Relais und Netzbrummen
  int_transmit.ogg  Funkmast sendet: aufsteigender Träger mit Morse-Pulsen
  int_pickup.ogg    Fundstück eingesteckt: Papier/Stoff und ein leiser Ton
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, rng, secs, stereo, write  # noqa: E402


def clack(dur=.09, low=900, high=5200, decay=70):
    """Metallischer Anschlag: gefiltertes Rauschen mit schnellem Abklingen und einer Resonanz."""
    tt = secs(dur)
    hit = bandpass(rng.normal(size=len(tt)), low, high) * np.exp(-tt * decay)
    ring = np.sin(TWO_PI * rng.uniform(1300, 2100) * tt) * np.exp(-tt * 45) * .35
    return (hit + ring) * fade(len(tt), .0008, .02)


def mix(total, parts):
    buf = np.zeros(int(total * SR))
    for at, sig in parts:
        i = int(at * SR)
        n = min(len(sig), len(buf) - i)
        buf[i:i + n] += sig[:n]
    return buf


def hold():
    """Schleife: alle Frequenzen gehen in 2 s ganzzahlig auf, daher nahtlos."""
    dur = 2
    tt = secs(dur)
    hum = sum(np.sin(TWO_PI * f * tt) * a for f, a in ((110, .5), (220, .35), (330, .12)))
    chirp = np.sin(TWO_PI * 1760 * tt + 3 * np.sin(TWO_PI * 6 * tt)) * (.5 + .5 * np.sin(TWO_PI * 4 * tt)) ** 4 * .18
    hiss = np.roll(bandpass(rng.normal(size=len(tt)), 2000, 7000), 0) * .04
    mono = hum * (.8 + .2 * np.sin(TWO_PI * 2 * tt)) + chirp + hiss
    write("int_hold", stereo(mono), .25, 64)


def latch():
    total = 1.1
    tt = secs(.6)
    hiss = bandpass(rng.normal(size=len(tt)), 1800, 9000) * np.exp(-tt * 7) * .45
    spin = np.sin(TWO_PI * np.cumsum(180 + 520 * np.minimum(1, tt / .5)) / SR) * np.exp(-tt * 3) * .25
    thud = np.sin(TWO_PI * np.cumsum(90 * np.exp(-secs(.25) * 8) + 50) / SR) * np.exp(-secs(.25) * 16) * .8
    buf = mix(total, [(0, clack(.08, 600, 4000, 60)), (.07, thud), (.16, clack(.06, 1200, 6000, 90) * .7), (.22, hiss), (.3, spin)])
    write("int_latch", stereo(buf * fade(len(buf), .001, .2)), .5, 80)


def switch():
    total = 1.9
    tt = secs(1.2)
    relay = sum(clack(.03, 2500, 8000, 160) * .5 for _ in range(1))
    hum = sum(np.sin(TWO_PI * f * tt) * a for f, a in ((50, .6), (100, .8), (150, .3))) * np.minimum(1, tt / .15) * np.exp(-tt * 2.2) * .35
    buf = mix(total, [(0, clack()), (.22, clack() * .9), (.44, clack(.12, 500, 3500, 40) * 1.2), (.62, relay), (.66, relay), (.7, hum)])
    write("int_switch", stereo(buf * fade(len(buf), .001, .25)), .55, 80)


def transmit():
    total = 2.2
    tt = secs(total)
    f = 420 + 380 * np.minimum(1, tt / 1.2)
    carrier = np.sin(TWO_PI * np.cumsum(f) / SR) * np.minimum(1, tt / .4) * .35
    # Morse-Pulse „E C H O“ als Tastung eines hohen Tons
    key = np.zeros_like(tt)
    for a, b in ((1.15, 1.22), (1.3, 1.5), (1.55, 1.62), (1.7, 1.9), (1.96, 2.03)):
        key[(tt >= a) & (tt < b)] = 1
    beep = np.sin(TWO_PI * 1240 * tt) * np.convolve(key, np.ones(220) / 220, "same") * .5
    static = bandpass(rng.normal(size=len(tt)), 600, 3400) * .06
    write("int_transmit", stereo((carrier + beep + static) * fade(len(tt), .01, .3)), .5, 80)


def pickup():
    tt = secs(.7)
    rustle = bandpass(rng.normal(size=len(tt)), 900, 6000) * (np.exp(-((tt - .12) / .07) ** 2) + .6 * np.exp(-((tt - .3) / .05) ** 2)) * .5
    tone = (np.sin(TWO_PI * 880 * tt) + .5 * np.sin(TWO_PI * 1320 * tt)) * np.exp(-np.maximum(0, tt - .25) * 7) * (tt > .25) * .18
    write("int_pickup", stereo((rustle + tone) * fade(len(tt), .005, .15)), .4, 64)


if __name__ == "__main__":
    hold()
    latch()
    switch()
    transmit()
    pickup()

#!/usr/bin/env python3
"""Späher-Drohne (#47) und Steinwurf, Gebietsalarm (#46). Rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_drone.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  drone_hum.ogg      Vier Rotoren mit leicht verschiedener Drehzahl (Schwebung) und Luftrauschen, 3 s, nahtlose Schleife
  drone_report.ogg   Meldung an den Wächter: schnelles, helles Doppelzwitschern mit Funkknacken
  drone_down.ogg     Absturz: Rotoren laufen jaulend aus, Aufschlag aus Blech
  ai_toss.ogg        Wurf: kurzes Wischen der Hand
  ai_stone.ogg       Stein schlägt auf und kullert über Schotter
  ai_alarm.ogg       Gebiet im Alarm: fernes, tiefes Zweiton-Horn von MORPHEUS
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env, sweep  # noqa: E402


def hum():
    """Schleife über genau 3 s: alle Frequenzen sind Vielfache von 1/3 Hz, dadurch passt das Ende an den Anfang."""
    d = 3.0
    tt = secs(d)
    sig = np.zeros_like(tt)
    for k, f in enumerate((112, 115 + 1 / 3, 118 + 2 / 3, 121)):  # vier Rotoren, Blattfrequenz
        for h, a in ((1, 1), (2, .45), (3, .22), (5, .08)):
            sig += a * np.sin(TWO_PI * f * h * tt + k * 1.3) / (k + 1.5)
    r = np.random.default_rng(470)
    air = bandpass(r.normal(0, 1, len(tt)), 300, 4200)
    air *= 1 + .35 * np.sin(TWO_PI * (112 / 2) * tt)  # Luft pulst mit den Blättern
    sig = sig / np.max(np.abs(sig)) + .25 * air / np.max(np.abs(air))
    return stereo(sig, .5)


def report():
    tt = secs(.9)
    sig = np.zeros_like(tt)
    for start in (0, .16, .42, .58):
        seg = tt - start
        f = 1900 + 1400 * np.clip(seg / .09, 0, 1)
        sig += np.sin(TWO_PI * np.cumsum(f) / SR) * env(tt, 26, start) * (tt >= start)
    r = np.random.default_rng(471)
    sig += .25 * bandpass(r.normal(0, 1, len(tt)), 1500, 6000) * env(tt, 40)  # Funkknacken
    return stereo(sig * fade(len(tt), .004, .1), .5)


def down():
    tt = secs(2.4)
    whine = sweep(tt, 480, 60, 1.6) * np.exp(-tt * 1.1)
    r = np.random.default_rng(472)
    crash = bandpass(r.normal(0, 1, len(tt)), 200, 5000) * env(tt, 9, 1.35)
    ring = np.sin(TWO_PI * 830 * tt) * env(tt, 6, 1.35) * .3
    return stereo((whine + 1.2 * crash + ring) * fade(len(tt), .01, .3), .5)


def toss():
    tt = secs(.3)
    r = np.random.default_rng(473)
    return stereo(bandpass(r.normal(0, 1, len(tt)), 600, 3500) * np.sin(np.pi * tt / .3) ** 2, .5)


def stone():
    tt = secs(1.0)
    r = np.random.default_rng(474)
    sig = np.zeros_like(tt)
    for start, a in ((0, 1), (.13, .55), (.24, .4), (.31, .3), (.42, .2), (.5, .12)):
        click = bandpass(r.normal(0, 1, len(tt)), 900, 7000) * env(tt, 70, start)
        sig += a * (click + .6 * np.sin(TWO_PI * (1300 + 900 * r.random()) * tt) * env(tt, 90, start))
    return stereo(sig * fade(len(tt), .002, .2), .5)


def alarm():
    tt = secs(2.6)
    sig = np.zeros_like(tt)
    for start, f in ((0, 196), (.65, 147), (1.3, 196)):
        seg = (tt >= start) & (tt < start + .6)
        part = (np.sin(TWO_PI * f * tt) + .5 * np.sin(TWO_PI * f * 2.01 * tt) + .2 * np.sin(TWO_PI * f * 3 * tt))
        sig += part * seg * fade(len(tt), .001, .001) * np.clip((tt - start) / .05, 0, 1) * np.clip((start + .6 - tt) / .08, 0, 1)
    sig = bandpass(sig, 90, 2500) * np.exp(-tt * .35)
    return stereo(sig * fade(len(tt), .01, .6), .5)


if __name__ == "__main__":
    write("drone_hum", hum(), .3, 96)
    write("drone_report", report(), .45, 96)
    write("drone_down", down(), .55, 96)
    write("ai_toss", toss(), .2, 80)
    write("ai_stone", stone(), .45, 96)
    write("ai_alarm", alarm(), .4, 96)

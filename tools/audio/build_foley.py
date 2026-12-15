#!/usr/bin/env python3
"""Spieler-Geräusche (#26), Schuss-Nachhall und Hülsen (#19), Zustandsklänge des Wächters (#15).
Rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_foley.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  player_breath.ogg        Atmen nach dem Rennen, 4 s, nahtlose Schleife (zwei Atemzüge)
  cloth_1..3.ogg           Kleidung raschelt: Ducken, Aufstehen, Lehnen, Loslaufen
  land_1..2.ogg            Landen nach Sprung oder Fall: dumpfer Aufsetzer mit Scharren
  gun_tail_open.ogg        Nachhall im Freien: Widerhall von den Bergen, kommt spät und rollt aus
  gun_tail_roof.ogg        Nachhall unter dem Bahnsteigdach: kurze, harte Flatterechos vom Blech
  gun_tail_inside.ogg      Nachhall im Raum: dicht, kurz, dumpf
  shell_1..3.ogg           Patronenhülse fällt auf den Boden: zwei, drei helle Aufschläge
  walker_hydraulic_1..2.ogg  Hydraulik entlastet nach dem Schritt: Zischen mit tiefem Knarren
  walker_hum.ogg           Scheinwerfer und Aggregat summen, 3 s, nahtlose Schleife
  bot_alert.ogg            Wächter hat ein Ziel: hartes, aufsteigendes Signalhorn
  bot_search.ogg           Wächter sucht: drei fragende, kurze Töne
  bot_calm.ogg             Wächter gibt auf, zurück auf Streife: zwei fallende, weiche Töne
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env, sweep  # noqa: E402


def breath():
    r = np.random.default_rng(261)
    tt = secs(4.0)
    out = np.zeros(len(tt))
    # je Atemzug: ein (heller, kürzer), aus (dunkler, länger); Hüllkurven enden bei null, damit die Schleife nahtlos ist
    for start in (0.0, 2.0):
        for at, dur, lo, hi, amp in ((start + .05, .75, 900, 5200, .8), (start + .95, .95, 400, 2600, 1.0)):
            u = np.clip((tt - at) / dur, 0, 1)
            e = np.sin(np.pi * u) ** 1.6
            out += bandpass(r.normal(size=len(tt)), lo, hi) * e * amp
    return stereo(out)


def cloth(seed):
    r = np.random.default_rng(seed)
    tt = secs(.34)
    n = lambda: r.normal(size=len(tt))  # noqa: E731
    a = bandpass(n(), 350, 2800) * np.exp(-((tt - .09) / .055) ** 2)
    b = bandpass(n(), 600, 4200) * np.exp(-((tt - .2) / .05) ** 2) * (.4 + .5 * r.random())
    return stereo((a + b) * fade(len(tt), .01, .08))


def land(seed):
    r = np.random.default_rng(seed)
    tt = secs(.5)
    thump = sweep(tt, 120, 48, 26) * env(tt, 17) * 1.2
    scuff = bandpass(r.normal(size=len(tt)), 300, 3200) * env(tt, 22, .02) * .55
    gear = bandpass(r.normal(size=len(tt)), 1500, 6000) * env(tt, 40, .06) * .2
    return stereo((thump + scuff + gear) * fade(len(tt), .002, .15))


def burst(r, tt, at, rate, lo, hi):
    return bandpass(r.normal(size=len(tt)), lo, hi) * env(tt, rate, at)


def tail_open():
    r = np.random.default_rng(191)
    tt = secs(3.2)
    # Berge: drei Rückwürfe, jeder später, leiser und dumpfer; dazwischen rollt es
    echoes = burst(r, tt, .34, 7, 150, 2600) * .9 + burst(r, tt, .82, 4.5, 120, 1700) * .6 + burst(r, tt, 1.45, 3, 90, 1100) * .4
    roll = bandpass(r.normal(size=len(tt)), 60, 500) * np.exp(-((tt - 1.1) / .9) ** 2) * .5
    return stereo((echoes + roll) * fade(len(tt), .01, .9))


def tail_roof():
    r = np.random.default_rng(192)
    tt = secs(.8)
    out = np.zeros(len(tt))
    # Flatterecho zwischen Blechdach und Pflaster: dichte Folge kurzer, heller Schläge
    for i in range(9):
        out += burst(r, tt, .03 + i * .047, 70, 900, 7000) * .75 ** i
    ring = np.sin(TWO_PI * 1180 * tt) * env(tt, 9, .03) * .12
    return stereo((out + ring) * fade(len(tt), .002, .2))


def tail_inside():
    r = np.random.default_rng(193)
    tt = secs(1.0)
    dense = bandpass(r.normal(size=len(tt)), 180, 2400) * env(tt, 6.5, .012)
    low = bandpass(r.normal(size=len(tt)), 70, 300) * env(tt, 5, .012) * .7
    return stereo((dense + low) * fade(len(tt), .004, .3))


def shell(seed):
    r = np.random.default_rng(seed)
    tt = secs(.75)
    out = np.zeros(len(tt))
    at, amp = 0.0, 1.0
    for gap in (.0, .16 + .05 * r.random(), .09 + .03 * r.random(), .05):
        at += gap
        f = 4300 + 1800 * r.random()
        ting = sum(np.sin(TWO_PI * f * k * (tt - at)) / k for k in (1, 1.47, 2.09)) * env(tt, 55, at)
        out += (ting * .5 + burst(r, tt, at, 160, 3000, 11000) * .5) * amp
        amp *= .55
    return stereo(out * fade(len(tt), .001, .1))


def hydraulic(seed):
    r = np.random.default_rng(seed)
    tt = secs(.75)
    hiss = bandpass(r.normal(size=len(tt)), 1800, 7500) * env(tt, 6.5, .02) * np.clip(tt / .03, 0, 1)
    groan = sweep(tt, 95 + 20 * r.random(), 55, 5) * env(tt, 5) * .5
    valve = burst(r, tt, .0, 120, 900, 4000) * .5
    return stereo((hiss * .8 + groan + valve) * fade(len(tt), .003, .25))


def hum():
    tt = secs(3.0)
    # nur Frequenzen mit ganzen Schwingungen in 3 s, dann schließt die Schleife ohne Knacks
    low = sum(np.sin(TWO_PI * f * tt + p) * a for f, a, p in ((100, 1, 0), (200, .5, 1.1), (300, .28, .4), (400, .12, 2.0)))
    whine = np.sin(TWO_PI * 2400 * tt) * (.5 + .5 * np.sin(TWO_PI * (2 / 3) * tt)) * .1
    beat = 1 + .12 * np.sin(TWO_PI * (4 / 3) * tt)
    return stereo((low + whine) * beat)


def tones(notes, rich, length):
    tt = secs(length)
    out = np.zeros(len(tt))
    for f0, f1, at, dur in notes:
        u = np.clip((tt - at) / dur, 0, 1)
        f = f0 + (f1 - f0) * u
        ph = TWO_PI * np.cumsum(f) / 44100
        wave = sum(np.sin(ph * k) / k ** rich for k in range(1, 9))
        gate = np.sin(np.pi * u) ** .5 * ((tt >= at) & (tt <= at + dur))
        out += wave * gate
    return stereo(out * fade(len(tt), .004, .08))


if __name__ == "__main__":
    write("player_breath", breath(), .22, 80)
    for i, seed in enumerate((262, 263, 264), 1):
        write(f"cloth_{i}", cloth(seed), .2, 80)
    for i, seed in enumerate((265, 266), 1):
        write(f"land_{i}", land(seed), .5, 96)
    write("gun_tail_open", tail_open(), .35, 96)
    write("gun_tail_roof", tail_roof(), .4, 96)
    write("gun_tail_inside", tail_inside(), .45, 96)
    for i, seed in enumerate((194, 195, 196), 1):
        write(f"shell_{i}", shell(seed), .25, 96)
    for i, seed in enumerate((151, 152), 1):
        write(f"walker_hydraulic_{i}", hydraulic(seed), .45, 96)
    write("walker_hum", hum(), .3, 96)
    write("bot_alert", tones(((180, 360, 0, .28), (360, 520, .3, .45)), .9, .85), .55, 96)
    write("bot_search", tones(((520, 610, 0, .12), (520, 610, .2, .12), (560, 760, .4, .2)), 1.6, .7), .4, 96)
    write("bot_calm", tones(((440, 400, 0, .25), (330, 290, .3, .4)), 2.2, .8), .32, 96)

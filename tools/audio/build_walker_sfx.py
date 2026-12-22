#!/usr/bin/env python3
"""Wächter-Klang (#15): Untergrund unter dem Fuß, Servos zur Gelenkbewegung, eigene Schleife je Zustand.
Rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_walker_sfx.py          Braucht numpy und ffmpeg (mit libvorbis) im PATH.
Schreibt nach public/assets/audio:
  walker_step_gravel_1..3   Schotter knirscht und rutscht unter der Kralle
  walker_step_stone_1..3    harter Aufschlag auf Beton/Pflaster mit kurzem Kratzen
  walker_step_rail_1..3     Kralle trifft den Schienenkopf: metallischer Schlag, der nachklingt
  walker_servo_loop         Servo-Winseln für die Gelenkbewegung, 2 s, nahtlose Schleife (Pegel/Tonhöhe im Spiel)
  walker_lock               Sicht: schnelles, hohes Zielticken, 1 s, nahtlos
  walker_strain             Jagd: Aggregat unter Last, tiefes Pochen mit Druckstößen, 1,5 s, nahtlos
  walker_seek               Suche: Abtastton wandert auf und ab, 3 s, nahtlos
  walker_frozen             Eingefroren: elektrisches Knistern über gesunkenem Brummen, 2 s, nahtlos
Schleifen: nur Frequenzen mit ganzen Schwingungen in der Länge, Rauschen per FFT gefiltert (kreisförmig) – so schließt jede Schleife ohne Knacks.
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import TWO_PI, SR, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env, sweep  # noqa: E402


def burst(r, tt, at, rate, lo, hi):
    return bandpass(r.normal(size=len(tt)), lo, hi) * env(tt, rate, at)


def gravel(seed):
    r = np.random.default_rng(seed)
    tt = secs(.6)
    out = np.zeros(len(tt))
    # viele kleine Steine: kurze Klicks, dicht am Anfang, dann ausrieselnd
    for _ in range(70):
        at = abs(r.normal(0, .09)) + .005
        out += burst(r, tt, at, 260 + 200 * r.random(), 1200, 7000) * (.3 + .7 * r.random()) * np.exp(-at * 6)
    slide = bandpass(r.normal(size=len(tt)), 400, 2600) * env(tt, 9, .02) * .6
    return stereo((out + slide) * fade(len(tt), .002, .15))


def stone(seed):
    r = np.random.default_rng(seed)
    tt = secs(.45)
    knock = sweep(tt, 260 + 40 * r.random(), 90, 30) * env(tt, 26) * .9
    crack = burst(r, tt, 0, 90, 1500, 9000) * .7
    scrape = bandpass(r.normal(size=len(tt)), 2500, 8000) * np.exp(-((tt - .09) / .04) ** 2) * .35
    return stereo((knock + crack + scrape) * fade(len(tt), .001, .12))


def rail(seed):
    r = np.random.default_rng(seed)
    tt = secs(1.4)
    f0 = 820 + 120 * r.random()
    # Schienenkopf: unharmonische Teiltöne (Stab), hohe klingen schneller ab
    ring = sum(np.sin(TWO_PI * f0 * k * tt + r.random() * 6) * env(tt, 3 + 4 * k) / k for k in (1, 2.76, 5.4, 8.93))
    clank = burst(r, tt, 0, 70, 1500, 10000) * 1.1
    thud = sweep(tt, 150, 60, 20) * env(tt, 18) * .6
    return stereo((ring * .45 + clank + thud) * fade(len(tt), .001, .3))


def loop_noise(r, n, lo, hi):
    return bandpass(r.normal(size=n), lo, hi)


def servo():
    r = np.random.default_rng(301)
    tt = secs(2.0)
    # Getriebe-Winseln: Grundton 1500 Hz mit Zahnflanken (Obertöne), Lauf leicht schwankend, darunter Motorrauschen
    wob = 1 + .25 * np.sin(TWO_PI * 1.5 * tt)
    whine = sum(np.sin(TWO_PI * f * tt) * a for f, a in ((1500, 1), (3000, .35), (4500, .15), (750, .4))) * wob
    gear = np.sin(TWO_PI * 60 * tt) * .2 * (1 + np.sign(np.sin(TWO_PI * 30 * tt)) * .3)
    hiss = loop_noise(r, len(tt), 2000, 6000) * .25
    return stereo((whine * .5 + gear + hiss) * .8)


def lock():
    tt = secs(1.0)
    # acht scharfe Ticks je Sekunde, jeder ein kurzer hoher Doppelton; dazwischen ein feiner Dauerton (Zielelektronik)
    out = np.zeros(len(tt))
    for i in range(8):
        at = i / 8
        e = env(tt, 90, at)
        out += (np.sin(TWO_PI * 2000 * tt) + .6 * np.sin(TWO_PI * 3000 * tt)) * e
    carrier = np.sin(TWO_PI * 1000 * tt) * .08
    return stereo(out * .6 + carrier)


def strain():
    r = np.random.default_rng(303)
    tt = secs(1.5)
    # Aggregat unter Last: tiefes Brummen, das zweimal je Sekunde pocht, dazu Druckstöße der Hydraulik
    pulse = (.5 + .5 * np.sin(TWO_PI * (4 / 3) * tt - np.pi / 2)) ** 2
    low = sum(np.sin(TWO_PI * f * tt + p) * a for f, a, p in ((54, 1, 0), (108, .6, .7), (162, .3, 1.9)))
    rough = np.sign(np.sin(TWO_PI * 54 * tt)) * .15
    push = loop_noise(r, len(tt), 300, 2400) * pulse * .5
    return stereo((low + rough) * (.35 + .65 * pulse) + push)


def seek():
    tt = secs(3.0)
    # Abtastton gleitet in 3 s einmal hoch und wieder runter (600–1100 Hz), kurz gepulst wie ein Radar
    f = 850 + 250 * np.sin(TWO_PI * tt / 3.0)
    ph = TWO_PI * np.cumsum(f) / SR
    ph *= (TWO_PI * round(ph[-1] / TWO_PI)) / ph[-1]  # ganze Schwingungen über die Schleife
    tone = np.sin(ph) + .3 * np.sin(2 * ph)
    gate = (.5 + .5 * np.sin(TWO_PI * 5 * tt)) ** 3
    return stereo(tone * gate * .7)


def frozen():
    r = np.random.default_rng(305)
    tt = secs(2.0)
    n = len(tt)
    # Knistern: zufällige kurze Entladungen, kreisförmig gesetzt (was über das Ende ragt, kommt vorne wieder)
    crackle = np.zeros(n)
    for _ in range(46):
        at, k = int(r.random() * n), int(.004 * SR + r.random() * .01 * SR)
        spark = r.normal(size=k) * np.exp(-np.arange(k) / (k / 4)) * (.3 + r.random())
        idx = (at + np.arange(k)) % n
        crackle[idx] += spark
    crackle = bandpass(crackle, 1500, 12000)
    sag = sum(np.sin(TWO_PI * f * tt) * a for f, a in ((50, 1), (100, .4), (150, .2))) * (.6 + .4 * np.sin(TWO_PI * 2 * tt))
    return stereo(crackle * .9 + sag * .35)


if __name__ == "__main__":
    for i, seed in enumerate((311, 312, 313), 1):
        write(f"walker_step_gravel_{i}", gravel(seed), .45, 96)
        write(f"walker_step_stone_{i}", stone(seed + 10), .5, 96)
        write(f"walker_step_rail_{i}", rail(seed + 20), .45, 96)
    write("walker_servo_loop", servo(), .22, 96)
    write("walker_lock", lock(), .3, 96)
    write("walker_strain", strain(), .4, 96)
    write("walker_seek", seek(), .3, 96)
    write("walker_frozen", frozen(), .35, 96)

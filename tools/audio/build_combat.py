#!/usr/bin/env python3
"""Kampfklänge des Wächters (#90), rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_combat.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  walker_shot_1..3.ogg     Schuss: Knall, Druck, Verschluss, Nachhall im Gleisfeld mit Echo vom Bahnhof
  walker_charge.ogg        Warnung vor der Salve: ansteigender Ton mit schneller werdendem Zielpiepen, 0,85 s
  bullet_impact_1..3.ogg   Einschlag in Wagen/Wand: heller Schlag, Blech, einmal mit Querschläger
  bullet_ground_1..2.ogg   Einschlag im Schotter: dumpfer Schlag, Steinchen
  bullet_pass_1..2.ogg     Vorbeiflug knapp am Kopf: Überschallknall und Zischen
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, rng, secs, stereo, write  # noqa: E402


def env(tt, rate, start=0.0):
    """Abklingkurve ab Sekunde `start`, davor still."""
    e = np.exp(-np.maximum(0, tt - start) * rate)
    e[tt < start] = 0
    return e


def sweep(tt, f0, f1, rate):
    """Sinus, dessen Frequenz von f0 exponentiell auf f1 fällt/steigt."""
    f = f1 + (f0 - f1) * np.exp(-tt * rate)
    return np.sin(TWO_PI * np.cumsum(f) / SR)


def shot(seed, pitch):
    r = np.random.default_rng(seed)
    tt = secs(1.1)
    n = lambda: r.normal(size=len(tt))  # noqa: E731
    crack = bandpass(n(), 900, 14000) * env(tt, 95) * 1.4
    body = bandpass(n(), 140 * pitch, 2600 * pitch) * env(tt, 26) * 1.1
    thump = sweep(tt, 150 * pitch, 48 * pitch, 22) * env(tt, 12) * 1.3
    # Verschluss: kurzer metallischer Klang 15 ms nach dem Knall
    bolt = sum(np.sin(TWO_PI * f * pitch * tt) for f in (1730, 2410, 3380)) * env(tt, 45, .015) * .12
    # Nachhall im Freien, dazu ein Echo vom Bahnhofsgebäude
    tail = bandpass(n(), 70, 900) * env(tt, 4.2, .02) * .35
    dry = crack + body + thump + bolt
    echo = np.zeros_like(dry)
    lag = int(.19 * SR)
    echo[lag:] = bandpass(dry, 120, 3000)[:-lag] * .22
    sig = np.tanh((dry + tail + echo) * 1.6)
    left, right = sig, np.roll(sig, int(.0006 * SR))  # leicht breit, Mitte bleibt vorn
    return np.stack([left, right], axis=1) * fade(len(tt), .0005, .25)[:, None]


def charge():
    dur = .85
    tt = secs(dur)
    u = tt / dur
    f = 420 * (1650 / 420) ** (u ** 1.6)
    ph = TWO_PI * np.cumsum(f) / SR
    tone = sum(np.sin(ph * h) / h for h in range(1, 7)) * (.25 + .75 * u ** 1.3)
    # Zielpiepen: Rechteck-Tremolo, das von 8 auf 30 Hz beschleunigt
    rate = 8 + 22 * u ** 2
    beep = (np.sin(TWO_PI * np.cumsum(rate) / SR) > -.2).astype(float) * .6 + .4
    servo = bandpass(rng.normal(size=len(tt)), 600, 3500) * (.08 + .2 * u)
    lock = sum(np.sin(TWO_PI * fr * tt) for fr in (2900, 4100)) * env(tt, 120, .8) * .5
    sig = tone * beep * .5 + servo + lock
    return stereo(sig * fade(len(tt), .01, .012))


def impact(seed, ricochet):
    r = np.random.default_rng(seed)
    tt = secs(.6 if ricochet else .35)
    hit = bandpass(r.normal(size=len(tt)), 1400, 9500) * env(tt, 70)
    thud = bandpass(r.normal(size=len(tt)), 90, 700) * env(tt, 32) * .9
    ring = sum(np.sin(TWO_PI * f * tt + r.uniform(0, TWO_PI)) * a for f, a in ((r.uniform(900, 1300), .3), (r.uniform(2100, 2600), .2), (r.uniform(3700, 4300), .12))) * env(tt, 22)
    sig = hit + thud + ring
    if ricochet:
        # Querschläger: fallender Pfeifton, nach 40 ms
        whine = sweep(np.maximum(0, tt - .04), 3600, 1700, 4) * env(tt, 6, .04) * .45
        sig = sig + whine
    return stereo(sig * fade(len(tt), .0005, .08), r.uniform(.4, .6))


def ground(seed):
    r = np.random.default_rng(seed)
    tt = secs(.45)
    sig = bandpass(r.normal(size=len(tt)), 250, 5000) * env(tt, 34)
    sig += bandpass(r.normal(size=len(tt)), 60, 400) * env(tt, 22) * .8
    # Steinchen fallen zurück: einzelne kurze Klicks
    for _ in range(7):
        at = r.uniform(.04, .3)
        sig += bandpass(r.normal(size=len(tt)), 2000, 8000) * env(tt, 400, at) * r.uniform(.15, .4)
    return stereo(sig * fade(len(tt), .0005, .1), r.uniform(.4, .6))


def passby(seed, direction):
    r = np.random.default_rng(seed)
    tt = secs(.32)
    crack = bandpass(r.normal(size=len(tt)), 1500, 15000) * env(tt, 260) * 1.6
    # Zischen: Bandpass, dessen Mitte beim Vorbeiflug fällt (Doppler), Hüllkurve mit Spitze nach 40 ms
    hiss = np.zeros(len(tt))
    for k, (lo, hi) in enumerate(((3000, 6500), (1800, 4200), (900, 2600))):
        part = bandpass(r.normal(size=len(tt)), lo, hi)
        w = np.exp(-((tt - .03 - k * .05) / .05) ** 2)
        hiss += part * w
    sig = crack + hiss * .8
    pan = np.clip(.5 + direction * (tt / .32 - .4), .05, .95)
    out = np.stack([sig * np.cos(pan * np.pi / 2), sig * np.sin(pan * np.pi / 2)], axis=1)
    return out * fade(len(tt), .0005, .08)[:, None]


if __name__ == "__main__":
    for i, (seed, pitch) in enumerate(((11, 1.0), (12, .93), (13, 1.07)), 1):
        write(f"walker_shot_{i}", shot(seed, pitch), .9, 112)
    write("walker_charge", charge(), .45, 96)
    for i, (seed, ric) in enumerate(((21, False), (22, True), (23, False)), 1):
        write(f"bullet_impact_{i}", impact(seed, ric), .55, 80)
    for i, seed in enumerate((31, 32), 1):
        write(f"bullet_ground_{i}", ground(seed), .45, 80)
    for i, (seed, d) in enumerate(((41, 1), (42, -1)), 1):
        write(f"bullet_pass_{i}", passby(seed, d), .6, 96)

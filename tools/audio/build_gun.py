#!/usr/bin/env python3
"""Klänge der Pistole (#17) und der Treffer am Wächter (#18), rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_gun.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  gun_shot_1..3.ogg   Pistolenschuss aus der eigenen Hand: harter Knall, Druck, Verschluss, kurzer Hall
  gun_empty.ogg       Abzug auf leeres Magazin: trockenes Klicken
  gun_reload.ogg      Nachladen, 1,6 s: Magazin raus, neues rein, Verschluss schnappt vor
  gun_draw.ogg        Waffe ziehen bzw. Gerät wechseln: Stoff, kurzer Metallklang
  bot_plate_1..2.ogg  Kugel prallt an der Panzerung ab: Blechschlag mit Querschläger
  bot_weak_1..2.ogg   Treffer an Sensor, Gelenk oder Kühler: Bruch, Funkenknistern, absackender Ton
  bot_down.ogg        Wächter fährt herunter: Turbine läuft aus, schwerer Aufsetzer
  bot_boot.ogg        Wächter startet neu: Relais, Turbine läuft an, Bereitschaftston
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402
from build_combat import env, sweep  # noqa: E402


def click(r, tt, at, freqs, rate, amp, noise=.5):
    """Kurzer metallischer Anschlag bei Sekunde `at`: Rauschstoß plus ein paar Eigentöne."""
    e = env(tt, rate, at)
    tone = sum(np.sin(TWO_PI * f * (tt - at)) for f in freqs) / len(freqs)
    return (tone + noise * bandpass(r.normal(size=len(tt)), 1500, 9000)) * e * amp


def shot(seed, pitch):
    r = np.random.default_rng(seed)
    tt = secs(.9)
    n = lambda: r.normal(size=len(tt))  # noqa: E731
    crack = bandpass(n(), 1200, 15000) * env(tt, 140) * 1.6
    body = bandpass(n(), 220 * pitch, 3200 * pitch) * env(tt, 38) * 1.2
    thump = sweep(tt, 190 * pitch, 70 * pitch, 30) * env(tt, 18) * 1.1
    # Verschluss fährt zurück und wieder vor
    slide = click(r, tt, .028, (2100 * pitch, 3150, 4700), 90, .22) + click(r, tt, .07, (1700 * pitch, 2600, 3900), 70, .16)
    tail = bandpass(n(), 150, 1800) * env(tt, 7, .02) * .28
    dry = crack + body + thump + slide
    echo = np.zeros_like(dry)
    lag = int(.14 * SR)
    echo[lag:] = bandpass(dry, 200, 2600)[:-lag] * .16
    sig = np.tanh((dry + tail + echo) * 1.8)
    return np.stack([sig, np.roll(sig, int(.0004 * SR))], axis=1) * fade(len(tt), .0004, .2)[:, None]


def empty():
    r = np.random.default_rng(51)
    tt = secs(.18)
    sig = click(r, tt, 0, (2600, 3900, 5200), 160, 1, .35) + click(r, tt, .035, (1500, 2300), 110, .4, .3)
    return stereo(sig * fade(len(tt), .0005, .05))


def reload():
    r = np.random.default_rng(52)
    tt = secs(1.65)
    sig = np.zeros(len(tt))
    # Magazinhalter drücken, Magazin gleitet heraus
    sig += click(r, tt, .1, (1900, 2800), 120, .5)
    sig += bandpass(r.normal(size=len(tt)), 700, 4200) * np.exp(-((tt - .22) / .06) ** 2) * .28
    # Stoff: Griff an den Gürtel
    sig += bandpass(r.normal(size=len(tt)), 300, 2400) * np.exp(-((tt - .55) / .12) ** 2) * .14
    # Neues Magazin: Anschlag, Einrasten
    sig += bandpass(r.normal(size=len(tt)), 600, 3800) * np.exp(-((tt - .9) / .05) ** 2) * .3
    sig += click(r, tt, .98, (1300, 2050, 3100), 70, .9, .6)
    sig += sweep(np.maximum(0, tt - .98), 240, 120, 30) * env(tt, 40, .98) * .5
    # Verschluss schnappt vor
    sig += click(r, tt, 1.34, (2300, 3400, 5100), 60, 1, .7)
    sig += click(r, tt, 1.39, (1600, 2500), 80, .6, .5)
    return stereo(sig * fade(len(tt), .005, .1))


def draw():
    r = np.random.default_rng(53)
    tt = secs(.42)
    cloth = bandpass(r.normal(size=len(tt)), 250, 3000) * np.exp(-((tt - .11) / .08) ** 2) * .5
    sig = cloth + click(r, tt, .24, (1700, 2900, 4300), 75, .55, .4)
    return stereo(sig * fade(len(tt), .005, .08))


def plate(seed, whine):
    r = np.random.default_rng(seed)
    tt = secs(.8)
    hit = bandpass(r.normal(size=len(tt)), 1800, 11000) * env(tt, 85) * 1.2
    clang = sum(np.sin(TWO_PI * f * tt + r.uniform(0, TWO_PI)) * a * np.exp(-tt * d) for f, a, d in (
        (r.uniform(520, 640), .5, 9), (r.uniform(1180, 1420), .4, 12), (r.uniform(2300, 2800), .3, 16), (r.uniform(3900, 4600), .2, 22)))
    f0, f1 = whine
    ric = sweep(np.maximum(0, tt - .03), f0, f1, 3.5) * env(tt, 5.5, .03) * .5 * (1 + .25 * np.sin(TWO_PI * 31 * tt))
    return stereo((hit + clang + ric) * fade(len(tt), .0005, .15), r.uniform(.42, .58))


def weak(seed):
    r = np.random.default_rng(seed)
    tt = secs(1.1)
    crunch = bandpass(r.normal(size=len(tt)), 500, 7000) * env(tt, 30) * 1.3
    glass = sum(np.sin(TWO_PI * f * tt + r.uniform(0, TWO_PI)) * np.exp(-tt * 14) for f in r.uniform(3200, 7400, 5)) * .2
    # Funken: unregelmäßiges Knistern, das ausklingt
    crackle = np.zeros(len(tt))
    for _ in range(26):
        at = r.uniform(.03, .8)
        crackle += bandpass(r.normal(size=len(tt)), 2500, 12000) * env(tt, r.uniform(250, 600), at) * r.uniform(.2, .7) * (1 - at)
    # Hydraulik/Elektrik sackt ab
    sag = sweep(tt, 620, 150, 4) * env(tt, 3.2, .02) * .35 * (.6 + .4 * np.sign(np.sin(TWO_PI * 47 * tt)))
    return stereo((crunch + glass + crackle * .8 + sag) * fade(len(tt), .0005, .2), r.uniform(.42, .58))


def down():
    r = np.random.default_rng(61)
    tt = secs(3.4)
    u = tt / 3.4
    # Turbine läuft aus
    f = 60 + 520 * (1 - u) ** 2.2
    ph = TWO_PI * np.cumsum(f) / SR
    whine = sum(np.sin(ph * h) / h ** 1.2 for h in range(1, 7)) * (1 - u) ** .8 * .5
    hiss = bandpass(r.normal(size=len(tt)), 1800, 9000) * env(tt, 1.6, .15) * .5  # Dampf entweicht
    # Aufsetzen nach 1,3 s: schwerer Schlag, Blech scheppert nach
    thud = sweep(np.maximum(0, tt - 1.3), 95, 32, 9) * env(tt, 5, 1.3) * 1.5 + bandpass(r.normal(size=len(tt)), 60, 900) * env(tt, 14, 1.3) * 1.2
    rattle = sum(click(r, tt, 1.3 + d, (r.uniform(700, 1500), r.uniform(2000, 3200)), 35, a) for d, a in ((.08, .5), (.27, .35), (.55, .2)))
    sig = np.tanh((whine + hiss + thud + rattle) * 1.2)
    return stereo(sig * fade(len(tt), .01, .5))


def boot():
    r = np.random.default_rng(62)
    tt = secs(2.6)
    u = tt / 2.6
    relays = sum(click(r, tt, at, (1400, 2200), 110, .5) for at in (.05, .32, .5))
    f = 70 + 460 * u ** 1.8
    ph = TWO_PI * np.cumsum(f) / SR
    whine = sum(np.sin(ph * h) / h ** 1.3 for h in range(1, 7)) * u ** 1.2 * .45
    servo = bandpass(r.normal(size=len(tt)), 500, 3200) * np.exp(-((tt - 1.6) / .35) ** 2) * .3
    # Bereitschaft: zwei aufsteigende Töne
    ready = sum(np.sin(TWO_PI * fq * tt) * env(tt, 9, at) for fq, at in ((880, 2.0), (1320, 2.2))) * .4
    return stereo((relays + whine + servo + ready) * fade(len(tt), .005, .25))


if __name__ == "__main__":
    for i, (seed, pitch) in enumerate(((71, 1.0), (72, .95), (73, 1.06)), 1):
        write(f"gun_shot_{i}", shot(seed, pitch), .9, 112)
    write("gun_empty", empty(), .35, 80)
    write("gun_reload", reload(), .5, 96)
    write("gun_draw", draw(), .35, 80)
    for i, (seed, w) in enumerate(((81, (4200, 1900)), (82, (3300, 1500))), 1):
        write(f"bot_plate_{i}", plate(seed, w), .6, 96)
    for i, seed in enumerate((91, 92), 1):
        write(f"bot_weak_{i}", weak(seed), .65, 96)
    write("bot_down", down(), .7, 96)
    write("bot_boot", boot(), .55, 96)

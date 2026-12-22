#!/usr/bin/env python3
"""Klangsprache der Maschinen (#43): Signaltöne je Klasse und Zustand, Funkverkehr zwischen Maschinen.
Rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_signals.py          Braucht numpy und ffmpeg im PATH.

Regel zum Lernen: Das MOTIV sagt den Zustand, die STIMME sagt die Klasse.
  search  sucht            drei kurze Töne, der letzte höher (fragend)
  alert   hat dich         zwei harte, lange Töne, der zweite eine Quinte höher, gleitet hoch
  call    ruft Verstärkung zweimal vier schnelle Pulse eine Oktave über dem Grundton
  calm    gibt auf         zwei weiche, fallende Töne
Klassen (Stimme, Grundton): Späher-Drohne hoch und dünn, Vierbeiner bellend, Humanoid fast vokal,
Wächter (Zweibeiner) wie ein Signalhorn, schwerer Läufer knurrend, Riese tief mit Unterton.

Schreibt nach public/assets/audio:
  sig_<klasse>_<zustand>.ogg   6 Klassen × 4 Zustände
  mech_radio_1..3.ogg          Funkverkehr: kurzer Datenburst mit Klicken, wie ein Modem durchs Funkgerät
und nach docs/hoerproben:
  maschinen_signale.ogg        Hörtafel: jede Klasse mit allen vier Zuständen, dazwischen Funkverkehr
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import build_menu  # noqa: E402
from build_menu import SR, TWO_PI, bandpass, fade, secs, stereo, write  # noqa: E402

# Klasse: Grundton (Hz), Klangfarbe, Tempo (größer = schneller), Pegel
CLASSES = {
    'drone':    (1250, 'sine',   1.5, .45),
    'quad':     (560,  'square', 1.25, .5),
    'humanoid': (330,  'vowel',  1.0, .5),
    'walker':   (240,  'horn',   1.0, .55),
    'heavy':    (130,  'growl',  .85, .6),
    'titan':    (62,   'titan',  .7, .7),
}
# Zustand: Töne als (Halbtöne über Grundton, Beginn, Dauer, Gleiten in Halbtönen), Anschlag hart/weich
MOTIFS = {
    'search': ([(0, 0, .11, 0), (0, .19, .11, 0), (5, .38, .2, 2)], 'soft'),
    'alert':  ([(0, 0, .3, 0), (7, .33, .48, 3)], 'hard'),
    'call':   ([(12, i * .085 + j * .5, .055, 0) for j in range(2) for i in range(4)], 'hard'),
    'calm':   ([(3, 0, .26, -1), (-2, .32, .45, -2)], 'soft'),
}


def voice(tt, f, kind):
    """Klangfarbe aus der Phase; f darf ein Feld sein (Gleiten)."""
    ph = TWO_PI * np.cumsum(f) / SR
    if kind == 'sine':
        return np.sin(ph) + .25 * np.sin(2 * ph)
    if kind == 'square':
        return np.tanh(3 * np.sin(ph)) * .8 + .2 * np.sin(3 * ph)
    if kind == 'vowel':  # Sägezahn durch zwei Formanten: klingt fast nach „a“, aber ohne Mund
        saw = 2 * ((ph / TWO_PI) % 1) - 1
        return bandpass(saw, 600, 1300) * 1.6 + bandpass(saw, 2200, 2900) * .6 + .3 * np.sin(ph)
    if kind == 'horn':
        return sum(np.sin(k * ph) / k ** 1.1 for k in range(1, 9))
    if kind == 'growl':  # Sägezahn mit Rauheit (Amplitudenzittern um 31 Hz)
        saw = sum(np.sin(k * ph) / k for k in range(1, 14))
        return saw * (1 + .45 * np.sin(TWO_PI * 31 * tt))
    # titan: tiefer Horn-Ton, eine Oktave Unterton und leichtes Schwebungs-Doppel
    horn = sum(np.sin(k * ph) / k ** .9 for k in range(1, 12))
    return horn + .7 * np.sin(ph / 2) + .4 * sum(np.sin(k * ph * 1.006) / k for k in range(1, 6))


def signal(cls, state):
    base, kind, speed, amp = CLASSES[cls]
    notes, attack = MOTIFS[state]
    end = max(at + d for _, at, d, _ in notes) / speed
    tt = secs(end + .35)
    out = np.zeros(len(tt))
    for semi, at, dur, glide in notes:
        at, dur = at / speed, dur / speed
        u = np.clip((tt - at) / dur, 0, 1)
        f = base * 2 ** ((semi + glide * u) / 12)
        rise = .004 if attack == 'hard' else .03
        e = np.clip((tt - at) / rise, 0, 1) * np.clip((at + dur - tt) / .04 + 1, 0, 1) ** 2
        e *= (tt >= at) * (1 - .25 * u)
        out += voice(tt, f, kind) * e
    # kurzer Raum: zwei frühe Rückwürfe, damit es nicht wie aus dem Kopfhörer klingt
    for d, g in ((.031, .25), (.067, .14)):
        n = int(d * SR)
        out[n:] += out[:-n] * g
    return stereo(out * amp * fade(len(tt), .002, .2))


def radio(seed):
    """Funkverkehr zwischen Maschinen: Klicken, Rauschen, schnell springende Töne (Daten), Klicken."""
    r = np.random.default_rng(seed)
    dur = .7 + r.random() * .5
    tt = secs(dur + .12)
    hiss = bandpass(r.normal(size=len(tt)), 900, 3800) * .12 * ((tt > .03) & (tt < dur + .05))
    sym = .028 + r.random() * .012
    steps = (tt[(tt > .09) & (tt < dur)] - .09) // sym
    tones = r.choice([980, 1270, 1650, 2140], size=int(steps.max()) + 1)
    data = np.zeros(len(tt))
    m = (tt > .09) & (tt < dur)
    data[m] = np.sin(TWO_PI * np.cumsum(tones[steps.astype(int)]) / SR) * .5
    gap = r.random(int(steps.max()) + 1) < .18  # kurze Lücken: Pakete statt Pfeifton
    data[m] *= ~gap[steps.astype(int)]
    clicks = np.zeros(len(tt))
    for at in (.02, dur + .05):
        i = int(at * SR)
        clicks[i:i + 90] += r.normal(size=90) * np.linspace(1, 0, 90)
    sig = bandpass(data + hiss, 300, 3400) + clicks * .6
    return stereo(np.tanh(sig * 1.4) * fade(len(tt), .002, .03))


def main():
    sheet = []
    gap = np.zeros((int(.45 * SR), 2))
    for cls in CLASSES:
        for state in MOTIFS:
            s = signal(cls, state)
            write(f"sig_{cls}_{state}", s, .5, 80)
            sheet += [s * .5 / np.max(np.abs(s)), gap]
        sheet.append(gap)
    for i in range(3):
        r = radio(430 + i)
        write(f"mech_radio_{i + 1}", r, .35, 64)
        sheet += [r * .35 / np.max(np.abs(r)), gap]
    docs = Path(__file__).resolve().parents[2] / "docs" / "hoerproben"
    docs.mkdir(exist_ok=True)
    out, build_menu.OUT = build_menu.OUT, docs
    write("maschinen_signale", np.concatenate(sheet), .5, 80)
    build_menu.OUT = out


if __name__ == "__main__":
    main()

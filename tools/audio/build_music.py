#!/usr/bin/env python3
"""Dynamische Spielmusik v0 (#41): drei taktgleiche Schichten, rein rechnerisch erzeugt (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_music.py                  Braucht numpy und ffmpeg im PATH.
        python tools/audio/build_music.py --probe <datei>  zusätzlich eine Hörprobe (nicht ins Repo):
                                                           Erkunden → Spannung → Kampf → Ruhe, rund 85 s
Schreibt nach public/assets/audio (je 20 s, nahtlose Schleifen, 96 BPM, 4/4, 8 Takte, d-Moll):
  music_explore.ogg   Erkunden: kalte Fläche, Emmas Thema als vereinzelte Klaviertöne, viel Raum
  music_tension.ogg   Spannung: pulsierender Bass in Achteln, tickende Uhr, Streicher-Tremolo steigt an
  music_combat.ogg    Kampf: Trommeln, treibender Synth-Bass in Sechzehnteln, harte Blechakzente bei jedem Akkord
Thema und Klangfarbe wie im Menü (build_menu.py): Richtung Crysis 2/3, melancholisch über dunkler Fläche.
Ablauf im Spiel: src/audio/score.ts (Stufen, Stille) und src/audio/music.ts (taktgenaues Blenden).
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_menu import SR, TWO_PI, bandpass, fade, hz, pad, piano, place, reverb, secs, stereo, strings, write  # noqa: E402

BPM = 96
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 8
N = int(round(BAR * BARS * SR))
r = np.random.default_rng(4141)
# Je zwei Takte ein Akkord: Dm – B – Gm – A (A-Dur zieht zurück nach d-Moll); Grundton tief
CHORDS = [(38, [50, 53, 57]), (34, [50, 53, 58]), (31, [50, 55, 58]), (33, [49, 52, 57])]
# Emmas Thema aus dem Menü, ausgedünnt: (Takt, Schlag, Ton, Dauer in Schlägen)
MOTIF = [(0, 0, 69, 2), (0, 2, 74, 2), (1, 0, 77, 4), (3, 0, 76, 2), (3, 2, 74, 2), (5, 0, 70, 4), (6, 2, 73, 2), (7, 0, 76, 4)]


def saw(f, tt, harmonics=12):
    return sum(np.sin(TWO_PI * f * h * tt) / h for h in range(1, harmonics + 1))


def lowpass(sig, cutoff):
    freq = np.fft.rfftfreq(len(sig), 1 / SR)
    return np.fft.irfft(np.fft.rfft(sig) / (1 + (freq / cutoff) ** 4), len(sig))


def explore():
    buf = np.zeros((N, 2))
    for i, (root, chord) in enumerate(CHORDS):
        at = i * 2 * BAR
        place(buf, pad(root + 12, 2 * BAR + 3, .35), at - 1.5)
        for note in chord:
            place(buf, pad(note, 2 * BAR + 3, .18), at - 1.5)
    for b, beat, note, dur in MOTIF:
        place(buf, piano(note, dur * BEAT, .55, .55), b * BAR + beat * BEAT)
    return reverb(buf, seconds=5, wet=.6, cutoff=2600)


def pulse_note(note, dur, amp):
    tt = secs(dur)
    raw = saw(hz(note), tt, 8)
    s = (lowpass(raw, 420) + lowpass(raw, 1400) * np.exp(-tt * 18) * .6) * np.exp(-tt * 5)  # heller Anschlag, dann dunkel
    return stereo(s * fade(len(tt), .003, .05) * amp)


def tick(amp, pan):
    tt = secs(.05)
    s = bandpass(r.normal(size=len(tt)), 5000, 12000) * np.exp(-tt * 160) + np.sin(TWO_PI * 3100 * tt) * np.exp(-tt * 120) * .4
    return stereo(s * amp, pan)


def tension():
    buf = np.zeros((N, 2))
    for i, (root, chord) in enumerate(CHORDS):
        for e in range(16):  # Achtel über zwei Takte
            at = i * 2 * BAR + e * BEAT / 2
            place(buf, pulse_note(root + 12, BEAT * .45, .55 if e % 2 == 0 else .35), at)
        # Tremolo der Streicher: Quinte über dem Grundton, wird über die zwei Takte lauter
        tt = secs(2 * BAR)
        trem = (1 + np.sin(TWO_PI * 12 * tt)) / 2
        for k, note in enumerate((chord[0] + 12, chord[2] + 12)):
            s = sum(np.sin(TWO_PI * hz(note) * h * tt + r.uniform(0, TWO_PI)) / h ** 2 for h in range(1, 6))
            place(buf, stereo(s * trem * (tt / (2 * BAR)) ** 1.5 * fade(len(tt), .2, .15) * .12, .3 + .4 * k), i * 2 * BAR)
    for q in range(BARS * 4 * 2):  # tickende Uhr auf den Achteln, Betonung auf dem Schlag
        place(buf, tick(.18 if q % 2 == 0 else .08, .62), q * BEAT / 2)
    return reverb(buf, seconds=3, wet=.35, cutoff=3800)


def kick(amp):
    tt = secs(.5)
    f = 45 + 90 * np.exp(-tt * 30)
    s = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-tt * 7) + bandpass(r.normal(size=len(tt)), 1500, 6000) * np.exp(-tt * 200) * .3
    return stereo(s * fade(len(tt), .001, .1) * amp)


def snare(amp):
    tt = secs(.35)
    s = bandpass(r.normal(size=len(tt)), 900, 7500) * np.exp(-tt * 17) + np.sin(TWO_PI * 190 * tt) * np.exp(-tt * 28) * .6
    return stereo(s * fade(len(tt), .001, .08) * amp, .45)


def tom(note, amp, pan):
    tt = secs(.6)
    f = hz(note) * (1 + .5 * np.exp(-tt * 25))
    s = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-tt * 6)
    return stereo(s * fade(len(tt), .001, .1) * amp, pan)


def brass(notes, dur, amp):
    tt = secs(dur)
    out = np.zeros(len(tt))
    for note in notes:
        raw = saw(hz(note) * (1 + .002 * r.normal()), tt, 10)
        out += lowpass(raw, 900) + lowpass(raw, 2600) * np.exp(-tt * 6) * .7
    return stereo(np.tanh(out * .8) * fade(len(tt), .02, .3) * amp)


def combat():
    buf = np.zeros((N, 2))
    for b in range(BARS):
        at = b * BAR
        for beat in (0, 1.5, 2, 3.5) if b % 2 else (0, 2, 2.75):
            place(buf, kick(1.0), at + beat * BEAT)
        for beat in (1, 3):
            place(buf, snare(.55), at + beat * BEAT)
        if b % 2 == 1:  # Tom-Lauf in den nächsten Akkord
            for k, (note, pan) in enumerate(((45, .35), (43, .5), (40, .65))):
                place(buf, tom(note, .6, pan), at + (3 + k / 3) * BEAT)
    for i, (root, chord) in enumerate(CHORDS):
        for s16 in range(32):
            at = i * 2 * BAR + s16 * BEAT / 4
            note = root + (12 if s16 % 4 == 2 else 0)
            place(buf, pulse_note(note, BEAT * .22, .5 if s16 % 4 == 0 else .3), at)
        place(buf, brass([n - 12 for n in chord] + [root + 12], BEAT * 1.5, .25), i * 2 * BAR)
    return reverb(buf, seconds=2.2, wet=.22, cutoff=5000)


def probe(path, layers):
    """Hörprobe: je 20 s Erkunden, Spannung (+Erkunden leiser), Kampf (alle), dann Ruhe: Erkunden klingt aus, Stille."""
    e, t, c = (x / np.max(np.abs(x)) * .5 for x in layers)
    plan = [(1, 0, 0), (.6, 1, 0), (.35, .85, 1), (1, 0, 0)]  # wie MIX in score.ts
    out, prev, tt = [], plan[0], np.arange(N)[:, None] / SR
    for mix in plan:
        up = mix[2] > prev[2]  # hinein in den Kampf schnell, sonst langsam (wie fadeFor in score.ts)
        k = np.minimum(1, tt / (.25 if up else 3))
        out.append(sum(layer * (prev[j] + (mix[j] - prev[j]) * k) for j, layer in enumerate((e, t, c))))
        prev = mix
    tail = e[:int(5 * SR)] * np.linspace(1, 0, int(5 * SR))[:, None]  # Ruhe: ausblenden, dann Stille
    out += [tail, np.zeros((int(3 * SR), 2))]
    sig = np.concatenate(out)
    import subprocess, tempfile, wave  # noqa: E401
    sig = sig * (.6 / np.max(np.abs(sig)))
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "x.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((sig * 32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-b:a", "128k", str(path)], check=True)
    print(f"Hörprobe: {path}  {len(sig) / SR:.0f} s")


if __name__ == "__main__":
    layers = explore(), tension(), combat()
    for name, sig in zip(("music_explore", "music_tension", "music_combat"), layers):
        write(name, sig, .5, 112)
    if "--probe" in sys.argv:
        probe(Path(sys.argv[sys.argv.index("--probe") + 1]), layers)

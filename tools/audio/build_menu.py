#!/usr/bin/env python3
"""Erzeugt Menü-Musik v0, Menü-Klicks und Funkstörungen für ECHOFALL rein rechnerisch (keine fremden Aufnahmen).

Aufruf: python tools/audio/build_menu.py          Braucht numpy und ffmpeg im PATH.
Schreibt nach public/assets/audio:
  music_menu_bed.ogg    48 s Schleife: dunkle Fläche in d-Moll, tiefe Schläge
  music_menu_theme.ogg  48 s Schleife, taktgleich: Klavier-Thema (Emma) mit leisen Streichern
  ui_move/ok/back.ogg   Menü-Töne
  radio_static_1..3.ogg Funkstörung: Emmas Signal, noch ohne Worte
Richtung (Fabian, 14.12.2026): Crysis 2/3 – melancholisches Thema über dunkler Fläche. Das hier ist eine Skizze, kein Orchester.
"""
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parents[2] / "public" / "assets" / "audio"
SR = 44100
BAR = 8.0          # Sekunden je Akkord
TWO_PI = 2 * np.pi
rng = np.random.default_rng(2048)


def secs(d):
    return np.arange(int(d * SR)) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def stereo(mono, pan=.5):
    return np.stack([mono * np.cos(pan * np.pi / 2), mono * np.sin(pan * np.pi / 2)], axis=1)


def place(buf, sig, at):
    """Signal ab Sekunde `at` einmischen; was über das Ende ragt, läuft am Anfang weiter (nahtlose Schleife)."""
    i = int(round(at * SR)) % len(buf)
    while len(sig):
        n = min(len(sig), len(buf) - i)
        buf[i:i + n] += sig[:n]
        sig, i = sig[n:], 0


def fade(n, attack, release):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e


def pad(note, dur, amp):
    """Fläche: drei leicht verstimmte Stimmen mit weichen Obertönen, langsam atmend."""
    tt = secs(dur)
    out = np.zeros((len(tt), 2))
    for cents, pan in ((-7, .15), (0, .5), (8, .85)):
        f = hz(note) * 2 ** (cents / 1200)
        s = sum(np.sin(TWO_PI * f * h * tt + rng.uniform(0, TWO_PI)) / h ** 1.8 for h in range(1, 9))
        s *= 1 + .1 * np.sin(TWO_PI * .13 * tt + rng.uniform(0, TWO_PI))
        out += stereo(s, pan)
    return out * fade(len(tt), 3, 3)[:, None] * amp


def boom(amp):
    """Tiefer Schlag: fallender Sinus plus dumpfer Anschlag."""
    tt = secs(5)
    f = 36 + 34 * np.exp(-tt * 9)
    s = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-tt * 1.1)
    thump = np.convolve(rng.normal(size=len(tt)) * np.exp(-tt * 16), np.ones(60) / 60, "same") * 2.2
    return stereo((s + thump) * fade(len(tt), .004, 1) * amp)


def piano(note, dur, amp, pan):
    """Gedämpftes Klavier: Obertöne klingen schneller ab als der Grundton."""
    tt = secs(dur + 4.5)
    f = hz(note)
    s = sum(np.sin(TWO_PI * f * h * np.sqrt(1 + .0004 * h * h) * tt) * np.exp(-tt * (.5 + .42 * h)) / h ** 1.3 for h in range(1, 8))
    return stereo(s * fade(len(tt), .006, 1.5) * amp, pan)


def strings(note, dur, amp, pan):
    """Leise Streicherlinie über den langen Tönen, mit Vibrato."""
    tt = secs(dur + 2.5)
    vib = 1 + .004 * np.sin(TWO_PI * 5.1 * tt) * np.minimum(1, tt / 1.5)
    ph = TWO_PI * np.cumsum(hz(note) * vib) / SR
    s = sum(np.sin(ph * h + rng.uniform(0, TWO_PI)) / h ** 2.1 for h in range(1, 6))
    return stereo(s * fade(len(tt), 1.4, 2.2) * amp, pan)


def reverb(buf, seconds=4.5, wet=.5, cutoff=3200):
    """Großer Raum als Faltung im Kreis: Der Nachhall des Endes liegt automatisch auf dem Anfang."""
    n = len(buf)
    tt = secs(seconds)
    out = buf.copy()
    freq = np.fft.rfftfreq(n, 1 / SR)
    damp = 1 / (1 + (freq / cutoff) ** 2)
    for ch in range(2):
        ir = np.zeros(n)
        ir[:len(tt)] = rng.normal(size=len(tt)) * np.exp(-tt * 1.5) * np.minimum(1, tt / .03)
        ir /= np.sqrt(np.sum(ir ** 2))
        out[:, ch] += wet * np.fft.irfft(np.fft.rfft(buf[:, ch]) * np.fft.rfft(ir) * damp, n)
    return out


def bandpass(sig, low, high):
    freq = np.fft.rfftfreq(len(sig), 1 / SR)
    spec = np.fft.rfft(sig)
    spec[(freq < low) | (freq > high)] = 0
    return np.fft.irfft(spec, len(sig))


def write(name, sig, peak, kbit):
    sig = sig * (peak / np.max(np.abs(sig)))
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "x.wav"
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(sig.shape[1]); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((sig * 32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-c:a", "libvorbis", "-b:a", f"{kbit}k", str(OUT / f"{name}.ogg")], check=True)
    rms = 20 * np.log10(np.sqrt(np.mean(sig ** 2)))
    print(f"{name}.ogg  {len(sig) / SR:5.1f} s  Spitze {20 * np.log10(peak):5.1f} dBFS  Mittel {rms:5.1f} dBFS")


# d-Moll: Dm – B – F – C – Gm – A. Je Akkord 8 s, sechs Akkorde = 48 s.
CHORDS = [
    [38, 45, 50, 53, 57],   # Dm
    [34, 41, 46, 50, 53],   # B
    [41, 48, 53, 57],       # F
    [36, 43, 48, 52, 55],   # C
    [43, 50, 55, 58],       # Gm
    [33, 40, 45, 49, 52],   # A (Dur: zieht zurück nach d-Moll)
]
# Emmas Thema: je Akkord (Zeit im Takt, Ton, Dauer). Aufsteigende Quarte, kleine Terz, langer Ton, Abstieg.
THEME = [
    [(0, 69, 1), (1, 74, 1), (2, 77, 3), (5, 76, 1), (6, 74, 2)],
    [(0, 70, 1), (1, 74, 1), (2, 77, 3), (5, 79, 1), (6, 77, 2)],
    [(0, 69, 1), (1, 72, 1), (2, 77, 3), (5, 76, 1), (6, 72, 2)],
    [(0, 67, 1), (1, 72, 1), (2, 76, 3), (5, 74, 1), (6, 72, 2)],
    [(0, 67, 1), (1, 70, 1), (2, 74, 3), (5, 72, 1), (6, 70, 2)],
    [(0, 69, 1), (1, 73, 1), (2, 76, 4), (6, 69, 2)],
]


def music():
    n = int(BAR * len(CHORDS) * SR)
    bed, theme = np.zeros((n, 2)), np.zeros((n, 2))
    for i, chord in enumerate(CHORDS):
        at = i * BAR
        for j, note in enumerate(chord):
            place(bed, pad(note, BAR + 3, .5 if j == 0 else .3), at - 1.5)
        place(bed, boom(1.5), at)
        if i % 2:
            place(bed, boom(.7), at + 5)
        for beat, note, dur in THEME[i]:
            place(theme, piano(note, dur, .9 if dur >= 3 else .7, .42 + .04 * (note - 72) / 7), at + beat)
            if dur >= 3:
                place(theme, strings(note + 12, dur, .1, .7), at + beat + .2)
                place(theme, strings(note, dur, .14, .3), at + beat + .2)
    write("music_menu_bed", reverb(bed, wet=.35), .5, 112)
    write("music_menu_theme", reverb(theme, wet=.7), .5, 112)


def ui():
    def tick(f0, f1, dur, noise=.0):
        tt = secs(dur)
        f = f1 + (f0 - f1) * np.exp(-tt * 40)
        s = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-tt * (5 / dur)) + noise * rng.normal(size=len(tt)) * np.exp(-tt * 300)
        return s * fade(len(tt), .002, dur / 3)
    move = tick(1500, 1100, .06, .25)
    ok = np.concatenate([tick(620, 620, .09), tick(930, 930, .22)]) + np.pad(tick(120, 70, .2) * .8, (0, int(.31 * SR) - int(.2 * SR)))[:int(.09 * SR) + int(.22 * SR)]
    back = np.concatenate([tick(560, 560, .08), tick(410, 410, .2)])
    for name, sig, peak in (("ui_move", move, .25), ("ui_ok", ok, .4), ("ui_back", back, .35)):
        write(name, stereo(sig), peak, 64)


def static():
    """Funkstörung: Rauschen im Sprachband, zerhackt wie eine abreißende Stimme, dazu ein leiser Trägerton."""
    for i, dur in enumerate((1.4, 2.2, 1.8), 1):
        tt = secs(dur)
        noise = bandpass(rng.normal(size=len(tt)), 500, 3400)
        # Silbenartige Hüllkurve: unregelmäßige Stöße, dazwischen Löcher
        gate = np.zeros(len(tt))
        at = .05
        while at < dur - .15:
            n = rng.uniform(.06, .28)
            a, b = int(at * SR), int(min(dur, at + n) * SR)
            gate[a:b] = np.hanning(b - a) * rng.uniform(.5, 1)
            at += n + rng.uniform(.02, .2)
        formant = 1 + .7 * np.sin(TWO_PI * rng.uniform(2.5, 4.5) * tt)
        carrier = .08 * np.sin(TWO_PI * (1180 + 40 * np.sin(TWO_PI * .7 * tt)) * tt)
        hiss = .12 * bandpass(rng.normal(size=len(tt)), 1500, 6000)
        sig = (noise / np.max(np.abs(noise)) * gate * formant + carrier + hiss) * fade(len(tt), .01, .25)
        sig[:int(.012 * SR)] += np.hanning(int(.012 * SR)) * .8   # Knacken beim Öffnen der Rauschsperre
        write(f"radio_static_{i}", stereo(sig), .5, 72)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    music()
    ui()
    static()

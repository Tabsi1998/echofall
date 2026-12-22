#!/usr/bin/env python3
"""Stimme und Mundspur für gesprochene Zeilen (#22).

Aufruf:
  python tools/audio/build_voice.py --wav <ordner>             fertige Aufnahmen <schlüssel>.wav (z. B. line.elena.talk_first.wav)
  python tools/audio/build_voice.py --piper <modell.onnx>      Zeilen mit Piper-TTS sprechen lassen (piper im PATH)
  Optional: --who elena (Standard), --out <ordner> (Standard public/assets/audio/voice), --rate 1.0 (Sprechtempo)

Braucht numpy und ffmpeg im PATH. Liest die Zeilen line.<who>.* aus src/text/de.ts und schreibt:
  <who>_<name>.ogg   Mono, Vorbis, Pegel angeglichen
  index.json         {"line.elena.talk_first": {"file", "rate", "v", "a"}} – Mundspur wie src/audio/lips.ts
Die Mundspur kommt aus der Aufnahme selbst (vorab berechnet, 30 Bilder/s):
  Öffnung = Lautstärke (Hüllkurve), Form = Klangfarbe: Stille, Zischlaut (viel Höhe), Lippenschluss (kurzer Einbruch),
  Vokale nach dem Verhältnis tiefer/mittlerer/hoher Anteile (a offen, e/i breit, o/u rund).
Stimmen-Lizenz: nur Modelle bzw. Aufnahmen mit CC0/CC-BY/MIT; Quelle in public/CREDITS.md, Lizenztext in public/licenses/.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SR = 22050
RATE = 30
VIS = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U']


def lines(who: str) -> dict[str, str]:
    text = (ROOT / 'src/text/de.ts').read_text(encoding='utf-8')
    return {k: v.replace('\\"', '"') for k, v in re.findall(r'"(line\.' + re.escape(who) + r'\.[\w.]+)":\s*"((?:[^"\\]|\\.)*)"', text)}


def decode(path: Path) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def track(x: np.ndarray) -> dict:
    """Mundspur aus dem Signal: je Bild eine Form (Base-36) und eine Öffnung (0…9)."""
    hop = SR // RATE
    n = max(1, int(np.ceil(len(x) / hop)))
    win = np.hanning(hop * 2)
    freqs = np.fft.rfftfreq(hop * 2, 1 / SR)
    band = lambda lo, hi: (freqs >= lo) & (freqs < hi)  # noqa: E731
    low, mid, high, hiss = band(250, 900), band(900, 2600), band(2600, 5000), band(5000, 11000)
    rms = np.zeros(n)
    feats = np.zeros((n, 4))
    for i in range(n):
        seg = x[i * hop: i * hop + hop * 2]
        if len(seg) < hop * 2:
            seg = np.pad(seg, (0, hop * 2 - len(seg)))
        rms[i] = np.sqrt(np.mean(seg ** 2))
        p = np.abs(np.fft.rfft(seg * win)) ** 2
        feats[i] = [p[low].sum(), p[mid].sum(), p[high].sum(), p[hiss].sum()]
    ref = np.percentile(rms[rms > 0], 95) if np.any(rms > 0) else 1
    level = np.clip(rms / max(ref, 1e-6), 0, 1) ** .7
    share = feats / np.maximum(feats.sum(axis=1, keepdims=True), 1e-12)
    fric = share[:, 2] + share[:, 3] > .55
    voiced = (level >= .08) & ~fric
    # Vokale relativ zur eigenen Stimme einordnen (Rangfolge in der Zeile), sonst landet eine tiefe Stimme immer bei O/U
    def rank(col):
        r = np.zeros(n)
        idx = np.where(voiced)[0]
        if len(idx):
            r[idx] = np.argsort(np.argsort(col[idx])) / max(1, len(idx) - 1)
        return r
    mid, high = rank(share[:, 1]), rank(share[:, 2])
    v, a = '', ''
    for i in range(n):
        if level[i] < .08:
            form = 'sil'
        elif fric[i]:
            form = 'SS' if share[i, 3] > share[i, 2] else 'CH'
        elif i and level[i] < .35 and level[i - 1] > level[i] * 1.6:
            form = 'PP'  # kurzer Einbruch mitten im Wort: Lippen gehen zu
        elif mid[i] > .7:
            form = 'I' if high[i] > .6 else 'E'
        elif mid[i] < .3:
            form = 'U' if level[i] < .5 else 'O'
        else:
            form = 'aa'
        v += np.base_repr(VIS.index(form), 36).lower()
        a += str(int(round(level[i] * 9)) if form != 'sil' else 0)
    return {'rate': RATE, 'v': v, 'a': a}


def encode(x: np.ndarray, out: Path) -> None:
    peak = np.max(np.abs(x)) or 1
    pcm = (x / peak * .89).astype(np.float32).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', str(out)], input=pcm, check=True)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--wav', type=Path)
    ap.add_argument('--piper', type=Path)
    ap.add_argument('--who', default='elena')
    ap.add_argument('--rate', type=float, default=1.0)
    ap.add_argument('--out', type=Path, default=ROOT / 'public/assets/audio/voice')
    o = ap.parse_args()
    if not (o.wav or o.piper) or not shutil.which('ffmpeg'):
        print(__doc__)
        return 1
    o.out.mkdir(parents=True, exist_ok=True)
    index_path = o.out / 'index.json'
    index = json.loads(index_path.read_text(encoding='utf-8')) if index_path.exists() else {}
    with tempfile.TemporaryDirectory() as tmp:
        for key, text in lines(o.who).items():
            src = o.wav / f'{key}.wav' if o.wav else Path(tmp) / f'{key}.wav'
            if o.piper:
                subprocess.run(['piper', '-m', str(o.piper), '-f', str(src), '--length-scale', str(1 / o.rate)], input=text.encode('utf-8'), check=True, capture_output=True)
            if not src.exists():
                print('fehlt:', src)
                continue
            x = decode(src)
            name = key.split('.', 1)[1].replace('.', '_') + '.ogg'
            encode(x, o.out / name)
            index[key] = {'file': name, **track(x)}
            print(f'{key}: {len(x) / SR:.1f} s')
    index_path.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding='utf-8')
    return 0


if __name__ == '__main__':
    sys.exit(main())

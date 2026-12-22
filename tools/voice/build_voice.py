#!/usr/bin/env python3
"""Stimmen-Pipeline (#20): aus den Sprachzeilen in src/text/de.ts je Zeile eine fertige Tondatei.

  python tools/voice/build_voice.py --list             Zeilen je Figur anzeigen (läuft ohne Modell)
  python tools/voice/build_voice.py --probe            Hörprobe: je Figur drei Zeilen nach <werkzeuge>/voice/proben/
  python tools/voice/build_voice.py --all              alle Zeilen freigegebener Figuren nach public/assets/voice/
  Weitere Schalter: --who elena,marcus  --engine piper  --force (auch unveränderte Zeilen neu)  --tools <ordner>

Ablauf je Zeile: echte Aufnahme aus <werkzeuge>/voice/aufnahmen/<id>.wav (falls vorhanden, ersetzt die KI-Stimme)
oder Modell (voices.json: feste Stimme je Figur) -> Nachbearbeitung mit ffmpeg (Hochpass, Entzerrung, Kompressor,
Lautheit -18 LUFS) -> <id>.ogg, dazu für Funk-Figuren <id>.funk.ogg (Bandpass 320–3400 Hz, stärker verdichtet).
Die Liste public/assets/voice/index.json sagt dem Spiel, welche Zeilen es gibt. Unveränderte Zeilen (gleicher Text,
gleiche Stimme, gleiches Modell) werden übersprungen.
Die ID ist der Text-Schlüssel (z. B. line.marcus.cover). Braucht ffmpeg mit libvorbis im PATH.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TEXT = ROOT / "src" / "text" / "de.ts"
OUT = ROOT / "public" / "assets" / "voice"
TOOLS = os.environ.get("ECHOFALL_TOOLS", r"C:\Programmieren\echofall-tools")
POST = 1  # Fassung der Nachbearbeitung: erhöhen, wenn sich die Filter ändern (dann wird alles neu erzeugt)
ANY = re.compile(r'^\s*"([a-z0-9_.]+)"\s*:\s*("(?:[^"\\]|\\.)*")\s*,?\s*$')


def texts(path=TEXT):
    """Alle Schlüssel mit Text aus de.ts."""
    out = {}
    for row in Path(path).read_text(encoding="utf-8").splitlines():
        m = ANY.match(row)
        if m:
            out[m.group(1)] = json.loads(m.group(2))
    return out


def speaker(key):
    """Wer spricht die Zeile? line.<wer>.<was> und intro.<wer>."""
    parts = key.split(".")
    if parts[0] == "line" and len(parts) == 3:
        return parts[1]
    if parts[0] == "intro" and len(parts) == 2:
        return parts[1]
    return None


def spoken(all_texts, cfg):
    """Gesprochene Zeilen {id: (figur, text)}: alles unter line.* und intro.<figur> (ohne Bildschirm-Texte wie intro.tag),
    dazu die Schlüssel, die eine Figur unter "lines" ausdrücklich spricht (z. B. Jonas' Antworten talk.*)."""
    out = {}
    for k, v in all_texts.items():
        who = speaker(k)
        if not who or "{" in v or (k.startswith("intro.") and figure(cfg, who)[1] is None):
            continue
        out[k] = (who, v)
    for who, f in cfg["figures"].items():
        for k in f.get("lines", []):
            if k in all_texts and "{" not in all_texts[k]:
                out[k] = (who, all_texts[k])
    return out


def figure(cfg, who):
    """Einstellungen einer Figur, auch über alte Namen (daniel -> jonas)."""
    figs = cfg["figures"]
    if who in figs:
        return who, figs[who]
    for k, f in figs.items():
        if who in f.get("alias", []):
            return k, f
    return who, None


def probes(cfg, all_texts, who):
    """Drei Zeilen für die Hörprobe: Schlüssel aus de.ts oder freier Probetext."""
    _, f = figure(cfg, who)
    out = []
    for i, p in enumerate(f.get("probe", [])[:3], 1):
        out.append((p, all_texts[p]) if p in all_texts else (f"probe.{who}.{i}", p))
    return out


def digest(engine, voice, text):
    keep = {k: voice.get(k) for k in ("ref", "exaggeration", "cfg_weight", "temperature", "seed", "eq", "funk", "piper_speaker")}
    raw = json.dumps([POST, engine, keep, text], sort_keys=True, ensure_ascii=False)
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def chain(voice, funk=False):
    """ffmpeg-Filter der Nachbearbeitung: sauber, nah, gleich laut; Funk: schmal, verdichtet, leicht verzerrt."""
    f = ["highpass=f=80", "lowpass=f=14000"]
    for hz, q, gain in voice.get("eq", []):
        f.append(f"equalizer=f={hz}:t=q:w={q}:g={gain}")
    f.append("acompressor=threshold=-20dB:ratio=3:attack=5:release=80")
    if funk:
        f += ["highpass=f=320", "highpass=f=320", "lowpass=f=3400", "lowpass=f=3400",
              "equalizer=f=1800:t=q:w=1.4:g=4", "acompressor=threshold=-28dB:ratio=8:attack=2:release=60",
              "asoftclip=type=tanh"]
    f.append("loudnorm=I=-18:TP=-2:LRA=7" if not funk else "loudnorm=I=-17:TP=-2:LRA=4")
    return ",".join(f)


def take(takes, key):
    """Echte Aufnahme zur Zeile, falls vorhanden (ersetzt die KI-Stimme unter derselben ID)."""
    for ext in (".wav", ".flac", ".ogg"):
        p = Path(takes) / (key + ext)
        if p.is_file():
            return p
    return None


def ffmpeg(src, dst, voice, funk):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", chain(voice, funk), "-ac", "1", "-ar", "44100",
                    "-c:a", "libvorbis", "-q:a", "5", str(dst)], check=True)
    out = subprocess.run(["ffmpeg", "-i", str(dst), "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.findall(r"time=(\d+):(\d+):([\d.]+)", out)
    return round(int(m[-1][0]) * 3600 + int(m[-1][1]) * 60 + float(m[-1][2]), 2) if m else 0


def main(argv=None):
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    g = a.add_mutually_exclusive_group(required=True)
    g.add_argument("--list", action="store_true")
    g.add_argument("--probe", action="store_true")
    g.add_argument("--all", action="store_true")
    a.add_argument("--who", default="")
    a.add_argument("--engine", default="")
    a.add_argument("--force", action="store_true")
    a.add_argument("--tools", default=TOOLS)
    a.add_argument("--out", default=str(OUT))
    a.add_argument("--config", default=str(HERE / "voices.json"))
    a.add_argument("--text", default=str(TEXT))
    o = a.parse_args(argv)
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    cfg = json.loads(Path(o.config).read_text(encoding="utf-8"))
    all_texts = texts(o.text)
    lines = spoken(all_texts, cfg)
    wanted = [figure(cfg, w.strip())[0] for w in o.who.split(",") if w.strip()]
    speakers = [k for k, f in cfg["figures"].items() if f.get("speak", True) and (not wanted or k in wanted)]

    if o.list:
        for who in speakers:
            mine = [k for k, (w, _) in lines.items() if figure(cfg, w)[0] == who]
            f = cfg["figures"][who]
            print(f"{f['name']} ({who}): {len(mine)} Zeilen, Hörprobe {'freigegeben' if f.get('approved') else 'offen'}")
            for k in mine:
                print(f"  {k}: {lines[k][1]}")
        missing = sorted({w for w, _ in lines.values() if figure(cfg, w)[1] is None})
        if missing:
            print("Ohne Stimme in voices.json:", ", ".join(missing))
        return 1 if missing else 0

    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg fehlt im PATH")
    tools = Path(o.tools)
    eng_name = o.engine or cfg.get("engine", "chatterbox")
    sys.path.insert(0, str(HERE))
    from engines import engine
    eng = engine(eng_name)
    loaded = False

    def voiced(key, who, text, dst_dir, idx=None):
        nonlocal loaded
        voice = cfg["figures"][who]
        real = take(tools / "voice" / "aufnahmen", key)
        h = digest("aufnahme:" + str(real.stat().st_size) if real else eng_name, voice, text)
        old = (idx or {}).get(key)
        if idx is not None and not o.force and old and old.get("hash") == h and (dst_dir / f"{key}.ogg").is_file():
            return old
        with tempfile.TemporaryDirectory() as tmp:
            src = real
            if not src:
                if not loaded:
                    print(f"Lade Modell {eng_name} …")
                    eng.load(cfg, tools)
                    loaded = True
                src = Path(tmp) / "roh.wav"
                eng.say(text, voice, src)
            secs = ffmpeg(src, dst_dir / f"{key}.ogg", voice, False)
            if voice.get("funk"):
                ffmpeg(src, dst_dir / f"{key}.funk.ogg", voice, True)
        print(f"  {key}  {secs:5.1f} s  {'Aufnahme' if real else eng_name}{' + Funk' if voice.get('funk') else ''}")
        return {"who": who, "hash": h, "seconds": secs, "funk": bool(voice.get("funk")), "take": "aufnahme" if real else eng_name}

    if o.probe:
        for who in speakers:
            dst = tools / "voice" / "proben" / who
            dst.mkdir(parents=True, exist_ok=True)
            print(f"Hörprobe {cfg['figures'][who]['name']} -> {dst}")
            for key, text in probes(cfg, all_texts, who):
                voiced(key, who, text, dst)
        print("Bitte anhören. Passt eine Stimme, in voices.json bei der Figur \"approved\": true setzen, dann --all.")
        return 0

    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    index_path = out / "index.json"
    idx = json.loads(index_path.read_text(encoding="utf-8")) if index_path.is_file() else {}
    for who in speakers:
        if not cfg["figures"][who].get("approved"):
            print(f"Übersprungen: {who} (Hörprobe noch nicht freigegeben)")
            continue
        print(cfg["figures"][who]["name"])
        for key, (w, text) in lines.items():
            if figure(cfg, w)[0] == who:
                idx[key] = voiced(key, who, text, out, idx)
    # Zeilen, die es in de.ts nicht mehr gibt, fallen aus der Liste (die Dateien bleiben liegen, nichts wird gelöscht)
    idx = {k: v for k, v in sorted(idx.items()) if k in lines}
    index_path.write_text(json.dumps(idx, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(idx)} Zeilen in {index_path.relative_to(ROOT) if index_path.is_relative_to(ROOT) else index_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

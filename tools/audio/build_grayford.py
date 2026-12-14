#!/usr/bin/env python3
"""Schneidet die Klangkulisse von Grayford aus den Rohaufnahmen und schreibt Spieldateien nach public/assets/audio.

Rohaufnahmen liegen ausserhalb des Repos (Lizenz: nicht als Klangdateien weitergeben).
Aufruf: python tools/audio/build_grayford.py C:/Programmieren/echofall-tools/audio-src/sonniss-gdc2026/raw
Braucht ffmpeg im PATH. Quelle: Sonniss #GameAudioGDC Bundle 2026, siehe public/CREDITS.md.
"""
import glob
import os
import subprocess
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "public" / "assets" / "audio"
FADE = "afade=t=in:d={i},areverse,afade=t=in:d={o},areverse"  # Ein- und Ausblenden ohne die Länge kennen zu müssen

# name: (Suchtext im Dateinamen, Start s, Dauer s, Filter, kbit/s)
# Schleifen werden im Spiel überblendet (cross), brauchen hier also nur kurze Blenden gegen Knackser.
CLIPS = {
    # Dauerschleifen
    "amb_rain_open": ("STORM_StormAmbience11", 44, 32, "highpass=f=70,volume=9dB", 96),
    "amb_rain_roof": ("RAINInt_Heavy Rain on Window", 3, 24, "highpass=f=90,lowpass=f=9000,volume=1dB", 96),
    "amb_rain_inside": ("RAINInt_Rain Light Interior", 50, 30, "lowpass=f=5000,volume=12dB", 80),
    "amb_wind": ("WINDDsgn_EXT, Eye Of The Storm", 126, 36, "highpass=f=50,volume=-6dB", 96),
    "amb_bell_far": ("25 Church Bells, Far Distance", 20, 24, "highpass=f=120,volume=14dB", 80),
    # Donner: nah (Schlag), mittel, fernes Grollen
    "thunder_1": ("STORM_Texas Rain Thunder", 6.6, 9, "highpass=f=30,volume=14dB", 96),
    "thunder_2": ("STORM_Texas Rain Thunder", 43.0, 13, "highpass=f=30,volume=14dB", 96),
    "thunder_3": ("THUN_Interior Thunder Rumble", 3.8, 12, "lowpass=f=1800,volume=1dB", 96),
    # Wächter: schwerer Schlag (tiefer gestimmt) plus metallischer Nachklang, vier Varianten
    **{f"walker_step_{i + 1}": ("WOODImpt_Wooden Hit, Dark, Heavy", t, 2.4, "asetrate=192000*0.78,aresample=48000,lowpass=f=2600,volume=-4dB", 96, ("DSGNImpt_Metal Hit Thud", 0, 2.4, f"asetrate=192000*{r},aresample=48000,lowpass=f=700,volume=-7dB"))
       for i, (t, r) in enumerate([(2.15, .7), (20.75, .62), (37.45, .76), (62.45, .66)])},
    "walker_servo": ("ROBTMvmt_Tower Deploy Hitech Robot", 0, 1.0, "asetrate=96000*0.8,aresample=48000,volume=-8dB", 80),
    # Einzelklänge
    "echo_pulse": ("ELECMisc_Impact Electric Tonal Deep", 0, 3.6, "volume=-3dB", 96),
    "ui_radio": ("COMStatic_Radio Ham Loop Static", 4.0, 0.45, "highpass=f=400,lowpass=f=3400,volume=-14dB", 64),
    "world_gate": ("DOORMetl_StairWellDoor01", 0, 6.4, "volume=3dB", 80),
    "player_hit": ("FGHTImpt_4 x Punch, Body 02", 0.18, 0.7, "volume=-2dB", 80),
}


def find(src: Path, key: str) -> str:
    hits = [f for f in glob.glob(str(src / "*.wav")) if key in os.path.basename(f)]
    if len(hits) != 1:
        sys.exit(f"Rohaufnahme nicht eindeutig gefunden: '{key}' ({len(hits)} Treffer in {src})")
    return hits[0]


def main() -> int:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, (key, start, dur, filt, rate, *layer) in CLIPS.items():
        loop = name.startswith("amb_")
        fades = FADE.format(i=.05 if loop else .004, o=.05 if loop else min(.6, dur / 4))
        cmd = ["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(dur), "-i", find(src, key)]
        graph = f"[0:a]{filt},aresample=48000[a]"
        if layer:
            k2, s2, d2, f2 = layer[0]
            cmd += ["-ss", str(s2), "-t", str(d2), "-i", find(src, k2)]
            graph = f"[0:a]{filt},aresample=48000,aformat=channel_layouts=stereo[x];[1:a]{f2},aformat=channel_layouts=stereo[y];[x][y]amix=inputs=2:normalize=0[a]"
        # Begrenzer am Ende, damit das Anheben leiser Aufnahmen keine Spitzen übersteuert
        graph += f";[a]{fades},alimiter=limit=0.89[o]"
        out = OUT / f"{name}.ogg"
        cmd += ["-filter_complex", graph, "-map", "[o]", "-ac", "2", "-c:a", "libopus", "-b:a", f"{rate}k", "-map_metadata", "-1", str(out)]
        subprocess.run(cmd, check=True)
        total += out.stat().st_size
        print(f"{name:18} {out.stat().st_size / 1024:7.0f} kB")
    print(f"{len(CLIPS)} Dateien, {total / 1e6:.2f} MB -> {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

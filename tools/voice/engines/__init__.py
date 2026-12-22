"""Austauschbare Sprachmodelle (#20). Jedes Modell bekommt Text und Stimme und schreibt eine WAV-Datei.

Neues Modell: Datei in diesem Ordner mit einer Klasse, die `name`, `load(cfg, tools)` und
`say(text, voice, out_wav)` hat, und unten in ENGINES eintragen. Mehr braucht build_voice.py nicht.
Die Modelle werden erst beim Gebrauch importiert: die Liste und die Tests laufen ohne torch.
"""
import importlib

ENGINES = {
    "chatterbox": "engines.chatterbox:Chatterbox",   # Chatterbox Multilingual, MIT (seit 08/2026 nicht mehr gepflegt)
    "piper": "engines.piper:Piper",                  # Ersatz, läuft auch ohne Grafikkarte
}


def engine(name):
    if name not in ENGINES:
        raise SystemExit(f"Unbekanntes Modell '{name}'. Vorhanden: {', '.join(ENGINES)}")
    module, cls = ENGINES[name].split(":")
    return getattr(importlib.import_module(module), cls)()

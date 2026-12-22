"""Piper (MIT) als Ersatz-Modell: braucht nur das Programm `piper` und eine .onnx-Stimme im Werkzeugordner.
Klingt weniger lebendig als Chatterbox, läuft aber überall. Vor Einsatz die Lizenz der Stimme prüfen und ablegen.
"""
import shutil
import subprocess
from pathlib import Path


class Piper:
    name = "piper"

    def load(self, cfg, tools):
        self.exe = shutil.which("piper") or shutil.which("piper-tts")
        if not self.exe:
            raise SystemExit("piper nicht gefunden (pip install piper-tts)")
        p = cfg.get("piper", {})
        self.model = Path(tools) / p.get("model", "")
        if not self.model.is_file():
            raise SystemExit(f"Piper-Stimme fehlt: {self.model}")
        self.length = str(p.get("length_scale", 1.0))

    def say(self, text, voice, out_wav):
        cmd = [self.exe, "--model", str(self.model), "--output_file", str(out_wav), "--length_scale", self.length]
        if "piper_speaker" in voice:
            cmd += ["--speaker", str(voice["piper_speaker"])]
        subprocess.run(cmd, input=text, text=True, check=True, capture_output=True)

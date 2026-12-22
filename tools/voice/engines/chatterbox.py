"""Chatterbox Multilingual (Resemble AI, MIT, Lizenztext: public/licenses/chatterbox.txt).

Läuft lokal auf der Grafikkarte (CUDA), Python-Umgebung im Werkzeugordner:
  <werkzeuge>/voice/venv  mit  pip install chatterbox-tts
Jede erzeugte Datei trägt das unhörbare Perth-Wasserzeichen von Resemble AI.
"""
import inspect
from pathlib import Path


class Chatterbox:
    name = "chatterbox"

    def load(self, cfg, tools):
        import torch  # noqa: F401  (erst hier: die Liste läuft ohne torch)
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        self.torch = torch
        self.tools = Path(tools)
        self.language = cfg.get("language", "de")
        device = "cuda" if torch.cuda.is_available() else "cpu"
        if device == "cpu":
            print("Hinweis: keine Grafikkarte gefunden, Chatterbox läuft auf dem Prozessor (sehr langsam).")
        try:
            self.model = ChatterboxMultilingualTTS.from_pretrained(device=device, t3_model="v3")
        except TypeError:  # ältere Fassung ohne Auswahl des Checkpoints
            self.model = ChatterboxMultilingualTTS.from_pretrained(device=device)
        self.accepts = set(inspect.signature(self.model.generate).parameters)

    def say(self, text, voice, out_wav):
        import torchaudio
        self.torch.manual_seed(int(voice.get("seed", 0)))  # gleiche Zeile, gleiche Stimme: reproduzierbar
        ref = self.tools / voice["ref"] if voice.get("ref") else None
        if ref is not None and not ref.is_file():
            raise SystemExit(f"Referenzaufnahme fehlt: {ref}")
        want = {
            "language_id": self.language,
            "audio_prompt_path": str(ref) if ref else None,
            "exaggeration": voice.get("exaggeration"),
            "cfg_weight": voice.get("cfg_weight"),
            "temperature": voice.get("temperature"),
        }
        args = {k: v for k, v in want.items() if v is not None and k in self.accepts}
        wav = self.model.generate(text, **args)
        torchaudio.save(str(out_wav), wav, self.model.sr)

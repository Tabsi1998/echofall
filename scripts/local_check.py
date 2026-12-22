#!/usr/bin/env python3
"""Lokale Pruefung vor jedem Push: Build, Tests, Werkzeug-Tests, Geheimnis-Suche.

Aufruf: python scripts/local_check.py
Ergebnis steht zusaetzlich in logs/local_check-<zeit>-<pid>.log (nicht im Repo).
"""
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG = ROOT / "logs" / f"local_check-{time.strftime('%Y%m%d-%H%M%S')}-{os.getpid()}.log"
NPM = "npm.cmd" if os.name == "nt" else "npm"

# Einfache Muster fuer den Fall, dass gitleaks nicht installiert ist.
SECRET = re.compile(
    r"(-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9_-]{30,}|AKIA[0-9A-Z]{16}"
    r"|(password|passwort|secret|token|api[_-]?key)\s*[:=]\s*['\"][^'\"\s]{12,}['\"])",
    re.I,
)
TEXT = {".ts", ".js", ".mjs", ".cjs", ".json", ".md", ".html", ".css", ".py", ".ps1", ".yml", ".yaml", ".txt", ".env"}


def log(text: str) -> None:
    print(text, flush=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(text + "\n")


def run(name: str, cmd: list[str]) -> bool:
    log(f"\n== {name}: {' '.join(cmd)}")
    start = time.time()
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (p.stdout + p.stderr).strip()
    if out:
        log(out[-4000:])
    ok = p.returncode == 0
    log(f"-- {name}: {'OK' if ok else 'FEHLER'} ({time.time() - start:.1f} s)")
    return ok


def secrets() -> bool:
    if shutil.which("gitleaks"):
        return run("Geheimnisse (gitleaks)", ["gitleaks", "dir", ".", "--no-banner", "--redact"])
    log("\n== Geheimnisse (einfache Suche, gitleaks nicht gefunden)")
    files = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True).stdout.split("\n")
    hits = []
    for name in files:
        path = ROOT / name
        if path.suffix.lower() not in TEXT or name.startswith("public/vendor/") or name == "scripts/local_check.py" or not path.is_file():
            continue
        for nr, line in enumerate(path.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
            if SECRET.search(line):
                hits.append(f"{name}:{nr}")
    for h in hits:
        log("  Verdacht: " + h)
    log(f"-- Geheimnisse: {'OK' if not hits else 'FEHLER'}")
    return not hits


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # Windows-Konsole ist sonst cp1252
    LOG.parent.mkdir(exist_ok=True)
    results = {
        "Build": run("Build", [NPM, "run", "build"]),
        "Tests": run("Tests", [NPM, "test"]),
        # Werkzeuge in Python (Stimmen-Pipeline #20), nur Standardbibliothek; der ffmpeg-Teil läuft, wenn ffmpeg da ist
        "Werkzeug-Tests": run("Werkzeug-Tests", [sys.executable, "-B", "-m", "unittest", "discover", "-s", "tools/voice", "-p", "test_*.py"]),
        "Geheimnisse": secrets(),
    }
    log("\n== Ergebnis")
    for name, ok in results.items():
        log(f"  {name}: {'OK' if ok else 'FEHLER'}")
    log(f"Log: {LOG}")
    return 0 if all(results.values()) else 1


if __name__ == "__main__":
    sys.exit(main())

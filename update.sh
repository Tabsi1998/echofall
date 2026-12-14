#!/usr/bin/env bash
# ECHOFALL aktualisieren: neuen Stand holen, neu bauen, neu starten.
#   ./update.sh
set -euo pipefail
cd "$(dirname "$0")"
. scripts/server_common.sh

need_docker
[ -f .env ] || { echo "Keine .env gefunden. Zuerst ./install.sh ausführen."; exit 1; }
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Abbruch: Im Ordner gibt es eigene Änderungen an Dateien des Repos:"; git status --short --untracked-files=no
  echo "Bitte zurücknehmen (git restore <datei>) oder sichern, dann noch einmal starten."; exit 1
fi
before=$(git rev-parse --short HEAD)
git pull --ff-only
after=$(git rev-parse --short HEAD)
if [ "$before" = "$after" ] && [ "${1:-}" != "--force" ]; then
  echo "Schon aktuell ($after). Neu bauen trotzdem: ./update.sh --force"
else
  echo "Stand $before → $after. Baue neu …"
  $COMPOSE up -d --build
  docker image prune -f >/dev/null
fi
wait_ready

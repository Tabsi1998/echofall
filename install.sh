#!/usr/bin/env bash
# ECHOFALL installieren: baut das Abbild und startet den Server.
#   git clone https://github.com/Tabsi1998/echofall.git && cd echofall && ./install.sh
set -euo pipefail
cd "$(dirname "$0")"
. scripts/server_common.sh

need_docker
if [ ! -f .env ]; then cp .env.example .env; echo "Einstellungen angelegt: .env (Port, Domain)"; fi
echo "Baue und starte ECHOFALL …"
$COMPOSE up -d --build
wait_ready

# Gemeinsame Teile von install.sh und update.sh. Wird eingebunden, nicht direkt gestartet.
need_docker() {
  command -v docker >/dev/null 2>&1 || { echo "Docker fehlt. Anleitung: https://docs.docker.com/engine/install/"; exit 1; }
  docker info >/dev/null 2>&1 || { echo "Docker läuft nicht oder dieser Benutzer darf es nicht benutzen (Gruppe docker oder sudo)."; exit 1; }
  if docker compose version >/dev/null 2>&1; then COMPOSE="docker compose"
  elif command -v docker-compose >/dev/null 2>&1; then COMPOSE="docker-compose"
  else echo "Docker Compose fehlt. Anleitung: https://docs.docker.com/compose/install/"; exit 1; fi
}
# Wartet, bis der Container sich gesund meldet, und nennt die Adresse.
wait_ready() {
  port=$(grep -E '^PORT=' .env 2>/dev/null | tail -1 | cut -d= -f2 | tr -d '[:space:]"'); port=${port:-3100}
  for _ in $(seq 1 40); do
    state=$(docker inspect -f '{{.State.Health.Status}}' echofall 2>/dev/null || echo fehlt)
    if [ "$state" = healthy ]; then
      echo "ECHOFALL läuft: http://$(hostname -I 2>/dev/null | cut -d' ' -f1 || echo localhost):$port"
      echo "Protokoll: $COMPOSE logs -f   ·   Stoppen: $COMPOSE down   ·   Aktualisieren: ./update.sh"
      return 0
    fi
    sleep 2
  done
  echo "Der Server meldet sich nicht (Zustand: $state). Protokoll:"; $COMPOSE logs --tail 30; exit 1
}

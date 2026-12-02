#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${ROOT_DIR}/dev/docker-compose.yml"
export WP_HOST="${WP_HOST:-localhost}"
export WP_PORT="${WP_PORT:-8080}"

if [[ "$WP_PORT" == "80" ]]; then
  SITE_BASE_URL="http://${WP_HOST}"
else
  SITE_BASE_URL="http://${WP_HOST}:${WP_PORT}"
fi

if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD=(docker compose -f "$COMPOSE_FILE")
elif [[ -x "/Applications/Docker.app/Contents/Resources/cli-plugins/docker-compose" ]]; then
  COMPOSE_CMD=(/Applications/Docker.app/Contents/Resources/cli-plugins/docker-compose -f "$COMPOSE_FILE")
else
  echo "Error: Neither 'docker compose' nor Docker Desktop's docker-compose plugin was found." >&2
  exit 1
fi

PREVIEW_COMPOSE_FILE="${ROOT_DIR}/reference/preview-theme/docker-compose.preview.yml"
if [[ -f "$PREVIEW_COMPOSE_FILE" ]]; then
  COMPOSE_CMD+=(-f "$PREVIEW_COMPOSE_FILE")
fi

ensure_docker_running() {
  if docker info >/dev/null 2>&1; then
    return 0
  fi

  if [[ "$(uname)" == "Darwin" && -d "/Applications/Docker.app" ]]; then
    echo "Docker daemon is not running. Launching Docker Desktop..."
    open -a Docker

    local attempts=0
    until docker info >/dev/null 2>&1; do
      attempts=$((attempts + 1))
      if [[ "$attempts" -ge 30 ]]; then
        echo "Error: Docker daemon did not become ready within 60 seconds. Please open Docker Desktop, complete any setup/login prompts, and try again." >&2
        exit 1
      fi
      sleep 2
    done
    return 0
  fi

  echo "Error: Docker daemon is not running. Start Docker and try again." >&2
  exit 1
}

cmd="${1:-}"
shift || true

case "$cmd" in
  up)
    ensure_docker_running
    "${COMPOSE_CMD[@]}" up -d db wordpress
    "${COMPOSE_CMD[@]}" run --rm --entrypoint sh wpcli /scripts/bootstrap.sh
    ;;
  down)
    ensure_docker_running
    "${COMPOSE_CMD[@]}" down
    ;;
  reset)
    ensure_docker_running
    "${COMPOSE_CMD[@]}" down -v
    ;;
  logs)
    ensure_docker_running
    "${COMPOSE_CMD[@]}" logs -f wordpress "$@"
    ;;
  wp)
    ensure_docker_running
    "${COMPOSE_CMD[@]}" run --rm wpcli "$@"
    ;;
  seed)
    ensure_docker_running
    "${COMPOSE_CMD[@]}" run --rm -e SC_SEED_PRUNE=1 wpcli eval-file /scripts/seed-articles.php --url="${SITE_BASE_URL}/learnmore"
    ;;
  seed-reworked)
    ensure_docker_running
    if [[ ! -d "${ROOT_DIR}/reference/reworked-content/articles" ]]; then
      echo "Error: Reworked content directory not found at ${ROOT_DIR}/reference/reworked-content/articles" >&2
      exit 1
    fi
    "${COMPOSE_CMD[@]}" run --rm \
      -v "${ROOT_DIR}/reference:/reference:ro" \
      -e SC_SEED_DIR=/reference/reworked-content/articles \
      -e SC_SEED_PRUNE=1 \
      wpcli eval-file /scripts/seed-articles.php --url="${SITE_BASE_URL}/learnmore"
    ;;
  *)
    echo "Usage: $0 {up|down|reset|logs|seed|seed-reworked|wp <args...>}" >&2
    exit 1
    ;;
esac

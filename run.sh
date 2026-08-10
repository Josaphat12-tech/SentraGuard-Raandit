#!/usr/bin/env bash
# SentraGuard — Docker stack launcher
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="${ROOT_DIR}/infra"
ENV_FILE="${ROOT_DIR}/.env"
COMPOSE_BASE=(docker compose --env-file "${ENV_FILE}" -f "${INFRA_DIR}/docker-compose.yml")

# ── Colors ────────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

info()    { echo -e "${BLUE}ℹ${NC}  $*"; }
success() { echo -e "${GREEN}✔${NC}  $*"; }
warn()    { echo -e "${YELLOW}⚠${NC}  $*"; }
error()   { echo -e "${RED}✖${NC}  $*" >&2; }
header()  { echo -e "\n${BOLD}${CYAN}── $* ──${NC}\n"; }

# ── Defaults ──────────────────────────────────────────────────────────────────
DO_DEV=false
DO_PROD=false
DO_MIGRATE=false
DO_SEEDS=false
DO_BUILD=false
DO_STOP=false
DO_RESTART=false
DO_LOGS=false
DO_STATUS=false
DO_HELP=false
LOGS_FOLLOW=false
LOGS_SERVICE=""

# ── LAN IP detection ──────────────────────────────────────────────────────────
detect_lan_ip() {
  local ip=""
  # Prefer a real NIC (wifi/ethernet), skip Docker bridges and VPN tunnels
  ip="$(ip -4 -o addr show scope global 2>/dev/null \
    | awk '!/docker|br-|veth|Cloudflare|tun|wg|tailscale/ {gsub(/\/.*/,"",$4); print $4; exit}')" || true
  if [[ -z "${ip}" ]]; then
    # Fall back: first hostname -I address that is not a docker/VPN range host
    for candidate in $(hostname -I 2>/dev/null || true); do
      case "${candidate}" in
        172.17.*|172.18.*|172.19.*|172.20.*|172.21.*|172.22.*|172.23.*|172.24.*|172.25.*|172.16.0.*) continue ;;
        *) ip="${candidate}"; break ;;
      esac
    done
  fi
  if [[ -z "${ip}" ]]; then
    ip="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' | head -1)" || true
  fi
  if [[ -z "${ip}" || "${ip}" == "127.0.0.1" ]]; then
    ip="127.0.0.1"
  fi
  echo "${ip}"
}

load_env() {
  if [[ -f "${ENV_FILE}" ]]; then
    while IFS= read -r line; do
      [[ "${line}" =~ ^[[:space:]]*# ]] && continue
      [[ "${line}" =~ ^[[:space:]]*$ ]] && continue
      local key="${line%%=*}"
      local value="${line#*=}"
      key="${key// /}"
      value="${value#\"}" ; value="${value%\"}"
      value="${value#\'}" ; value="${value%\'}"
      case "${key}" in
        SENTRAGUARD_*|CORS_ORIGINS|NEXT_PUBLIC_*)
          export "${key}=${value}"
          ;;
      esac
    done < "${ENV_FILE}"
  fi

  SENTRAGUARD_WEB_PORT="${SENTRAGUARD_WEB_PORT:-3001}"
  SENTRAGUARD_API_PORT="${SENTRAGUARD_API_PORT:-8020}"
  SENTRAGUARD_MLFLOW_PORT="${SENTRAGUARD_MLFLOW_PORT:-5001}"
  SENTRAGUARD_MINIO_CONSOLE_PORT="${SENTRAGUARD_MINIO_CONSOLE_PORT:-9101}"
  SENTRAGUARD_NGINX_PORT="${SENTRAGUARD_NGINX_PORT:-8080}"
}

configure_lan_env() {
  LAN_IP="$(detect_lan_ip)"

  export NEXT_PUBLIC_API_URL="http://${LAN_IP}:${SENTRAGUARD_API_PORT}"
  export NEXT_PUBLIC_WS_URL="ws://${LAN_IP}:${SENTRAGUARD_API_PORT}"

  local base_cors="${CORS_ORIGINS:-http://localhost:3001,http://localhost:8020}"
  local lan_web="http://${LAN_IP}:${SENTRAGUARD_WEB_PORT}"
  local lan_api="http://${LAN_IP}:${SENTRAGUARD_API_PORT}"

  if [[ "${base_cors}" != *"${lan_web}"* ]]; then
    base_cors="${base_cors},${lan_web},${lan_api}"
  fi
  export CORS_ORIGINS="${base_cors}"
}

COMPOSE_CMD=()

build_compose_cmd() {
  COMPOSE_CMD=("${COMPOSE_BASE[@]}")
  if [[ "${DO_PROD}" == true ]]; then
    COMPOSE_CMD+=(-f "${INFRA_DIR}/docker-compose.prod.yml")
  fi
}

run_compose() {
  build_compose_cmd
  "${COMPOSE_CMD[@]}" "$@"
}

ensure_env_file() {
  if [[ ! -f "${ENV_FILE}" ]]; then
    if [[ -f "${ROOT_DIR}/.env.example" ]]; then
      warn ".env not found — copying from .env.example"
      cp "${ROOT_DIR}/.env.example" "${ENV_FILE}"
    else
      error ".env not found. Run: cp .env.example .env"
      exit 1
    fi
  fi
}

print_help() {
  cat <<'EOF'
SentraGuard — Docker stack launcher

Usage:
  ./run.sh [FLAGS]

Flags (combinable):
  --dev        Start development stack (hot reload, dev web target)
  --prod       Start production-oriented stack (nginx reverse proxy, prod web build)
  --migrate    Run Alembic database migrations
  --seeds      Seed demo data (roles, users, sample emails)
  --build      Rebuild Docker images before starting
  --stop       Stop all SentraGuard containers
  --restart    Restart the stack (stop + start with last mode)
  --logs       Show container logs (add -f to follow, optional service name)
  --status     Show container status and health
  --help       Show this help text

Examples:
  ./run.sh --dev                          Start dev stack
  ./run.sh --dev --migrate --seeds        Start dev, migrate, seed
  ./run.sh --prod --build                 Build and start prod stack
  ./run.sh --stop                         Stop everything
  ./run.sh --logs -f api                  Follow API logs
  ./run.sh --status                       Check container health

LAN access:
  Services bind to 0.0.0.0 so other devices on your network can connect.
  run.sh auto-detects your LAN IP and prints accessible URLs at startup.
  Set NEXT_PUBLIC_API_URL / CORS_ORIGINS in .env for persistent LAN config.

Default ports (isolated from other projects):
  Web: 3001   API: 8020   Postgres: 5443   Redis: 6390
  MLflow: 5001   MinIO console: 9101   Nginx (prod): 8080
EOF
}

parse_args() {
  if [[ $# -eq 0 ]]; then
    DO_DEV=true
    return
  fi

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --dev)       DO_DEV=true ;;
      --prod)      DO_PROD=true ;;
      --migrate)   DO_MIGRATE=true ;;
      --seeds)     DO_SEEDS=true ;;
      --build)     DO_BUILD=true ;;
      --stop)      DO_STOP=true ;;
      --restart)   DO_RESTART=true ;;
      --logs)      DO_LOGS=true ;;
      --status)    DO_STATUS=true ;;
      --help|-h)   DO_HELP=true ;;
      -f)          LOGS_FOLLOW=true; shift; continue ;;
      api|web|postgres|redis|minio|mlflow|celery-worker|celery-beat|nginx)
        LOGS_SERVICE="$1" ;;
      *)
        error "Unknown flag or argument: $1"
        echo "Run ./run.sh --help for usage."
        exit 1
        ;;
    esac
    shift
  done

  # Default to dev if only action flags like --migrate/--seeds without --dev/--prod
  if [[ "${DO_DEV}" == false && "${DO_PROD}" == false \
        && "${DO_STOP}" == false && "${DO_LOGS}" == false \
        && "${DO_STATUS}" == false && "${DO_RESTART}" == false ]]; then
    DO_DEV=true
  fi

  if [[ "${DO_DEV}" == true && "${DO_PROD}" == true ]]; then
    error "Cannot use --dev and --prod together."
    exit 1
  fi
}

wait_for_api() {
  local retries=30
  local url="http://127.0.0.1:${SENTRAGUARD_API_PORT}/health"
  info "Waiting for API health at ${url} ..."
  for ((i=1; i<=retries; i++)); do
    if curl -sf "${url}" >/dev/null 2>&1; then
      success "API is healthy"
      return 0
    fi
    sleep 2
  done
  warn "API health check timed out — check logs with: ./run.sh --logs api"
  return 1
}

wait_for_web() {
  local retries=30
  local url="http://127.0.0.1:${SENTRAGUARD_WEB_PORT}/"
  info "Waiting for web frontend at ${url} ..."
  for ((i=1; i<=retries; i++)); do
    local code
    code="$(curl -sf -o /dev/null -w '%{http_code}' "${url}" 2>/dev/null || echo "000")"
    if [[ "${code}" =~ ^(200|307|308)$ ]]; then
      success "Web frontend is responding (HTTP ${code})"
      return 0
    fi
    sleep 2
  done
  warn "Web health check timed out — check logs with: ./run.sh --logs web"
  return 1
}

run_migrate() {
  header "Database migrations"
  if docker ps --format '{{.Names}}' | grep -q '^sentraguard-api$'; then
    docker exec sentraguard-api alembic upgrade head
    success "Migrations applied"
  else
    run_compose run --rm api alembic upgrade head
    success "Migrations applied (one-off container)"
  fi
}

run_seeds() {
  header "Seeding database"
  if docker ps --format '{{.Names}}' | grep -q '^sentraguard-api$'; then
    docker exec -e PYTHONPATH=/app sentraguard-api python scripts/seed.py
    success "Database seeded"
  else
    run_compose run --rm -e PYTHONPATH=/app api python scripts/seed.py
    success "Database seeded (one-off container)"
  fi
}

cmd_stop() {
  header "Stopping SentraGuard stack"
  docker compose --env-file "${ENV_FILE}" \
    -f "${INFRA_DIR}/docker-compose.yml" \
    -f "${INFRA_DIR}/docker-compose.prod.yml" \
    down 2>/dev/null || \
  docker compose --env-file "${ENV_FILE}" \
    -f "${INFRA_DIR}/docker-compose.yml" \
    down
  success "Stack stopped"
}

cmd_logs() {
  local -a args=(logs)
  [[ "${LOGS_FOLLOW}" == true ]] && args+=(-f)
  [[ -n "${LOGS_SERVICE}" ]] && args+=("${LOGS_SERVICE}")
  run_compose "${args[@]}"
}

cmd_status() {
  header "Container status"
  docker ps --filter "name=sentraguard-" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
  echo ""
  print_urls
}

print_urls() {
  header "Access URLs"
  echo -e "  ${BOLD}Localhost${NC}"
  echo -e "    Web:     http://localhost:${SENTRAGUARD_WEB_PORT}"
  echo -e "    API:     http://localhost:${SENTRAGUARD_API_PORT}"
  echo -e "    API Docs:http://localhost:${SENTRAGUARD_API_PORT}/docs"
  echo -e "    MLflow:  http://localhost:${SENTRAGUARD_MLFLOW_PORT}"
  echo -e "    MinIO:   http://localhost:${SENTRAGUARD_MINIO_CONSOLE_PORT}"
  if [[ "${DO_PROD}" == true ]]; then
    echo -e "    Nginx:   http://localhost:${SENTRAGUARD_NGINX_PORT}"
  fi
  echo ""
  if [[ "${LAN_IP}" != "127.0.0.1" ]]; then
    echo -e "  ${BOLD}LAN (${LAN_IP})${NC} — use from other devices on your network"
    echo -e "    Web:     http://${LAN_IP}:${SENTRAGUARD_WEB_PORT}"
    echo -e "    API:     http://${LAN_IP}:${SENTRAGUARD_API_PORT}"
    echo -e "    API Docs:http://${LAN_IP}:${SENTRAGUARD_API_PORT}/docs"
    if [[ "${DO_PROD}" == true ]]; then
      echo -e "    Nginx:   http://${LAN_IP}:${SENTRAGUARD_NGINX_PORT}"
    fi
  else
    warn "Could not detect LAN IP — only localhost URLs available"
  fi
}

cmd_start() {
  local mode="development"
  [[ "${DO_PROD}" == true ]] && mode="production"

  header "Starting SentraGuard (${mode})"
  info "LAN IP: ${LAN_IP}"
  info "CORS_ORIGINS: ${CORS_ORIGINS}"
  info "NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL}"

  local -a up_args=(up -d)
  [[ "${DO_BUILD}" == true ]] && up_args=(up -d --build)

  run_compose "${up_args[@]}"
  success "Containers started"

  if [[ "${DO_MIGRATE}" == true ]]; then
    sleep 3
    run_migrate
  fi

  if [[ "${DO_SEEDS}" == true ]]; then
    run_seeds
  fi

  wait_for_api || true
  wait_for_web || true
  print_urls
}

cmd_restart() {
  cmd_stop
  DO_DEV=true
  [[ -f "${ROOT_DIR}/.runsh_last_mode" ]] && \
    [[ "$(cat "${ROOT_DIR}/.runsh_last_mode")" == "prod" ]] && DO_PROD=true && DO_DEV=false
  cmd_start
}

# ── Main ──────────────────────────────────────────────────────────────────────
main() {
  parse_args "$@"

  if [[ "${DO_HELP}" == true ]]; then
    print_help
    exit 0
  fi

  ensure_env_file
  load_env
  configure_lan_env

  if [[ "${DO_STOP}" == true ]]; then
    cmd_stop
    exit 0
  fi

  if [[ "${DO_LOGS}" == true ]]; then
    cmd_logs
    exit 0
  fi

  if [[ "${DO_STATUS}" == true ]]; then
    cmd_status
    exit 0
  fi

  if [[ "${DO_RESTART}" == true ]]; then
    cmd_restart
    exit 0
  fi

  if [[ "${DO_PROD}" == true ]]; then
    echo "prod" > "${ROOT_DIR}/.runsh_last_mode"
  else
    echo "dev" > "${ROOT_DIR}/.runsh_last_mode"
  fi

  cmd_start
}

main "$@"

#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 部署 / 更新单个应用服务。
#
# 只做「拉取镜像 → 迁移 → 滚动替换 → 健康检查 → 失败回滚」。
# **不在服务器构建镜像**（ADR-0003）—— 2 GiB 内存会 OOM。
#
# 用法：  ./deploy.sh <portal-web|api|all> <version>
# 示例：  ./deploy.sh api 0.1.0
#         ./deploy.sh all git-a1b2c3d
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

ONENOVA_ROOT="${ONENOVA_ROOT:-/opt/onenovalab}"
SERVICE="${1:-}"
VERSION="${2:-}"

log()  { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die()  { printf '[ERROR] %s\n' "$*" >&2; exit 1; }
usage(){ die "用法：$0 <portal-web|api|all> <version>"; }

[[ -n "${SERVICE}" && -n "${VERSION}" ]] || usage
[[ "${SERVICE}" =~ ^(portal-web|api|all)$ ]] || usage

# 生产必须固定到明确版本或 git SHA，latest 不可作为唯一版本依据
[[ "${VERSION}" == "latest" ]] && die "生产部署不接受 latest，请使用明确版本或 git-<short-sha>"

cd "${ONENOVA_ROOT}"
[[ -f docker-compose.yml ]] || die "找不到 ${ONENOVA_ROOT}/docker-compose.yml"

ENV_FILE="${ONENOVA_ROOT}/.env"
[[ -f "${ENV_FILE}" ]] || die "找不到 ${ENV_FILE}（需含 ACR_REGISTRY / ACR_NAMESPACE / 版本变量）"

# 记录当前版本，供失败回滚
PREV_WEB="$(grep -E '^WEB_VERSION=' "${ENV_FILE}" | cut -d= -f2- || true)"
PREV_API="$(grep -E '^API_VERSION=' "${ENV_FILE}" | cut -d= -f2- || true)"
log "当前版本：portal-web=${PREV_WEB:-未知}  api=${PREV_API:-未知}"

set_version() {
  local key="$1" value="$2"
  if grep -qE "^${key}=" "${ENV_FILE}"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "${ENV_FILE}"
  else
    printf '%s=%s\n' "${key}" "${value}" >> "${ENV_FILE}"
  fi
}

restore_versions() {
  log "回滚版本变量 ..."
  [[ -n "${PREV_WEB}" ]] && set_version WEB_VERSION "${PREV_WEB}"
  [[ -n "${PREV_API}" ]] && set_version API_VERSION "${PREV_API}"
  docker compose up -d --remove-orphans || true
}

TARGETS=()
case "${SERVICE}" in
  portal-web) set_version WEB_VERSION "${VERSION}"; TARGETS=(portal-web) ;;
  api)        set_version API_VERSION "${VERSION}"; TARGETS=(api) ;;
  all)        set_version WEB_VERSION "${VERSION}"
              set_version API_VERSION "${VERSION}"
              TARGETS=(api portal-web) ;;
esac

log "拉取镜像 ..."
docker compose pull "${TARGETS[@]}" || { restore_versions; die "镜像拉取失败"; }

# 数据库迁移单独执行，不放在应用启动时（避免竞争与启动期内存尖峰）
if [[ " ${TARGETS[*]} " == *" api "* ]]; then
  log "执行数据库迁移 ..."
  if ! docker compose run --rm --no-deps --entrypoint /app/migrate api; then
    restore_versions
    die "数据库迁移失败，已回滚版本变量。注意：迁移可能已部分应用，请检查数据库状态"
  fi
fi

log "滚动替换 ${TARGETS[*]} ..."
docker compose up -d --remove-orphans "${TARGETS[@]}" || { restore_versions; die "容器启动失败"; }

log "等待健康检查（最多 120 秒）..."
DEADLINE=$(( $(date +%s) + 120 ))
while :; do
  UNHEALTHY=0
  for svc in "${TARGETS[@]}"; do
    CID="$(docker compose ps -q "${svc}")"
    [[ -n "${CID}" ]] || { UNHEALTHY=1; break; }
    STATE="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "${CID}")"
    [[ "${STATE}" == "healthy" || "${STATE}" == "none" ]] || { UNHEALTHY=1; break; }
  done
  [[ ${UNHEALTHY} -eq 0 ]] && break
  if (( $(date +%s) > DEADLINE )); then
    log "健康检查超时，最近日志："
    docker compose logs --tail 50 "${TARGETS[@]}" || true
    restore_versions
    die "部署失败，已回滚到上一版本"
  fi
  sleep 5
done

log "健康检查通过。"

# 外部可达性验证（经 Nginx，走真实域名）
log "验证 https://onenovalab.com/api/health ..."
if curl -fsS --max-time 10 https://onenovalab.com/api/health | grep -q '"status"'; then
  log "外部健康检查通过。"
else
  log "⚠ 外部健康检查未通过，请人工确认 Nginx 路由与证书。"
fi

log "清理悬空镜像 ..."
docker image prune -f >/dev/null || true

log "部署完成：${SERVICE} → ${VERSION}"

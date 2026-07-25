#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 回滚到 backup-deployment.sh 生成的某个备份。
#
# 用法：  ./rollback-deployment.sh [备份目录]
#         不给参数时使用 backups/deployment/LATEST 记录的最近一次备份。
#
# 回滚前会先把**当前状态**再备份一次到 pre-rollback/，
# 这样回滚本身也是可逆的。
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

ONENOVA_ROOT="${ONENOVA_ROOT:-/opt/onenovalab}"
BACKUP_ROOT="${ONENOVA_ROOT}/backups/deployment"

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf '[ERROR] %s\n' "$*" >&2; exit 1; }

SOURCE="${1:-}"
if [[ -z "${SOURCE}" ]]; then
  [[ -f "${BACKUP_ROOT}/LATEST" ]] || die "未指定备份目录，且找不到 ${BACKUP_ROOT}/LATEST"
  SOURCE="$(cat "${BACKUP_ROOT}/LATEST")"
fi
[[ -d "${SOURCE}" ]] || die "备份目录不存在：${SOURCE}"

log "将回滚到：${SOURCE}"
if [[ -f "${SOURCE}/runtime-snapshot.txt" ]]; then
  log "该备份的运行时快照："
  sed 's/^/    /' "${SOURCE}/runtime-snapshot.txt"
fi

read -r -p "确认回滚？输入 yes 继续：" CONFIRM
[[ "${CONFIRM}" == "yes" ]] || die "已取消"

# 回滚前先保存当前状态，保证回滚可逆
log "先备份当前状态到 pre-rollback/ ..."
"$(dirname "$0")/backup-deployment.sh" "${ONENOVA_ROOT}/backups/pre-rollback" >/dev/null

# 恢复配置
for f in docker-compose.yml docker-compose.yaml compose.yml compose.yaml; do
  [[ -f "${SOURCE}/${f}" ]] && cp -a "${SOURCE}/${f}" "${ONENOVA_ROOT}/" && log "已恢复 ${f}"
done

if [[ -d "${SOURCE}/nginx" ]]; then
  rm -rf "${ONENOVA_ROOT}/nginx"
  cp -a "${SOURCE}/nginx" "${ONENOVA_ROOT}/nginx"
  log "已恢复 nginx/"
fi

if [[ -d "${SOURCE}/env" ]]; then
  rm -rf "${ONENOVA_ROOT}/env"
  cp -a "${SOURCE}/env" "${ONENOVA_ROOT}/env"
  chmod -R go-rwx "${ONENOVA_ROOT}/env"
  log "已恢复 env/"
fi

cd "${ONENOVA_ROOT}"

# 配置语法必须先过，否则 nginx 起不来会连带整站不可用
if docker compose ps --services 2>/dev/null | grep -qx nginx; then
  log "校验 Nginx 配置 ..."
  docker compose exec -T nginx nginx -t || die "Nginx 配置校验失败，请人工介入"
fi

log "重建服务 ..."
docker compose up -d --remove-orphans

log "等待健康检查 ..."
sleep 10
docker compose ps

log "回滚完成。请手动验证 https://onenovalab.com 是否正常。"

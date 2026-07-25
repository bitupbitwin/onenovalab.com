#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 备份当前生产部署配置。
#
# 必须在**任何**修改 /opt/onenovalab 之前执行。
# 备份的是配置与静态页，不含数据库（数据库备份见 backup-database.sh）。
#
# 用法：  ./backup-deployment.sh [备份根目录]
# 默认：  /opt/onenovalab/backups/deployment
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

ONENOVA_ROOT="${ONENOVA_ROOT:-/opt/onenovalab}"
BACKUP_ROOT="${1:-${ONENOVA_ROOT}/backups/deployment}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
TARGET="${BACKUP_ROOT}/${STAMP}"

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf '[ERROR] %s\n' "$*" >&2; exit 1; }

[[ -d "${ONENOVA_ROOT}" ]] || die "项目目录不存在：${ONENOVA_ROOT}"

mkdir -p "${TARGET}"
log "备份目标：${TARGET}"

# 1) Compose 文件
for f in docker-compose.yml docker-compose.yaml compose.yml compose.yaml; do
  if [[ -f "${ONENOVA_ROOT}/${f}" ]]; then
    cp -a "${ONENOVA_ROOT}/${f}" "${TARGET}/"
    log "已备份 ${f}"
  fi
done

# 2) Nginx 配置与静态页（含当前正在服务的 index.html）
if [[ -d "${ONENOVA_ROOT}/nginx" ]]; then
  cp -a "${ONENOVA_ROOT}/nginx" "${TARGET}/nginx"
  log "已备份 nginx/（含 conf.d 与 html）"
fi

# 3) 环境变量文件（含密钥，权限收紧）
if [[ -d "${ONENOVA_ROOT}/env" ]]; then
  cp -a "${ONENOVA_ROOT}/env" "${TARGET}/env"
  chmod -R go-rwx "${TARGET}/env"
  log "已备份 env/（权限已收紧为仅属主可读）"
fi

# 4) 运行时快照，便于回滚时确认当时跑的是哪些镜像
{
  echo "# 备份时间(UTC): $(date -u +%FT%TZ)"
  echo "# 主机: $(hostname)"
  echo
  echo "## docker compose ps"
  (cd "${ONENOVA_ROOT}" && docker compose ps --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}' 2>&1) || true
  echo
  echo "## 运行中容器镜像摘要"
  docker ps --format '{{.Names}}\t{{.Image}}\t{{.ID}}' 2>&1 || true
} > "${TARGET}/runtime-snapshot.txt"
log "已记录运行时快照"

# 5) 证书元信息（只记录到期时间等，**不复制证书与私钥**）
if [[ -d /etc/letsencrypt/live ]]; then
  {
    echo "# 证书元信息（不含私钥）"
    for cert in /etc/letsencrypt/live/*/cert.pem; do
      [[ -e "${cert}" ]] || continue
      echo "== ${cert}"
      openssl x509 -in "${cert}" -noout -subject -enddate -issuer 2>&1 || true
    done
  } > "${TARGET}/certificate-info.txt"
  log "已记录证书元信息（未复制私钥）"
fi

printf '%s\n' "${TARGET}" > "${BACKUP_ROOT}/LATEST"
log "备份完成。回滚使用：./rollback-deployment.sh ${TARGET}"

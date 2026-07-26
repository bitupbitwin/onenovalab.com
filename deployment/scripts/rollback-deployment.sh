#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 回滚到 backup-deployment.sh 生成的某个备份。
#
# 用法：
#   ./rollback-deployment.sh --dry-run [备份目录]   只演练，不改动任何东西
#   ./rollback-deployment.sh           [备份目录]   实际回滚
#
# 不给备份目录时使用 backups/deployment/LATEST 记录的最近一次。
#
# 回滚前会先把**当前状态**再备份一次到 pre-rollback/，因此回滚本身也可逆。
#
# 恢复顺序（务必按此顺序，Nginx 最后动 —— 它是唯一对外的服务）：
#   1. 校验备份完整性（SHA256SUMS）
#   2. 备份当前状态到 pre-rollback/
#   3. 恢复 compose 文件与 env/
#   4. 恢复 nginx/ 配置与静态页
#   5. 校验 Nginx 配置语法（不通过则中止，不 reload）
#   6. docker compose up -d 重建应用容器
#   7. reload Nginx（而非 restart，避免断开现有连接）
#   8. 人工验证 https://onenovalab.com
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

ONENOVA_ROOT="${ONENOVA_ROOT:-/opt/onenovalab}"
BACKUP_ROOT="${ONENOVA_ROOT}/backups/deployment"
DRY_RUN=0

log()  { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die()  { printf '[ERROR] %s\n' "$*" >&2; exit 1; }
step() { printf '\n--- %s ---\n' "$*"; }
run()  {
    if [ "${DRY_RUN}" -eq 1 ]; then printf '  [dry-run] %s\n' "$*"
    else eval "$@"; fi
}

[ "${1:-}" = "--dry-run" ] && { DRY_RUN=1; shift; }

SOURCE="${1:-}"
if [ -z "${SOURCE}" ]; then
    [ -f "${BACKUP_ROOT}/LATEST" ] || die "未指定备份目录，且找不到 ${BACKUP_ROOT}/LATEST"
    SOURCE="$(cat "${BACKUP_ROOT}/LATEST")"
fi
[ -d "${SOURCE}" ] || die "备份目录不存在：${SOURCE}"

[ "${DRY_RUN}" -eq 1 ] && printf '\n===== DRY RUN：不会改动任何文件或容器 =====\n'
log "回滚源：${SOURCE}"

# ── 1) 校验备份完整性 ──────────────────────────────────────────────
step "1/8 校验备份完整性"
if [ -f "${SOURCE}/SHA256SUMS" ]; then
    if ( cd "${SOURCE}" && sha256sum -c --quiet SHA256SUMS 2>/dev/null ); then
        log "SHA256 校验通过（$(wc -l < "${SOURCE}/SHA256SUMS") 个文件）"
    else
        die "备份完整性校验失败，拒绝用可能损坏的备份回滚。"
    fi
else
    die "备份中缺少 SHA256SUMS，无法确认完整性，拒绝回滚。"
fi

if [ -f "${SOURCE}/runtime-snapshot.txt" ]; then
    log "该备份采集时的运行状态："
    sed -n '1,12p' "${SOURCE}/runtime-snapshot.txt" | sed 's/^/    /'
fi

# ── 2) 备份当前状态（使回滚可逆）────────────────────────────────────
step "2/8 备份当前状态到 pre-rollback/"
if [ "${DRY_RUN}" -eq 0 ]; then
    read -r -p "确认回滚？输入 yes 继续：" CONFIRM
    [ "${CONFIRM}" = "yes" ] || die "已取消"
fi
run "\"$(dirname "$0")/backup-deployment.sh\" \"${ONENOVA_ROOT}/backups/pre-rollback\" >/dev/null"
log "当前状态已保存（回滚本身可逆）"

# ── 3) 恢复 compose 与 env ─────────────────────────────────────────
step "3/8 恢复 compose 文件与 env/"
for f in docker-compose.yml docker-compose.yaml compose.yml compose.yaml; do
    [ -f "${SOURCE}/${f}" ] && { run "cp -a '${SOURCE}/${f}' '${ONENOVA_ROOT}/'"; log "恢复 ${f}"; }
done
if [ -d "${SOURCE}/env" ]; then
    run "rm -rf '${ONENOVA_ROOT}/env'"
    run "cp -a '${SOURCE}/env' '${ONENOVA_ROOT}/env'"
    run "chmod -R go-rwx '${ONENOVA_ROOT}/env'"
    log "恢复 env/"
fi

# ── 4) 恢复 Nginx 配置与静态页 ─────────────────────────────────────
step "4/8 恢复 nginx/"
if [ -d "${SOURCE}/nginx" ]; then
    run "rm -rf '${ONENOVA_ROOT}/nginx'"
    run "cp -a '${SOURCE}/nginx' '${ONENOVA_ROOT}/nginx'"
    log "恢复 nginx/（conf.d 与 html）"
fi

# ── 5) 校验 Nginx 配置（不通过则中止，绝不 reload）──────────────────
step "5/8 校验 Nginx 配置语法"
if [ "${DRY_RUN}" -eq 1 ]; then
    printf '  [dry-run] docker compose exec -T nginx nginx -t\n'
else
    cd "${ONENOVA_ROOT}"
    if docker compose ps --services 2>/dev/null | grep -qx nginx; then
        docker compose exec -T nginx nginx -t \
            || die "Nginx 配置校验失败。**未执行 reload，线上仍在用旧配置。** 请人工介入。"
        log "nginx -t 通过"
    else
        log "nginx 容器未运行，跳过校验（将在下一步启动）"
    fi
fi

# ── 6) 重建应用容器 ────────────────────────────────────────────────
step "6/8 重建容器"
run "cd '${ONENOVA_ROOT}' && docker compose up -d --remove-orphans"

# ── 7) reload Nginx ────────────────────────────────────────────────
step "7/8 reload Nginx"
# 用 reload 而非 restart：不断开现有连接，且配置有问题时旧 worker 仍在服务
run "cd '${ONENOVA_ROOT}' && docker compose exec -T nginx nginx -s reload"

# ── 8) 人工验证 ────────────────────────────────────────────────────
step "8/8 人工验证"
if [ "${DRY_RUN}" -eq 1 ]; then
    printf '  [dry-run] 演练结束，未改动任何内容。\n'
    printf '  实际回滚请去掉 --dry-run。\n'
else
    sleep 8
    docker compose ps
    echo
    echo "请手动确认："
    echo "  curl -I https://onenovalab.com"
    echo "  浏览器打开 https://onenovalab.com 确认页面与证书正常"
    echo
    echo "若本次回滚也需撤销：./rollback-deployment.sh ${ONENOVA_ROOT}/backups/pre-rollback/<最新时间戳>"
fi

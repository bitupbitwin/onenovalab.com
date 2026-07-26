#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 备份当前生产部署状态。**必须在任何修改 /opt/onenovalab 之前执行。**
#
# 覆盖范围以服务器真实目录为准：
#   /opt/onenovalab/docker-compose.yml
#   /opt/onenovalab/nginx/conf.d/default.conf
#   /opt/onenovalab/nginx/html/index.html
#   容器与镜像信息、端口监听、compose 状态、证书元信息
#
# ⚠ 安全红线：**绝不把 Let's Encrypt 私钥复制进备份目录。**
#   私钥留在 /etc/letsencrypt（权限受控），这里只记录路径、权限、
#   到期时间与**公开证书**的指纹，足以判断证书是否被替换。
#
# 用法：  ./backup-deployment.sh [备份根目录]
# 默认：  /opt/onenovalab/backups/deployment
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

ONENOVA_ROOT="${ONENOVA_ROOT:-/opt/onenovalab}"
BACKUP_ROOT="${1:-${ONENOVA_ROOT}/backups/deployment}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"          # UTC 时间戳
TARGET="${BACKUP_ROOT}/${STAMP}"
MIN_FREE_MB="${MIN_FREE_MB:-500}"

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf '[ERROR] %s\n' "$*" >&2; exit 1; }

[ -d "${ONENOVA_ROOT}" ] || die "项目目录不存在：${ONENOVA_ROOT}"

# ── 磁盘空间检查（备份前）───────────────────────────────────────────
FREE_MB="$(df -Pm "${ONENOVA_ROOT}" | awk 'NR==2 {print $4}')"
log "可用磁盘：${FREE_MB} MB（要求 ≥ ${MIN_FREE_MB} MB）"
[ "${FREE_MB}" -ge "${MIN_FREE_MB}" ] \
    || die "磁盘可用空间不足（${FREE_MB} MB < ${MIN_FREE_MB} MB），拒绝备份。"

mkdir -p "${TARGET}"
chmod 700 "${TARGET}"
log "备份目标：${TARGET}"

# ── 1) Compose 文件 ────────────────────────────────────────────────
FOUND_COMPOSE=0
for f in docker-compose.yml docker-compose.yaml compose.yml compose.yaml; do
    if [ -f "${ONENOVA_ROOT}/${f}" ]; then
        cp -a "${ONENOVA_ROOT}/${f}" "${TARGET}/"
        log "已备份 ${f}"
        FOUND_COMPOSE=1
    fi
done
[ "${FOUND_COMPOSE}" -eq 1 ] || die "未找到任何 compose 文件，疑似目录不对，中止。"

# ── 2) Nginx 配置与静态页（含当前正在服务的 index.html）────────────
if [ -d "${ONENOVA_ROOT}/nginx" ]; then
    cp -a "${ONENOVA_ROOT}/nginx" "${TARGET}/nginx"
    log "已备份 nginx/（conf.d 与 html）"
    [ -f "${TARGET}/nginx/conf.d/default.conf" ] || log "  注意：未见 conf.d/default.conf"
    [ -f "${TARGET}/nginx/html/index.html" ]     || log "  注意：未见 html/index.html"
else
    die "未找到 ${ONENOVA_ROOT}/nginx，中止。"
fi

# ── 3) 环境变量文件（含密钥，权限收紧）──────────────────────────────
if [ -d "${ONENOVA_ROOT}/env" ]; then
    cp -a "${ONENOVA_ROOT}/env" "${TARGET}/env"
    chmod -R go-rwx "${TARGET}/env"
    log "已备份 env/（权限 700）"
fi

# ── 4) 运行时快照：容器、镜像、端口、compose 状态 ───────────────────
{
    echo "# 采集时间(UTC): $(date -u +%FT%TZ)"
    echo "# 主机: $(hostname)"
    echo
    echo "## docker compose ps"
    (cd "${ONENOVA_ROOT}" && docker compose ps --all 2>&1) || echo "(失败)"
    echo
    echo "## 运行中容器（名称 / 镜像 / 镜像ID / 状态）"
    docker ps -a --format '{{.Names}}\t{{.Image}}\t{{.ID}}\t{{.Status}}' 2>&1 || echo "(失败)"
    echo
    echo "## 镜像及其 RepoDigest —— 回滚时据此还原到同一字节镜像"
    docker images --digests --format '{{.Repository}}:{{.Tag}}\t{{.Digest}}\t{{.ID}}\t{{.Size}}' 2>&1 || echo "(失败)"
    echo
    echo "## 端口监听"
    (ss -tulpn 2>/dev/null || netstat -tulpn 2>/dev/null || echo "(ss/netstat 均不可用)")
    echo
    echo "## docker 端口映射"
    docker ps --format '{{.Names}}\t{{.Ports}}' 2>&1 || echo "(失败)"
    echo
    echo "## 内存与 Swap"
    free -m 2>&1 || echo "(失败)"
    echo
    echo "## 磁盘"
    df -h "${ONENOVA_ROOT}" / 2>&1 || echo "(失败)"
} > "${TARGET}/runtime-snapshot.txt"
log "已记录运行时快照"

# ── 5) 证书元信息（**不复制私钥**）──────────────────────────────────
{
    echo "# 证书元信息 —— 仅路径、权限、到期时间与公开证书指纹"
    echo "# 私钥绝不复制到此处；恢复证书需从 /etc/letsencrypt 或重新签发"
    echo
    for live in /etc/letsencrypt/live/*/; do
        [ -d "${live}" ] || continue
        echo "== ${live}"
        for f in cert.pem chain.pem fullchain.pem privkey.pem; do
            p="${live}${f}"
            [ -e "${p}" ] || continue
            printf '  %-14s ' "${f}"
            stat -c 'mode=%a owner=%U:%G size=%s mtime=%y' "${p}" 2>/dev/null || echo "(stat 失败)"
        done
        if [ -r "${live}cert.pem" ]; then
            echo "  --- 公开证书信息 ---"
            openssl x509 -in "${live}cert.pem" -noout -subject -issuer -startdate -enddate 2>&1 | sed 's/^/  /'
            echo -n "  SHA256 指纹: "
            openssl x509 -in "${live}cert.pem" -noout -fingerprint -sha256 2>&1 | cut -d= -f2-
        fi
        # 私钥只记录哈希用于判断是否被替换，不记录任何内容
        if [ -r "${live}privkey.pem" ]; then
            echo -n "  私钥 SHA256（仅用于比对是否被更换，不含内容）: "
            sha256sum "${live}privkey.pem" 2>/dev/null | awk '{print $1}' || echo "(无读取权限)"
        fi
        echo
    done
} > "${TARGET}/certificate-info.txt"
chmod 600 "${TARGET}/certificate-info.txt"
log "已记录证书元信息（未复制任何私钥）"

# ── 6) 私钥泄漏自检：备份目录里绝不允许出现私钥 ─────────────────────
if grep -rlq -- "-----BEGIN .*PRIVATE KEY-----" "${TARGET}" 2>/dev/null; then
    grep -rl -- "-----BEGIN .*PRIVATE KEY-----" "${TARGET}" 2>/dev/null >&2
    rm -rf "${TARGET}"
    die "备份目录中检测到私钥内容，已删除该备份。这是脚本缺陷，请修复后重试。"
fi
log "私钥泄漏自检通过"

# ── 7) SHA256 清单 ─────────────────────────────────────────────────
( cd "${TARGET}" && find . -type f ! -name SHA256SUMS -print0 \
    | sort -z | xargs -0 sha256sum > SHA256SUMS )
log "已生成 SHA256 清单（$(wc -l < "${TARGET}/SHA256SUMS") 个文件）"

printf '%s\n' "${TARGET}" > "${BACKUP_ROOT}/LATEST"

echo
echo "===== 备份完成 ====="
echo "目录：${TARGET}"
echo "校验：cd ${TARGET} && sha256sum -c SHA256SUMS"
echo "演练：${ONENOVA_ROOT}/scripts/rollback-deployment.sh --dry-run ${TARGET}"
echo "回滚：${ONENOVA_ROOT}/scripts/rollback-deployment.sh ${TARGET}"

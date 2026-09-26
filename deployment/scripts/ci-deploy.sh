#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 由 GitHub Actions 触发的自动部署（服务器端）。
#
# 调用方式：GitHub Actions 以 deploy 用户 SSH 登录，authorized_keys 用
# command= 把该密钥**锁死为只能执行本脚本**（经 sudo），部署参数从 stdin 读入一行：
#
#   <web_tag> <web_digest> <api_tag> <api_digest>
#   例：git-1a2b3c4 sha256:<64 位十六进制> git-1a2b3c4 sha256:<64 位十六进制>
#
# 所以即使 GitHub 上的部署私钥泄露，攻击者也只能让服务器拉取 ACR 里
# **已存在**的某个镜像 digest，无法执行任意命令。
#
# 流程：校验参数 → 备份 .env → 写入新 tag/digest → 拉取 → （api 变更时）迁移
#       → 只重建有变化的服务 → 健康检查 → 经 Nginx 冒烟 → 失败则恢复 .env 并重建
#
# 一次性配置见 docs/runbook/auto-deploy.md。安装位置：
#   /opt/onenovalab/scripts/ci-deploy.sh   属主 root，权限 755
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
umask 077

ONENOVA_ROOT="${ONENOVA_ROOT:-/opt/onenovalab}"
SITE_HOST="www.onenovalab.com"
BACKUP_DIR="${ONENOVA_ROOT}/backups/ci-deploy"
HEALTH_TIMEOUT=150

# 含 Next.js 15.5.4 远程代码执行漏洞（CVE-2025-66478）的 portal-web 镜像，永不启动 ——
# 包括自动回滚时。首尾空格是匹配所需，勿删。
BLOCKED_WEB_DIGESTS=" \
sha256:8fcc63f59055935c718ebf309e7b07834e0a51bcbcaa1652dc1bfdcbc70220c1 \
sha256:c673db9e62289857b78d9f8ca3a403b473870765ce8edd074e2251e86e441db5 \
sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929 "
is_blocked() { [[ "$BLOCKED_WEB_DIGESTS" == *" $1 "* ]]; }

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf '[ERROR] %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "必须经 sudo 以 root 运行"
cd "$ONENOVA_ROOT" || die "找不到 ${ONENOVA_ROOT}"
[ -f docker-compose.yml ] || die "找不到 ${ONENOVA_ROOT}/docker-compose.yml"

if [ -f "${ONENOVA_ROOT}/.env" ]; then
    ENV_FILE="${ONENOVA_ROOT}/.env"
elif [ -f "${ONENOVA_ROOT}/env/.env" ]; then
    ENV_FILE="${ONENOVA_ROOT}/env/.env"
else
    die "找不到 compose 变量文件（.env 或 env/.env）"
fi
compose() { docker compose --env-file "$ENV_FILE" "$@"; }

# 同一时间只允许一个部署
exec 9>/run/lock/onenovalab-ci-deploy.lock
flock -n 9 || die "另一个部署正在进行"

# ── 读取并严格校验参数 ────────────────────────────────────────────────
IFS=' ' read -r -t 10 WEB_TAG WEB_DIGEST API_TAG API_DIGEST EXTRA \
    || die "未从 stdin 读到部署参数"
[ -z "${EXTRA:-}" ] || die "参数过多"

valid_tag()    { [[ "$1" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$ ]] && [ "$1" != latest ]; }
valid_digest() { [[ "$1" =~ ^sha256:[0-9a-f]{64}$ ]]; }
valid_tag "$WEB_TAG"       || die "portal-web tag 非法"
valid_digest "$WEB_DIGEST" || die "portal-web digest 非法"
valid_tag "$API_TAG"       || die "api tag 非法"
valid_digest "$API_DIGEST" || die "api digest 非法"
is_blocked "$WEB_DIGEST"   && die "该 portal-web 镜像含已知远程代码执行漏洞，拒绝部署"

get_var() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2-; }
set_var() {
    grep -qE "^$1=" "$ENV_FILE" || die "${ENV_FILE} 中没有 $1，拒绝自动追加"
    sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"
}

PREV_WEB_DIGEST="$(get_var WEB_DIGEST)"
PREV_API_DIGEST="$(get_var API_DIGEST)"

TARGETS=()
[ "$WEB_DIGEST" != "$PREV_WEB_DIGEST" ] && TARGETS+=(portal-web)
[ "$API_DIGEST" != "$PREV_API_DIGEST" ] && TARGETS+=(api)
if [ "${#TARGETS[@]}" -eq 0 ]; then
    log "线上已是目标版本，无需部署"
    exit 0
fi
log "本次更新：${TARGETS[*]}"

# ── 备份当前 .env，失败时原样恢复 ─────────────────────────────────────
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
ENV_BACKUP="${BACKUP_DIR}/env-${STAMP}"
cp -p "$ENV_FILE" "$ENV_BACKUP"

rollback() {
    log "回滚：恢复部署前的 .env 并重建 ${TARGETS[*]} ..."
    cp -p "$ENV_BACKUP" "$ENV_FILE"
    local restore=()
    for svc in "${TARGETS[@]}"; do
        if [ "$svc" = portal-web ] && is_blocked "$PREV_WEB_DIGEST"; then
            # 上一版是有漏洞的镜像：宁可让 Nginx 显示维护页，也不重新启动它
            log "上一版 portal-web 含已知漏洞，不回滚它，改为停止 portal-web"
            compose stop portal-web || true
        else
            restore+=("$svc")
        fi
    done
    [ "${#restore[@]}" -eq 0 ] || compose up -d --no-deps "${restore[@]}" || true
    printf '%s ROLLBACK web=%s api=%s\n' "$STAMP" "$WEB_TAG" "$API_TAG" >> "${BACKUP_DIR}/history.log"
}

set_var WEB_VERSION "$WEB_TAG"
set_var WEB_DIGEST  "$WEB_DIGEST"
set_var API_VERSION "$API_TAG"
set_var API_DIGEST  "$API_DIGEST"
compose config -q || { cp -p "$ENV_BACKUP" "$ENV_FILE"; die "compose 配置校验失败，未改动任何服务"; }

# ── 拉取（有限重试）。失败时线上仍是旧版本，只需恢复 .env ──────────────
pulled=0
for wait in 0 10 30; do
    sleep "$wait"
    if compose pull "${TARGETS[@]}"; then pulled=1; break; fi
    log "拉取失败，稍后重试 ..."
done
if [ "$pulled" -ne 1 ]; then
    cp -p "$ENV_BACKUP" "$ENV_FILE"
    die "镜像拉取失败，已恢复 .env。线上服务未改动"
fi

# ── 数据库迁移：只在 api 变化时执行，不放进应用启动流程 ────────────────
if [[ " ${TARGETS[*]} " == *" api "* ]]; then
    log "执行数据库迁移 ..."
    if ! compose run --rm --no-deps --entrypoint /app/migrate api; then
        cp -p "$ENV_BACKUP" "$ENV_FILE"
        die "数据库迁移失败，已恢复 .env。注意：迁移可能已部分应用，请人工检查数据库"
    fi
fi

log "重建 ${TARGETS[*]} ..."
if ! compose up -d --no-deps "${TARGETS[@]}"; then
    rollback
    die "容器启动失败，已回滚"
fi

# ── 等待容器健康 ───────────────────────────────────────────────────
log "等待健康检查（最多 ${HEALTH_TIMEOUT} 秒）..."
deadline=$(( $(date +%s) + HEALTH_TIMEOUT ))
while :; do
    all_ok=1
    for svc in "${TARGETS[@]}"; do
        cid="$(compose ps -q "$svc")"
        state="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$cid" 2>/dev/null || echo missing)"
        [ "$state" = healthy ] || all_ok=0
    done
    [ "$all_ok" -eq 1 ] && break
    if [ "$(date +%s)" -gt "$deadline" ]; then
        compose logs --tail 40 "${TARGETS[@]}" || true
        rollback
        die "健康检查超时，已回滚"
    fi
    sleep 5
done

# ── 经 Nginx 冒烟：首页必须 200 且不得跳转（事故中首页被 307 到外部站点）──
smoke() {
    local path="$1" code location
    read -r code location < <(curl -sk -o /dev/null --max-time 10 \
        --resolve "${SITE_HOST}:443:127.0.0.1" \
        -w '%{http_code} %{redirect_url}\n' "https://${SITE_HOST}${path}")
    if [ "$code" != 200 ] || [ -n "${location:-}" ]; then
        log "冒烟失败：${path} → ${code} ${location:-}"
        return 1
    fi
    log "冒烟通过：${path} → 200"
}
# Nginx 以 valid=10s 缓存容器 DNS，新容器 IP 生效前可能短暂 502，故重试几次
smoke_ok=0
for attempt in 1 2 3 4; do
    if smoke / && smoke /api/health; then smoke_ok=1; break; fi
    if [ "$attempt" -lt 4 ]; then sleep 6; fi
done
if [ "$smoke_ok" -ne 1 ]; then
    rollback
    die "经 Nginx 的冒烟检查失败，已回滚"
fi

printf '%s OK web=%s@%s api=%s@%s\n' "$STAMP" "$WEB_TAG" "$WEB_DIGEST" "$API_TAG" "$API_DIGEST" \
    >> "${BACKUP_DIR}/history.log"
# 清理不再被容器使用的镜像。日后回滚若需要已清理的镜像，compose up 会按 digest 重新拉取
docker image prune -f >/dev/null || true
log "部署完成：portal-web=${WEB_TAG}  api=${API_TAG}"

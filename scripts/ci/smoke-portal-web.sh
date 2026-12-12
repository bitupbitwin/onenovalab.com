#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# portal-web 镜像冒烟测试。
#
# 以**与生产完全相同的加固参数**（只读根文件系统、noexec tmpfs、
# 丢弃全部 capability）启动镜像，再检查关键页面。任何一项失败即退出非零，
# 发布流水线随之中止 —— 有问题的镜像不会被推送，更不会被部署。
#
#   bash scripts/ci/smoke-portal-web.sh <image-ref>
#
# 加固参数须与 deployment/compose/docker-compose.prod.yml 的 portal-web 保持一致。
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
# shellcheck source=./lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

IMAGE="${1:?用法：$0 <image-ref>}"
NAME="portal-web-smoke-$$"
PORT=13000
BASE="http://127.0.0.1:${PORT}"
FAILED=0

cleanup() {
    if [ "$FAILED" -ne 0 ]; then
        log "容器日志（最后 80 行）："
        docker logs --tail 80 "$NAME" 2>&1 || true
    fi
    docker rm -f "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker run -d --name "$NAME" \
    --read-only \
    --tmpfs /tmp:size=16m,noexec,nosuid,nodev \
    --tmpfs /app/apps/portal-web/.next/cache:size=64m,noexec,nosuid,nodev,uid=10001,gid=10001 \
    --cap-drop ALL \
    --security-opt no-new-privileges:true \
    --init \
    --pids-limit 128 \
    --memory 320m \
    -p "127.0.0.1:${PORT}:3000" \
    "$IMAGE" >/dev/null

log "等待 /internal/health（最多 60 秒）..."
for _ in $(seq 1 30); do
    if curl -fsS --max-time 3 "${BASE}/internal/health" >/dev/null 2>&1; then
        break
    fi
    sleep 2
done
curl -fsS --max-time 3 "${BASE}/internal/health" >/dev/null \
    || { FAILED=1; die "容器 60 秒内未就绪（只读文件系统下启动失败？）"; }

# check <路径> <期望状态码>
# 同时要求响应不带 Location 头 —— 事故中被篡改的服务对首页返回 307 跳转到外部站点。
check() {
    local path="$1" want="$2" code location
    read -r code location < <(curl -sS -o /dev/null --max-time 10 \
        -w '%{http_code} %{redirect_url}\n' "${BASE}${path}")
    if [ "$code" != "$want" ]; then
        printf '  FAIL  %-32s 期望 %s，实际 %s\n' "$path" "$want" "$code"
        FAILED=1
    elif [ -n "$location" ]; then
        printf '  FAIL  %-32s 意外跳转到 %s\n' "$path" "$location"
        FAILED=1
    else
        printf '  PASS  %-32s %s\n' "$path" "$code"
    fi
}

# check_redirect <路径> <期望跳转到的站内路径>
# 用于「下线模块的静态文件必须被挡住并跳回列表」。普通页面不允许跳转，见上面 check。
check_redirect() {
    local path="$1" want_path="$2" code location
    read -r code location < <(curl -sS -o /dev/null --max-time 10 \
        -w '%{http_code} %{redirect_url}\n' "${BASE}${path}")
    if [ "$code" = 307 ] && [ "$location" = "${BASE}${want_path}" ]; then
        printf '  PASS  %-32s 307 -> %s\n' "$path" "$want_path"
    else
        printf '  FAIL  %-32s 期望 307 跳到 %s，实际 %s %s\n' "$path" "$want_path" "$code" "$location"
        FAILED=1
    fi
}

printf '\n=== 页面检查 ===\n'
check /                          200
check /products                  200
check /products/xcom-plus        200
check /downloads                 200
check /tools/mortgage-planner    200
# 公开学习模块与仅站长可见的学习模块
check /learn/baihuapu            200
check /learn                     200
check /learn/pid                 404
check /learn/fra                 404
check /learn-modules/pid/pid-tutorial.html 404
check /learn-modules/fra/index.html 404
check /learn-modules/fra/anim4_pid_bode.html 404
check /learn-modules/fra/FRA%E6%B5%8B%E8%AF%95%E8%AF%A6%E8%A7%A3.md 404
smoke_learn="$(curl -fsS --max-time 10 "${BASE}/learn")"
if [[ "$smoke_learn" =~ /learn/(pid|fra) ]] || [[ "$smoke_learn" == *工程原理* ]]; then
    printf '  FAIL  访客的学习页显示了站长模块\n'; FAILED=1
fi
check /legal/privacy             200
# 扫描器路径必须 404，且不得被渲染进缓存（dynamicParams = false）
check /downloads/.env            404
check /products/config.yaml      404
check /tools/laravel.log         404

printf '\n=== 开源工具与默认关闭的后台服务 ===\n'
for slug in baby-buddy squoosh excalidraw omni-tools spliit mealie; do
    check "/tools/${slug}" 200
    check "/open-source/${slug}/NOTICE.txt" 200
done
for file in index.html app.js model.js recipes.js menu.css; do
    check "/tools-static/mealie/$file" 200
done
check /learn/evolution-of-trust 200
check /learn-modules/evolution-of-trust/index.html 200
check /tools-static/squoosh/index.html 200
check /tools-static/excalidraw/fonts/Excalifont/Excalifont-Regular-349fac6ca4700ffec595a7150a0d1e1d.woff2 200
if curl -fsSI --max-time 10 "${BASE}/learn-modules/evolution-of-trust/words.html" | tr -d '\r' | grep -qiF 'Access-Control-Allow-Origin: *'; then
    printf '  PASS  互动模块公开资源保留匿名 CORS\n'
else
    printf '  FAIL  互动模块缺少沙箱所需 CORS\n'; FAILED=1
fi
for slug in markitdown auto-editor actual-budget mealie; do
    state="$(curl -fsS --max-time 10 "${BASE}/tools/service-status?slug=${slug}")"
    if printf '%s' "$state" | grep -q '"ready":false'; then
        printf '  PASS  %-32s 默认未接通\n' "$slug"
    else
        printf '  FAIL  %-32s 不应默认启用后台服务\n' "$slug"; FAILED=1
    fi
done
check /tools/actual-budget/launch 503
check /tools/mealie/launch 503

printf '\n=== 下线学习模块检查 ===\n'
# 开关文件（features/learn/hidden-modules.ts）是唯一事实来源：读出被下线的 slug，
# 逐个验证模块页 404、静态文件目录被重定向挡住。开关里写错或挡不住都会让发布中止。
HIDDEN_FILE="$(dirname "${BASH_SOURCE[0]}")/../../apps/portal-web/src/features/learn/hidden-modules.ts"
[ -f "$HIDDEN_FILE" ] || { FAILED=1; die "找不到下线开关文件：$HIDDEN_FILE"; }
hidden="$(sed -n "s/^export const HIDDEN_LEARN_MODULES.*= \[\(.*\)\];.*/\1/p" "$HIDDEN_FILE" | tr -d "' ")"
IFS=',' read -ra HIDDEN_MODULES <<< "$hidden"
if [ "${#HIDDEN_MODULES[@]}" -eq 0 ]; then
    printf '  PASS  没有下线的学习模块\n'
fi
for slug in "${HIDDEN_MODULES[@]}"; do
    [ -n "$slug" ] || continue
    check "/learn/${slug}" 404
    # 带文件名的地址（访问者真实会用的）和目录本身各验一次；
    # 不能写成带结尾斜杠的目录，那会先被规范化成 308 而走不到拦截规则
    check_redirect "/learn-modules/${slug}/index.html" /learn
    check_redirect "/learn-modules/${slug}" /learn
done

printf '\n=== 只读文件系统检查 ===\n'
# 运行中若有代码试图写镜像目录，Node 会报 EROFS。这类写入在生产上会静默失败，
# 必须在这里暴露出来。
if docker logs "$NAME" 2>&1 | grep -q 'EROFS'; then
    docker logs "$NAME" 2>&1 | grep 'EROFS' | head -5
    printf '  FAIL  运行时尝试写入只读文件系统\n'
    FAILED=1
else
    printf '  PASS  无只读文件系统写入错误\n'
fi

[ "$FAILED" -eq 0 ] || die "portal-web 冒烟测试失败"
note "portal-web 冒烟测试全部通过"

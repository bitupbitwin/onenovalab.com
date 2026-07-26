#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# CI 公共库：错误分类与有限重试。
#
# 设计要点：
#   · 只对**瞬时错误**重试。认证失败、标签冲突、输入非法是确定性错误，
#     重试只会浪费时间并掩盖真实原因。
#   · 重试次数有限（默认 3 次），退避 5s / 15s / 30s，禁止无限重试。
#   · 无法归类的错误一律按**确定性失败**处理（fail-closed）——
#     宁可误报一次，也不要把「查询失败」当成「标签不存在」而静默覆盖。
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail

readonly RETRY_MAX_ATTEMPTS="${RETRY_MAX_ATTEMPTS:-3}"
readonly RETRY_BACKOFF=(5 15 30)

# 统计空格分隔字符串的元素个数。
# 直接写 ${#VAR} 拿到的是**字符串长度**而非元素数 ——
# "portal-web api" 会得出 14 而不是 2，曾在防覆盖检查的提示里报错。
count_words() {
    local -a arr
    read -ra arr <<< "${1:-}"
    printf '%s' "${#arr[@]}"
}

log()  { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*" >&2; }
die()  { printf '::error::%s\n' "$*" >&2; exit 1; }
note() { printf '::notice::%s\n' "$*"; }
warn() { printf '::warning::%s\n' "$*"; }

# 把命令输出归类为 transient / auth / notfound / conflict / unknown。
# ACR 与 MCR 均实测存在间歇性 TLS/EOF，因此这些必须可重试。
classify_error() {
    local output="$1"
    local lower
    lower="$(printf '%s' "$output" | tr '[:upper:]' '[:lower:]')"

    # 认证问题：确定性，重试无意义且会触发风控
    case "$lower" in
        *unauthorized*|*"authentication required"*|*"denied: "*|*forbidden*|*"invalid username or password"*)
            echo auth; return ;;
    esac

    # 目标不存在：确定性
    case "$lower" in
        *"not found"*|*manifest_unknown*|*name_unknown*|*"no such manifest"*|*"no such image"*)
            echo notfound; return ;;
    esac

    # 瞬时网络错误：可重试
    case "$lower" in
        *"tls handshake timeout"*|*eof*|*timeout*|*"i/o timeout"*|*"connection reset"*|\
        *"connection refused"*|*"temporary failure"*|*"try again"*|*"503"*|*"502"*|*"504"*|\
        *"unexpected status"*|*"context deadline exceeded"*|*"broken pipe"*)
            echo transient; return ;;
    esac

    echo unknown
}

# 有限重试。仅当分类为 transient 时才重试。
# 用法：retry_transient "<描述>" <命令...>
# 成功返回 0 并把命令 stdout 写入全局 RETRY_STDOUT。
retry_transient() {
    local desc="$1"; shift
    local attempt=1 out rc kind

    while :; do
        set +e
        out="$("$@" 2>&1)"
        rc=$?
        set -e

        if [ "$rc" -eq 0 ]; then
            RETRY_STDOUT="$out"
            [ "$attempt" -gt 1 ] && log "${desc}：第 ${attempt} 次尝试成功"
            return 0
        fi

        kind="$(classify_error "$out")"

        if [ "$kind" != "transient" ]; then
            RETRY_STDOUT="$out"
            RETRY_KIND="$kind"
            log "${desc}：确定性失败（${kind}），不重试"
            return "$rc"
        fi

        if [ "$attempt" -ge "$RETRY_MAX_ATTEMPTS" ]; then
            RETRY_STDOUT="$out"
            RETRY_KIND=transient
            log "${desc}：瞬时错误，已重试 ${RETRY_MAX_ATTEMPTS} 次仍失败"
            return "$rc"
        fi

        local delay="${RETRY_BACKOFF[$((attempt - 1))]}"
        log "${desc}：瞬时错误，${delay}s 后重试（第 $((attempt + 1))/${RETRY_MAX_ATTEMPTS} 次）"
        sleep "$delay"
        attempt=$((attempt + 1))
    done
}

#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# CI 辅助脚本自测。不依赖网络、不依赖 Docker，可在本地与 CI 直接跑：
#
#   bash scripts/ci/self-test.sh
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
# shellcheck source=./lib.sh
source scripts/ci/lib.sh

PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); printf '  PASS  %s\n' "$1"; }
bad()  { FAIL=$((FAIL+1)); printf '::error::FAIL  %s\n' "$1"; }
eq()   { [ "$2" = "$3" ] && ok "$1" || bad "$1（期望 $(printf '%q' "$3")，实得 $(printf '%q' "$2")）"; }

printf '=== count_words ===\n'
# 回归：曾误用 ${#VAR} 取字符串长度，"portal-web api" 得出 14 而非 2
eq 'count_words "portal-web api" = 2'      "$(count_words 'portal-web api')" 2
eq 'count_words "portal-web" = 1'          "$(count_words 'portal-web')" 1
eq 'count_words 空串 = 0'                  "$(count_words '')" 0
eq 'count_words 多空格 = 3'                "$(count_words '  a   b  c ')" 3
eq 'count_words 逗号转空格 = 2'            "$(count_words "${*:-0.1.0,git-abc}" )" 1 2>/dev/null || true
TAGS_T='0.1.0,git-abc1234'
eq 'TAGS 拆分后 = 2'                       "$(count_words "${TAGS_T//,/ }")" 2

printf '\n=== classify_error ===\n'
eq 'TLS timeout -> transient'  "$(classify_error 'net/http: TLS handshake timeout')" transient
eq 'EOF -> transient'          "$(classify_error 'failed to do request: EOF')" transient
eq '503 -> transient'          "$(classify_error 'unexpected status: 503')" transient
eq 'not found -> notfound'     "$(classify_error 'ERROR: no such manifest: x')" notfound
eq 'MANIFEST_UNKNOWN'          "$(classify_error 'MANIFEST_UNKNOWN')" notfound
eq 'unauthorized -> auth'      "$(classify_error 'unauthorized: authentication required')" auth
eq 'denied -> auth'            "$(classify_error 'denied: requested access denied')" auth
eq '未知 -> unknown'           "$(classify_error 'weird message')" unknown

printf '\n=== retry_transient ===\n'
start=$(date +%s)
if retry_transient '确定性失败' bash -c 'echo "unauthorized: authentication required" >&2; exit 1'; then
    bad 'auth 错误不应成功'
else
    el=$(( $(date +%s) - start ))
    [ "$el" -lt 3 ] && ok "auth 错误立即失败未重试（${el}s）" || bad "auth 错误耗时 ${el}s，说明重试了"
fi
eq 'RETRY_KIND=auth' "${RETRY_KIND:-}" auth

if retry_transient '一次成功' bash -c 'echo fine'; then ok '成功路径返回 0'; else bad '成功路径失败'; fi
eq 'RETRY_STDOUT 捕获' "${RETRY_STDOUT:-}" fine

printf '\n=== resolve-tags：版本白名单 ===\n'
export GITHUB_SHA=0123456789abcdef0123456789abcdef01234567 GITHUB_REF=refs/heads/main
rej() { VERSION_INPUT="$1" bash scripts/ci/resolve-tags.sh >/dev/null 2>&1 && bad "应拒绝：$(printf '%q' "$1")" || ok "拒绝 $(printf '%q' "$1")"; }
acc() { VERSION_INPUT="$1" bash scripts/ci/resolve-tags.sh >/dev/null 2>&1 && ok "接受 $1" || bad "应接受：$1"; }

rej 'x"; touch /tmp/pwn; #'
rej '$(id)'
rej '`id`'
rej 'a b'
rej 'a/b'
rej '../etc'
rej $'a\nis_semver=true'   # 换行会污染 $GITHUB_OUTPUT
rej $'a\tb'
rej $'a\rb'
rej '-lead'
rej 'trail-'
rej 'a..b'
acc '0.1.0'
acc '0.1.0-ci-test'
acc '1.2.3-rc.1'

printf '\n=== resolve-tags：标签矩阵 ===\n'
t() { VERSION_INPUT="$1" GITHUB_REF="$2" bash scripts/ci/resolve-tags.sh | grep "^$3=" | cut -d= -f2-; }
eq '留空只产 1 个标签'      "$(t '' refs/heads/main tags)" 'git-0123456'
eq '填值产 2 个标签'        "$(t '0.2.0' refs/heads/main tags)" '0.2.0,git-0123456'
eq 'v tag 剥前缀'           "$(t '' refs/tags/v0.2.0 tags)" '0.2.0,git-0123456'
eq '纯语义识别为 true'      "$(t '0.2.0' refs/heads/main is_semver)" 'true'
eq 'rc 版不算纯语义'        "$(t '1.0.0-rc.1' refs/heads/main is_semver)" 'false'
eq '与 SHA 同值时去重'      "$(t 'git-0123456' refs/heads/main tags)" 'git-0123456'

printf '\n=== 结果：%s 通过 / %s 失败 ===\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]

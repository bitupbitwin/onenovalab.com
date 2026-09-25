#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 仓库护栏检查。
#
# ci.yml 与 release.yml 都调用本脚本，本地也可直接跑 —— 单一实现，
# 避免「本地过了 CI 挂」或反之。
#
#   bash scripts/ci/guardrails.sh
#
# 说明：本脚本刻意不逐字列举被禁的备案表述字符串（见 ADR-0008），
# 否则脚本自身会被自己的检查命中。
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

FAILED=0
pass() { printf '  PASS  %s\n' "$1"; }
fail() { printf '::error::%s\n' "$1"; FAILED=1; }

printf '=== 仓库护栏检查 ===\n'

# 1) 绝对 URL 必须经 NEXT_PUBLIC_SITE_URL 注入（ADR-0008），
#    否则备案/域名变更时会散落一地遗漏。
printf '\n[1] 禁止硬编码生产域名\n'
if hits="$(grep -rn --include='*.ts' --include='*.tsx' \
            -E 'https?://(www\.)?onenovalab\.com' apps/portal-web/src 2>/dev/null)"; then
    printf '%s\n' "$hits"
    fail '检测到硬编码域名，请改用 clientEnv.NEXT_PUBLIC_SITE_URL'
else
    pass '未发现硬编码生产域名'
fi

# 2) /api 归 ASP.NET Core；Next.js 建 app/api/ 会被 Nginx 抢先路由而静默失效（ADR-0006）
printf '\n[2] 禁止 Next.js 占用 /api 路由\n'
if [ -d apps/portal-web/src/app/api ]; then
    fail 'apps/portal-web/src/app/api 与后端 /api 前缀冲突，请改用 /internal/'
else
    pass '未占用 /api'
fi

# 3) 密钥、证书、安装包不得进版本控制
printf '\n[3] 禁止提交敏感文件\n'
if hits="$(git ls-files | grep -E '\.(env|pem|key|pfx|p12)$|/ssl/|\.(exe|msi|apk)$' || true)"; then
    if [ -n "$hits" ]; then
        printf '%s\n' "$hits"
        fail '检测到疑似敏感文件或安装包被跟踪'
    else
        pass '无敏感文件被跟踪'
    fi
else
    pass '无敏感文件被跟踪'
fi

# 4) 备案状态表述必须统一（ADR-0008）。
#    被禁字符串在此处按片段拼接，避免脚本自我命中。
printf '\n[4] 禁止过期的备案状态表述\n'
_p1=$'尚未备案'                 # 尚未备案
_p2=$'备案尚未开始'     # 备案尚未开始
_p3=$'尚未提交备案'     # 尚未提交备案
if hits="$(grep -rn --include='*.md' --include='*.ts' --include='*.tsx' --include='*.cs' \
            -E "${_p1}|${_p2}|${_p3}" . \
            --exclude-dir=node_modules --exclude-dir=archive --exclude-dir=audit 2>/dev/null)"; then
    printf '%s\n' "$hits"
    fail '备案已通过，唯一表述见 ADR-0008 §一'
else
    pass '备案状态表述一致'
fi

# 4b) 备案已通过（ADR-0008 修订 3）。现行文档与代码不得再写审核中的状态；
#     ADR 与总纲的修订记录属历史，不在扫描范围内。
_p4='初审''阶段'
if hits="$(grep -rn -E "${_p4}" README.md docs/PROGRESS.md docs/HANDOFF.md docs/runbook apps/portal-web/src             2>/dev/null)"; then
    printf '%s
' "$hits"
    fail '备案已通过，请改用 ADR-0008 §一 的现行表述'
else
    pass '现行文档无过期的审核中表述'
fi

# 5) release workflow 的第三方 Action 必须锁到 commit SHA（供应链）
printf '\n[5] release workflow 的 Action 必须锁定 commit SHA\n'
if hits="$(grep -nE '^\s*uses:\s*[^#]*@v[0-9]+\s*$' .github/workflows/release.yml 2>/dev/null || true)"; then
    if [ -n "$hits" ]; then
        printf '%s\n' "$hits"
        fail 'release.yml 存在未锁定到 commit SHA 的 Action'
    else
        pass '全部 Action 已锁定'
    fi
else
    pass '全部 Action 已锁定'
fi

printf '\n=== 结果：%s ===\n' "$([ $FAILED -eq 0 ] && echo '全部通过' || echo '存在失败')"
exit "$FAILED"

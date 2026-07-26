#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 推送前的防覆盖闸门。
#
# Docker registry 的 tag 是可变引用，push 同名 tag 会**静默重指**，
# 没有任何确认提示。因此不能依赖人工记忆，必须在 push 前程序化拦截。
#
# 关键安全性质 —— fail-closed：
#   查询失败（网络抖动、TLS EOF 等）在重试耗尽后**按冲突处理**，
#   绝不当作「标签不存在」放行。宁可误报一次让人重跑，
#   也不能因为一次抖动就覆盖掉线上正在用的镜像。
#
# 输入（环境变量）：
#   REGISTRY / NAMESPACE   镜像前缀
#   REPOSITORIES           空格分隔的仓库名，如 "portal-web api"
#   TAGS                   逗号分隔的标签，如 "0.2.0,git-abc1234"
#   ALLOW_OVERWRITE        true/false，默认 false
#   IS_SEMVER              true/false，version 是否为纯语义版本
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
# shellcheck source=./lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

REGISTRY="${REGISTRY:?REGISTRY 未设置}"
NAMESPACE="${NAMESPACE:?NAMESPACE 未设置}"
REPOSITORIES="${REPOSITORIES:?REPOSITORIES 未设置}"
TAGS="${TAGS:?TAGS 未设置}"
ALLOW_OVERWRITE="${ALLOW_OVERWRITE:-false}"
IS_SEMVER="${IS_SEMVER:-false}"

inspect_tag() { docker buildx imagetools inspect "$1" --format '{{.Manifest.Digest}}'; }

conflicts=()
undetermined=()

for repo in $REPOSITORIES; do
    IFS=',' read -ra tag_list <<< "$TAGS"
    for tag in "${tag_list[@]}"; do
        ref="${REGISTRY}/${NAMESPACE}/${repo}:${tag}"

        if retry_transient "查询 ${repo}:${tag}" inspect_tag "$ref"; then
            conflicts+=("${repo}:${tag}  已存在  ${RETRY_STDOUT}")
            log "冲突：${repo}:${tag} 已存在"
            continue
        fi

        case "${RETRY_KIND:-unknown}" in
            notfound)
                log "可用：${repo}:${tag} 不存在" ;;
            auth)
                die "查询 ${repo}:${tag} 认证失败，请检查 ACR 凭据。原始输出：
${RETRY_STDOUT}" ;;
            *)
                # fail-closed：查不清就当作冲突，绝不放行
                undetermined+=("${repo}:${tag}")
                log "无法判定：${repo}:${tag}（${RETRY_KIND:-unknown}）" ;;
        esac
    done
done

if [ "${#undetermined[@]}" -gt 0 ]; then
    die "以下标签的存在性无法确定（重试 ${RETRY_MAX_ATTEMPTS} 次后仍失败）：
$(printf '  - %s\n' "${undetermined[@]}")
按 fail-closed 原则中止，避免因网络抖动误判而覆盖线上镜像。请稍后重跑。"
fi

if [ "${#conflicts[@]}" -eq 0 ]; then
    note "防覆盖检查通过：$(count_words "$REPOSITORIES") 个仓库 × $(count_words "${TAGS//,/ }") 个标签均不存在。"
    exit 0
fi

printf '检测到 %s 个已存在的目标标签：\n' "${#conflicts[@]}" >&2
printf '  - %s\n' "${conflicts[@]}" >&2

# 纯语义正式版本永不允许覆盖，即使显式 allow_overwrite
if [ "$IS_SEMVER" = "true" ]; then
    die "目标含纯语义版本标签，**任何情况下都不允许覆盖**（含 allow_overwrite=true）。
正式版本一旦发布即为不可变引用；需要修订请发布新版本号。"
fi

if [ "$ALLOW_OVERWRITE" != "true" ]; then
    die "目标标签已存在且 allow_overwrite=false，已中止。
如确需覆盖非语义版本标签（如测试标签），请在手动触发时把 allow_overwrite 设为 true。"
fi

warn "allow_overwrite=true，将覆盖上述已存在的非语义版本标签。"

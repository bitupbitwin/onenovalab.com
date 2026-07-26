#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 推送镜像，带有限重试。
#
# 前置条件：两个镜像**均已在本地构建完成并载入 docker daemon**。
# 本脚本只负责推送，不负责构建 —— 这样任何 push 发生前，
# 「两个镜像都构建成功」已经是既成事实。
#
# 输入（环境变量）：
#   REGISTRY / NAMESPACE / REPOSITORIES / TAGS  同 check-tag-conflicts.sh
# 输出：每个标签的远端 digest
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
# shellcheck source=./lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

REGISTRY="${REGISTRY:?}"; NAMESPACE="${NAMESPACE:?}"
REPOSITORIES="${REPOSITORIES:?}"; TAGS="${TAGS:?}"

push_one() { docker push "$1"; }
inspect_one() { docker buildx imagetools inspect "$1" --format '{{.Manifest.Digest}}'; }

# 推送前确认本地确实存在全部镜像，避免半截发布
for repo in $REPOSITORIES; do
    IFS=',' read -ra tag_list <<< "$TAGS"
    for tag in "${tag_list[@]}"; do
        ref="${REGISTRY}/${NAMESPACE}/${repo}:${tag}"
        docker image inspect "$ref" >/dev/null 2>&1 \
            || die "本地不存在镜像 ${ref}，中止推送。构建阶段可能未完成。"
    done
done
log "本地镜像齐备，开始推送。"

declare -a pushed=()
for repo in $REPOSITORIES; do
    IFS=',' read -ra tag_list <<< "$TAGS"
    for tag in "${tag_list[@]}"; do
        ref="${REGISTRY}/${NAMESPACE}/${repo}:${tag}"

        if ! retry_transient "推送 ${repo}:${tag}" push_one "$ref"; then
            printf '%s\n' "$RETRY_STDOUT" >&2
            die "推送 ${repo}:${tag} 失败（${RETRY_KIND:-unknown}）。
已成功推送：${pushed[*]:-无}
注意：registry 无事务语义，上述标签已在远端，需人工决定是否清理。"
        fi

        if retry_transient "校验 ${repo}:${tag}" inspect_one "$ref"; then
            printf '%-40s %s\n' "${repo}:${tag}" "$RETRY_STDOUT"
            pushed+=("${repo}:${tag}")
        else
            die "推送后无法校验 ${repo}:${tag} 的远端 digest。"
        fi
    done
done

note "全部 ${#pushed[@]} 个标签推送并校验完成。"

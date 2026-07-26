#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# 校验 version 输入并计算镜像标签集合。
#
# 绝不把 workflow 输入插值进 shell —— 一律经环境变量传入并加引号引用。
#
# 输入（环境变量）：
#   VERSION_INPUT   手动触发时填写的版本号，可为空
#   GITHUB_REF      触发引用，如 refs/tags/v0.2.0
#   GITHUB_SHA      完整 commit SHA（唯一 SHA 来源，不在各 Job 里各自 git rev-parse）
#
# 输出（stdout，KEY=VALUE）：
#   version         解析后的版本号
#   sha_tag         git-<short-sha>
#   tags            逗号分隔的标签后缀集合（不含 registry/namespace/repo）
#   is_semver       解析出的 version 是否为纯语义版本
# ─────────────────────────────────────────────────────────────────────
set -Eeuo pipefail
# shellcheck source=./lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

VERSION_INPUT="${VERSION_INPUT:-}"
GITHUB_REF="${GITHUB_REF:-}"
GITHUB_SHA="${GITHUB_SHA:-}"

[ -n "$GITHUB_SHA" ] || die "GITHUB_SHA 未设置"

# ── 版本号白名单校验 ────────────────────────────────────────────────
# 只允许数字、英文字母、点、横线。空格 / 斜杠 / 引号 / 分号 / $ / ` / 括号
# 等一律拒绝 —— 这些正是命令注入与标签路径穿越的载体。
validate_version() {
    local v="$1"

    [ -n "$v" ] || die "version 为空"
    [ "${#v}" -le 96 ] || die "version 过长（${#v} > 96）"

    # 用 case 通配符而非 grep：grep 按**行**匹配，含换行的输入会被拆成
    # 多行、每行都合法，从而绕过白名单。而本脚本的输出要写入 $GITHUB_OUTPUT，
    # 一个换行就能注入额外的 output 键（篡改 tags / is_semver，进而绕过防覆盖）。
    # case 对**整个字符串**做匹配，换行同样落入 [!A-Za-z0-9.-] 而被拒绝。
    case "$v" in
        *[!A-Za-z0-9.-]*)
            die "version 含非法字符：$(printf '%q' "$v")
只允许数字、英文字母、点、横线。" ;;
    esac

    case "$v" in
        [!A-Za-z0-9]*) die "version 首字符必须是字母或数字：$(printf '%q' "$v")" ;;
        *..*|*--*)     die "version 不允许连续的点或横线：$(printf '%q' "$v")" ;;
        *.|*-)         die "version 不允许以点或横线结尾：$(printf '%q' "$v")" ;;
    esac
}

is_pure_semver() {
    printf '%s' "$1" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$'
}

SHORT_SHA="${GITHUB_SHA:0:7}"
SHA_TAG="git-${SHORT_SHA}"

VERSION=""
if [ -n "$VERSION_INPUT" ]; then
    validate_version "$VERSION_INPUT"
    VERSION="$VERSION_INPUT"
elif [ "${GITHUB_REF#refs/tags/v}" != "$GITHUB_REF" ]; then
    VERSION="${GITHUB_REF#refs/tags/v}"
    validate_version "$VERSION"
fi

# 标签集合：
#   · version 为空（手动触发且未填）→ 只产出 git-<sha> 一个标签，不重复
#   · version 非空                   → <version> + git-<sha>
if [ -z "$VERSION" ]; then
    TAGS="$SHA_TAG"
    VERSION="$SHA_TAG"
    IS_SEMVER=false
elif [ "$VERSION" = "$SHA_TAG" ]; then
    # 手动填了与 SHA 标签相同的值，去重
    TAGS="$SHA_TAG"
    IS_SEMVER=false
else
    TAGS="${VERSION},${SHA_TAG}"
    IS_SEMVER=false
    is_pure_semver "$VERSION" && IS_SEMVER=true
fi

printf 'version=%s\n'   "$VERSION"
printf 'sha_tag=%s\n'   "$SHA_TAG"
printf 'tags=%s\n'      "$TAGS"
printf 'is_semver=%s\n' "$IS_SEMVER"

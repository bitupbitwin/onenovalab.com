# syntax=docker/dockerfile:1.7
#
# OneNova Lab Platform — portal-web 镜像
#
# 三阶段构建。运行镜像只含 standalone 产物，不含 node_modules 全量、
# 源码与构建工具 —— 构建与运行时绝不混在同一生产容器（ADR-0003）。
#
# 构建上下文为仓库根目录（需要 pnpm workspace 文件）：
#   docker build -f apps/portal-web/Dockerfile -t onenovalab-portal-web:0.1.0 --platform linux/amd64 .

ARG NODE_VERSION=22.22.3-alpine

# ─── 依赖阶段 ────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS deps
WORKDIR /repo
RUN corepack enable

# 只拷贝清单文件，让 pnpm 安装结果可被 Docker 层缓存复用
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/portal-web/package.json apps/portal-web/
RUN pnpm install --frozen-lockfile --filter portal-web...

# ─── 构建阶段 ────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS builder
WORKDIR /repo
RUN corepack enable

# 顺序很重要：先放源码，再放 deps 阶段装好的 node_modules。
# 反过来的话，若上下文里混入了主机 node_modules（Windows 上是 junction），
# 会覆盖掉正确的 pnpm 符号链接，构建时报
#   Cannot find module '/repo/apps/portal-web/node_modules/next/dist/bin/next'
# 根目录 .dockerignore 已排除 node_modules，这里的顺序是第二道防线。
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/portal-web ./apps/portal-web
COPY integrations/upstreams.lock.json ./integrations/upstreams.lock.json
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/portal-web/node_modules ./apps/portal-web/node_modules

# NEXT_PUBLIC_* 在构建期被静态替换进包体，因此必须在构建时提供。
# SITE_URL / SITE_ENV 变化需要重新构建镜像。生产为 https://onenovalab.com（ADR-0008）。
ARG NEXT_PUBLIC_SITE_URL=https://onenovalab.com
ARG NEXT_PUBLIC_SITE_ENV=production
ARG NEXT_PUBLIC_API_BASE_URL=/api
ARG NEXT_PUBLIC_CONVERSION_TOOLS_READY=false
ARG NEXT_PUBLIC_ACTUAL_BUDGET_READY=false
ARG NEXT_PUBLIC_MEALIE_READY=false
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_SITE_ENV=${NEXT_PUBLIC_SITE_ENV} \
    NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL} \
    NEXT_PUBLIC_CONVERSION_TOOLS_READY=${NEXT_PUBLIC_CONVERSION_TOOLS_READY} \
    NEXT_PUBLIC_ACTUAL_BUDGET_READY=${NEXT_PUBLIC_ACTUAL_BUDGET_READY} \
    NEXT_PUBLIC_MEALIE_READY=${NEXT_PUBLIC_MEALIE_READY} \
    NEXT_TELEMETRY_DISABLED=1

# public/ 可能为空。Git 不跟踪空目录，仓库里没有它时下面 runtime 阶段的
# COPY --from=builder .../public 会直接失败：
#   ERROR: failed to compute cache key: "/repo/apps/portal-web/public": not found
# 这类失败只在干净检出的 CI 上出现，本地因目录已存在而看不到，
# 因此这里显式兜底，不依赖仓库状态。
RUN mkdir -p apps/portal-web/public

# 构建峰值内存远高于运行时，这也是不在 2 GiB 服务器上构建的原因
RUN cd apps/portal-web && NODE_OPTIONS=--max-old-space-size=2048 pnpm build

# ─── 运行阶段 ────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    INTERNAL_API_BASE_URL=http://api:8080/api \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    TZ=Asia/Shanghai
# 容器限额 300 MB（技术实施方案 §5.5），堆上限留出栈与原生内存余量
ENV NODE_OPTIONS=--max-old-space-size=256

RUN addgroup -g 10001 -S onenova \
    && adduser -u 10001 -S onenova -G onenova

# standalone 产物已内联所需依赖，无需拷贝 node_modules
COPY --from=builder --chown=onenova:onenova /repo/apps/portal-web/.next/standalone ./
COPY --from=builder --chown=onenova:onenova /repo/apps/portal-web/.next/static ./apps/portal-web/.next/static
COPY --from=builder --chown=onenova:onenova /repo/apps/portal-web/public ./apps/portal-web/public

# ISR 缓存目录需可写。生产环境根文件系统只读，此处由 tmpfs 覆盖挂载（docker-compose.prod.yml）
RUN mkdir -p /app/apps/portal-web/.next/cache && chown -R onenova:onenova /app/apps/portal-web/.next

USER onenova
EXPOSE 3000

# /internal/ 由 Nginx 对外 deny，仅容器内可达（ADR-0006）
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD wget -qO- http://127.0.0.1:3000/internal/health || exit 1

CMD ["node", "apps/portal-web/server.js"]

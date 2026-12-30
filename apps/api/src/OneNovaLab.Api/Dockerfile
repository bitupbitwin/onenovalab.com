# syntax=docker/dockerfile:1.7
#
# OneNova Lab Platform — API 镜像
#
# 多阶段构建：SDK 只存在于 build 阶段，运行镜像基于 aspnet 运行时。
# 构建与运行时绝不混在同一生产容器（ADR-0003）。
#
# 构建上下文为 apps/api：
#   docker build -f src/OneNovaLab.Api/Dockerfile -t onenovalab-api:0.1.0 --platform linux/amd64 .

# ─── 构建阶段 ────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build
WORKDIR /src

# 先只拷贝还原所需文件，让 NuGet 还原结果可被 Docker 层缓存复用。
# 源码变动不会导致重新还原，显著缩短增量构建时间。
COPY Directory.Build.props Directory.Packages.props ./
COPY src/OneNovaLab.Domain/*.csproj             src/OneNovaLab.Domain/
COPY src/OneNovaLab.Application/*.csproj        src/OneNovaLab.Application/
COPY src/OneNovaLab.Infrastructure/*.csproj     src/OneNovaLab.Infrastructure/
COPY src/OneNovaLab.Api/*.csproj                src/OneNovaLab.Api/
RUN dotnet restore src/OneNovaLab.Api/OneNovaLab.Api.csproj

COPY src/ src/
RUN dotnet publish src/OneNovaLab.Api/OneNovaLab.Api.csproj \
        -c Release \
        -o /app/publish \
        --no-restore \
        /p:UseAppHost=false

# ─── 迁移包阶段 ──────────────────────────────────────────────────────
# 迁移不在应用启动时执行（避免竞争与启动期内存尖峰，技术实施方案 §5.4）。
# 这里产出自包含的迁移执行包，由 deploy.sh 在启动新容器前单独运行。
FROM build AS migrations
RUN dotnet tool install --global dotnet-ef --version 10.* \
    && /root/.dotnet/tools/dotnet-ef migrations bundle \
        --project src/OneNovaLab.Infrastructure \
        --startup-project src/OneNovaLab.Infrastructure \
        --self-contained -r linux-musl-x64 \
        --output /app/migrate \
        --force

# ─── 运行阶段 ────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS runtime
WORKDIR /app

# krb5-libs：Npgsql 建立连接时会尝试 GSSAPI 协商，Alpine/musl 基础镜像
# 缺 libgssapi_krb5.so.2，导致每次连接都往日志里打一条
#   Error: Error loading shared library libgssapi_krb5.so.2
# 功能不受影响，但这条 "Error" 会淹没真实错误，运维时极易误判。约 2 MB，值得装。
#
# 非 root 运行。10001 是随意选的高位 UID，避免与宿主既有用户冲突。
RUN apk add --no-cache krb5-libs \
    && addgroup -g 10001 -S onenova \
    && adduser -u 10001 -S onenova -G onenova \
    && mkdir -p /app/logs /app/family-keys /srv/downloads /srv/uploads \
    && chmod 700 /app/family-keys \
    && chown -R onenova:onenova /app /srv/downloads /srv/uploads

COPY --from=build      --chown=onenova:onenova /app/publish ./
COPY --from=migrations --chown=onenova:onenova /app/migrate ./migrate

# 内存约束（技术实施方案 §5.5）：容器限额 300 MB。
# 工作站 GC + 192 MB 堆硬上限，避免服务器 GC 按核数分配多个堆。
ENV DOTNET_gcServer=0 \
    DOTNET_GCHeapHardLimit=0xC000000 \
    DOTNET_TieredPGO=1 \
    DOTNET_EnableDiagnostics=0 \
    ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    API_PATH_BASE=/api \
    LOG_FILE_ROOT=/app/logs \
    TZ=UTC

USER onenova
EXPOSE 8080

# PathBase=/api，因此容器内外路径一致（ADR-0006）
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1

ENTRYPOINT ["dotnet", "OneNovaLab.Api.dll"]

#!/usr/bin/env bash
# 仅由负责人在 Workbench 手工运行。
set -Eeuo pipefail
cd /opt/onenovalab
ENVF=$([ -f .env ] && echo .env || echo env/.env)
[ -f env/api.env ] && [ -f env/stock-worker.env ] && [ -f stock-worker.image.env ]
compose_stock() { docker compose --env-file "$ENVF" --env-file stock-worker.image.env -f docker-compose.yml -f docker-compose.stock.yml "$@"; }
compose_stock config --quiet
# 先完成镜像拉取，网络/磁盘失败时不重启 API。
compose_stock pull stock-worker
docker compose --env-file "$ENVF" up -d --no-deps --force-recreate api
compose_stock up -d --no-deps stock-worker
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}' stock-worker api portal-web postgres
printf '工作器已启动。请在网站私有工作台验证在线状态与首个任务。\n'

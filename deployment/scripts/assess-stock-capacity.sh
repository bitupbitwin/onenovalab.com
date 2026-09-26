#!/usr/bin/env bash
# 仅采集资源数值；不读取 env、容器日志、进程参数或云实例元数据。
# 由负责人在服务器 Workbench 执行。无需上传到服务器，可复制运行手册代码块。
set -u
export LC_ALL=C
if [ "$(uname -s)" != Linux ]; then
  printf 'ERROR: Run this collector on the Linux ECS instance.\n'
  exit 1
fi
if ! command -v timeout >/dev/null 2>&1; then
  printf 'ERROR: timeout is required; no package installation was attempted.\n'
  exit 1
fi
section() { printf '\n[%s]\n' "$1"; }
section 'UTC / CPU / memory / swap'
date -u '+%Y-%m-%dT%H:%M:%SZ'
printf 'architecture='; uname -m
printf 'logical_cpus='; nproc
free -m
awk '/^(MemTotal|MemAvailable|SwapTotal|SwapFree):/ {print}' /proc/meminfo
section 'Filesystem capacity and inodes'
df -h / /opt/onenovalab 2>/dev/null || true
df -i / /opt/onenovalab 2>/dev/null || true
section 'CPU and IO samples: first vmstat row is since boot'
if command -v vmstat >/dev/null 2>&1; then
  timeout 10s vmstat 1 6 2>/dev/null || true
else
  printf 'vmstat unavailable\n'
fi
section 'Kernel counters: cumulative since boot, not current failure proof'
awk '/^(oom_kill|pswpin|pswpout) / {print}' /proc/vmstat
for kind in cpu memory io; do
  if [ -r "/proc/pressure/$kind" ]; then
    printf '%s: ' "$kind"
    cat "/proc/pressure/$kind"
  fi
done
# 明确使用本机 socket，忽略 shell 中可能存在的 DOCKER_HOST / context。
local_docker() { timeout 15s docker --host unix:///var/run/docker.sock "$@" 2>/dev/null; }
if ! command -v docker >/dev/null 2>&1 || ! local_docker version --format 'Docker server={{.Server.Version}}'; then
  printf 'Docker unavailable or permission denied. Re-run in Workbench as root.\n'
  exit 2
fi
section 'Container states (all containers, no images or commands)'
local_docker ps -a --format 'table {{.Names}}\t{{.Status}}' || true
section 'Existing website limits: bytes / NanoCPUs / restart count / OOM state'
for svc in nginx portal-web api postgres; do
  if ! local_docker inspect --format '{{.Name}} memory={{.HostConfig.Memory}} memorySwap={{.HostConfig.MemorySwap}} nanoCPUs={{.HostConfig.NanoCpus}} pids={{.HostConfig.PidsLimit}} restarts={{.RestartCount}} oomKilled={{.State.OOMKilled}}' "$svc"; then
    printf '%s: unavailable\n' "$svc"
  fi
done
for sample in 1 2 3; do
  section "Container usage sample $sample"
  date -u '+%H:%M:%SZ'
  local_docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}\t{{.PIDs}}' || true
  free -m
  if [ "$sample" -lt 3 ]; then sleep 5; fi
done
section 'Docker disk summary: informational only, no prune'
local_docker system df || true
section 'End: no settings changed'

# 股票分析服务器资源评估与扩容（2026-09-27）

## 已确认的运行方式

负责人已确认：三个分析程序全部运行在 ECS；TradingAgents 使用外部大模型 API。当前这三套程序的此运行方式不要求本地模型推理 GPU。网站提供仅本人可访问的入口，分析异步排队，初期全局最多运行 1 个分析任务，三种方法共享这个并发额度。

**负责人已改为先部署、容量不足再扩容。以下采集与预算用于部署后诊断，不再阻塞发布。工作器镜像已完成本地 Linux 实测；尚未获取 ECS 实时资源数据或执行首次工作器启动。**

本地工作器在 512 MiB 上限下完成两个联网任务，cgroup 记录峰值 96,358,400 字节（约 92 MiB）。这只代表本地 Linux 测试，不代表 ECS 或大模型任务的峰值。部署按 [实际启动手册](./stock-pilot-deploy.md) 执行。

## 现有证据与缺口

| 项目 | 已核对的证据 | 不能据此推断的事项 |
|---|---|---|
| ECS | 交接档标称 2 GiB / 3 Mbps；旧资源记录在 2026-07-26 显示系统总内存约 1.6 GiB | 当前规格、空闲内存、Swap 是否已配置、磁盘余量 |
| 网站 | 仓库生产 Compose：Nginx 64、Web 320、API 320、PostgreSQL 256 MiB，上限合计 960 MiB | 线上是否与仓库一致；限额不等于已用内存 |
| StructureScanner | Linux 容器内离线和联网任务均已完成，真实 API 队列生成新报告 | ECS 网络与长期稳定性 |
| TradingAgents | 七分析师适配已准备，源码依赖 LangGraph / LangChain / pandas 等，调用外部模型 | 完整任务内存、token 消耗、API 在 ECS 所在地域可达性 |
| 核心归因分析 | Linux 容器内联网任务经真实 API 队列完成 | ECS 数据源连通性、PDF 解析峰值、数据源限流 |

旧记录中“只有 Nginx”的空载值已经不能用于今天四服务加股票分析的容量判断。Windows 上的虚拟环境体积和内存也不能当作 Linux 容器实测。

## 部署后的资源诊断：由负责人在 Workbench 采集

在 **ECS 的 Workbench、root 终端**复制执行下方整个代码块；约半分钟，Docker 响应慢时会更久，每次 Docker 读取都有 15 秒超时。脚本只输出资源与状态，不安装软件、不改配置、不重启、不读取密钥文件，也不输出完整 docker inspect、环境变量、日志或进程命令行。

脚本内以本机 Docker socket 为目标，不使用可能指向其他机器的 Docker context。缺工具或权限时会提示，不会自动安装或提权。

将输出文本回传即可。另外请提供 ECS 控制台显示的**实例规格名称、计费方式（包年包月/按量付费）**；有合适的变更候选时再提供候选 vCPU/内存及差价，不需要实例 ID、公网 IP 或账号资料。

```bash
bash -s <<'ONENOVA_CAPACITY_READONLY'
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
ONENOVA_CAPACITY_READONLY
```

独立脚本位于 deployment/scripts/assess-stock-capacity.sh；上面的代码块与该文件保持一致。代码还在本地，不能假设服务器已经有该文件，因此直接提供可复制代码块。

这组短采样用于初筛，不能证明高峰时段资源充足。若采集时网站空闲，还需在有代表性的使用时段复测。oom_kill、换页计数是开机以来累计数；OOMKilled 和重启次数也需要结合发生时间，不能直接认定当前有故障。

## 扩容候选与预算（估算，不是基准测试结果）

在外部模型 API、单任务并发、不在 ECS 上构建镜像的前提下：

| 候选 | 本轮定位 | 条件 |
|---|---|---|
| 保持约 2 GiB | 不作为三引擎同机正式运行目标 | 当前网站上限已占约 960 MiB，剩余还要覆盖宿主和分析任务；不能靠 Swap 宣称容量够用 |
| 2 vCPU / 4 GiB | 成本优先的受限试运行候选 | 必须实测每个引擎峰值，压测期间网站无明显退化；未验证前不承诺足够 |
| 2 vCPU / 8 GiB | 优先比较的内存档位 | 留出分析任务与缓存余量；是否能从当前实例变更到该组合，以控制台兼容列表为准 |
| 4 vCPU / 8 GiB | CPU 更有余量的候选 | 当前或试运行 CPU 持续繁忙，或 2 vCPU / 8 GiB 不在可变更列表时比较差价 |

8 GiB 档的初始账目：网站现有上限约 960 MiB + 分析工作进程暂定 2048 MiB + 宿主、Docker 和文件缓存预留 1536 MiB + 突发余量 1024 MiB = 5568 MiB。余下空间为未测出的 Python 原生分配、镜像更新与其他服务留余地。**2048 MiB 是待验证的工作程序限额，不是实测峰值；后续结果可能要求调整。**

不提前指定实例家族或价格。阿里云可变更规格、库存、优惠和差价依实例而异；vCPU 与内存按规格组合调整。实例变更可能需要停止或重启，并造成短暂中断，实际步骤应按当前计费方式安排。[阿里云配置变更说明](https://www.alibabacloud.com/help/en/ecs/user-guide/overview-of-instance-configuration-changes)

3 Mbps 带宽先单独观察模型/行情请求耗时。APK/EXE 仍走 OSS；分析文本接口并不等同于大安装包分发。不能仅凭带宽标称值判断模型是否可用，还要验证 DNS/TLS、供应商地域支持、429 限流及超时。

磁盘容量暂不指定购买值：先看可用空间、inode、Docker 镜像占用，再核算三套 Linux 依赖镜像、上一版回滚镜像、报告/行情缓存及数据库备份。CI 构建镜像，ECS 只拉取运行；缓存和报告必须有保留期限及容量上限。

## 服务器部署设计已确定的部分

1. 浏览器 → 现有网站/API 的私有分析入口 → PostgreSQL 持久化任务表 → 独立 Python 工作容器 → 结果存储 → 状态/报告接口。复用现有数据库，初期无须仅为队列再增 Redis 常驻服务。
2. 三个引擎按独立环境固定依赖，避免 Python 包冲突；一个工作程序串行调度，避免三个常驻任务同时耗内存。不运行上游 Streamlit/Web UI。模型和数据源调用都在服务器端完成。
3. 工作容器只走内部网络访问任务接口，不能暴露到公网；使用独立工作身份。网页登录与任务归属必须服务端校验，现有登录占位页面不能算已实现认证。
4. 工作程序配置 CPU、内存、PID 与任务时限；限额必须在运行后 inspect 验证。Swap 仅作缓冲，不替代物理内存。Docker 的 memory-swap 是内存加 Swap 的总额，不能误当纯 Swap 容量。[Docker 资源限制文档](https://docs.docker.com/engine/containers/resource_constraints/)
5. 持久化队列保存幂等键、租约与心跳；进程崩溃后可辨别未完成任务。付费模型任务不能无限自动重试；需供应商额度和应用调用限制共同约束，不能仅把“只跑一个任务”当成费用上限。
6. 密钥仅由负责人填写在服务器受限配置文件；不进入聊天、前端、代码、镜像构建层或公开报告。引擎代码打包不得夹带本地 .env、历史报告、.venv、日志或缓存。
7. 三方法返回请求日期、实际数据截止日（无法确定时明确标记）、来源与缺失项。原始 HTML、引擎日志、异常堆栈不得原样显示到报告页面。

以上是实施约束，**认证、持久化队列、工作容器与网页任务链路仍待实现与验收**。已有 engine_runner.py 只是执行适配器。

## 收到采集结果后执行的顺序

1. 核对实际资源及未知容器，确定 4/8 GiB 候选、CPU 与磁盘是否需一并增加；结合控制台兼容规格及差价再定具体型号。
2. 如果扩容，准备数据库备份、配置备份、恢复检查和维护窗口；由负责人在控制台完成变更，复采相同脚本核实生效。不是支付后立即假定内存已增加。
3. 完成本地网站私有入口、任务队列、Python 工作容器与固定依赖镜像；本地验证之后提供生产部署命令，由负责人执行。
4. 在独立受限工作容器上逐个测真实任务的整个 cgroup 内存峰值、耗时、CPU 和磁盘增量；不能只量父进程，不能只看瞬时 docker stats。TradingAgents 还需确认非密钥的供应商/模型名称并用小额度真实调用验收。
5. 初期目标：无 OOM、无持续换页、工作容器峰值低于限额约 75%，宿主 MemAvailable 保持约 1 GiB 以上，网页与 API 健康及响应无显著退化。阈值是初始验收目标，依实际负载调整；不达标则降低并发/优化或调整容量。
6. 验收三引擎的创建任务、状态变化、报告下载、超时、重复提交与重启恢复，然后上线私有入口。

股票分析资源评估不代表 OSS 四步已完成，也不满足 feat/desktop-downloads 的合并条件。六个 Windows 安装包仍需按原交接流程单独验证。

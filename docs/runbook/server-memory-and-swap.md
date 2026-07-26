# 服务器内存评估与 Swap 方案

> 基线采集日期：2026-07-26 · **本文只给方案，未在服务器执行任何操作**

---

## 1. 真实基线

| 项 | 值 |
|---|---|
| 内存总量 | **1.6 GiB**（≈1638 MiB） |
| 已用 | ≈300 MiB |
| 可用 | **≈1.1 GiB**（≈1126 MiB） |
| **Swap** | **0** |
| 磁盘 | 40 GB，已用 3.8 GB，**可用 34 GB**（11%） |
| 当前容器 | 仅 `nginx`（`nginx:latest`，80/443） |

> ⚠ **修正一处此前的数据偏差**：先前文档按「2 GiB」编制内存预算，那是**实例规格**；`free` 显示的 **1.6 GiB** 才是内核可支配的真实内存（固件与内核预留掉了差额）。以下按 1.6 GiB 重算，相关文档已同步更正。

---

## 2. 部署后的内存账（这是要 Swap 的原因）

| 组件 | Compose 限额 | 本地实测（空载） |
|---|---|---|
| `nginx` | 64 MiB | 8.8 MiB |
| `portal-web` | 320 MiB | 42.4 MiB |
| `api` | 320 MiB | 29.4 MiB |
| `postgres` | 256 MiB | 21.8 MiB |
| **合计** | **960 MiB** | **102.4 MiB** |

**空载完全没问题，但账要按上限算：**

```
可用内存          1126 MiB
容器限额合计       960 MiB
─────────────────────────
理论余量           166 MiB   ← 供内核、页缓存、SSH、cron 等全部使用
```

166 MiB 是**危险的薄**。具体风险：

1. **PostgreSQL 依赖 OS 页缓存。** 配置里 `effective_cache_size=512MB` 是在告诉优化器「操作系统大约有 512 MB 页缓存可用」。若内存被容器吃满，页缓存被挤掉，查询计划会基于错误假设，性能明显劣化。
2. **Next.js ISR 再生是内存尖峰。** 常驻 42 MiB，但重新生成页面时会短时冲高，`--max-old-space-size=256` 允许它涨到 256 MiB 以上（堆之外还有 V8 与原生内存）。
3. **Swap=0 意味着没有缓冲。** 任何瞬时超额直接触发 OOM Killer。而 OOM Killer 按 `oom_score` 选victim，**很可能杀掉内存占用最大的那个（通常是 postgres 或 portal-web）**，而不是引发压力的那个。
4. **构建期不适用**，因为构建在开发机/CI 完成（ADR-0003），服务器只拉取运行 —— 这已经省掉了最大的内存尖峰。

---

## 3. 结论：**建议部署前创建 2 GiB Swap**

### 为什么是 2 GiB 而不是 1 GiB

| | 1 GiB | **2 GiB（建议）** |
|---|---|---|
| 虚拟内存总量 | 2.6 GiB | **3.6 GiB** |
| 相对限额合计（960 MiB）的余量 | 约 1.6 GiB | **约 2.6 GiB** |
| 磁盘占用 / 34 GB 可用 | 3% | **6%** |
| 能否吸收 ISR 再生 + pg 尖峰同时发生 | 勉强 | 从容 |

磁盘有 34 GB 空闲，2 GiB 只占 6%，而它换来的是「OOM 直接杀进程」变成「短暂变慢」。这个交换在 1.6 GiB 机器上非常划算。

### 为什么不是「加更多内存就不用 Swap」

Swap 不是内存的替代品，是**兜底**。即使将来升级到 4 GiB，仍应保留 Swap 以吸收瞬时尖峰。当前更应该配。

### swappiness 建议

**`vm.swappiness=10`**（默认 60）。

- 默认 60 会让内核在内存还算充裕时就主动把冷页换出，在低配 + 云盘上会造成不必要的 I/O
- 设为 10 表示「尽量用物理内存，只在真正吃紧时才动 Swap」
- **不要设为 0** —— 那几乎等于禁用 Swap，失去兜底意义

### 对当前运行中 Nginx 的影响

**没有影响。** 创建 Swap 是内核层面新增交换区：

- 不需要重启系统
- 不需要重启或改动任何容器
- `nginx` 容器、80/443 监听、TLS 连接全部不受影响
- 唯一的瞬时影响是 `fallocate` 写 2 GiB 文件时的磁盘 I/O，可用 `dd` 配合 `oflag=direct` 或直接接受几秒 I/O

**可以在业务运行期间安全执行。**

---

## 4. 执行方案（待授权后由产品负责人执行）

### 4.1 创建

```bash
sudo fallocate -l 2G /swapfile
```

若文件系统不支持 `fallocate`（如某些 XFS 配置），改用：

```bash
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048 status=progress
```

### 4.2 权限（**必须 600，否则 mkswap 拒绝或造成信息泄露**）

```bash
sudo chmod 600 /swapfile
```

### 4.3 格式化并启用

```bash
sudo mkswap /swapfile && sudo swapon /swapfile
```

### 4.4 设置 swappiness

```bash
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-onenovalab-swap.conf && sudo sysctl --system
```

用 `/etc/sysctl.d/` 独立文件而非直接改 `/etc/sysctl.conf`，便于回滚且不与系统包冲突。

### 4.5 持久化到 /etc/fstab

```bash
sudo cp /etc/fstab /etc/fstab.bak.$(date -u +%Y%m%dT%H%M%SZ)
```

```bash
grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

> **先备份 fstab。** fstab 写错会导致系统无法正常启动，这是少数能把云主机弄到进不去的操作之一。

### 4.6 验证

```bash
sudo swapon --show && free -h && cat /proc/sys/vm/swappiness
```

预期：`swapon --show` 出现 `/swapfile 2G`；`free -h` 的 Swap 行 total 为 `2.0Gi`；swappiness 为 `10`。

再验证 fstab 语法（**不重启也能测**）：

```bash
sudo findmnt --verify --verbose
```

### 4.7 回滚 / 删除

```bash
sudo swapoff /swapfile
```

```bash
sudo sed -i '\|^/swapfile|d' /etc/fstab && sudo rm -f /swapfile /etc/sysctl.d/99-onenovalab-swap.conf && sudo sysctl --system
```

> `swapoff` 会把已换出的页读回物理内存。若当时 Swap 用量很大而物理内存吃紧，**`swapoff` 本身可能触发 OOM**。回滚前先看 `free -h` 的 Swap used，确认物理内存装得下。

---

## 5. 若决定不配 Swap

那么**必须下调容器限额**，让合计留出足够页缓存：

| 组件 | 当前 | 无 Swap 时建议 |
|---|---|---|
| `nginx` | 64 | 48 |
| `portal-web` | 320 | 256（同时 `--max-old-space-size` 降到 192） |
| `api` | 320 | 256（`DOTNET_GCHeapHardLimit` 降到 0x8000000 = 128 MiB） |
| `postgres` | 256 | 224（`shared_buffers` 降到 96MB） |
| **合计** | 960 | **784** |

余量从 166 MiB 提到 342 MiB。但代价是 ISR 再生更容易被 OOM Kill，且 PostgreSQL 缓存命中率下降。

**不推荐这条路** —— 2 GiB 磁盘远比这些性能折损便宜。

---

## 6. 部署后必须复测

空载 102 MiB 不代表有流量时也是这个数。上线后应采集：

```bash
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}'
```

```bash
free -m && swapon --show
```

关注：任一容器 `MemPerc` 持续 >80%（接近限额，随时可能被杀）；Swap used 持续增长（说明物理内存真的不够，该升配了）。

建议纳入 `health-check.sh` 定时采集。

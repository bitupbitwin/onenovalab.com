# 项目交接说明

> **部署与服务器状态的冷启动文档。** 读完这一份即可接手服务器侧工作。
> 最后更新：2026-09-25
>
> **本文只管部署与服务器。** 产品与前端进度看 [PROGRESS.md](./PROGRESS.md)；
> 不确定该看哪份文档时，先看 [docs/README.md](./README.md)。

---

## 1. 项目身份

| 项 | 值 |
|---|---|
| 品牌 | **OneNova Lab**（中文 **一新实验室**） |
| 域名 | `onenovalab.com` · `www.onenovalab.com` |
| 定位 | 多产品软件生态平台（**不是**下载站，不是小说站） |
| 仓库 | `https://github.com/bitupbitwin/onenovalab.com`（私有） |
| 分支 | `main`，25 提交，159 个跟踪文件 |

**真源文档**，写代码前必读（完整层级见 [docs/README.md](./README.md)）：

| 文件 | 作用 |
|---|---|
| [产品注册表](./product-registry.md) | 产品正式名唯一真源，**开发方无权修改** |
| [命名词典](./naming-dictionary.md) | 命名唯一真源 |
| [ADR 索引](./adr/README.md) | 14 条架构决策，冲突时压过总纲 |
| [PROGRESS.md](./PROGRESS.md) | **进度唯一真源** |
| [技术实施方案 V1.0-Final](./OneNova_Lab_Platform_技术实施方案_V1.0-Final.md) | 总纲，部分内容已被后续 ADR 修正 |

---

## 2. 真实生产环境（全部实测，非推断）

| 项 | 值 |
|---|---|
| 服务器 | 阿里云 ECS · Ubuntu 22.04 · 2 核 |
| **内存** | **1.6 GiB total / 1.1 GiB available**（2 GiB 是实例规格，`free` 只有 1.6） |
| **带宽** | **3 Mbps**（≈375 KB/s，决定安装包必须走 OSS） |
| 磁盘 | 40 GB（可用 34 GB） |
| Swap | **2 GiB，swappiness=10**（已创建） |
| 项目目录 | `/opt/onenovalab` |
| DNS | 火山引擎 TrafficRoute |
| HTTPS | ✅ 已上线 |
| 证书 | Let's Encrypt ECDSA，**到期 2026-10-23**，**无自动续期（P0）** |
| ICP 备案 | ✅ **已通过**，沪ICP备2026037572号-1（唯一正确表述）；公安联网备案 沪公网安备31011002008105号 |
| ACR | `crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab` |
| OSS | `onenovalab-downloads`（已建，私有；RAM 子账号未建） |

> ⚠ ACR 实例 ID 末位是**小写字母 `l`**，不是数字 `1`。写错只在 push 时报认证失败。
> ⚠ 公网 IP 已知但**不写入仓库任何文件**。

---

## 3. 当前进度

### 已完成

| 项 | 状态 |
|---|---|
| 仓库骨架、命名词典、产品注册表、14 个 ADR | ✅ |
| **前台站点**：设计系统、产品中心、下载通道、5 个在线工具、2 个学习模块 | ✅ 详见 [PROGRESS.md](./PROGRESS.md) |
| ASP.NET Core 四层骨架 + Next.js 骨架 | ✅ |
| 本地四容器栈端到端验证（健康检查/迁移/持久化/重启自愈） | ✅ |
| GitHub Actions CI（3 job）+ Release（verify→build→publish） | ✅ 全绿 |
| 正式版本 **0.1.1** 发布到 ACR | ✅ |
| 基础镜像镜像化到 ACR | ✅ |
| 首次部署阶段 0–6.5 | ✅ |

### 四个生产镜像（全部在 ACR，全部 digest 钉死）

| 服务 | 引用 |
|---|---|
| portal-web | `onenovalab/portal-web:0.1.1@sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929` |
| api | `onenovalab/api:0.1.1@sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2` |
| nginx | `onenovalab/nginx:1.31.3@sha256:db4f612f385437d11eb26620a4f1d7efb3ff44e1296a3c21540b30454e6e2bf3` |
| postgres | `onenovalab/postgres:17.10-alpine@sha256:af194ccf3e2d7fe367012c7b88ce8b816c5c889b18a5b316799a1f0d7eac746a` |

应用镜像源提交 `03db375`。**部署文件源提交与之不同**，打包时分别记录。

### 卡在哪里

**阶段 7（启动 PostgreSQL）曾失败**，根因：服务器 Docker 的阿里云 Docker Hub 加速器**无法解析 digest 引用**（HEAD 返回 500）。已通过 ADR-0011 镜像化到 ACR 解决，但**服务器上的 compose 与 `.env` 尚未更新到新版**。

### 下一步（严格按序）

1. **重新打包阶段 5.5**（基于当前 HEAD）→ scp 到 `/tmp/onenovalab-deployment-<sha>`
2. **只 pull 两个 ACR 基础镜像** —— 这是验证 ADR-0011 是否真正生效的关键，失败就停
3. pull 成功后**一次性**更新服务器 `.env`（追加 6 个变量）+ 替换 compose
4. `docker compose config` 确认四镜像全来自 ACR、digest 计数 4
5. 阶段 7→8→9→10→11→11.5→12
6. **阶段 13 需产品负责人明确授权**

完整命令见 [首次部署清单](./runbook/first-deployment-checklist.md)。

---

## 4. 关键架构决策（11 个 ADR）

| # | 决策 |
|---|---|
| 0001 | 单个 Next.js 应用 + 路径路由（内存 1.6 GiB 硬约束） |
| 0002 | MVP 不部署 Redis |
| 0003 | 镜像在开发机/CI 构建，经 ACR 分发，**服务器绝不构建** |
| 0004 | 只开放管理员登录，保留完整身份模型 |
| 0005 | `users` / `identities` 分表，密码在 identities |
| 0006 | API 挂主域名 `/api`，用 `UsePathBase`，**不用 `api.` 子域名** |
| 0007 | PBKDF2 而非 Argon2id（内存约束） |
| 0008 | 域名/HTTPS/备案分阶段状态 |
| 0009 | **Forwarded Headers**（否则限流按 Nginx IP 计数、审计 IP 全错） |
| 0010 | 安装包走 OSS 签名 URL，**字节不经 ECS** |
| 0011 | 基础镜像镜像化到 ACR，绕开加速器 digest 限制 |

---

## 5. 已经踩过的坑（不要重复）

| 坑 | 教训 |
|---|---|
| **拿本地状态推断服务器状态** | 我曾断言"重建 nginx 不会换镜像"，实际服务器那个是 4 年前的 `latest`。**任何关于服务器的结论必须来自服务器实测** |
| **PowerShell 批量替换** | 单元素嵌套数组会被展平，把"替换字符串"变成"替换首字符"，损坏 3 个文件。**改用 Edit 逐处修改**，批量后必须 `git diff` 核对 |
| **`grep` 按行匹配** | 版本白名单用 `grep` 校验，含换行的输入被拆成多行绕过，可注入 `$GITHUB_OUTPUT`。**改用 `case` 通配符** |
| **自指误报** | 检测代码必然包含它所检测的模式：`guardrails.sh` 的备案表述、`backup-deployment.sh` 的私钥正则、`$${VAR}` 的有意转义。**排除自身，不要放宽规则** |
| **`git add -A` 的盲区** | `.gitignore` 的 `.env` 匹配不到 `api.env`；`**/postgres/data/` 匹配不到 `data/postgres/`。**用探针逐条验证忽略规则** |
| **空目录不进 Git** | `public/` 是空目录 → CI 检出后不存在 → Docker COPY 失败。**用 `git archive` 导出后在干净目录构建才能复现 CI** |
| **`openssl rand -base64` 做数据库密码** | base64 含 `/`，在 URI 中终止 authority 段，约 49% 概率让部署失败。**用 `-hex`** |
| **Docker Desktop 代理** | `127.0.0.1` 在构建容器里指向容器自己。**用 `host.docker.internal`** |
| **只看构建是否通过** | 注释与文档损坏不会让构建失败。**构建通过 ≠ 内容正确** |

---

## 6. 待办与风险

| 优先级 | 项 | 说明 |
|---|---|---|
| **P0** | **证书自动续期** | 2026-10-23 到期，最晚 2026-09-15 前完成 dry-run。方案：火山引擎 TrafficRoute DNS API 做 DNS-01 |
| P1 | 完成首次部署（阶段 7–15） | 见上 |
| P1 | OSS RAM 子账号 + 签名算法真实验证 | 签名写错表现为 403，本地无法验证 |
| P2 | `source/` 已加入 `.gitignore` | 15 个产品源码库，5 个无独立 `.git`，`AIUsage/config.json` 含 `token` 键 |
| P2 | 两份未跟踪文档需归位 | 商业逻辑/UI 总纲、部署说明书，建议移入 `docs/` |
| P3 | actionlint / shellcheck | 开发机与 CI 均未安装 |
| P3 | Node 24 版 Action | 六个官方 Action 仍声明 `node20`，上游未发布新版，**不得为消除警告解除 SHA 锁定** |
| P3 | 旧 ACME TXT 记录 | 自动续期方案验证前保持 `pending-cleanup`，**不得删除** |

**M1 起才做**：完整 identity/catalog schema（当前只有 `ops.site_settings`）、管理员认证（**0.1.1 无管理员账号，`/admin` 无法登录属预期**）、产品/版本/下载管理。

---

## 7. 工作方式约定

- **产品正式名不可擅自修改**；Labs 只留入口，不加未确认产品
- **不在生产服务器构建镜像**（1.6 GiB 必 OOM）
- **生产禁用 `latest`**，必须 digest 或 `git-<sha>`
- **阶段 6–12 禁止 bare `docker compose up -d`**（会连同 nginx 重建，提前切流量）
- **凭据只由产品负责人输入**，开发方不接触真实值
- **偏离蓝图或变更命名规则必须先写 ADR**
- **备案状态唯一表述**：「ICP 备案已通过，备案号 沪ICP备2026037572号-1」。网站名称、域名、接入商等变更须先办理备案变更
- 每次改动后跑：`bash scripts/ci/guardrails.sh` + `bash scripts/ci/self-test.sh`

---

## 8. 常用命令

```bash
bash scripts/ci/guardrails.sh && bash scripts/ci/self-test.sh
```

```bash
pnpm install --frozen-lockfile && pnpm --filter portal-web lint && pnpm --filter portal-web typecheck && pnpm --filter portal-web build
```

```bash
dotnet build apps/api/OneNovaLab.slnx && dotnet test apps/api/OneNovaLab.slnx
```

```bash
docker compose -f deployment/compose/docker-compose.local.yml up -d
```

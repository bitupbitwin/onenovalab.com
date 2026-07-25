# 全仓库校准审计报告

| 项目 | 内容 |
|---|---|
| 日期 | 2026-07-26 |
| 触发 | 产品负责人提供真实生产环境信息，要求将占位符、临时方案、过期假设全部替换为真实状态 |
| 范围 | 全部已跟踪文件（111 个），`docs/archive/**` 作为历史留档不修改 |
| 状态 | **审计完成，修改前基线** |

---

## 0. 三个最重要的结论

### 0.1 好消息：本仓库从未被污染

审计前预设要清理的一批错误内容，**实际扫描结果全部为 0 处**：

| 待查项 | 命中 |
|---|---|
| `onenovala.com` / `Onenovala` / `OneNovala` / `OneNovala Lab` | **0** |
| `example.com` / `your-domain.com` | **0** |
| `AI Novel Platform` / 小说 / 小说网站 / 小说平台 | **0** |
| 章节 / 阅读记录 | **0** |
| 公网 IP 硬编码 | **0**（一直使用 `<ECS公网IP>` 占位） |
| 明文私钥 / AccessKey / GitHub Token | **0** |
| 被跟踪的 `.env` / 证书 / 私钥 / 安装包 / 数据库文件 | **0** |

本仓库自建立起就只服务 OneNova Lab 多产品软件生态平台，不存在需要清理的历史业务残留。

### 0.2 坏消息：代码缺失 Forwarded Headers —— 这是真实功能缺陷

`apps/api/src/OneNovaLab.Api/Program.cs` **没有配置 `UseForwardedHeaders`**。

在你当前的真实架构下（Nginx 容器终止 TLS → 反代到 API 容器的明文 HTTP），这会导致：

| 后果 | 说明 |
|---|---|
| `Request.Scheme` 恒为 `http` | API 认为自己在明文环境，`Secure` Cookie 的判断依据错误 |
| `Request.Host` 为容器名 | 生成的绝对 URL、`Location` 头、OpenAPI `servers` 全部错误 |
| `RemoteIpAddress` 恒为 Nginx 容器 IP | **限流按 Nginx IP 计数，等于全站共用一个配额**；`login_records.ip`、`product_downloads.ip` 记录的全是同一个内网地址，审计价值归零 |

这不是文档问题，是必须改代码的缺陷。优先级 P0，本次校准修复。

### 0.3 新约束：公网带宽 3 Mbps 会直接决定下载中心的可行性

这是本次新提供的信息，此前所有设计都没有把它当作约束。

```
3 Mbps ÷ 8 = 375 KB/s 理论峰值（实际更低）
```

| 场景 | 耗时 | 影响 |
|---|---|---|
| 50 MB 安装包，单用户 | ≈ 2.3 分钟 | 期间**全站带宽被占满**，其他访客页面加载明显变慢 |
| 100 MB 安装包，单用户 | ≈ 4.5 分钟 | 同上，且用户大概率中途放弃 |
| 3 个用户同时下载 50 MB | 每人 ≈ 7 分钟 | 网站基本不可用 |

原方案的判断是「安装包总量超过 10 GB 或带宽吃紧时再迁对象存储」。**在 3 Mbps 下这个判断不成立** —— 瓶颈不是磁盘容量，是带宽，而且从第一个下载用户就开始。

建议把「安装包走对象存储 / CDN」从「后续优化」提升为**下载中心上线的前置条件**，写入 §11 风险登记并列为待确认问题 Q-03。

页面本身不受影响：首屏 JS 102 kB，静态化后约 0.3 秒传输完，ISR 策略在低带宽下反而更划算。

---

## 1. 需要修正的过期状态（按严重度）

### 1.1 严重：与真实生产环境矛盾的描述

| # | 位置 | 当前（错误） | 真实 |
|---|---|---|---|
| E-01 | `docs/adr/0008-*.md` 全文 | 备案完成前不对公众提供服务；Nginx 仅监听 `127.0.0.1:8080` | **80/443 已开放，HTTPS 已生效，静态首页已可访问** |
| E-02 | `README.md` §部署 | 通过 SSH 隧道访问 `127.0.0.1:8080` | 同上；`https://onenovalab.com` 已上线 |
| E-03 | 方案 §7.4 | 「阶段 A（当前，`conf.d/internal.conf`）」 | 真实配置是 `nginx/conf.d/default.conf`，监听 80/443 |
| E-04 | 方案 §7.6 | 五级验收阶梯作为**当前**方案 | 应降级为**历史记录 / 本地调试**方案 |
| E-05 | 方案 §7.5 | 「备案完成前不签发」「Certbot 容器 webroot 模式，每 12 小时续期」 | **证书已签发**（ECDSA，手动 DNS-01，到期 2026-10-23 16:25:29 UTC）；**自动续期未配置** |
| E-06 | 方案 §9.1 里程碑 C | 「备案切换：域名 + HTTPS 正式对外」 | 域名与 HTTPS **已完成**，剩下的是应用部署 |
| E-07 | 方案 §9.2 T0.10/T0.11 | 目标是 `internal.conf` + IP:8080 可访问 | 目标应改为**在现有 80/443 配置上增加 portal-web / api / postgres** |
| E-08 | 全仓库 | 备案「尚未完成 / 申请中 / 准备中」 | **备案审核中，处于阿里云初审阶段**（唯一正确表述） |

### 1.2 中等：硬件与环境参数

| # | 位置 | 当前 | 真实 |
|---|---|---|---|
| E-09 | 6 处（README、方案 §2.2/§5.5/§11/§12、ADR-0001/0003） | 内存 `1.6 GB` | **2 GiB** |
| E-10 | 方案 §5.5 | 磁盘 40 GB，未记录已用量 | 40 GB 总 / 已用 3.7 GB / **可用 34 GB** |
| E-11 | 全仓库 | 未记录带宽 | **公网带宽 3 Mbps**（见 §0.3） |
| E-12 | `.env.example` | `ACR_REGISTRY=registry.cn-hangzhou.aliyuncs.com` | 地域为 **cn-shanghai**；完整 Registry Host **待 ACR 控制台创建后提供**，当前必须为 TBD |
| E-13 | `apps/portal-web/Dockerfile` | `ARG NEXT_PUBLIC_SITE_URL=http://127.0.0.1:8080` | 生产默认值应为 `https://onenovalab.com` |

### 1.3 中等：缺失内容

| # | 缺失项 | 影响 |
|---|---|---|
| M-01 | **Forwarded Headers 配置** | 见 §0.2，P0 功能缺陷 |
| M-02 | 品牌中文名「**一新实验室**」全仓库 0 处 | 备案网站名称，文档与产品注册表都需要 |
| M-03 | 官网自身产品记录 `onenova-lab` | 产品注册表缺少品牌官网这一条 |
| M-04 | 产品五类分组（confirmed / pending-confirmation / possible-alias / archived / lab-reserved） | 当前只有 pending-confirmation 一类 |
| M-05 | `docs/technology-version-matrix.md` | 本次要求新建 |
| M-06 | `global.json`（.NET SDK 版本锁定） | SDK 版本未锁，不同机器可能用不同 SDK |
| M-07 | `deployment/compose/*.yml` | 目录只有 `.gitkeep`，**文件尚不存在** |
| M-08 | `deployment/nginx/conf.d/*.conf` | 同上，**尚不存在** |
| M-09 | `deployment/scripts/*.sh` | 同上，**尚不存在** |
| M-10 | 运维文档（证书续期、DNS、备案、回滚） | `docs/runbook/` 只有 `.gitkeep` |

### 1.4 轻微：需要澄清而非删除

| # | 项 | 处理 |
|---|---|---|
| L-01 | `api.onenovalab.com`（9 处，活跃文档） | 全部是「未来可选 / 已放弃方案」的说明性引用，**不是生产配置**。保留，但需在 ADR-0006 与命名词典明确标注「生产环境不使用」 |
| L-02 | `8080`（容器内部端口） | `ASPNETCORE_URLS=http://+:8080`、`INTERNAL_API_BASE_URL=http://api:8080` 属于容器内部端口，与备案无关，**正确，保留** |
| L-03 | `127.0.0.1:3000` / `127.0.0.1:8080`（Dockerfile HEALTHCHECK） | 容器内自检，**正确，保留** |
| L-04 | `docs/archive/**` 中的旧方案 | 历史留档，**不修改** |

---

## 2. 版本锁定审计

| 组件 | package.json 声明 | 实际解析 | 锁定？ |
|---|---|---|---|
| next | `15.5.4` | 15.5.4 | ✅ 精确 |
| react / react-dom | `19.1.1` | 19.1.1 | ✅ 精确 |
| eslint-config-next | `15.5.4` | 15.5.4 | ✅ 精确 |
| zod | `^3.24.1` | **3.25.76** | ⚠ caret |
| tailwindcss | `^4.0.0` | **4.3.3** | ⚠ caret |
| @tailwindcss/postcss | `^4.0.0` | **4.3.3** | ⚠ caret |
| typescript | `^5.7.2` | **5.9.3** | ⚠ caret |
| eslint | `^9.17.0` | **9.39.5** | ⚠ caret |
| vitest | `^2.1.8` | **2.1.9** | ⚠ caret |
| pnpm | `pnpm@9.15.0` | 9.15.0 | ✅ packageManager |
| Node（engines） | `>=22.11.0` | 本机 22.22.3 | ⚠ 范围 |
| Node（Dockerfile） | `22.14-alpine` | — | ✅ |
| .NET SDK | 无 `global.json` | 本机 10.0.301 | ❌ **未锁定** |
| .NET 基础镜像 | `10.0-alpine` | — | ⚠ 浮动小版本 |
| PostgreSQL | 仅文档写 17 | — | ❌ **无配置文件，尚不存在** |
| NuGet 全部包 | `Directory.Packages.props` | 精确版本 | ✅ 中央管理 |

> `pnpm-lock.yaml` 已提交，实际安装是可复现的。caret 范围的风险在于**新环境首次安装**会拉到更新版本 —— lock 文件在，风险低但不为零。是否收紧为精确版本见待确认问题 Q-05。

---

## 3. 安全检查结果

| 检查项 | 结果 |
|---|---|
| 被跟踪的 `.env` | 无 ✓ |
| 被跟踪的证书 / 私钥（`.pem` `.key` `.pfx`） | 无 ✓ |
| 被跟踪的安装包（`.exe` `.apk` `.msi`） | 无 ✓ |
| 被跟踪的数据库数据目录 | 无 ✓ |
| 被跟踪的用户上传文件 | 无 ✓ |
| 明文私钥 / AccessKeySecret / GitHub Token / AWS Key | 无 ✓ |
| `.gitignore` 覆盖度 | `.env` / `**/ssl/` / `**/postgres/data/` / 安装包类型 / `node_modules` / `bin` `obj` `.next` 均已覆盖 ✓ |
| 真实公网 IP 是否入库 | **否**，且本次校准**不会**写入 ✓ |
| DNS API Secret | 无，且续期方案只通过环境变量注入 ✓ |

**建议新增**：`docs/runbook/` 中的证书与 DNS 文档必须只写变量名（如 `VOLC_ACCESSKEY_ID`），不写值。

---

## 4. Git 真实状态（只读，未执行任何写操作）

```
分支      main
远程      none          ← 未配置远程仓库
工作区    clean         ← 无未提交变更
提交      3
          75aa839 docs: mark T0.5/T0.6 complete, flag T0.7 as unverified
          18cb433 feat: scaffold ASP.NET Core API and Next.js portal-web (T0.5/T0.6)
          781720b chore: bootstrap monorepo skeleton, naming dictionary and ADRs
```

本次审计未执行 `push`、未删除分支、未 force push、未重写历史。

---

## 5. 尚不存在的项目（不得声称已验证）

| 项 | 状态 |
|---|---|
| Docker 镜像构建 | **未验证** —— 开发机未安装 Docker Desktop |
| `docker compose config` 语法检查 | **无法执行** —— 同上 |
| Compose 文件本身 | **尚不存在**，本次校准创建 |
| Nginx 生产配置文件（仓库内） | **尚不存在**，本次校准创建 |
| `nginx -t` 配置检查 | **无法执行** —— 无 Docker，且不应在生产服务器盲测 |
| 部署脚本 | **尚不存在**，本次校准创建 |
| PostgreSQL 实际连接 | **未验证** —— 本机未运行 PostgreSQL；集成测试用 Testcontainers 在 M1 补齐 |
| 真实部署 | **未执行** |
| ACR 推送 | **未执行** —— ACR 实例尚未创建 |

---

## 6. 修改计划（分 6 批，每批后验证）

| 批次 | 内容 | 验证方式 |
|---|---|---|
| B1 | ADR-0008 重写、ADR-0006 补注、ADR-0009 新增（Forwarded Headers） | grep 复查 |
| B2 | 技术实施方案：备案 / 证书 / 内存 / 带宽 / 部署阶段 / 里程碑；README | grep 复查 |
| B3 | 命名词典、产品注册表（五类分组 + 一新实验室 + onenova-lab）、technology-version-matrix.md | grep 复查 |
| B4 | `.env.example`、Dockerfile ARG、Next.js metadata / robots / sitemap | lint + typecheck + build |
| B5 | **代码：Forwarded Headers**（P0 缺陷修复）+ 单元测试 | dotnet build + test |
| B6 | 新建 `deployment/`：compose、nginx conf、scripts、runbook | 静态审查（无 Docker，标记未验证） |

---

**审计结束。以下为修改记录。**

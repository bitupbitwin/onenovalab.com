> 历史归档 · 仅供追溯。现行指引见[文档索引](../../README.md)。

# OneNova Lab 高优先级缺陷修复记录

**开始日期：2026-09-29**
**基线：** `59c6623`（修复前 `main`）
**关联审查：** [网站全面审查报告](OneNovaLab_网站全面审查报告_2026-09-29.md)

本记录按问题逐项登记：原始缺陷、触发条件、修复方式、验证结果和剩余限制。审查报告是 2026-09-29 较早时间的快照；随后 `feat/android-apks` 已合并，报告 B12 不再作为当前待修复问题。服务器侧检查与操作仍由负责人在 Workbench 执行，不在这里填入任何真实密钥。

## 修复进度

| 顺序 | 审查编号 | 项目 | 当前状态 |
|---|---|---|---|
| 1 | B04 | AI 套餐端点误配置防护 | 已修复，针对性测试通过 |
| 2 | B01 | 宠物工坊运行时配置状态 | 已修复，同一构建产物的双环境验证通过 |
| 3 | B02、B03 | 宠物工坊额度绕过及忙碌请求误扣额 | 已修复；PostgreSQL 并发测试在 CI 通过，待生产配置与验收 |
| 4 | B05 | 图片生成重复提交和网关超时 | 已修复，针对性测试通过；Nginx 配置待生产发布验证 |
| 5 | A05 | 前端与 Python 测试未进入发布门禁 | 已接入 CI/Release；CI 全部通过 |
| 6 | B07、B08 | 房贷负公积金金额与非法期限 | 已修复，边界测试通过 |

## 1. B04｜AI 套餐端点误配置防护

**原始缺陷：** `validatePlanEndpoint()` 在原始 URL 字符串中查找 `/api/plan/`。例如 `https://ark.cn-beijing.volces.com/api/plan/../v3` 通过原检查，但 URL 规范化后实际路径是 `/api/v3`，属于按量付费接口。查询串中的 `/api/plan/` 也能误导原校验。

**修复：** 先解析 URL，再检查规范化后的 pathname；明确要求 HTTPS、官方 Agent Plan 主机名、无用户信息、无额外端口、无查询串或锚点，且路径属于套餐路径。识别到 `/api/v3` 或 `/api/coding/` 时仍返回 `paid_endpoint`，方便区分费用风险和一般配置错误。

**涉及文件：** `apps/portal-web/src/lib/ai/config.ts`、`apps/portal-web/src/lib/ai/config.test.ts`。

**验证：** 28 项配置测试通过。新增路径回退、编码回退、伪造主机、查询串、HTTP 和用户信息反例；未调用真实 AI 接口，也未使用生产密钥。

**剩余限制：** 这是服务端误配置防护，不是对外部服务商计费账单的独立预算控制。官方接口域名若将来变化，需审核新域名后同步更新白名单与测试。

## 2. B01｜宠物工坊运行时配置状态

**原始缺陷：** `/tools/pet-forge-web` 静态构建时执行 `isConfigured()`，把构建机的 AI 配置状态写入预渲染页面。部署后即使修改运行环境，也无法使页面按当前配置变化。

**修复：** 页面保留静态外壳；客户端挂载后通过 Server Action 查询运行时布尔状态，分别显示检查中、未配置、可用、查询失败。真实配置只在服务端读取，浏览器没有密钥。

**涉及文件：** `apps/portal-web/src/app/(site)/tools/[slug]/page.tsx`、`apps/portal-web/src/features/tools/pet-forge/PetForgeTool.tsx`。

**验证：** 前端 lint、typecheck、生产构建均通过。用**同一份最终构建产物**本地启动两次：无 AI 配置时显示“这个功能还在筹备中”，同时提供不具备实际访问能力的图片密钥与配额令牌占位字符串时显示上传界面；两次均无浏览器页面脚本异常。测试占位值不是生产密钥，也没有提交或执行任何生成请求。

**剩余限制：** “已配置”仅检查必要配置存在且地址合规，不代表供应商模型权限、额度或实际图片生成成功。第 3 项配额修复增加了内部令牌要求，未完成服务器配置前界面会保持“筹备中”。

## 3. B02、B03｜生成额度绕过与忙碌请求误扣额

**原始缺陷：** `generatePetImage` 信任浏览器传来的 `triesUsed`，单 IP 校验函数根本没有调用；全站计数只在 Next.js 进程内存里，重启或多实例可重置/分散。额度还在并发忙碌检查前递增，拒绝生成也会扣全站额度。

**修复：** 新增 `ops.ai_quota_usage` 迁移和内部配额 API。API 在 PostgreSQL 事务与 `pg_advisory_xact_lock` 下原子预留北京时间自然日额度，限制每个来源每步 3 次、每个来源每天 10 次、全站每天 200 次。Next.js 从 Nginx 覆盖的 `X-Real-IP` 读取有效 IP，使用共享内部令牌计算 HMAC 指纹；数据库只保存指纹，不保存原始 IP。浏览器不能再指定服务端计数。先检查并发槽，再尝试额度预留；忙碌请求不占额度。配额服务、可信 IP 或令牌缺失时生成安全失败，不调用图片供应商。

**涉及文件：** `apps/api/src/OneNovaLab.Domain/Modules/Ops/AiQuotaUsage.cs`、`apps/api/src/OneNovaLab.Infrastructure/Persistence/AiQuotaStore.cs`、`apps/api/src/OneNovaLab.Api/Endpoints/Ai/AiQuotaEndpoints.cs`、EF 迁移、宠物工坊 `actions.ts` / `quota.ts` / `PetForgeTool.tsx`、环境变量模板与测试。

**验证：** .NET 本地 37 项单元测试、28 项集成测试通过；新增未配令牌、错误令牌、无效输入的 API 测试。开发机 Docker 守护进程未运行，数据库部分本地未执行；[GitHub Actions CI](https://github.com/bitupbitwin/onenovalab.com/actions/runs/36555077290) 已在隔离 PostgreSQL 上实跑 `PersistentCounterSurvivesContextsAndSerializesConcurrentRequests` 并通过：12 个同源并发请求只有 3 个成功，跨 DbContext 保留全站计数，达到 200 次后拒绝。该结果证明 CI 环境行为，尚不能代替生产迁移与网关验收。

**部署前要求：** 负责人在服务器 Workbench 内将同一个新生成的随机令牌写进 `/opt/onenovalab/env/api.env` 和 `/opt/onenovalab/env/portal-web.env`；不要将令牌粘贴进聊天或 Git。代码未读到令牌时宠物工坊保持关闭。该变更经既有发布流程自动运行 EF 迁移，生产数据库恢复点应先由负责人确认。

**剩余限制：** 匿名配额以 Nginx 看到的 IP 为依据；共享出口 IP 的用户会共用额度，IPv6 隐私地址可能变化，但全站每日 200 次上限仍由数据库保证。上游失败后的已预留额度不退回，因为超时后无法安全判断供应商是否已经计费。尚未在真实 ECS 上做端到端验证。

## 4. B05｜图片请求与网关超时不一致

**原始缺陷：** 图片请求每次最多等 90 秒，通用 HTTP 层最多重试 3 次，而 Nginx 在 60 秒后断开。用户可能收到 504，但服务器仍继续向上游请求，且图片请求存在重复提交风险。

**修复：** 图片调用固定只提交一次；保持 90 秒上游等待，在宠物工坊页面的精确 Nginx 路由把读取超时提高到 120 秒，并把压缩图片的请求体限制调整为 3 MB。其他路由仍使用原 60 秒设置。

**涉及文件：** `apps/portal-web/src/lib/ai/{http,providers}.ts`、`apps/portal-web/src/lib/ai/http.test.ts`、`deployment/nginx/conf.d/{onenovalab.com,local}.conf`。

**验证：** 503 可重试错误下的图片请求仍只调用一次 `fetch`；146 项前端测试通过。开发机没有运行 Nginx，生产配置加载与慢上游效果尚待发布后验证。

**2026-09-30 复核更正（Claude）：** 最初的 Nginx 改动有两处错误，已在本分支修正：

1. 生产配置中的新 `location` 放在了 `:80` 的 server 块里。HTTPS 请求仍然走 `:443` 的通用 `location /`，超时还是 60 秒，所以修复没有生效。`:80` 块里既没有 `$upstream_web` 也没有 `resolver`，因此经 http:// 访问该页面还会出错，而不是跳转到 HTTPS。现已移到 `:443` 块。
2. 在 `include proxy-headers.inc` 之后再写 `proxy_read_timeout 120s`，会与 inc 里的同名指令重复，`nginx -t` 报 `"proxy_read_timeout" directive is duplicate`。生产和本地配置都有这个问题。现已改为在该 `location` 内逐条写出请求头。

另外新增 `location /api/v1/ai/quota/ { return 404; }`，让内部配额 API 在公网不可达。portal-web 经容器网络直连 `http://api:8080`，不受影响。

## 5. A05｜测试未进入发布门禁

**原始缺陷：** 前端 Vitest 和股票工作器 Python 回归测试在本地存在，但 CI 与生产 Release 门禁没有运行，回归可在通过现有 lint/typecheck/build 后进入发布。

**修复：** CI 与 Release 均运行 `portal-web test` 和 Python `unittest discover`；API 测试增加隔离 PostgreSQL 服务，执行持久配额并发测试。

**涉及文件：** `.github/workflows/{ci,release}.yml`、`apps/api/tests/OneNovaLab.IntegrationTests/AiQuotaTests.cs`。

**验证：** 本地前端 146 项、Python 6 项、.NET 65 项测试通过；[PR 的三项 CI 检查](https://github.com/bitupbitwin/onenovalab.com/pull/1) 均通过，其中 PostgreSQL 并发测试实际运行。Release 门禁已加入同样步骤，但需在合并后的首次发布中再确认。

## 6. B07、B08｜房贷边界输入

**原始缺陷：** 公积金金额输入负值时 `deriveHouse()` 直接把它作为公积金本金，导致商贷本金大于贷款总额。页面虽然能报出部分非法输入，却在报错前先跑完整摊销；超大期限可以产生大量循环。

**修复：** 组合贷核心把有效公积金本金限制在 0 与贷款总额之间；页面明确报负数错误。贷款核心在摊销前拒绝非有限本金/利率、负本金、非整数或超出 1–600 个月的期限；页面先校验，再决定是否运行模拟和显示结果。

**涉及文件：** `apps/portal-web/src/features/tools/mortgage-planner/{calculator.ts,MortgageCalculator.tsx,calculator.test.ts}` 与 `apps/portal-web/src/messages/zh-CN.ts`。

**验证：** 增加负公积金、本金守恒、零/小数/百万个月期限立即拒绝的用例；前端 146 项测试、lint、typecheck 通过。尚未用浏览器手工覆盖每个输入框的交互。

## 上线前与服务器执行清单

**当前状态：本地改动尚未上线。** 当前代码需要数据库迁移、双服务共享令牌、Nginx 精确路由三者配套。自动 Release 会构建 web/api 镜像并运行 EF 迁移，**不会把仓库里的 Nginx 配置复制到服务器**。以下命令只提供给负责人在阿里云 Workbench 自己执行；不要把命令运行输出中的任何私密内容贴进聊天。

1. 在 Workbench 确认空间并做一次迁移前数据库快照（命令不打印数据库密码）：

   ```bash
   set -euo pipefail
   cd /opt/onenovalab
   df -h /opt/onenovalab
   umask 077
   mkdir -p backups/database
   backup="backups/database/before-ai-quota-$(date -u +%Y%m%dT%H%M%SZ).dump"
   docker compose exec -T postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" exec pg_dump -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup"
   test -s "$backup"
   docker compose exec -T postgres pg_restore -l < "$backup" > /dev/null
   echo '数据库快照结构检查通过；请另行确认备份文件可安全异地保存和恢复。'
   ```

2. 在 Workbench 为 API 与 Web 写入同一个内部令牌；命令不会显示其值。此操作会备份原环境文件：

   ```bash
   set -euo pipefail
   cd /opt/onenovalab
   umask 077
   stamp="$(date -u +%Y%m%dT%H%M%SZ)"
   for path in env/api.env env/portal-web.env; do
     test -f "$path"
     cp -p "$path" "$path.before-ai-quota-$stamp"
   done
   quota_token="$(openssl rand -hex 32)"
   for path in env/api.env env/portal-web.env; do
     sed -i '/^AI_QUOTA_INTERNAL_TOKEN=/d' "$path"
     printf 'AI_QUOTA_INTERNAL_TOKEN=%s\n' "$quota_token" >> "$path"
     chmod 600 "$path"
   done
   unset quota_token
   test "$(grep -c '^AI_QUOTA_INTERNAL_TOKEN=' env/api.env)" -eq 1
   test "$(grep -c '^AI_QUOTA_INTERNAL_TOKEN=' env/portal-web.env)" -eq 1
   test "$(grep -h '^AI_QUOTA_INTERNAL_TOKEN=' env/api.env env/portal-web.env | sort -u | wc -l)" -eq 1
   echo '两个环境文件均已写入相同令牌。'
   ```

3. 把本仓库的 `deployment/nginx/conf.d/onenovalab.com.conf` 上传至服务器临时目录。在本机 PowerShell 的仓库根目录执行（把占位地址换成实际 ECS 地址）：

   ```powershell
   scp .\deployment\nginx\conf.d\onenovalab.com.conf root@<ECS地址>:/tmp/onenovalab-nginx-20260929.conf
   ```

   在 Workbench 对比线上配置；**如果除了 `:443` 块里的宠物工坊路由和配额 API 屏蔽这两段以外还有其他差异，先不要覆盖**，因为可能是线上特有配置。确认只含预期变化后，再执行：

   ```bash
   set -euo pipefail
   cd /opt/onenovalab
   diff -u nginx/conf.d/default.conf /tmp/onenovalab-nginx-20260929.conf || true
   backup="nginx/conf.d/default.conf.before-ai-quota-$(date -u +%Y%m%dT%H%M%SZ)"
   cp -p nginx/conf.d/default.conf "$backup"
   install -m 644 /tmp/onenovalab-nginx-20260929.conf nginx/conf.d/default.conf
   if ! docker exec nginx nginx -t; then
     cp -p "$backup" nginx/conf.d/default.conf
     docker exec nginx nginx -t
     exit 1
   fi
   if ! docker exec nginx nginx -s reload; then
     cp -p "$backup" nginx/conf.d/default.conf
     docker exec nginx nginx -s reload
     exit 1
   fi
   ```

   此步骤应在合并/自动部署前完成，使 90 秒图像请求不会被旧网关在 60 秒切断。服务器上没有仓库副本，单纯 `git push` 不会更新该文件。

4. GitHub Actions 的 PR CI 已通过；负责人完成以上服务器步骤后再合并到 `main`。发布后确认 Release 门禁通过，检查 `/api/health/ready` 与首页，并在**不调用真实图像生成**的前提下确认宠物工坊页面显示上传界面。若 API 或配额服务故障，预期生成安全失败。真实模型权限、时延、费用额度需另做受控小样本验收。

## 尚未作为本轮已修复项

- A01 证书续期任务与自动 reload：需负责人在服务器核查和演练；仓库无法证明线上定时器状态。
- A02 长期数据库备份与隔离恢复：上面的命令只覆盖本次迁移前快照，不等于定期备份制度。
- A03 依赖审计公告：需单独按版本锁定策略升级，并重跑完整构建和镜像扫描；本轮未改依赖版本。
- A04 发布门禁目前仍只检查 `/api/health`，未接入 `/api/health/ready`；需更新服务器上的发布脚本，不能仅改仓库副本就算修好。
- B06 及其后的中低优先级边界问题：保留在全面审查报告中，未标为已修复。

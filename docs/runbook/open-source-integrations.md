# 开源项目接入与启用

基于 2026-10-26 首批十项，补充后续本机工具。参考 [ADR-0022](../adr/0022-selected-open-source-integrations.md)。实际验证与剩余事项以 [PROGRESS](../PROGRESS.md) 为准。这份手册不表示已经部署。

## 页面和功能

| 路径                        | 本轮提供的功能                                                      | 数据 / 依赖                                                |
| --------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------- |
| `/tools/baby-buddy`         | 喂养、睡眠、尿布；北京时间每日汇总；JSON 备份                       | 仅本浏览器，轻量改编                                       |
| `/tools/markitdown`         | PDF、DOCX、PPTX、XLSX、TXT、CSV、JSON、HTML → Markdown              | 上传到私有 worker；最大 1,500,000 字节，无 OCR             |
| `/tools/squoosh`            | 原作压缩与尺寸/格式转换，对照预览                                   | 本机处理，原作英文界面；无统计、PWA/离线安装与 OS 分享接收 |
| `/tools/auto-editor`        | 按音量去静音，边距 0–2 秒，输出 MP4                                 | 上传到 worker；最大 20,000,000 字节；单任务最多 120 秒     |
| `/tools/excalidraw`         | 中文画布、本机自动保存、文件导入与导出                              | 官方组件，无多人协作                                       |
| `/tools/omni-tools`         | 合并/提取 PDF、图片转 PDF、调整图片尺寸、JSON 格式化、JSON/CSV 互转 | 本机处理，最多 20 文件；单文件 10 MiB，总计 30 MiB         |
| `/tools/spliit`             | 人民币均分/份数分摊，余额、结算建议、JSON 备份                      | 本浏览器；不创建在线分享账本                               |
| `/tools/actual-budget`      | 介绍、服务状态和白名单跳转                                          | 完整独立 Actual Budget，独立账号/数据卷                    |
| `/tools/mealie`             | 免登录的中文本地版，食谱、一周三餐、购物清单与 JSON 备份 | 当前浏览器保存，独立 Mealie 账号与服务可选 |
| `/tools/it-tools` | 进制、编码、时间与文本转换 | 本机处理，输入不持久化 |
| `/tools/anki` | 制卡、自测、复习及 TSV 导入导出 | 本机保存，不接入 AnkiWeb |
| `/learn/evolution-of-trust` | 中文博弈论互动                                                      | 原作引擎 + 中文译文；不透明源沙箱，不同步进度              |

实际入口和开关以[集成目录](../../apps/portal-web/src/features/integrations/catalog.ts)为准。Mealie 本机版不依赖外部服务就绪标志。

清除浏览器数据、更换浏览器或使用隐私模式会影响本机记录。宝宝/分账请定期导出 JSON；画图请导出 `.excalidraw` 文件。备份导入会替换当前本机文档，页面明确提示；不兼容或损坏的备份会拒绝。工具没有自动云备份。

每个产品页面底部链接 `/open-source/<slug>/NOTICE.txt`，列出固定源码、版本、许可和本轮改动。完整版本真源为 `integrations/upstreams.lock.json`。Mealie 保留上游 AGPL 源码链接，不将其源码改为主站专有代码。

## 本地复现

在仓库根目录使用 `.node-version` 指定的 Node、`packageManager` 指定的 pnpm。不要更改全局包管理器来绕过版本检查。依赖下载、虚拟环境及二进制放 `.cache/`，不提交。

```powershell
pnpm install --frozen-lockfile
python -m venv .cache/tool-worker-venv
.cache/tool-worker-venv/Scripts/python.exe -m pip install --cache-dir .cache/pip -r services/tool-worker/requirements.lock.txt
node scripts/integrations/fetch-auto-editor.mjs
$env:AUTO_EDITOR_BINARY = (Resolve-Path .cache/integration-bin/auto-editor-windows-x86_64.exe).Path
$env:TEMP = (New-Item -ItemType Directory -Force .cache/tool-worker-temp).FullName
$env:TMP = $env:TEMP
.cache/tool-worker-venv/Scripts/python.exe services/tool-worker/server.py --host 127.0.0.1 --port 18097
```

另一个终端：

```powershell
$env:INTEGRATION_TOOL_WORKER_ORIGIN='http://127.0.0.1:18097'
$env:NEXT_PUBLIC_CONVERSION_TOOLS_READY='true'
pnpm --filter portal-web dev --hostname 127.0.0.1 --port 4326
```

验证命令：

```powershell
pnpm --filter portal-web test
pnpm --filter portal-web lint
pnpm --filter portal-web typecheck
node scripts/integrations/smoke-services.mjs
# 在设好 AUTO_EDITOR_BINARY 的终端：
.cache/tool-worker-venv/Scripts/python.exe -m unittest discover -s services/tool-worker -v
pnpm --filter portal-web build
```

原生 Windows 程序只在本机验证时用。Linux worker 从官方 Release 下载另一个固定 SHA-256 的 amd64 程序；Docker 构建会执行 `--version` 检查基本兼容性。两者不能互换。

## 重新生成静态资源和声明

仓库已包含可发布的静态产物，常规网站构建不需要再次下载上游。升级时先调整锁文件、审阅源码和许可，再执行：

```powershell
node scripts/integrations/fetch-upstreams.mjs baby-buddy squoosh spliit omni-tools evolution-of-trust auto-editor
Push-Location .cache/upstreams/squoosh
npm ci --cache ../../npm
Pop-Location
node scripts/integrations/prepare-static.mjs squoosh
node scripts/integrations/prepare-static.mjs trust
node scripts/integrations/prepare-static.mjs fonts
node scripts/integrations/prepare-notices.mjs
node scripts/integrations/check-assets.mjs
```

中文词库与字体许可的固定来源已保存在 `integrations/`，不是构建时取默认分支。若更换词库，检查 232 个段落 ID 全部匹配当前引擎。若更新字体，重新提取九类字体内嵌许可元数据：`scripts/integrations/font-notices.py` 需要 fontTools 与 Brotli。保留字体版权与 OFL/MIT 文本。

信任的进化：不分发原 Futura 字体与原非商用/不明许可音效，`prepare-static.mjs` 会合成 15 个 WAV；背景音乐沿用原作声明的 Komiku CC0。模块静态资源允许匿名 CORS，PIXI 纹理强制匿名加载，iframe 不开放主站同源权限。Squoosh 不注册上游 Service Worker，避免它清理主站的其他缓存；图片只在本机处理，编解码器仍按需下载。

## 可选服务：先验证容量，再启用目录

首批范围已由产品负责人确认：只发布 6 项浏览器功能，不启动下面的三个新服务。对应三项 GitHub 构建变量已设为 false；完整代码可以保存，运行时仅启用已验收功能。后续逐项接通和测量，不在现有 2 GiB 主机一次全开。

自 2026-12-12 起，`/tools/mealie` 默认提供浏览器本地版。验证时在产品中心打开工具，排餐、修改份数、勾选并刷新，检查导入导出。数据键为 `onenova-mealie:v1`，使用 JSON 备份手动迁移。以下 Mealie 服务步骤、`/tools/service-status?slug=mealie` 和 `/tools/mealie/launch` 仅针对可选的独立版。未连接时分别为 ready=false 和 503，符合预期。`NEXT_PUBLIC_MEALIE_READY` 仅控制独立版附加入口，不影响本地版。两版没有数据同步。

新增服务**不会随现有主站发布自动启动**。已有主机仅 2 核 / 2 GiB，不能同时套用全部服务的内存上限。转换 worker 640 MiB、Actual 384 MiB、Mealie 768 MiB，合计约 1.75 GiB，尚未算主站、数据库、网关和系统。建议重任务放独立主机；如使用同机网络，先观察现有使用量并逐项压测。这里没有获得生产容量证据。

以下由站长在目标环境执行。不要将真实密码提交或发进聊天。先备份现有 Compose / Nginx / 环境文件与数据卷；独立服务的账号和主站站长账号分开。

1. `deployment/env/integrations.env.example` 只作模板，复制为受保护且忽略的私有文件。可选 Compose 不将任何端口绑定到宿主机；worker 只应在受信容器网络或经过认证的私有网络内可达。不要把 8097 暴露公网。
2. `INTEGRATION_PLATFORM_NETWORK` 填实际主站容器网络名。转换服务仅启动 `converters` profile，预算仅启动 `budget`。示例从仓库根目录执行：

```bash
docker compose --env-file /private/integrations.env -f deployment/compose/docker-compose.integrations.yml --profile converters config --quiet
docker compose --env-file /private/integrations.env -f deployment/compose/docker-compose.integrations.yml --profile converters build tool-worker
docker compose --env-file /private/integrations.env -f deployment/compose/docker-compose.integrations.yml --profile converters up -d tool-worker
# 需要 Actual 时单独执行，勿一次全开
docker compose --env-file /private/integrations.env -f deployment/compose/docker-compose.integrations.yml --profile budget up -d actual-budget
```

Mealie 必须额外合并专用文件，缺少私有邮箱/密码/HTTPS URL 时校验直接失败，不会回退到上游公开默认密码：

```bash
docker compose --env-file /private/integrations.env -f deployment/compose/docker-compose.integrations.yml -f deployment/compose/docker-compose.mealie.yml --profile recipes config --quiet
docker compose --env-file /private/integrations.env -f deployment/compose/docker-compose.integrations.yml -f deployment/compose/docker-compose.mealie.yml --profile recipes up -d mealie
```

3. `deployment/nginx/conf.d/integrations.conf.example` 是**未加载的模板**。设置自己的域名、DNS 和有效 TLS 证书，再将需要的服务段落纳入实际配置。Actual 需要 HTTPS 与 COOP/COEP 头，首次访问设置独立服务器密码；Mealie 使用私有初始账号，首次登录修改密码由站长本人完成。不要直接复制 `example.invalid` / 证书占位路径上线。
4. 主站实际加载的 Nginx 配置须同步转换端点的上传与 180 秒超时规则（仓库 `onenovalab.com.conf` 已给出）。默认 2m 会阻断较大的视频。生效前 `nginx -t`；仅设置宽限到两条 `/tools/…/process`，没有放宽全站。
5. 主站现有 `env/portal-web.env` 只加入需要的运行变量：`INTEGRATION_TOOL_WORKER_ORIGIN=http://tool-worker:8097`、`INTEGRATION_ACTUAL_BUDGET_URL=https://自己的预算域名/`、`INTEGRATION_MEALIE_URL=https://自己的菜单域名/`。Compose 的 `--env-file` 用于插值，不会自动注入到主站容器。私有网络跨机器时，先配置认证/TLS与访问控制。
6. 验证 `/tools/service-status?slug=markitdown`、`auto-editor` 返回 `ready:true`，实际上传 HTML/Office 与短口播文件并核对结果和临时目录清理。验证 Actual/Mealie 的实际页面、登录、保存、重启持久化、备份恢复；仅 HEAD 状态正常不等于完整验收。
7. 最后开启对应**构建变量**，重新构建主站：`NEXT_PUBLIC_CONVERSION_TOOLS_READY`、`NEXT_PUBLIC_ACTUAL_BUDGET_READY`、`NEXT_PUBLIC_MEALIE_READY`。默认全为 `false`。本地 Docker 用同名 `--build-arg …=true`；现有 `release.yml` 读取同名 GitHub Repository Variables，未设置时仍为 false。这些标记只能表达已验收状态，不包含凭据。运行环境文件里的同名变量不能替代重新构建。

基础镜像与官方 GHCR 镜像按固定版本配置。目标服务器如不能直拉官方仓库，遵守现有 ADR-0011，在有网的构建环境镜像化到自家 ACR并按实际 digest 引用；本轮没有执行镜像推送、服务器部署或镜像扫描。

镜像只读核对脚本：`node scripts/integrations/verify-images.mjs --write` 匿名查询官方仓库、记录返回的 digest，不读取 Docker 凭据。本机对 GHCR 的 TLS 连接失败，因此本轮未获得镜像 digest 或构建证据。静态资源升级审阅差异后，执行 `node scripts/integrations/check-assets.mjs --write` 更新清单，再执行不带参数的校验；不能用旧清单声称新版本已通过。

目录构建标记只控制目录中的可用性展示，不是权限或运行时禁用开关。工具页按实际配置与健康状态判断能否处理；配置 worker origin 就会接通处理端点。Actual 初始服务器密码应先通过受信内网/SSH 转发设置，再开放外部入口。

## 备份、升级和回滚

- Actual：命名卷 `actual-budget-data:/data`；Mealie：`mealie-data:/app/data`。使用其应用内导出与停止服务后的卷备份，保留至少一份经过恢复验证的备份。不要用 `down -v` 回滚；它会删除数据卷。
- 转换 worker 无持久记录；输入/输出与日志临时文件在每次任务结束或异常后清理。容器 /tmp 128 MiB tmpfs，终止容器后消失；这不代表上游代理、浏览器或宿主机绝无其他痕迹。
- 升级：先下载/核对新上游及其许可，在测试实例恢复备份后验证，再改锁文件/版本。应用升级涉及数据库时，用升级前快照恢复配套旧版本，不能仅降镜像。
- 关闭处理：移除主站运行环境中的 worker origin 或对应独立服务 URL，重建该容器，验证上传返回 503、页面未连接；停止可选服务但保留卷。构建标记改回 false 并发布以关闭目录的使用入口，不能仅依赖构建标记禁用处理。重建旧主站镜像可撤回界面改动。
- 本轮未改变主站数据库，没有新增公众账号或支付。

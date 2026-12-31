# ADR-0022：接入用户选定的十个开源项目

- 日期：2026-10-26
- 状态：已接受（用户明确要求移植截图中的候选项目）；生产启用另行验证
- 依据：[候选评估](../reviews/github-product-candidates-2026-10-26.md)、用户选定的十项清单

> 这是首批集成的决策记录。Mealie 后续已提供免登录本机版，另增 IT-Tools 与 Anki。当前形态见[运行手册](../runbook/open-source-integrations.md)，当前场景名见[注册表](../product-registry.md)。

## 决定

沿用七个人生场景、现有导航和中文展示名。新增九项产品与一项 Learn 模块，保留上游正式名、源码链接、固定版本及许可。不将这些作品标为本站原创。版本/commit 统一登记在 `integrations/upstreams.lock.json`。

| 正式名 / slug                   | 接入方式与本轮边界                                                             | 场景               |
| ------------------------------- | ------------------------------------------------------------------------------ | ------------------ |
| Baby Buddy / baby-buddy         | 改编事件校验与汇总为本地轻量版：喂养、睡眠、尿布、备份；不移植整个 Django 系统 | 学做爸妈           |
| MarkItDown / markitdown         | 固定 Python 包，由独立私有 worker 转换文件；无 OCR、外部模型、插件和 URL 抓取  | 善用 AI、搞定工作  |
| Squoosh / squoosh               | 固定源码构建，自托管完整图片编辑器，移除 Google Analytics，修正子路径          | 做点视频、搞定工作 |
| Auto-Editor / auto-editor       | 官方固定二进制，服务端按音量去静音、导出 MP4；不开放任意命令行                 | 做点视频           |
| Excalidraw / excalidraw         | 官方 React 组件，中文界面、本地画布与文件导出；字体自托管，无多人协作          | 搞定工作、边玩边学 |
| OmniTools / omni-tools          | 改编 PDF / 图片 / JSON / CSV 核心，本站 UI；不搬入 OCR、抠图、视频引擎         | 搞定工作、做点视频 |
| Spliit / spliit                 | 改编分摊与结算内核，本地账本、整数分计算、均分/份数；无分享与数据库            | 管好钱、过好日子   |
| Actual Budget / actual-budget   | 未修改的官方独立服务，单独账号和数据卷；本站仅提供介绍、状态和配置白名单跳转   | 管好钱             |
| Mealie / mealie                 | 未修改的官方独立服务，单独账号和数据卷，关闭注册；保留 AGPL 源码入口           | 过好日子、学做爸妈 |
| 信任的进化 / evolution-of-trust | 原作引擎 + 固定中文译文，作为 Learn；替换原许可不明/非商用音效与 Futura 字体   | 边玩边学           |

## 运行与数据边界

1. 不增加公众注册，不共用站长凭据。Baby Buddy、Spliit、Excalidraw 的数据只保存在当前浏览器，支持导出；不纳入站长学习进度同步。
2. `/api` 仍由 .NET 承载。Next 新增处理路由位于 `/tools/…`。上传仅转发给管理员配置的私有 worker，不接受用户 URL、路径或任意参数。
3. 转换服务默认关闭；配置连接并完成测试后，使用构建变量开启目录入口。工具页仍在运行时检查健康状态。Actual/Mealie 同理，避免准备中的服务显示为可用。
4. 可选 Compose 项目与现有发布流程分离，无宿主端口映射。默认不启动转换/预算/菜单服务；Mealie 凭据配置单独合并，避免影响其他服务。
5. 现有服务器资源有限。三个新增服务的内存上限合计约 1.75 GiB，不能据此直接在现有主机全开；优先将重任务放独立机器，先实测容量。网站静态工具可独立发布。

## 第三方资源

Squoosh 保留 Apache 与编解码器许可。Excalidraw 保留 MIT、九类字体的元数据与许可。信任的进化保持 `allow-scripts` 的不透明源沙箱，仅对该模块公开静态资源增加 CORS，供词库、音频和 sprite 读取；不给它主站同源权限。原作与中文翻译 CC0，保留 Komiku CC0 背景音乐，其他音效改为本站脚本合成。字体改用系统字体。

源码下载/构建脚本、归属说明和锁文件入仓库；源码缓存、Python 虚拟环境、原生程序与依赖缓存不入仓库。对应源码与改动范围可从每项页面的「改动与许可说明」查看。

## 验证与部署

2026-10-26 补充确认：产品负责人允许资源不足时分批，并明确授权推送 main 自动上线。首批仅启用 Baby Buddy、Squoosh、Excalidraw、OmniTools、Spliit 和信任的进化；不启动转换 worker、Actual 或 Mealie，保留其代码与准备中介绍。三项公开构建开关固定为 false，后续需独立服务验收再开启。

本地验证证据及未覆盖项记录在 [PROGRESS](../PROGRESS.md)。启用、备份和回滚步骤见 [接入运行手册](../runbook/open-source-integrations.md)。发布通过现有 Release 流程执行，不直接操作服务器；本地成功不能代替 Linux 容器与线上验收，是否已部署以 PROGRESS 的验收记录为准。

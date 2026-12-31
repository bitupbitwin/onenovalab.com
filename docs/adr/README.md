# 架构决策记录（ADR）

每条 ADR 记录一个**不容易从代码反推出来**的决策：为什么这么选、放弃了什么、什么条件下应该推翻它。

先看状态和适用范围。早期决策中的规划、容量、实施阶段和待办均以当时为限。当前状态见[进度](../PROGRESS.md)。

## 格式

```
# ADR-NNNN: <决策标题>

- 状态：提议中 | 已接受 | 已废弃 | 被 ADR-XXXX 取代
- 日期：YYYY-MM-DD
- 决策者：<姓名>

## 背景
## 决策
## 理由
## 放弃的方案
## 后果
## 推翻条件
```

## 规则

- 编号连续，不复用，不删除。废弃的 ADR 改状态并注明被谁取代。
- 任何**偏离蓝图**的决策必须有 ADR。
- 任何**命名规则变更**必须有 ADR。
- 代码中实现了某条 ADR 的关键位置，用注释引用编号：`// ADR-0006`。

## 索引

| 编号 | 标题 | 状态 |
|---|---|---|
| [0001](./0001-single-nextjs-app-with-path-routing.md) | MVP 使用单个 Next.js 应用与路径路由 | 已接受 |
| [0002](./0002-no-redis-in-mvp.md) | MVP 不部署 Redis | 已接受 |
| [0003](./0003-build-off-server-with-aliyun-acr.md) | 镜像在开发机/CI 构建，经阿里云 ACR 分发 | 已接受 |
| [0004](./0004-admin-only-auth-in-mvp.md) | MVP 只开放管理员登录，保留完整身份模型 | 已接受 |
| [0005](./0005-users-identities-separation.md) | 用户与登录凭据分表（users / identities） | 已接受 |
| [0006](./0006-api-mounted-under-main-domain.md) | API 挂载于主域名 /api 路径下 | 已接受 |
| [0007](./0007-pbkdf2-over-argon2.md) | 密码哈希选用 PBKDF2 而非 Argon2id | 已接受 |
| [0008](./0008-icp-filing-phased-rollout.md) | 域名、HTTPS 与 ICP 备案的分阶段状态 | 已接受（2 次修订） |
| [0009](./0009-forwarded-headers-behind-nginx.md) | 启用 Forwarded Headers 以正确识别 HTTPS 与客户端 IP | 已接受 |
| [0010](./0010-object-storage-for-installers.md) | 安装包走阿里云 OSS，下载改为签名 URL 重定向 | 已接受 |
| [0011](./0011-mirror-base-images-to-acr.md) | 基础镜像镜像化到 ACR，不从 Docker Hub 拉取 | 已接受 |
| [0012](./0012-ui-visual-direction-precision-in-motion.md) | UI 视觉方向 Precision in Motion（冷青 + 落点橙、中文不用网页字体） | 已接受 |
| [0013](./0013-product-classification-and-subtitle-studio-rename.md) | 产品分类定案与 SubtitleStudio 更名 | 已接受 |
| [0014](./0014-subtitle-studio-desktop-only.md) | SubtitleStudio 只做桌面版，不做 Web 版 | 已接受 |
| [0015](./0015-admin-totp-mfa.md) | 管理员 TOTP 二次验证，与 identities 的边界 | 提议中 |
| [0016](./0016-public-site-pastel-playground.md) | 公开主站采用淡彩工具游乐场，接入产品搜索 | 已接受（首页结构被 0018 取代） |
| [0017](./0017-life-scene-classification-and-dopa-drill.md) | 产品中心改按人生场景分类，收录多帕速算 | 已接受 |
| [0018](./0018-compact-home-sidebar-catalog-and-life-records.md) | 首页紧凑化、产品中心左侧场景栏、新增人生记录 | 已接受 |
| [0019](./0019-owner-login-and-learn-progress-sync.md) | 站长登录与学习进度同步（不开放注册） | 已接受 |
| [0020](./0020-learn-and-downloads-sidebar-and-slogans.md) | 学习页与下载中心改为左侧分类栏，换首页与人生记录标语 | 已接受 |
| [0021](./0021-product-entry-and-back-navigation.md) | 产品入口：在线的直接用、要下载的先看介绍；工具页返回产品中心 | 已接受 |
| [0022](./0022-selected-open-source-integrations.md) | 接入用户选定的十个开源项目，区分本地工具、转换 worker 与独立服务 | 已接受 |
| [0023](./0023-private-family-planner.md) | 小家计划与家庭资料 | 已接受 |
| [0024](./0024-life-spaces-and-family-journey.md) | 生活主题、个人模块与迎接宝宝 | 目录与家庭入口已实施。多人和付费仍为规划 |
| [0025](./0025-documentation-and-routing-baseline.md) | 文档分工与实际路由范围 | 已实施，未变更运行时行为 |
| [0026](./0026-community-models-and-browser-rehearsal.md) | 生活分享与问答分模、虚拟用户浏览器彩排 | 提议中；本地实施，生产默认关闭 |

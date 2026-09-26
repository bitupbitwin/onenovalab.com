# 上架一个安装包

> 从「本机构建好的包」到「用户能在下载中心点到」的完整流程。
> 前置：ADR-0010（安装包走 OSS 签名 URL）、产品注册表 §5（SHA-256 不可占位）。

---

## 0. 三条硬规则

1. **没有 SHA-256 的安装包不允许上架。** 代码层面已经强制：`publishableReleases()` 会过滤掉校验值缺失或格式不对的条目，不是靠人自觉。
2. **安装包不进 Git、不进 Docker 镜像。** 仓库里只有元数据。
3. **字节流不经过 ECS。** 下载按钮指向 API，由它 302 到 OSS 短时效签名 URL。服务器带宽只有 3 Mbps，自己扛下载会把整站拖垮。

---

## 1. 构建并算校验值

在你的开发机上：

```bash
shasum -a 256 OneNovaAIUsage-1.0.0-win-x64.exe
```

Windows PowerShell：

```bash
Get-FileHash .\OneNovaAIUsage-1.0.0-win-x64.exe -Algorithm SHA256
```

记下 64 位十六进制值，**转成小写**。

## 2. 文件命名

```
<产品正式名><版本>-<平台>-<架构>.<扩展名>
```

例：`OneNovaAIUsage-1.0.0-win-x64.exe`、`HotPotTimer-2.1.0-android.apk`

产品正式名以[产品注册表](../product-registry.md)为准，逐字符一致。

## 3. 上传到 OSS

Bucket：`onenovalab-downloads`（私有，华东 2 上海）

对象路径：

```
downloads/<slug>/<version>/<文件名>
```

例：`downloads/ai-usage/1.0.0/AIUsage-1.0.0-win-x64.exe`

文件名只用 ASCII 字母、数字与 `. _ -`，版本号用 `1.2.3` / `1.2.3.4` 形式 —— 下载端点按这三段校验，不合规一律 404。中文程序名写进登记表的 `notes`。

> ⚠ Bucket 保持**私有**。不要设公共读 —— 私有 + 签名 URL 让「免费」与「将来受限/付费」共用同一套机制，加授权时不需要改链路。

## 4. 在后台登记

后台会把文件登记进 `catalog.product_versions` 与 `catalog.product_assets`，并**由服务端重新计算 SHA-256**（不接受客户端提交的哈希）。登记后拿到 `assetId`。

> M1 后台尚未上线时跳过本步：下载端点直接按 `slug/version/fileName` 定位 OSS 对象（ADR-0010 过渡实现），SHA-256 在本机用 `certutil -hashfile <文件> SHA256` 计算。

## 5. 填进发布登记表

编辑 `apps/portal-web/src/features/download/releases.ts`，往 `RELEASES` 里加一条：

```ts
{
  slug: 'ai-usage',
  platform: 'Windows',
  version: '1.0.0',
  releasedAt: '2026-08-01',
  fileName: 'AIUsage-1.0.0-win-x64.exe',   // 与 OSS 对象路径最后一段逐字一致
  sizeBytes: 48_234_496,
  sha256: '3cb5050ec7a5d31290eb9ed450dde1f8...',   // 64 位小写
  requirements: 'Windows 10 1809 及以上，64 位',
  notes: '首个正式版本。',
},
```

同时把该产品在 `messages.catalog` 里的 `status` 从 `'planned'` 改为 `'live'`，并加上 `downloadHref: '/downloads/<slug>'`（产品卡片与详情页的「前往下载」按钮靠它）。`releases.test.ts` 会检查两边是否对得上。

> M1 接入 catalog API 后，`releases.ts` 整个文件删除，数据改由数据库驱动，这一步变成纯后台操作。

## 6. 验收

```bash
pnpm --filter portal-web build
```

然后逐项确认：

- [ ] `/downloads` 该产品卡片显示了版本号与发布日期
- [ ] `/downloads/<slug>` 显示版本、平台、体积、**SHA-256**、系统要求
- [ ] 「复制校验值」能复制出完整 64 位
- [ ] 点下载按钮 → 跳到 OSS 签名 URL → 文件开始传输
- [ ] **下载过程中站点仍然可正常访问**（这条最关键，验证字节确实没走 ECS）
- [ ] 下载完成后本机核对 SHA-256 与页面一致

---

## 常见问题

**下载点击后返回 403**
签名算法写错的典型表现。ADR-0010 明确记过：签名必须对真实 Bucket 验证，本地无法伪造。检查 RAM 子账号权限（应仅有目标 Bucket 的读写）与签名时效（默认 5 分钟）。

**页面上产品不显示版本**
检查 `sha256` 是否为 64 位小写十六进制。格式不对会被 `publishableReleases()` 静默过滤 —— 这是有意的，宁可不显示也不上架无校验值的包。

**大文件上传**
单个 ≤50 MB 可经后台上传；超过则 `scp` 到服务器目录后在后台「登记本地文件」，由服务端计算 SHA-256 并落库（产品注册表 §6）。

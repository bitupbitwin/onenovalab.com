> 历史归档 · 仅供追溯。现行指引见[文档索引](../../README.md)。

# OneNova Lab 从零部署到生产上线：完整说明书

> 项目：OneNova Lab  
> 域名：`onenovalab.com`  
> 部署方式：Docker Compose  
> 服务器：阿里云 Linux  
> 镜像仓库：阿里云 ACR 上海区  
> 部署完成时间：2026-07-26  
> 部署提交：`ad8f827`  
> 应用镜像源码提交：`03db375`  
> 当前应用版本：`0.1.1`

---

## 1. 文档目的

本文记录 OneNova Lab 从服务器仅运行旧 Nginx，到 PostgreSQL、API、Portal Web、Nginx 四容器全部上线的全过程。重点包含：

- 从零开始的完整部署流程；
- 每一步为何这样做；
- 实际遇到的坑、误判和修复方法；
- 常用运维命令；
- 标准发布与回滚流程；
- 后续 UI、功能、数据库、采集系统和运维建设计划。

这份文档不仅记录“成功做了什么”，也记录“哪些做法不能再踩坑”。

---

# 2. 最终生产架构

最终共有 4 个容器：

| 服务 | 容器名 | 版本 | 作用 |
|---|---|---|---|
| Nginx | `nginx` | `1.31.3` | HTTPS、HTTP/2、反向代理、公网入口 |
| Portal Web | `portal-web` | `0.1.1` | 前端页面 |
| API | `api` | `0.1.1` | 后端接口 |
| PostgreSQL | `postgres` | `17.10-alpine` | 数据库 |

访问链路：

```text
浏览器
  ↓ HTTPS / HTTP/2
Nginx
  ├── /            → portal-web:3000
  └── /api/...     → api:8080
                         ↓
                    postgres:5432
```

四个镜像全部来自：

```text
crpi-s8ajrqk4fd21073l.cn-shanghai.personal.cr.aliyuncs.com/onenovalab/
```

并全部使用：

```text
tag@sha256:digest
```

而不是只使用浮动标签。

---

# 3. 最终镜像清单

```text
portal-web:0.1.1
sha256:fd032a1efe0fc0c7ac6129f268c3f8394195049a952a1ae541d1d2a6b36b7929

api:0.1.1
sha256:ab599e2f2c8490072cb9f1e3774499d5fa06de75198311e08bf5264bba0a86f2

nginx:1.31.3
sha256:db4f612f385437d11eb26620a4f1d7efb3ff44e1296a3c21540b30454e6e2bf3

postgres:17.10-alpine
sha256:af194ccf3e2d7fe367012c7b88ce8b816c5c889b18a5b316799a1f0d7eac746a
```

---

# 4. 初始状态

最初服务器只有旧 Nginx 容器：

```bash
docker ps --format '{{.Names}}\t{{.Status}}'
```

输出类似：

```text
nginx   Up 12 hours
```

公网正常：

```bash
curl -sI https://onenovalab.com | head -1
```

最初可能返回：

```text
HTTP/1.1 200 OK
```

最终切换后返回：

```text
HTTP/2 200
```

`HTTP/2 200` 完全正常，说明客户端与 Nginx 成功协商 HTTP/2，并非错误。

---

# 5. 总体部署策略

整个部署严格拆分：

```text
1. 审计生产 Compose
2. 固定镜像 digest
3. 生成部署包
4. 上传服务器
5. 校验 SHA256
6. 替换 Compose，但不启动服务
7. 启动 PostgreSQL
8. 执行数据库迁移
9. 启动 API
10. 启动 Portal Web
11. 校验 Nginx 配置
12. 最后切换 Nginx
13. 公网验收
14. 创建并验证数据库备份
15. 保存部署记录
```

核心原则：

```text
一次只改变一个组件；
每一步先验证，再进入下一步；
绝不直接执行裸 docker compose up -d。
```

---

# 6. Compose 审计与校验

项目名：

```text
onenovalab
```

容器名：

```text
api
nginx
portal-web
postgres
```

语法检查：

```bash
docker compose config --quiet
echo $?
```

预期：

```text
0
```

查看镜像：

```bash
docker compose config | grep -E '^[[:space:]]+image:'
```

检查 digest 数量：

```bash
docker compose config | grep -cE 'image:.*@sha256:[0-9a-f]{64}'
```

预期：

```text
4
```

检查非 ACR 镜像：

```bash
docker compose config \
  | grep -E '^[[:space:]]+image:' \
  | grep -vc 'crpi-s8ajrqk4fd21073l'
```

预期：

```text
0
```

---

# 7. 坑一：`$${POSTGRES_USER}` 被误判为未展开变量

最初使用：

```bash
docker compose config | grep -n '\${'
```

发现：

```text
pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}
```

看起来像变量没展开，实际上 `$$` 是 Compose 的转义：

```text
不要在宿主机展开；
把 $POSTGRES_USER 和 $POSTGRES_DB 交给容器内 Shell 展开。
```

正确检查方式：

```bash
docker compose config \
  | grep -nE '(^|[^$])\$\{[^}]+\}' \
  && echo "ERROR：存在未展开变量" \
  || echo "无未展开变量 OK"
```

---

# 8. 部署包

部署包目录：

```text
onenovalab-deployment-ad8f827
```

结构：

```text
onenovalab-deployment-ad8f827/
├── MANIFEST.txt
├── SHA256SUMS
├── deployment/
│   ├── compose/docker-compose.prod.yml
│   ├── nginx/conf.d/onenovalab.com.conf
│   ├── nginx/conf.d/proxy-headers.inc
│   ├── nginx/html/maintenance.html
│   └── scripts/
│       ├── backup-deployment.sh
│       ├── deploy.sh
│       └── rollback-deployment.sh
└── scripts/ci/lib.sh
```

MANIFEST 关键字段：

```text
DEPLOYMENT_SOURCE_COMMIT=ad8f827
APP_IMAGE_SOURCE_COMMIT=03db375
```

服务器校验：

```bash
export PKG=/tmp/onenovalab-deployment-ad8f827
cd "$PKG"
sha256sum -c SHA256SUMS
```

关键文件 SHA256：

```text
docker-compose.prod.yml
569ce1aac3f82acfcb08de3e2314a3d9e172119ef638d69b934228db5527395e

onenovalab.com.conf
878f943a261f67c1569f5954e5090f72beff94d5707469774c0f4eceb6da1ca6

proxy-headers.inc
d74d78b244a2d2e585cf9a72d85bdee1e036fc1a44e4e1f2ee45964108a77d78
```

---

# 9. 坑二：Docker Hub 加速器无法按 digest 拉取

拉 PostgreSQL 时出现：

```text
unexpected status from HEAD request
https://yz4nyvxr.mirror.aliyuncs.com/...
500 Internal Server Error
```

根因：镜像加速器常可按标签代理，但对：

```text
image@sha256:digest
```

支持不完整。

这不是：

- PostgreSQL 配置错；
- 密码错；
- Compose 错；
- ACR 登录错。

没有采用的危险方案：

```text
不重启 Docker daemon；
不修改 daemon.json；
不去掉 digest；
不改成浮动标签；
不在流量切换窗口临时试错。
```

最终方案：把 PostgreSQL 和 Nginx 同步到 ACR：

```text
onenovalab/postgres
onenovalab/nginx
```

生产环境全部从同地域 ACR 拉取。

---

# 10. 坑三：多架构 digest 与单平台 digest 不同

Docker Hub 原 digest 是多架构 OCI index：

```text
postgres sha256:742f40ea...
nginx    sha256:5a88c9c4...
```

同步时只保留：

```text
linux/amd64
```

因此 ACR 中变为单平台 manifest：

```text
postgres sha256:af194ccf...
nginx    sha256:db4f612f...
```

digest 改变不代表镜像被重新构建。验证包括：

```text
Architecture 一致；
OS 一致；
Image ID 一致；
RootFS Layers 一致；
版本一致。
```

---

# 11. `.env` 更新与备份

新增：

```env
ACR_NGINX_REPOSITORY=nginx
ACR_POSTGRES_REPOSITORY=postgres
NGINX_VERSION=1.31.3
POSTGRES_VERSION=17.10-alpine
NGINX_DIGEST=sha256:db4f612f385437d11eb26620a4f1d7efb3ff44e1296a3c21540b30454e6e2bf3
POSTGRES_DIGEST=sha256:af194ccf3e2d7fe367012c7b88ce8b816c5c889b18a5b316799a1f0d7eac746a
```

修改前备份：

```bash
sudo cp -a /opt/onenovalab/.env \
  /opt/onenovalab/.env.pre-acr

sudo cp -a /opt/onenovalab/docker-compose.yml \
  /opt/onenovalab/docker-compose.yml.pre-acr
```

---

# 12. 坑四：终端一次粘贴多条命令可能只执行部分

这是本次部署最频繁的坑。

## 12.1 典型现象

两条命令一次粘贴：

```bash
sudo cp ...
sudo cp ...
```

屏幕出现：

```text
...docker-compose.yml.pre-acrroot@server...
```

说明第二条命令和提示符粘在一起，没有执行。

## 12.2 变量未生效

多行粘贴：

```bash
BACKUP_FILE="..."
docker compose exec ...
echo "$BACKUP_FILE"
```

实际变量定义没执行，随后报：

```text
-bash: BACKUP_FILE: unbound variable
```

因为 Shell 开启 `set -u`。

## 12.3 正确习惯

1. 修改文件、复制、启动服务时，一次只粘贴一条；
2. 看到新的：

```text
root@服务器:/路径#
```

再执行下一条；
3. 多行逻辑尽量改成一整行；
4. Here Document 的 `EOF` 必须单独占一行；
5. 不要根据右侧“60.2 秒”判断命令是否完成，要看提示符是否重新出现。

---

# 13. 启动 PostgreSQL

```bash
cd /opt/onenovalab
docker compose up -d --no-deps postgres
```

等待：

```bash
sleep 25
docker compose ps postgres
```

数据库健康：

```bash
docker compose exec -T postgres \
  pg_isready -U onenova -d onenovalab
```

版本：

```bash
docker compose exec -T postgres \
  psql -U onenova -d onenovalab \
  -c 'SELECT version();'
```

PostgreSQL 使用 bind mount：

```text
宿主机：/opt/onenovalab/data/postgres
容器：/var/lib/postgresql/data
```

因此 `docker volume ls` 无对应 named volume 是正常的。

---

# 14. 数据库迁移

初始数据库无表：

```text
Did not find any relations.
```

项目使用独立 EF Core 迁移程序：

```text
/app/migrate
```

执行：

```bash
docker compose run --rm --no-deps \
  --entrypoint /app/migrate api
```

首次出现：

```text
Failed executing DbCommand
SELECT migration_id, product_version
FROM ops.__ef_migrations_history
```

随后：

```text
Applying migration '20260725180440_InitialSchema'.
Done.
```

并且：

```bash
echo $?
```

返回：

```text
0
```

说明迁移成功。前面的 Failed 是首次运行时历史表尚不存在，并非最终失败。

最终迁移记录：

```text
20260725180440_InitialSchema
product_version=10.0.10
```

当前业务表：

```text
ops.__ef_migrations_history
ops.site_settings
```

---

# 15. 启动 API 和 Portal Web

API：

```bash
docker compose up -d --no-deps api
```

健康检查：

```bash
docker compose exec -T api \
  wget -qO- http://127.0.0.1:8080/api/health
```

Portal Web：

```bash
docker compose up -d --no-deps portal-web
```

健康检查：

```bash
docker compose exec -T portal-web \
  wget -qO- http://127.0.0.1:3000/internal/health
```

容器互通：

```bash
docker compose exec -T portal-web \
  wget -qO- http://api:8080/api/health

docker compose exec -T api \
  wget -qO- http://portal-web:3000/internal/health
```

全部返回：

```json
{"status":"healthy"}
```

---

# 16. 坑五：Nginx 配置重复

`nginx -t` 最后成功，但出现：

```text
conflicting server name "onenovalab.com"
```

查找发现：

```text
default.conf
onenovalab.com.conf
```

都声明相同域名。

处理：

```bash
sudo mv \
  /opt/onenovalab/nginx/conf.d/default.conf \
  /opt/onenovalab/backups/pre-nginx-switch/default.conf
```

重新执行：

```bash
docker compose run --rm --no-deps \
  --entrypoint nginx \
  nginx -t
```

警告消失。

---

# 17. 坑六：Nginx 镜像没有 wget

尝试：

```bash
docker compose run --rm --no-deps \
  --entrypoint wget \
  nginx -qO- http://portal-web:3000/internal/health
```

报错：

```text
exec: "wget": executable file not found in $PATH
```

这不代表网络故障，只表示 Nginx 镜像没有 wget。解决方法：使用 API 或 Portal Web 容器测试网络。

---

# 18. 正式切换 Nginx

切换前确认：

```text
Nginx 配置语法正确；
无重复 server_name；
API healthy；
Portal Web healthy；
PostgreSQL healthy；
容器网络正常；
公网旧站仍正常。
```

切换：

```bash
docker compose up -d \
  --no-deps \
  --force-recreate nginx
```

公网验收：

```bash
curl -sI https://onenovalab.com | head -1
curl -s https://onenovalab.com/api/health
```

最终：

```text
HTTP/2 200
{"status":"healthy"}
```

---

# 19. 最终生产状态

```bash
docker compose ps
```

结果：

| 容器 | 状态 |
|---|---|
| api | healthy |
| portal-web | healthy |
| postgres | healthy |
| nginx | Up |

运行中容器数：

```text
4
```

全部重启策略：

```text
unless-stopped
```

服务器资源：

```text
内存总量：1.6 GiB
已使用：428 MiB
可用：954 MiB
Swap：2.0 GiB，使用 0
系统盘：40G
已使用：7.1G
剩余：31G
使用率：19%
```

---

# 20. 数据库备份

生成：

```bash
cd /opt/onenovalab && \
BACKUP_FILE="/opt/onenovalab/backups/postgres/onenovalab-$(date -u +%Y%m%dT%H%M%SZ).dump"; \
docker compose exec -T postgres \
  pg_dump -U onenova -d onenovalab -Fc \
  > "$BACKUP_FILE" && \
echo "备份成功：$BACKUP_FILE" && \
ls -lh "$BACKUP_FILE"
```

本次备份：

```text
/opt/onenovalab/backups/postgres/onenovalab-20260726T071123Z.dump
```

大小 3.3K。当前只有初始表，体积小正常。

验证：

```bash
BACKUP_FILE="$(ls -1t /opt/onenovalab/backups/postgres/onenovalab-*.dump | head -1)"; \
docker compose exec -T postgres \
  pg_restore -l < "$BACKUP_FILE" \
  >/tmp/onenovalab-restore-list.txt && \
echo "备份格式验证通过 OK"
```

内容包括 schema、table、table data、constraint、index，说明备份有效。

---

# 21. 回滚材料

至少保留 48 小时：

```text
/opt/onenovalab/.env.pre-acr
/opt/onenovalab/docker-compose.yml.pre-acr
/opt/onenovalab/backups/pre-nginx-switch
/tmp/onenovalab-deployment-ad8f827
```

长期保留：

```text
/opt/onenovalab/backups/postgres/*.dump
/opt/onenovalab/deployment-records/*
```

---

# 22. 常用命令速查

查看状态：

```bash
cd /opt/onenovalab
docker compose ps
```

查看日志：

```bash
docker compose logs --tail=100 nginx
docker compose logs --tail=100 portal-web
docker compose logs --tail=100 api
docker compose logs --tail=100 postgres
```

最近一小时：

```bash
docker compose logs --since=1h nginx portal-web api postgres
```

搜索明显错误：

```bash
docker compose logs --since=1h nginx portal-web api postgres \
  | grep -Ei 'error|fatal|panic|exception|out of memory|permission denied|connection refused'
```

资源：

```bash
docker stats --no-stream
free -h
df -h /
```

公网检查：

```bash
curl -sI https://onenovalab.com | head -1
curl -s https://onenovalab.com/api/health
```

数据库：

```bash
docker compose exec -T postgres \
  psql -U onenova -d onenovalab
```

查看表：

```bash
docker compose exec -T postgres \
  psql -U onenova -d onenovalab \
  -c '\dt *.*'
```

迁移记录：

```bash
docker compose exec -T postgres \
  psql -U onenova -d onenovalab \
  -c 'SELECT migration_id, product_version FROM ops.__ef_migrations_history ORDER BY migration_id;'
```

Compose 检查：

```bash
docker compose config --quiet
echo $?
```

镜像：

```bash
docker compose config | grep -E '^[[:space:]]+image:'
```

---

# 23. 严禁随意执行

不要直接执行：

```bash
docker compose up -d
```

它可能同时重建多个服务和 Nginx。应该明确指定：

```bash
docker compose up -d --no-deps postgres
docker compose up -d --no-deps api
docker compose up -d --no-deps portal-web
docker compose up -d --no-deps --force-recreate nginx
```

也不要轻易执行：

```bash
docker system prune -a
```

它可能删除回滚镜像和缓存。

---

# 24. 标准后续发布流程

```text
1. 本地开发和测试
2. CI 全绿
3. 构建 portal-web / api 镜像
4. 推送 ACR
5. 获取精确 digest
6. 更新 Compose、环境模板和 MANIFEST
7. 生成部署包和 SHA256SUMS
8. 上传服务器 /tmp
9. 校验 SHA256
10. 备份 .env、Compose、Nginx
11. pull 新镜像
12. docker compose config 检查
13. 数据库备份
14. 执行 /app/migrate
15. 单独更新 API
16. 单独更新 Portal Web
17. 验证内部网络
18. nginx -t
19. 最后切换 Nginx
20. 公网验收
21. 再次备份数据库
22. 保存部署记录
```

---

# 25. 后续计划

## 25.1 第一阶段：确认当前 UI

目前服务已上线，但仍需确认实际 UI，而不只是健康接口。

步骤：

1. 浏览器打开 `https://onenovalab.com`；
2. 检查是否空白页、默认页或真实首页；
3. 按 F12 查看 Console；
4. 查看 Network 中 404、500 和失败的 JS/CSS；
5. 检查刷新页面是否 404；
6. 检查移动端布局；
7. 截图记录首页、Console 和 Network。

## 25.2 第二阶段：信息架构

建议一级导航：

```text
首页
AI
半导体
国际
体育
专题
收藏
设置
```

首页模块：

```text
顶部导航
今日摘要
热度排行
AI 模型动态
半导体动态
国际新闻
体育动态
专题卡片
来源说明
更新时间
```

## 25.3 第三阶段：设计系统

需要统一：

```text
主色、强调色、背景色、文字色；
页面最大宽度；
标题层级；
卡片圆角和间距；
按钮、标签、输入框；
桌面端和移动端响应式规范。
```

优先组件：

```text
AppHeader
Sidebar
BottomNavigation
NewsCard
HotRankCard
TopicCard
ModelCard
Badge
LoadingSkeleton
EmptyState
ErrorState
SearchBox
FilterBar
Pagination
```

## 25.4 第四阶段：核心功能

首页：内容流、分类、热度、更新时间。  
搜索：关键词、分类、时间、热度排序。  
详情：标题、摘要、正文、来源、原文链接、相关推荐。  
收藏：收藏、取消、收藏列表。  
管理端：内容、来源、分类、抓取任务、失败日志、置顶、上下架。

## 25.5 第五阶段：数据库扩展

建议增加：

```text
sources
articles
categories
article_categories
crawl_jobs
crawl_logs
users
favorites
topics
daily_summaries
model_rankings
system_settings
```

每次数据库变更：

```text
修改实体 → 生成 migration → 本地测试 → 备份生产库 → /app/migrate → 检查表结构 → 启动新版 API
```

## 25.6 第六阶段：内容采集

来源优先：

```text
RSS
公开 API
官方公告
授权网站
手动录入
厂商博客
```

要求：

```text
保留来源链接；
记录抓取时间；
控制并发、超时、重试；
内容去重；
遵守 robots.txt 和网站条款；
不要未经授权复制受版权保护的完整正文。
```

## 25.7 第七阶段：运维自动化

数据库备份建议：

```text
每天一次；
保留 7 个日备份；
保留 4 个周备份；
保留 6～12 个月月备份；
至少一份复制到服务器外。
```

监控建议：

```text
服务存活；
HTTPS 证书到期；
磁盘；
内存；
容器重启次数；
API 5xx；
数据库连接；
备份成功状态。
```

安全建议：

```text
SSH 使用密钥；
限制安全组；
数据库、API、前端不映射公网端口；
只有 Nginx 暴露 80/443；
定期轮换 ACR 凭据；
.env 不进入 Git。
```

---

# 26. UI 功能开发标准步骤

每增加一个功能：

```text
1. 写清用户场景
2. 画页面草图
3. 定义 API
4. 定义数据库表
5. 生成 migration
6. 实现 API
7. 实现前端组件
8. 本地联调
9. 增加 Loading / Empty / Error 状态
10. 写测试
11. 构建镜像
12. 推送 ACR
13. 获取 digest
14. 生成部署包
15. 生产备份
16. 生产迁移
17. 单独升级 API
18. 单独升级 Portal Web
19. 按需切换 Nginx
20. 公网验收
21. 再次备份
```

---

# 27. 建议近期排期

## 第 1 周

- 确认当前 UI；
- 修复空白页和静态资源；
- 建立 Header、首页布局和基础卡片；
- 移动端适配。

## 第 2 周

- 首页内容流；
- 分类；
- 热度；
- Loading、Empty、Error 状态。

## 第 3 周

- articles、sources、categories；
- API 分页；
- 搜索；
- 数据库迁移。

## 第 4 周

- 管理端；
- 内容管理；
- 来源管理；
- 手动录入；
- 上下架。

## 第 5 周

- RSS / 官方 API；
- 定时抓取；
- 去重；
- 重试；
- 日志。

## 第 6 周

- 收藏；
- 分享；
- SEO；
- Open Graph；
- 性能优化；
- 自动备份和监控。

---

# 28. 最重要的经验

1. 不要一次改多个组件；
2. 每一步先验证；
3. 固定 digest；
4. 镜像加速器不等于完整 Registry；
5. 终端粘贴本身就是风险；
6. 警告不等于最终失败；
7. 上线后立即备份；
8. 回滚材料不要太早清理；
9. Nginx 必须最后切换；
10. 数据库回滚比应用回滚更谨慎。

---

# 29. 最终结论

OneNova Lab 首次生产部署已成功完成：

```text
四容器运行正常；
数据库迁移完成；
公网首页 HTTP/2 200；
公网 API healthy；
镜像全部来自 ACR；
镜像全部固定 digest；
数据库备份验证通过；
系统资源充足；
回滚材料完整。
```

下一阶段重点：

```text
确认并完善真实 UI；
建立首页、分类、搜索、详情、收藏和管理端；
扩展数据库；
引入内容采集；
完善自动备份、监控和告警。
```

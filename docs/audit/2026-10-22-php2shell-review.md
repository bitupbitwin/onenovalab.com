# PHP2Shell 专项审查（2026-10-22）

## 结论

针对 CVE-2026-109618、CVE-2026-109619，本地项目未发现直接受影响的 PHP 组件或请求处理链路，当前没有需要为这两个漏洞修改的业务代码。

该结论适用于 `I:\onenovalab.com` 的本地 `main`、提交 `3b2fddf` 及本次读取的部署配置。它不等于服务器安全证明：没有连接生产服务器，没有检查实际运行镜像、宿主机软件、其他站点或云安全中心检测结果，也没有进行攻击性验证。本次是 PHP2Shell 专项静态审查，不是全部依赖和业务漏洞的完整审计。

## 官方通告核验

PHP 官方于 **2026-10-21** 发布通告和修复。服务 Web 请求的 PHP 部署需要检查，包括 FPM、Apache mod_php、CGI 等；部分攻击可在业务代码开始前触发。因此，仅检查 PHP 业务代码、加入登录校验或限制上传不能证明安全。[PHP 官方通告](https://www.php.net/archive/2026.php#2026-10-21-5)

- **CVE-2026-109618**：内存分配失败后的异常退出，使清理阶段处理未正确初始化的请求数据。[PHP 官方漏洞记录](https://github.com/php/php-src/security/advisories/GHSA-w8hw-w9fx-j79w)
- **CVE-2026-109619**：请求释放内存后，工作进程保留的旧状态可能被后续请求访问，产生释放后使用问题。[PHP 官方漏洞记录](https://github.com/php/php-src/security/advisories/GHSA-6wmf-4rv5-p3rp)

各分支的官方修复起点为 **8.2.35、8.3.36、8.4.27、8.5.12**。发行版可能提供回补补丁，需按发行商安全公告核对完整包版本，不能只比较上游版本号。PHP 8.1 及更旧分支已结束 PHP 项目常规支持，应迁移至受支持版本，或核实供应商回补。官方明确升级才是完整修复，临时配置和 WAF 不能代替更新。[PHP 官方通告](https://www.php.net/archive/2026.php#2026-10-21-5)

## 本地证据

| 检查项 | 结果与证据 |
| --- | --- |
| 文件与依赖清单 | 枚举了 632 个 Git 跟踪文件；未发现 `.php` / `.phtml` / `.phar` 源文件、Composer 清单、php.ini、PHP-FPM 配置、.user.ini 或 .htaccess。额外检查了工作区非忽略文件中的 PHP/Composer 文件名。枚举不代表逐行人工审完全部文件。 |
| 前端运行时 | `apps/portal-web/package.json:17` 为 Next.js 15.5.26，React 19.1.9；与 pnpm 锁文件一致。`apps/portal-web/Dockerfile:59` 使用 Node 镜像，`:88` 以 Node 启动。 |
| 后端运行时 | `apps/api/src/OneNovaLab.Api/Dockerfile:44` 使用 ASP.NET 10 镜像，`:81` 启动 .NET DLL；没有 PHP 安装步骤。 |
| 股票工作器 | `services/stock-worker/Dockerfile:1` 使用 Python 3.12 镜像，`:16` 启动 Python。没有 PHP 安装步骤。 |
| 容器编排 | `deployment/compose/docker-compose.prod.yml` 定义 nginx、portal-web、api、postgres；股票扩展定义 stock-worker。本地 Compose 也未定义 PHP、WordPress 或 phpMyAdmin 服务。生产镜像使用变量引用，因此其实际内容仍须在线上核实。 |
| Nginx 路由 | `deployment/nginx/conf.d/onenovalab.com.conf:95` 将 API 转发到 .NET 的 8080 端口，`:191` 将页面转发到 Node 的 3000 端口。检查所有仓库部署配置，未发现 PHP-FPM、fastcgi_pass 或 mod_php 接入。 |
| `.php` 文本命中 | 股票引擎中 7 处为新浪远端数据接口 URL；其余相关宽泛命中是第三方 CSS 的 Joomla 注释、锁文件哈希字符。它们不构成本项目 PHP 运行时。 |

生产配置包含请求体大小限制、前端非 root 用户、只读根文件系统及权限收紧措施。这些是额外防护，不作为本次“不适用 PHP2Shell”的依据，也不能保证其他运行时不存在 RCE。

额外抽查了 `services/stock-worker/worker.py:61` 和 `scripts/stock/engine_runner.py:18` 的任务执行入口：方法有固定允许列表，股票代码与日期经过校验，子进程以参数数组调用，未启用 shell。这只支持所检查调用路径未发现直接 shell 字符串拼接注入，不代表所有业务安全问题已排除。

## 服务器只读核查（由用户在阿里云 Workbench 执行）

以下是待执行的排查步骤，本次未在服务器运行。它们不更新软件、不重启服务，不读取或输出密钥与环境变量。不要发送 `.env`、完整 `docker inspect` 或完整进程参数。

先列出宿主机相关进程、软件包及所有容器：

```bash
ps -eo pid,comm | grep -Ei 'php|apache|httpd|lshttpd|franken' || true
if command -v dpkg-query >/dev/null 2>&1; then
  dpkg-query -W -f='${binary:Package}\t${Version}\n' 'php*' 'libapache2-mod-php*' 2>/dev/null || true
elif command -v rpm >/dev/null 2>&1; then
  rpm -qa | grep -Ei 'php|frankenphp|lsphp' || true
fi
docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
```

检查常见 PHP 可执行文件。下列宿主机与运行中容器检查仅查询 PATH，不启动 PHP：

```bash
for p in php php8.2 php8.3 php8.4 php8.5 php-fpm php-fpm8.2 php-fpm8.3 php-fpm8.4 php-fpm8.5 frankenphp lsphp; do
  command -v "$p" || true
done
for c in $(docker ps -q); do
  docker inspect --format '{{.Name}} image={{.Config.Image}}' "$c"
  docker exec "$c" sh -c '
    for p in php php8.2 php8.3 php8.4 php8.5 php-fpm php-fpm8.2 php-fpm8.3 php-fpm8.4 php-fpm8.5 frankenphp lsphp; do
      command -v "$p" || true
    done
  ' || printf '检查未完成：容器可能没有 sh，需另查镜像软件清单。\n'
done
```

无输出不能证明服务器没有 PHP：还需覆盖宝塔/其他面板、自编译安装（例如 `/www/server/php`、`/opt`）、Apache 模块、停止的容器、其他容器运行时，以及未进入 PATH 的程序。云安全中心若给出实例、容器、安装路径或包版本，应逐项对照。

如发现 PHP，应确认实际处理 Web 请求的 FPM/Apache/其他 SAPI 及其包版本。仅运行 `php -v` 只能说明该 CLI 程序的版本，不能证明所有 Web 工作进程已经更新。升级与重启方案应在明确安装方式后制定，并验证实际服务进程使用修复版本。

还可只读确认本项目线上前端的真实版本与加固参数：

```bash
docker exec portal-web node -e 'for (const p of ["next", "react", "react-dom"]) console.log(p + "=" + require("/app/apps/portal-web/node_modules/" + p + "/package.json").version)'
docker inspect --format '{{.Name}} image_id={{.Image}} user={{.Config.User}} readonly={{.HostConfig.ReadonlyRootfs}} privileged={{.HostConfig.Privileged}}' portal-web
```

该包路径基于当前 standalone 镜像布局；若读取失败，应先核实镜像布局，不能据此判断漏洞状态。本地代码版本不代表线上已部署相同版本。

## 本次完成情况

- 完成官方来源核验、仓库 PHP 资产检索、运行镜像构建路径及反向代理配置审查。
- 未发现与本次两个 PHP CVE 相关的代码缺陷；未修改业务代码、依赖或部署配置。
- 仅新增本审查报告；未提交、推送、触发发布或操作生产服务器。
- 生产服务器与实际镜像状态仍待上述只读核查。阿里云通告本身不等于该实例已被入侵。

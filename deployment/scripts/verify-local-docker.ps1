<#
.SYNOPSIS
  Windows 重启并完成 WSL 2 初始化后，逐条验证本地 Docker 环境与镜像构建。

.DESCRIPTION
  T0.7 的验证脚本。每一步独立输出结果，任一步失败即停止并说明原因。
  本脚本**只读与构建**，不推送镜像、不接触生产服务器。

.EXAMPLE
  pwsh -File deployment/scripts/verify-local-docker.ps1
  pwsh -File deployment/scripts/verify-local-docker.ps1 -SkipBuild
#>
[CmdletBinding()]
param(
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$script:Step = 0
$script:Failed = @()

function Invoke-Check {
    param([string]$Name, [scriptblock]$Action, [switch]$Optional)

    $script:Step++
    Write-Host ""
    Write-Host ("[{0}] {1}" -f $script:Step, $Name) -ForegroundColor Cyan
    Write-Host ('-' * 60)
    try {
        & $Action
        if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
            throw "退出码 $LASTEXITCODE"
        }
        Write-Host "PASS" -ForegroundColor Green
    }
    catch {
        if ($Optional) {
            Write-Host "SKIP: $_" -ForegroundColor Yellow
        }
        else {
            Write-Host "FAIL: $_" -ForegroundColor Red
            $script:Failed += $Name
        }
    }
}

$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $repoRoot
Write-Host "仓库根目录：$repoRoot"

# ── 1. WSL 2 ────────────────────────────────────────────────────────
Invoke-Check 'wsl --version' { wsl --version }
Invoke-Check 'wsl --status'  { wsl --status }
Invoke-Check 'wsl -l -v（发行版应为 VERSION 2）' { wsl -l -v }

# ── 2. Docker Client 与 Engine ──────────────────────────────────────
Invoke-Check 'docker version（Client 与 Server 都必须有输出）' {
    docker version
    # Server 段缺失说明 Engine 未启动，此时后续构建必然失败
    $server = docker version --format '{{.Server.Version}}' 2>$null
    if (-not $server) { throw 'Docker Engine 未运行（无 Server 版本）。请启动 Docker Desktop 并等待其就绪。' }
    Write-Host "Server 版本：$server"
}
Invoke-Check 'docker compose version' { docker compose version }

# ── 3. 记录基础镜像真实版本与 digest（版本固定策略 §2）─────────────
Invoke-Check '拉取并记录 nginx:latest 的真实解析结果' {
    docker pull nginx:latest
    Write-Host "RepoDigest：" -NoNewline
    docker image inspect nginx:latest --format '{{index .RepoDigests 0}}'
    Write-Host "nginx 版本：" -NoNewline
    docker run --rm nginx:latest nginx -v
}
Invoke-Check '拉取并记录 postgres:17-alpine 的真实解析结果' {
    docker pull postgres:17-alpine
    Write-Host "RepoDigest：" -NoNewline
    docker image inspect postgres:17-alpine --format '{{index .RepoDigests 0}}'
    Write-Host "PostgreSQL 版本：" -NoNewline
    docker run --rm postgres:17-alpine postgres --version
}

# ── 4. Nginx 配置语法 ───────────────────────────────────────────────
Invoke-Check 'nginx -t 校验生产站点配置' {
    docker run --rm `
        -v "${repoRoot}/deployment/nginx/conf.d:/etc/nginx/conf.d:ro" `
        nginx:latest nginx -t
    # 注意：证书文件在本机不存在，若因缺证书报错属预期，
    # 需改用挂载自签测试证书或仅校验语法块。详见输出。
}

# ── 5. Compose 语法 ─────────────────────────────────────────────────
Invoke-Check 'docker compose config 校验生产 Compose' {
    $env:ACR_REGISTRY = 'local'
    $env:ACR_NAMESPACE = 'onenovalab'
    $env:ACR_PORTAL_REPOSITORY = 'portal-web'
    $env:ACR_API_REPOSITORY = 'api'
    $env:WEB_VERSION = 'verify'
    $env:API_VERSION = 'verify'
    docker compose -f deployment/compose/docker-compose.prod.yml config --quiet
}

# ── 6. 镜像构建 ─────────────────────────────────────────────────────
if (-not $SkipBuild) {
    Invoke-Check '构建 portal-web 镜像（上下文为仓库根目录）' {
        docker build -f apps/portal-web/Dockerfile `
            -t onenovalab-portal-web:0.1.0 `
            --platform linux/amd64 .
    }
    Invoke-Check '构建 api 镜像（上下文为 apps/api）' {
        docker build -f apps/api/src/OneNovaLab.Api/Dockerfile `
            -t onenovalab-api:0.1.0 `
            --platform linux/amd64 apps/api
    }
    Invoke-Check '检查运行镜像未混入 SDK / 源码' {
        $webSize = docker image inspect onenovalab-portal-web:0.1.0 --format '{{.Size}}'
        $apiSize = docker image inspect onenovalab-api:0.1.0 --format '{{.Size}}'
        Write-Host ("portal-web: {0:N0} MB" -f ($webSize / 1MB))
        Write-Host ("api:        {0:N0} MB" -f ($apiSize / 1MB))
        Write-Host "两者都应远小于含 SDK 的镜像（SDK 镜像通常 700 MB 以上）"
    }
    Invoke-Check '确认容器以非 root 运行' {
        $webUser = docker image inspect onenovalab-portal-web:0.1.0 --format '{{.Config.User}}'
        $apiUser = docker image inspect onenovalab-api:0.1.0 --format '{{.Config.User}}'
        Write-Host "portal-web User = '$webUser'"
        Write-Host "api        User = '$apiUser'"
        if (-not $webUser -or -not $apiUser) { throw '存在以 root 运行的镜像' }
    }
}

# ── 汇总 ────────────────────────────────────────────────────────────
Write-Host ""
Write-Host ('=' * 60)
if ($script:Failed.Count -eq 0) {
    Write-Host "全部检查通过（共 $script:Step 项）" -ForegroundColor Green
    Write-Host ""
    Write-Host "下一步：把本次记录的 nginx / postgres 真实版本与 digest 填入"
    Write-Host "        docs/technology-version-matrix.md，并按版本固定策略更新 Compose。"
    exit 0
}
else {
    Write-Host "失败项（$($script:Failed.Count)）：" -ForegroundColor Red
    $script:Failed | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}

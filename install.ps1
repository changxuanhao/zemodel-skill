$ErrorActionPreference = "Stop"

$Repo = $env:ZEMODEL_REPO
if (-not $Repo) { $Repo = "changxuanhao/zemodel-skill" }
$Branch = $env:ZEMODEL_BRANCH
if (-not $Branch) { $Branch = "main" }
$Base = $env:ZEMODEL_BASE_URL
if (-not $Base) { $Base = "https://www.zemodel.cn" }
$Base = $Base.TrimEnd("/")

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "需要 Node.js 18+，请先安装：https://nodejs.org/" -ForegroundColor Red
  exit 1
}

$Target = $env:ZEMODEL_SKILL_DIR
if (-not $Target) {
  if (Test-Path (Join-Path $HOME ".claude")) {
    $Target = Join-Path $HOME ".claude\skills\zemodel"
  } elseif (Test-Path (Join-Path $HOME ".agents")) {
    $Target = Join-Path $HOME ".agents\skills\zemodel"
  } else {
    $Target = Join-Path $HOME ".claude\skills\zemodel"
  }
}

$Tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("zemodel-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $Tmp | Out-Null

try {
  $Zip = Join-Path $Tmp "repo.zip"
  $Url = "https://github.com/$Repo/archive/refs/heads/$Branch.zip"
  Write-Host "→ 下载择模 Skill：$Repo@$Branch"
  Invoke-WebRequest -Uri $Url -OutFile $Zip

  $Src = Join-Path $Tmp "src"
  Expand-Archive -Path $Zip -DestinationPath $Src -Force
  $Root = Join-Path $Src ((Split-Path $Repo -Leaf) + "-" + $Branch)
  if (-not (Test-Path $Root)) { throw "解压后找不到源码目录：$Root" }

  New-Item -ItemType Directory -Path $Target -Force | Out-Null
  Copy-Item (Join-Path $Root "SKILL.md") $Target -Force
  Copy-Item (Join-Path $Root "scripts") $Target -Recurse -Force
  Copy-Item (Join-Path $Root "references") $Target -Recurse -Force

  $Dir = Join-Path $HOME ".zemodel"
  New-Item -ItemType Directory -Path $Dir -Force | Out-Null
  $ConfigPath = Join-Path $Dir "config.json"
  $Config = @{}
  if (Test-Path $ConfigPath) {
    try {
      $Raw = Get-Content $ConfigPath -Raw | ConvertFrom-Json
      foreach ($Prop in $Raw.PSObject.Properties) { $Config[$Prop.Name] = $Prop.Value }
    } catch { $Config = @{} }
  }
  $Config["base_url"] = $Base
  $Config | ConvertTo-Json -Depth 8 | Set-Content -Path $ConfigPath -Encoding UTF8

  Write-Host "✓ 已安装到：$Target"
  Write-Host ""
  Write-Host "下一步："
  Write-Host "  1. 注册 / 登录：$Base/?auth=register"
  Write-Host "  2. 创建 Key：$Base/me#keys"
  Write-Host "  3. 执行：node `"$Target\scripts\zemodel.mjs`" config --key zm_你的密钥"
  Write-Host ""
  node "$Target\scripts\zemodel.mjs" status
} finally {
  Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
}
[CmdletBinding()]
param(
  [ValidateSet("plan", "run", "security", "performance")]
  [string]$Mode = "plan",
  [string]$EvidenceDirectory = "docs/release-evidence",
  [switch]$IncludeFullRustRegression
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\\..")).Path
$evidenceRoot = Join-Path $repoRoot $EvidenceDirectory
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss-fff"
$evidencePath = Join-Path $evidenceRoot $timestamp
New-Item -ItemType Directory -Force -Path $evidencePath | Out-Null

function Write-Utf8File([string]$Path, [string]$Content) {
  [System.IO.File]::WriteAllText($Path, $Content, [System.Text.UTF8Encoding]::new($false))
}

function Invoke-QualityCommand([string]$Id, [string]$Requirement, [string]$Command, [string]$WorkingDirectory) {
  $log = Join-Path $evidencePath "$Id.log"
  if ($Mode -ne "run") {
    return [ordered]@{ id = $Id; requirement = $Requirement; command = $Command; status = "not-run"; exitCode = $null; log = $log; note = "Use -Mode run to execute this command." }
  }

  Push-Location $WorkingDirectory
  try {
    & powershell -NoProfile -Command $Command *>&1 | Tee-Object -FilePath $log
    $exitCode = $LASTEXITCODE
  } finally {
    Pop-Location
  }
  return [ordered]@{ id = $Id; requirement = $Requirement; command = $Command; status = $(if ($exitCode -eq 0) { "passed" } else { "failed" }); exitCode = $exitCode; log = $log; note = "Command executed by hcode-quality.ps1." }
}

function Get-SecurityFindings {
  $rules = @(
    @{ id = "secret-literal"; requirement = "REL-022,NFR-003"; pattern = '(?i)(api[_-]?key|secret|token)\s*[:=]\s*["''][^"'']{12,}["'']'; severity = "high" },
    @{ id = "unsafe-shell"; requirement = "REL-022,NFR-003"; pattern = '(?i)(execSync|spawn\()'; severity = "review" },
    @{ id = "unsafe-path"; requirement = "REL-022,NFR-003"; pattern = '(?i)(readFileSync|writeFileSync|rmSync|renameSync)\('; severity = "review" },
    @{ id = "external-url"; requirement = "REL-022,NFR-004"; pattern = 'https?://'; severity = "review" }
  )
  $files = Get-ChildItem -Path (Join-Path $repoRoot "apps/hcode-desktop") -Recurse -File -Include *.ts,*.tsx,*.cts,*.mjs | Where-Object { $_.FullName -notmatch 'node_modules|generated' }
  $findings = foreach ($rule in $rules) {
    $files | Select-String -Pattern $rule.pattern | ForEach-Object {
      [ordered]@{ rule = $rule.id; requirement = $rule.requirement; severity = $rule.severity; file = $_.Path.Substring($repoRoot.Length + 1); line = $_.LineNumber; text = $_.Line.Trim() }
    }
  }
  return @($findings)
}

function Get-BundleCheck {
  $budget = Get-Content (Join-Path $PSScriptRoot "quality-thresholds.json") -Raw | ConvertFrom-Json
  $dist = Join-Path $repoRoot "apps/hcode-desktop/dist"
  if (-not (Test-Path $dist)) { return [ordered]@{ status = "not-run"; note = "Production bundle not present; run with -Mode run first."; files = @() } }
  $files = Get-ChildItem $dist -Recurse -File | ForEach-Object { [ordered]@{ path = $_.FullName.Substring($repoRoot.Length + 1); bytes = $_.Length } }
  $largest = @($files | Sort-Object bytes -Descending | Select-Object -First 1)
  $status = if ($largest.Count -eq 1 -and $largest[0].bytes -le $budget.renderer.maxSingleAssetBytes) { "passed" } else { "failed" }
  return [ordered]@{ status = $status; maxSingleAssetBytes = $budget.renderer.maxSingleAssetBytes; files = $files; note = "The largest emitted renderer asset is checked against the configured limit." }
}

$checks = @(
  (Invoke-QualityCommand "rel-017-typecheck" "REL-017" "pnpm --filter @hcode/desktop typecheck" $repoRoot),
  (Invoke-QualityCommand "rel-018-desktop-tests" "REL-018,NFR-005" "pnpm --filter @hcode/desktop test" $repoRoot),
  (Invoke-QualityCommand "rel-019-production-build" "REL-019" "pnpm --filter @hcode/desktop desktop:build" $repoRoot),
  (Invoke-QualityCommand "rel-020-targeted-rust" "REL-020,NFR-003" "just test -p codex-hcode-harmony -p codex-hcode-provider -p codex-hcode-secrets -p codex-hcode-bot -p codex-hcode-docs -p codex-app-server -p codex-app-server-protocol" (Join-Path $repoRoot "codex-rs"))
)
if ($IncludeFullRustRegression) { $checks += Invoke-QualityCommand "rel-021-full-rust" "REL-021" "just test" (Join-Path $repoRoot "codex-rs") }

$securityFindings = if ($Mode -in "run", "security") { @(Get-SecurityFindings) } else { @() }
$bundle = if ($Mode -eq "run") { Get-BundleCheck } else { [ordered]@{ status = "not-run"; note = "Bundle budget is evaluated only after an explicit production build." } }
$performance = [ordered]@{ status = "not-run"; note = "Interactive startup, memory, timeline, search, diff, and index measurements require a clean target-host run. Record them with the performance checklist; this script never fabricates timings." }

$report = [ordered]@{
  schemaVersion = 1
  createdAt = (Get-Date).ToUniversalTime().ToString("o")
  mode = $Mode
  repository = $repoRoot
  git = @{ head = (& git -C $repoRoot rev-parse HEAD); status = @(& git -C $repoRoot status --short); diffStat = @(& git -C $repoRoot diff --stat) }
  checks = $checks
  bundle = $bundle
  securityFindings = $securityFindings
  performance = $performance
  declaration = "Only entries with status passed or failed were executed in this invocation. not-run means no execution claim is made."
}
$jsonPath = Join-Path $evidencePath "quality-report.json"
Write-Utf8File $jsonPath ($report | ConvertTo-Json -Depth 8)
$rows = $checks | ForEach-Object { "| $($_.requirement) | $($_.id) | $($_.status) | ``$($_.command)`` |" }
$markdown = @"
# HCode 质量执行记录

- 生成时间（UTC）：$($report['createdAt'])
- 模式：``$Mode``
- Git HEAD：``$($report['git']['head'])``
- 声明：仅 ``passed`` / ``failed`` 表示本次实际执行；``not-run`` 不代表通过。

| 需求 | 检查 | 状态 | 命令 |
|---|---|---|---|
$($rows -join "`n")

## 构建体积

状态：``$($bundle['status'])``。$($bundle['note'])

## 安全静态审计

发现数：$($securityFindings.Count)。``review`` 项必须由发布负责人确认上下文；``high`` 项阻止发布。

## 性能

状态：``$($performance['status'])``。$($performance['note'])
"@
Write-Utf8File (Join-Path $evidencePath "quality-report.md") $markdown
Write-Host "Evidence written to $evidencePath"
if ($Mode -eq "security" -and ($securityFindings | Where-Object severity -eq "high")) { exit 1 }

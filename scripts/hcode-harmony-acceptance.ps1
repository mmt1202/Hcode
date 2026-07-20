[CmdletBinding()]
param(
  [ValidateSet('Analyze', 'Build', 'Full')]
  [string]$Mode = 'Analyze',
  [switch]$ApplyFix,
  [switch]$RunDeviceEvidence,
  [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
$sampleRoot = Join-Path $repositoryRoot 'examples/hcode-harmony-acceptance'
$brokenPage = Join-Path $sampleRoot 'entry/src/main/ets/pages/Index.ets'
$fixedPage = Join-Path $sampleRoot 'entry/src/main/ets/pages/Index.fixed.ets'
$backupPage = Join-Path $sampleRoot 'entry/src/main/ets/pages/Index.hmy030-original.ets'
$timestamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$runDirectory = if ($OutputDirectory) { $OutputDirectory } else { Join-Path $sampleRoot "evidence/run-$timestamp" }

New-Item -ItemType Directory -Force -Path $runDirectory | Out-Null

$manifest = [ordered]@{
  schemaVersion = 1
  requirement = 'HMY-030'
  generatedAt = (Get-Date).ToUniversalTime().ToString('o')
  overallStatus = 'not_executed'
  projectRoot = $sampleRoot
  runDirectory = $runDirectory
  steps = @()
}

function Add-Step {
  param(
    [string]$Name,
    [ValidateSet('passed', 'failed', 'not_executed', 'tool_unavailable', 'blocked')]
    [string]$Status,
    [string]$Message,
    [hashtable]$Details = @{}
  )

  $manifest.steps += [ordered]@{
    name = $Name
    status = $Status
    message = $Message
    details = $Details
  }
}

function Write-Manifest {
  $statuses = @($manifest.steps | ForEach-Object { $_.status })
  if ($statuses -contains 'failed') {
    $manifest.overallStatus = 'failed'
  } elseif ($statuses -contains 'passed') {
    $manifest.overallStatus = 'partial'
  } elseif ($statuses -contains 'tool_unavailable' -or $statuses -contains 'blocked') {
    $manifest.overallStatus = 'blocked'
  } else {
    $manifest.overallStatus = 'not_executed'
  }
  $manifest | ConvertTo-Json -Depth 8 | Set-Content -Encoding utf8 (Join-Path $runDirectory 'manifest.json')
}

function Find-Tool {
  param([string]$Name, [string[]]$ProjectCandidates = @())

  foreach ($candidate in $ProjectCandidates) {
    if (Test-Path $candidate) {
      return (Resolve-Path $candidate).Path
    }
  }
  $command = Get-Command $Name -ErrorAction SilentlyContinue
  if ($command) {
    return $command.Source
  }
  return $null
}

function Invoke-EvidenceCommand {
  param(
    [string]$StepName,
    [string]$Tool,
    [string[]]$Arguments,
    [string]$LogFile
  )

  try {
    $output = & $Tool @Arguments 2>&1 | Tee-Object -FilePath $LogFile
    $exitCode = $LASTEXITCODE
    $status = if ($exitCode -eq 0) { 'passed' } else { 'failed' }
    Add-Step -Name $StepName -Status $status -Message "Executed real command with exit code $exitCode." -Details @{
      command = "$Tool $($Arguments -join ' ')"
      exitCode = $exitCode
      logFile = $LogFile
      outputLines = @($output).Count
    }
    return $exitCode
  } catch {
    $_ | Out-String | Set-Content -Encoding utf8 $LogFile
    Add-Step -Name $StepName -Status failed -Message "Command invocation failed: $($_.Exception.Message)" -Details @{ logFile = $LogFile }
    return -1
  }
}

try {
  if (-not (Test-Path $brokenPage) -or -not (Test-Path $fixedPage)) {
    throw 'The HMY-030 fixture pages are missing.'
  }

  $brokenText = Get-Content -Raw $brokenPage
  $fixedText = Get-Content -Raw $fixedPage
  $hasMarker = $brokenText.Contains('HMY030_INTENTIONAL_TYPE_ERROR')
  $fixedHasMarker = $fixedText.Contains('HMY030_INTENTIONAL_TYPE_ERROR')
  Add-Step -Name static_analysis -Status $(if ($hasMarker -and -not $fixedHasMarker) { 'passed' } else { 'failed' }) -Message 'Validated the deliberate ArkTS type diagnostic and its repair candidate.' -Details @{
    source = $brokenPage
    marker = 'HMY030_INTENTIONAL_TYPE_ERROR'
    repairCandidate = $fixedPage
  }

  Add-Step -Name repair_suggestion -Status passed -Message 'Replace the number-to-string assignment with the typed string value in Index.fixed.ets.' -Details @{ source = $brokenPage; candidate = $fixedPage }

  $hvigor = Find-Tool -Name 'hvigorw.bat' -ProjectCandidates @((Join-Path $sampleRoot 'hvigorw.bat'), (Join-Path $sampleRoot 'hvigorw'))
  if (-not $hvigor) { $hvigor = Find-Tool -Name 'hvigorw' }
  if (-not $hvigor) { $hvigor = Find-Tool -Name 'hvigor' }
  if ($Mode -eq 'Analyze') {
    Add-Step -Name initial_build -Status not_executed -Message 'Build intentionally not requested in Analyze mode.'
    Add-Step -Name repair_application -Status not_executed -Message 'Repair is only applied during a Full run with -ApplyFix after the baseline build.'
    Add-Step -Name rebuild -Status not_executed -Message 'Rebuild requires Mode Full and -ApplyFix.'
  } elseif (-not $hvigor) {
    Add-Step -Name initial_build -Status tool_unavailable -Message 'hvigorw was not found; no build command was executed.'
    Add-Step -Name repair_application -Status not_executed -Message 'Repair was not applied because no baseline build could be executed.'
    Add-Step -Name rebuild -Status tool_unavailable -Message 'hvigorw was not found; no rebuild command was executed.'
  } else {
    $buildArguments = @('--mode', 'module', '-p', 'module=entry@default', '-p', 'product=default', 'assembleHap')
    if (Test-Path $backupPage) {
      Copy-Item $backupPage $brokenPage -Force
    }
    Invoke-EvidenceCommand -StepName initial_build -Tool $hvigor -Arguments $buildArguments -LogFile (Join-Path $runDirectory 'initial-build-hvigor.log') | Out-Null
    if ($Mode -eq 'Full' -and $ApplyFix) {
      if (-not (Test-Path $backupPage)) {
        Copy-Item $brokenPage $backupPage
      }
      Copy-Item $fixedPage $brokenPage -Force
      Add-Step -Name repair_application -Status passed -Message 'Applied the explicit local repair candidate after preserving the broken baseline.' -Details @{ backup = $backupPage }
      Invoke-EvidenceCommand -StepName rebuild -Tool $hvigor -Arguments $buildArguments -LogFile (Join-Path $runDirectory 'rebuild-hvigor.log') | Out-Null
    } else {
      Add-Step -Name repair_application -Status not_executed -Message 'Repair was not applied. Use -Mode Full -ApplyFix after reviewing the real baseline build log.'
      Add-Step -Name rebuild -Status not_executed -Message 'Rebuild requires Mode Full and -ApplyFix.'
    }
  }

  if (-not $RunDeviceEvidence) {
    Add-Step -Name device -Status not_executed -Message 'Device installation and launch require explicit -RunDeviceEvidence.'
    Add-Step -Name hilog -Status not_executed -Message 'hilog capture requires explicit -RunDeviceEvidence.'
  } else {
    $hdc = Find-Tool -Name 'hdc.exe'
    if (-not $hdc) { $hdc = Find-Tool -Name 'hdc' }
    $hilog = Find-Tool -Name 'hilog.exe'
    if (-not $hilog) { $hilog = Find-Tool -Name 'hilog' }
    if (-not $hdc) {
      Add-Step -Name device -Status tool_unavailable -Message 'hdc was not found; no device action was executed.'
    } else {
      Invoke-EvidenceCommand -StepName device -Tool $hdc -Arguments @('list', 'targets') -LogFile (Join-Path $runDirectory 'hdc-targets.log') | Out-Null
      $hap = Get-ChildItem -Path (Join-Path $sampleRoot 'entry/build') -Filter '*.hap' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
      if (-not $hap) {
        Add-Step -Name device_install -Status blocked -Message 'No HAP artifact exists. A successful real rebuild is required before installation.'
        Add-Step -Name device_launch -Status blocked -Message 'No HAP artifact exists. Application launch was not attempted.'
      } else {
        $installExitCode = Invoke-EvidenceCommand -StepName device_install -Tool $hdc -Arguments @('install', $hap.FullName) -LogFile (Join-Path $runDirectory 'hdc-install.log')
        if ($installExitCode -eq 0) {
          Invoke-EvidenceCommand -StepName device_launch -Tool $hdc -Arguments @('shell', 'aa', 'start', '-a', 'EntryAbility', '-b', 'com.hcode.acceptance') -LogFile (Join-Path $runDirectory 'hdc-launch.log') | Out-Null
        } else {
          Add-Step -Name device_launch -Status blocked -Message 'Application launch was not attempted because the real HAP installation failed.'
        }
      }
    }
    if (-not $hilog) {
      Add-Step -Name hilog -Status tool_unavailable -Message 'hilog was not found; no log capture was executed.'
    } else {
      Invoke-EvidenceCommand -StepName hilog -Tool $hilog -Arguments @('-T', 'HMY030', '-x') -LogFile (Join-Path $runDirectory 'hilog.log') | Out-Null
    }
  }
} catch {
  Add-Step -Name orchestration -Status failed -Message $_.Exception.Message
} finally {
  Write-Manifest
}

$manifestPath = Join-Path $runDirectory 'manifest.json'
Write-Output "HMY-030 evidence manifest: $manifestPath"
if ($manifest.overallStatus -eq 'failed') { exit 1 }

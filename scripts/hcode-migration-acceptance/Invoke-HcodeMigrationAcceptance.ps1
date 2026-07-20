[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('android', 'react-native', 'flutter', 'miniprogram', 'h5')][string]$Case,
    [string]$RpcAdapter,
    [string]$PatchApprovalAdapter,
    [string]$ExecutionAdapter,
    [string]$TargetProject,
    [string]$EvidenceRoot,
    [switch]$AllowBuildExecution
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Import-Module "$PSScriptRoot/Acceptance.Common.psm1" -Force

$repoRoot = (Resolve-Path "$PSScriptRoot/../..").Path
$contracts = Get-Content -Raw -LiteralPath "$PSScriptRoot/cases.json" | ConvertFrom-Json
$contract = $contracts.$Case
if ($null -eq $contract) { throw "Unknown acceptance case: $Case" }
$caseRoot = Join-Path $repoRoot "examples/hcode-migration-acceptance/$($contract.directory)"
$sourceRoot = Join-Path $caseRoot 'source'
if (-not $TargetProject) { $TargetProject = Join-Path $caseRoot 'actual-harmony' }
$runId = [DateTimeOffset]::UtcNow.ToString('yyyyMMddTHHmmssZ')
if (-not $EvidenceRoot) { $EvidenceRoot = Join-Path $caseRoot "evidence/runs/$runId" }
New-Item -ItemType Directory -Force -Path $EvidenceRoot | Out-Null

$pathMap = @{ $repoRoot = '<REPO_ROOT>'; $sourceRoot = '<SOURCE_ROOT>'; $TargetProject = '<TARGET_PROJECT>'; $EvidenceRoot = '<EVIDENCE_ROOT>' }
$temporaryFiles = [System.Collections.Generic.List[string]]::new()
$manifest = [ordered]@{
    schemaVersion = 1
    requirementRange = 'MIG-033..MIG-040'
    case = $Case
    expectedSourceStack = $contract.sourceStack
    runId = $runId
    startedAt = Get-AcceptanceUtcTimestamp
    finishedAt = $null
    finalStatus = 'notExecuted'
    pathPolicy = [ordered]@{ sourceRoot = '<SOURCE_ROOT>'; targetProject = '<TARGET_PROJECT>'; evidenceRoot = '<EVIDENCE_ROOT>'; secretsRedacted = $true }
    adapters = [ordered]@{
        rpc = if ($RpcAdapter) { 'configured' } else { 'unavailable' }
        patchApproval = if ($PatchApprovalAdapter) { 'configured' } else { 'unavailable' }
        execution = if ($ExecutionAdapter) { 'configured' } else { 'unavailable' }
    }
    stages = [ordered]@{}
    validations = [ordered]@{}
    artifacts = @()
    evidenceFiles = @()
}

function Save-Manifest {
    $manifest.finishedAt = Get-AcceptanceUtcTimestamp
    Write-AcceptanceJson -Value $manifest -Path (Join-Path $EvidenceRoot 'manifest.json')
}

function Invoke-RpcStage {
    param([string]$Name, [string]$Method, $Params)
    $inputPath = Join-Path ([System.IO.Path]::GetTempPath()) "hcode-$runId-$Name-request.json"
    $outputPath = Join-Path ([System.IO.Path]::GetTempPath()) "hcode-$runId-$Name-response.json"
    $temporaryFiles.Add($inputPath); $temporaryFiles.Add($outputPath)
    $request = [ordered]@{ method = $Method; params = $Params }
    Write-AcceptanceJson -Value $request -Path $inputPath
    $adapterResult = Invoke-AcceptanceAdapter -Adapter $RpcAdapter -InputPath $inputPath -OutputPath $outputPath -Capability 'RPC'
    $manifest.stages[$Name] = $adapterResult
    Write-AcceptanceJson -Value (ConvertTo-AcceptanceRedactedObject -Value $request -PathMap $pathMap) -Path (Join-Path $EvidenceRoot "$Name.request.json")
    if ($adapterResult.status -ne 'completed') { Remove-Item -LiteralPath $inputPath, $outputPath -Force -ErrorAction SilentlyContinue; return $null }
    $response = Get-Content -Raw -LiteralPath $outputPath | ConvertFrom-Json
    Write-AcceptanceJson -Value (ConvertTo-AcceptanceRedactedObject -Value $response -PathMap $pathMap) -Path (Join-Path $EvidenceRoot "$Name.response.json")
    Remove-Item -LiteralPath $inputPath, $outputPath -Force -ErrorAction SilentlyContinue
    return $response
}

try {
    $plan = Invoke-RpcStage -Name 'plan' -Method 'hcodeMigration/plan' -Params ([ordered]@{ sourceRoot = $sourceRoot; targetProject = $TargetProject })
    if ($null -eq $plan) { $manifest.finalStatus = 'blocked'; return }
    $planValid = $plan.sourceStack -eq $contract.sourceStack -and $plan.pageMappingCount -ge $contract.minimums.pages -and $plan.resourceMappingCount -ge $contract.minimums.resources -and $plan.routeMappingCount -ge $contract.minimums.routes
    $manifest.validations.plan = [ordered]@{ status = if ($planValid) { 'passed' } else { 'failed' }; observedSourceStack = $plan.sourceStack; expectedSourceStack = $contract.sourceStack; risks = @($plan.risks) }
    if (-not $planValid) { $manifest.finalStatus = 'failed'; return }

    $generation = Invoke-RpcStage -Name 'generate' -Method 'hcodeMigration/generate' -Params ([ordered]@{ sourceRoot = $sourceRoot; targetProject = $TargetProject })
    if ($null -eq $generation) { $manifest.finalStatus = 'blocked'; return }
    $unsafeCandidates = @($generation.patchCandidates | Where-Object { -not (Test-AcceptanceRelativePath -Path $_.targetPath) })
    $candidatePaths = @($generation.patchCandidates | ForEach-Object { $_.targetPath })
    $generatedPrograms = @($generation.buildCommands | ForEach-Object { $_.program })
    $candidateChecks = [ordered]@{
        relativePaths = $unsafeCandidates.Count -eq 0
        pages = @($candidatePaths | Where-Object { $_ -match '^entry/src/main/ets/pages/.+\.ets$' }).Count -ge $contract.minimums.pages
        resources = @($candidatePaths | Where-Object { $_ -match '^entry/src/main/resources/.+' }).Count -ge $contract.minimums.resources
        routes = @($candidatePaths | Where-Object { $_ -eq 'entry/src/main/resources/base/profile/main_pages.json' }).Count -eq 1
        coverage = @($generation.coverage | Where-Object { $_.requirementId -match '^MIG-0(0[1-9]|[12][0-9]|3[0-2])$' }).Count -ge 20
        writesApplied = $generation.writesApplied -eq $false
        buildStatus = $generation.buildStatus
        ohpmCommand = $generatedPrograms -contains 'ohpm'
        hvigorCommand = @($generatedPrograms | Where-Object { $_ -in @('hvigorw', 'hvigorw.bat', 'hvigor') }).Count -gt 0
    }
    $candidatesValid = -not ($candidateChecks.Values -contains $false) -and $generation.buildStatus -eq 'notRun'
    $manifest.validations.generation = [ordered]@{ status = if ($candidatesValid) { 'passed' } else { 'failed' }; checks = $candidateChecks; patchCandidateCount = $generation.patchCandidateCount }
    if (-not $candidatesValid) { $manifest.finalStatus = 'failed'; return }

    $approvalRequestPath = Join-Path ([System.IO.Path]::GetTempPath()) "hcode-$runId-patch-request.json"
    $approvalResponsePath = Join-Path ([System.IO.Path]::GetTempPath()) "hcode-$runId-patch-response.json"
    $temporaryFiles.Add($approvalRequestPath); $temporaryFiles.Add($approvalResponsePath)
    $approvalRequest = [ordered]@{ targetProject = $TargetProject; candidates = $generation.patchCandidates; reason = "MIG acceptance $Case" }
    Write-AcceptanceJson -Value $approvalRequest -Path $approvalRequestPath
    $approvalAdapterResult = Invoke-AcceptanceAdapter -Adapter $PatchApprovalAdapter -InputPath $approvalRequestPath -OutputPath $approvalResponsePath -Capability 'Patch approval'
    $manifest.stages.patchApproval = $approvalAdapterResult
    Write-AcceptanceJson -Value (ConvertTo-AcceptanceRedactedObject -Value $approvalRequest -PathMap $pathMap) -Path (Join-Path $EvidenceRoot 'patch-approval.request.json')
    if ($approvalAdapterResult.status -ne 'completed') { Remove-Item -LiteralPath $approvalRequestPath, $approvalResponsePath -Force -ErrorAction SilentlyContinue; $manifest.finalStatus = 'blocked'; return }
    $approval = Get-Content -Raw -LiteralPath $approvalResponsePath | ConvertFrom-Json
    Write-AcceptanceJson -Value (ConvertTo-AcceptanceRedactedObject -Value $approval -PathMap $pathMap) -Path (Join-Path $EvidenceRoot 'patch-approval.response.json')
    Remove-Item -LiteralPath $approvalRequestPath, $approvalResponsePath -Force -ErrorAction SilentlyContinue
    if ($approval.status -ne 'approved' -or $approval.writesApplied -ne $true) {
        $manifest.stages.patchApplication = [ordered]@{ status = 'blocked'; reason = 'approval adapter did not attest approved writesApplied=true'; executed = $false }
        $manifest.finalStatus = 'blocked'; return
    }
    $manifest.stages.patchApplication = [ordered]@{ status = 'completed'; approvalId = $approval.approvalId; writesApplied = $true; executed = $true }

    $missingStructure = @($contract.requiredTargetPatterns | ForEach-Object {
        $matches = @(Get-ChildItem -Path (Join-Path $TargetProject $_.pattern) -File -ErrorAction SilentlyContinue)
        if ($matches.Count -lt [int]$_.minimum) { [ordered]@{ pattern = $_.pattern; expectedMinimum = [int]$_.minimum; observed = $matches.Count } }
    })
    $manifest.validations.targetStructure = [ordered]@{ status = if ($missingStructure.Count -eq 0) { 'passed' } else { 'failed' }; missing = $missingStructure }
    if ($missingStructure.Count -gt 0) { $manifest.finalStatus = 'failed'; return }
    $routeProfilePath = Join-Path $TargetProject 'entry/src/main/resources/base/profile/main_pages.json'
    try {
        $routeProfile = Get-Content -Raw -LiteralPath $routeProfilePath | ConvertFrom-Json
        $routeEntries = @($routeProfile.src)
        $routeValid = $routeEntries.Count -ge $contract.minimums.pages -and -not ($routeEntries | Where-Object { $_ -notmatch '^pages/.+' })
        $manifest.validations.routes = [ordered]@{ status = if ($routeValid) { 'passed' } else { 'failed' }; routeCount = $routeEntries.Count; entries = $routeEntries }
        if (-not $routeValid) { $manifest.finalStatus = 'failed'; return }
    } catch {
        $manifest.validations.routes = [ordered]@{ status = 'failed'; reason = Protect-AcceptanceText -Text $_.Exception.Message -PathMap $pathMap }
        $manifest.finalStatus = 'failed'; return
    }

    $buildResults = @()
    $buildWasExecuted = $false
    $lastExitCode = $null
    if (-not $AllowBuildExecution) {
        $manifest.stages.build = [ordered]@{ status = 'notExecuted'; reason = 'AllowBuildExecution was not specified'; executed = $false }
    } elseif (-not $ExecutionAdapter) {
        $manifest.stages.build = [ordered]@{ status = 'blocked'; reason = 'execution adapter is not configured'; executed = $false }
    } else {
        foreach ($command in @($generation.buildCommands)) {
            if ($command.requiresApproval -ne $true -or $command.program -notin @('ohpm', 'hvigorw', 'hvigorw.bat', 'hvigor')) {
                $buildResults += [ordered]@{ status = 'blocked'; reason = 'command is not an approved ohpm/hvigor migration command'; command = $command.program }
                break
            }
            $commandId = "build-$($command.stage)"
            $commandRequestPath = Join-Path ([System.IO.Path]::GetTempPath()) "hcode-$runId-$commandId-request.json"
            $commandResponsePath = Join-Path ([System.IO.Path]::GetTempPath()) "hcode-$runId-$commandId-response.json"
            $temporaryFiles.Add($commandRequestPath); $temporaryFiles.Add($commandResponsePath)
            $commandRequest = [ordered]@{ command = $command; approvalRequired = $true; targetProject = $TargetProject }
            Write-AcceptanceJson -Value $commandRequest -Path $commandRequestPath
            $adapterResult = Invoke-AcceptanceAdapter -Adapter $ExecutionAdapter -InputPath $commandRequestPath -OutputPath $commandResponsePath -Capability 'Approved execution'
            Write-AcceptanceJson -Value (ConvertTo-AcceptanceRedactedObject -Value $commandRequest -PathMap $pathMap) -Path (Join-Path $EvidenceRoot "$commandId.request.json")
            if ($adapterResult.status -ne 'completed') { Remove-Item -LiteralPath $commandRequestPath, $commandResponsePath -Force -ErrorAction SilentlyContinue; $buildResults += $adapterResult; break }
            $execution = Get-Content -Raw -LiteralPath $commandResponsePath | ConvertFrom-Json
            Write-AcceptanceJson -Value (ConvertTo-AcceptanceRedactedObject -Value $execution -PathMap $pathMap) -Path (Join-Path $EvidenceRoot "$commandId.response.json")
            Remove-Item -LiteralPath $commandRequestPath, $commandResponsePath -Force -ErrorAction SilentlyContinue
            if ($execution.toolStatus -eq 'missing') {
                $buildResults += [ordered]@{ status = 'blocked'; reason = "$($command.program) tool is missing"; executed = $false; stage = $command.stage }
                break
            }
            if ($execution.approvalStatus -ne 'approved' -or $execution.executed -ne $true) {
                $buildResults += [ordered]@{ status = 'blocked'; reason = 'execution adapter did not attest explicit approval'; executed = $false }
                break
            }
            $buildWasExecuted = $true
            $lastExitCode = [int]$execution.exitCode
            $buildResults += [ordered]@{ status = if ($lastExitCode -eq 0) { 'completed' } else { 'failed' }; stage = $command.stage; exitCode = $lastExitCode; startedAt = $execution.startedAt; finishedAt = $execution.finishedAt; command = Protect-AcceptanceText -Text "$($command.program) $($command.args -join ' ')" -PathMap $pathMap }
            if ($lastExitCode -ne 0) {
                $feedback = Invoke-RpcStage -Name 'build-feedback' -Method 'hcodeMigration/buildFeedback' -Params ([ordered]@{ sourceRoot = $sourceRoot; targetProject = $TargetProject; stage = $command.stage; exitCode = $lastExitCode; stdout = [string]$execution.stdout; stderr = [string]$execution.stderr })
                $manifest.validations.buildFeedback = if ($feedback) { [ordered]@{ status = 'recorded'; succeeded = $feedback.succeeded; diagnosticCount = @($feedback.diagnostics).Count; repairPatchCandidateCount = @($feedback.patchCandidates).Count; writesApplied = $feedback.writesApplied } } else { [ordered]@{ status = 'blocked'; reason = 'buildFeedback RPC unavailable' } }
                break
            }
        }
        $buildResultStatuses = @($buildResults | ForEach-Object { $_.status })
        $manifest.stages.build = [ordered]@{ status = if ($buildResults.Count -and -not ($buildResultStatuses -contains 'failed') -and -not ($buildResultStatuses -contains 'blocked')) { 'completed' } elseif ($buildResultStatuses -contains 'failed') { 'failed' } else { 'blocked' }; executed = $buildWasExecuted; commands = $buildResults }
    }

    $artifactPaths = if (Test-Path -LiteralPath $TargetProject -PathType Container) { @(Get-ChildItem -LiteralPath $TargetProject -Recurse -File -Filter '*.hap' -ErrorAction SilentlyContinue | ForEach-Object FullName) } else { @() }
    $buildStatus = Get-AcceptanceBuildStatus -WasExecuted $buildWasExecuted -ExitCode $lastExitCode -ArtifactPaths $artifactPaths
    $manifest.validations.buildArtifact = $buildStatus
    $manifest.artifacts = @($artifactPaths | ForEach-Object { [ordered]@{ path = Protect-AcceptanceText -Text $_ -PathMap $pathMap; sha256 = Get-AcceptanceFileHash -Path $_; size = (Get-Item -LiteralPath $_).Length } })
    $manifest.validations.targetTree = Get-AcceptanceTreeEvidence -Root $TargetProject -PathMap $pathMap
    $manifest.finalStatus = if ($buildStatus.Status -eq 'succeeded') { 'succeeded' } elseif ($buildStatus.Status -eq 'failed') { 'failed' } elseif ($buildStatus.Status -eq 'blocked') { 'blocked' } else { 'notExecuted' }
} catch {
    $manifest.finalStatus = 'blocked'
    $manifest.stages.unhandledError = [ordered]@{ status = 'blocked'; reason = Protect-AcceptanceText -Text $_.Exception.Message -PathMap $pathMap }
} finally {
    Remove-Item -LiteralPath $temporaryFiles.ToArray() -Force -ErrorAction SilentlyContinue
    $manifest.evidenceFiles = @(Get-ChildItem -LiteralPath $EvidenceRoot -File -ErrorAction SilentlyContinue | ForEach-Object { [ordered]@{ name = $_.Name; sha256 = Get-AcceptanceFileHash -Path $_.FullName; size = $_.Length } })
    Save-Manifest
}

Write-Output (Join-Path $EvidenceRoot 'manifest.json')

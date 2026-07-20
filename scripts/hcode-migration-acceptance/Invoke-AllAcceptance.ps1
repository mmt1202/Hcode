[CmdletBinding()]
param([string]$RpcAdapter, [string]$PatchApprovalAdapter, [string]$ExecutionAdapter, [string]$EvidenceRoot, [switch]$AllowBuildExecution)

$results = foreach ($case in 'android', 'react-native', 'flutter', 'miniprogram', 'h5') {
    $caseEvidence = if ($EvidenceRoot) { Join-Path $EvidenceRoot $case } else { $null }
    $arguments = @{ Case = $case; RpcAdapter = $RpcAdapter; PatchApprovalAdapter = $PatchApprovalAdapter; ExecutionAdapter = $ExecutionAdapter; AllowBuildExecution = $AllowBuildExecution }
    if ($caseEvidence) { $arguments.EvidenceRoot = $caseEvidence }
    & "$PSScriptRoot/Invoke-HcodeMigrationAcceptance.ps1" @arguments
}
$results

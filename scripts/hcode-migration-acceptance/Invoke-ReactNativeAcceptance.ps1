param([string]$RpcAdapter, [string]$PatchApprovalAdapter, [string]$ExecutionAdapter, [string]$TargetProject, [string]$EvidenceRoot, [switch]$AllowBuildExecution)
& "$PSScriptRoot/Invoke-HcodeMigrationAcceptance.ps1" -Case react-native @PSBoundParameters

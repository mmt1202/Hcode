Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-AcceptanceUtcTimestamp {
    [DateTimeOffset]::UtcNow.ToString('o')
}

function Protect-AcceptanceText {
    param([AllowNull()][string]$Text, [hashtable]$PathMap = @{})
    if ($null -eq $Text) { return $null }
    $result = $Text
    foreach ($entry in $PathMap.GetEnumerator()) {
        if ([string]::IsNullOrWhiteSpace([string]$entry.Key)) { continue }
        $result = $result -replace [regex]::Escape([string]$entry.Key), [string]$entry.Value
        $slashPath = ([string]$entry.Key).Replace('\', '/')
        $result = $result -replace [regex]::Escape($slashPath), [string]$entry.Value
    }
    $patterns = @(
        '(?i)(authorization\s*[:=]\s*bearer\s+)[^\s"'']+',
        '(?i)((?:token|secret|password|api[_-]?key)\s*[:=]\s*)[^\s,;"'']+',
        '(?i)\b(?:sk|ak|rk)-[a-z0-9_-]{6,}\b'
    )
    foreach ($pattern in $patterns) { $result = $result -replace $pattern, '$1<REDACTED>' }
    return $result
}

function Test-AcceptanceRelativePath {
    param([Parameter(Mandatory)][string]$Path)
    $normalized = $Path.Trim().Replace('\', '/')
    if (-not $normalized -or $normalized.StartsWith('/') -or $normalized -match '^[A-Za-z]:/') { return $false }
    return -not ($normalized.Split('/') | Where-Object { $_ -eq '..' -or $_ -eq '' })
}

function Get-AcceptanceFileHash {
    param([Parameter(Mandatory)][string]$Path)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function ConvertTo-AcceptanceRedactedObject {
    param([AllowNull()]$Value, [hashtable]$PathMap = @{})
    if ($null -eq $Value) { return $null }
    if ($Value -is [string]) { return Protect-AcceptanceText -Text $Value -PathMap $PathMap }
    if ($Value -is [System.Collections.IDictionary]) {
        $copy = [ordered]@{}
        foreach ($key in $Value.Keys) {
            $copy[$key] = if ([string]$key -match '(?i)token|secret|password|api[_-]?key|authorization') { '<REDACTED>' } else { ConvertTo-AcceptanceRedactedObject -Value $Value[$key] -PathMap $PathMap }
        }
        return $copy
    }
    if ($Value -is [pscustomobject]) {
        $copy = [ordered]@{}
        foreach ($property in $Value.PSObject.Properties) {
            $copy[$property.Name] = if ($property.Name -match '(?i)token|secret|password|api[_-]?key|authorization') { '<REDACTED>' } else { ConvertTo-AcceptanceRedactedObject -Value $property.Value -PathMap $PathMap }
        }
        return $copy
    }
    if ($Value -is [System.Collections.IEnumerable] -and $Value -isnot [string]) {
        return @($Value | ForEach-Object { ConvertTo-AcceptanceRedactedObject -Value $_ -PathMap $PathMap })
    }
    return $Value
}

function Get-AcceptanceTreeEvidence {
    param([Parameter(Mandatory)][string]$Root, [hashtable]$PathMap = @{})
    if (-not (Test-Path -LiteralPath $Root -PathType Container)) { return @() }
    @(Get-ChildItem -LiteralPath $Root -File -Recurse | Sort-Object FullName | ForEach-Object {
        [ordered]@{
            path = Protect-AcceptanceText -Text $_.FullName -PathMap $PathMap
            size = $_.Length
            sha256 = Get-AcceptanceFileHash -Path $_.FullName
        }
    })
}

function Get-AcceptanceBuildStatus {
    param([bool]$WasExecuted, [AllowNull()][Nullable[int]]$ExitCode, [string[]]$ArtifactPaths = @())
    if (-not $WasExecuted) { return [ordered]@{ Status = 'notExecuted'; Reason = 'build command was not submitted to the execution adapter' } }
    if ($null -eq $ExitCode) { return [ordered]@{ Status = 'blocked'; Reason = 'execution adapter did not return an exit code' } }
    if ($ExitCode -ne 0) { return [ordered]@{ Status = 'failed'; Reason = "build exited with code $ExitCode" } }
    $existingArtifacts = @($ArtifactPaths | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf })
    if ($existingArtifacts.Count -eq 0) { return [ordered]@{ Status = 'blocked'; Reason = 'build returned zero but no expected artifact was found' } }
    return [ordered]@{ Status = 'succeeded'; Reason = 'execution adapter returned zero and at least one expected artifact exists' }
}

function Write-AcceptanceJson {
    param([Parameter(Mandatory)]$Value, [Parameter(Mandatory)][string]$Path, [int]$Depth = 30)
    $parent = Split-Path -Parent $Path
    if ($parent) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
    $Value | ConvertTo-Json -Depth $Depth | Set-Content -LiteralPath $Path -Encoding utf8
}

function Invoke-AcceptanceAdapter {
    param(
        [AllowNull()][string]$Adapter,
        [Parameter(Mandatory)][string]$InputPath,
        [Parameter(Mandatory)][string]$OutputPath,
        [Parameter(Mandatory)][string]$Capability
    )
    if ([string]::IsNullOrWhiteSpace($Adapter)) {
        return [ordered]@{ status = 'blocked'; reason = "$Capability adapter is not configured"; executed = $false; exitCode = $null }
    }
    if (-not (Test-Path -LiteralPath $Adapter -PathType Leaf)) {
        return [ordered]@{ status = 'blocked'; reason = "$Capability adapter was not found"; executed = $false; exitCode = $null }
    }
    $startedAt = Get-AcceptanceUtcTimestamp
    & $Adapter -InputPath $InputPath -OutputPath $OutputPath
    $exitCode = $LASTEXITCODE
    $finishedAt = Get-AcceptanceUtcTimestamp
    if ($exitCode -ne 0) {
        return [ordered]@{ status = 'failed'; reason = "$Capability adapter exited with code $exitCode"; executed = $true; exitCode = $exitCode; startedAt = $startedAt; finishedAt = $finishedAt }
    }
    if (-not (Test-Path -LiteralPath $OutputPath -PathType Leaf)) {
        return [ordered]@{ status = 'blocked'; reason = "$Capability adapter produced no response file"; executed = $true; exitCode = $exitCode; startedAt = $startedAt; finishedAt = $finishedAt }
    }
    return [ordered]@{ status = 'completed'; reason = $null; executed = $true; exitCode = $exitCode; startedAt = $startedAt; finishedAt = $finishedAt }
}

Export-ModuleMember -Function Get-AcceptanceUtcTimestamp, Protect-AcceptanceText, ConvertTo-AcceptanceRedactedObject, Test-AcceptanceRelativePath, Get-AcceptanceFileHash, Get-AcceptanceTreeEvidence, Get-AcceptanceBuildStatus, Write-AcceptanceJson, Invoke-AcceptanceAdapter

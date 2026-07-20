BeforeAll {
    Import-Module "$PSScriptRoot/Acceptance.Common.psm1" -Force
}

Describe 'HCode migration acceptance evidence helpers' {
    It 'redacts workspace paths and secret-looking values' {
        $text = 'D:\work\source token=sk-secret Bearer abcdef1234567890'
        $redacted = Protect-AcceptanceText -Text $text -PathMap @{ 'D:\work\source' = '<SOURCE_ROOT>' }
        $redacted | Should -Not -Match 'D:\\work\\source|sk-secret|abcdef1234567890'
        $redacted | Should -Match '<SOURCE_ROOT>|<REDACTED>'
    }

    It 'rejects unsafe patch candidate paths' {
        Test-AcceptanceRelativePath -Path 'entry/src/main/ets/pages/Index.ets' | Should -BeTrue
        Test-AcceptanceRelativePath -Path '../outside/Index.ets' | Should -BeFalse
        Test-AcceptanceRelativePath -Path 'C:\outside\Index.ets' | Should -BeFalse
    }

    It 'never treats a zero exit code as build success without an artifact' {
        $result = Get-AcceptanceBuildStatus -WasExecuted $true -ExitCode 0 -ArtifactPaths @()
        $result.Status | Should -Be 'blocked'
        $result.Reason | Should -Match 'artifact'
    }

    It 'uses notExecuted for a build that was not submitted' {
        $result = Get-AcceptanceBuildStatus -WasExecuted $false -ExitCode $null -ArtifactPaths @()
        $result.Status | Should -Be 'notExecuted'
    }

    It 'requires a real artifact before reporting build success' {
        $artifact = Join-Path $TestDrive 'entry.hap'
        Set-Content -LiteralPath $artifact -Value 'artifact'
        $result = Get-AcceptanceBuildStatus -WasExecuted $true -ExitCode 0 -ArtifactPaths @($artifact)
        $result.Status | Should -Be 'succeeded'
    }
}

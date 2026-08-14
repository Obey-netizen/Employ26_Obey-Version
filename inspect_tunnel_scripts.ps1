$ErrorActionPreference = 'Continue'

foreach ($path in @(
    'C:\ProgramData\ReverseSshTunnel\start_reverse_ssh_tunnel.ps1',
    'C:\ProgramData\TargetB-Tunnel\Start-ReverseTunnel.cmd',
    'C:\ProgramData\frp\frpc.toml',
    'C:\ProgramData\frp\frpc-207.56.2.71.toml',
    'C:\ProgramData\frp\recreate-frpc-task.ps1',
    'C:\ProgramData\frp\watch-frpc-target-b.ps1'
)) {
    Write-Output ("=== " + $path + " ===")
    if (Test-Path -LiteralPath $path) {
        Get-Content -LiteralPath $path -TotalCount 200
    } else {
        Write-Output 'MISSING'
    }
}

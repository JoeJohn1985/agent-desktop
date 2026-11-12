# Standalone recovery and the Electron handoff use exactly the same worker.
[CmdletBinding()]
param(
    [string]$Repo,
    [string]$RequestFile,
    [switch]$Worker,
    [ValidateRange(1, 600)][int]$WaitSeconds = 120,
    [switch]$NoPause
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$ProgressPreference = 'SilentlyContinue'
if (-not $Repo) { $Repo = Split-Path -Parent $PSScriptRoot }

function Read-JSON([string]$File) {
    $item = Get-Item -LiteralPath $File
    if ($item.PSIsContainer -or $item.Length -gt 65536 -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Invalid helper JSON file.'
    }
    return (Get-Content -LiteralPath $File -Raw -Encoding UTF8 | ConvertFrom-Json)
}

function Quote-Arg([string]$Value) {
    # Windows CommandLineToArgvW rules, no cmd.exe/PowerShell evaluation.
    return '"' + [regex]::Replace([regex]::Replace($Value, '(\\*)"', '$1$1\"'), '(\\+)$', '$1$1') + '"'
}

function Write-State([string]$State, [string]$Message = '') {
    if ($Message.Length -gt 8192) { $Message = $Message.Substring(0, 8192) + ' (see update.log for full output)' }
    $data = @{ schema = 1; token = $script:request.token; state = $State; error = $Message; at = [DateTime]::UtcNow.ToString('o') }
    $next = Join-Path $PSScriptRoot 'status.next'
    [IO.File]::WriteAllText($next, ($data | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding($false)))
    # Atomic replacement: readers never see a partially written status.
    $status = Join-Path $PSScriptRoot 'status.json'
    if (Test-Path -LiteralPath $status) { [IO.File]::Replace($next, $status, (Join-Path $PSScriptRoot 'status.previous')) }
    else { [IO.File]::Move($next, $status) }
    Write-Host "[$State] $Message"
}

function Run-Tool([string]$Executable, [string[]]$Arguments, [int]$TimeoutSeconds = 300) {
    $argsLine = ($Arguments | ForEach-Object { Quote-Arg $_ }) -join ' '
    $output = Join-Path $PSScriptRoot 'command-output.log'
    Write-Host ('> ' + [IO.Path]::GetFileName($Executable) + ' ' + ($Arguments -join ' '))
    try {
        $code = [UpdateCommand]::Run($Executable, $argsLine, $script:request.repo, $output, $TimeoutSeconds * 1000)
    } finally {
        if (Test-Path -LiteralPath $output) {
            $stdout = [IO.File]::ReadAllText($output)
            if ($stdout) { Write-Host $stdout }
        }
    }
    if ($code -ne 0) { throw "Command failed ($code): $Executable`n$stdout" }
    return $stdout.Trim()
}

function Process-Table {
    # Failure is fatal: inability to observe processes must not imply exit.
    return @(Get-CimInstance Win32_Process -OperationTimeoutSec 5 | Select-Object ProcessId, ParentProcessId, CreationDate, ExecutablePath, CommandLine)
}

function Identity($Process) {
    if (-not $Process.CreationDate) { return "$($Process.ProcessId):unknown" }
    return "$($Process.ProcessId):$($Process.CreationDate.ToUniversalTime().Ticks)"
}

function Capture-Processes($Table) {
    $changed = $true
    while ($changed) {
        $changed = $false
        foreach ($p in $Table) {
            $key = Identity $p
            if ($p.ProcessId -eq $PID -or $script:ownIds.Contains($key)) { continue }
            $parent = @($Table | Where-Object { $_.ProcessId -eq $p.ParentProcessId }) | Select-Object -First 1
            $isChild = $parent -and $parent.CreationDate -and $p.CreationDate -and
                $parent.CreationDate -le $p.CreationDate -and $script:observed.ContainsKey((Identity $parent))
            $inInstall = $p.ExecutablePath -and $p.ExecutablePath.StartsWith($script:request.repo + '\', [StringComparison]::OrdinalIgnoreCase)
            if ($isChild -or $inInstall) {
                if (-not $p.CreationDate) { throw 'Cannot determine owned process creation time.' }
                if (-not $script:observed.ContainsKey($key)) {
                    $script:observed[$key] = $true
                    $changed = $true
                }
            }
        }
    }
}

# Bootstrap is deliberately dependency-free and does not run git/npm.
if (-not $Worker) {
    if (-not $RequestFile) {
        Add-Type -Path (Join-Path $PSScriptRoot 'update-process.cs')
        $Repo = [UpdateCommand]::CanonicalPath($Repo).TrimEnd('\')
        $hash = [Security.Cryptography.SHA256]::Create()
        $key = -join ($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($Repo.ToLowerInvariant())) | ForEach-Object { $_.ToString('x2') })
        $token = [Guid]::NewGuid().ToString('N')
        $dir = Join-Path $env:LOCALAPPDATA "AgentDesktop\updates\$key\$token"
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Copy-Item -LiteralPath $PSCommandPath -Destination (Join-Path $dir 'update.ps1')
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'update-process.cs') -Destination (Join-Path $dir 'update-process.cs')
        Copy-Item -LiteralPath (Join-Path $Repo 'src\update-validation.js') -Destination (Join-Path $dir 'update-validation.js')
        $RequestFile = Join-Path $dir 'request.json'
        [IO.File]::WriteAllText($RequestFile, (@{ schema = 1; repo = $Repo; parentPid = 0; token = $token } | ConvertTo-Json))
    }
    $entry = Join-Path (Split-Path -Parent $RequestFile) 'update.ps1'
    $command = "& '" + $entry.Replace("'", "''") + "' -Worker -RequestFile '" + $RequestFile.Replace("'", "''") + "' -WaitSeconds $WaitSeconds"
    if ($NoPause) { $command += ' -NoPause' }
    $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($command))
    try {
        if (-not ('UpdateCommand' -as [type])) {
            Add-Type -Path (Join-Path (Split-Path -Parent $RequestFile) 'update-process.cs')
        }
        # AGENT_DESKTOP_UPDATE_HIDDEN=1 only for automated tests; real updates keep the visible console.
        [UpdateCommand]::StartIndependent("$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe",
            "-NoProfile -ExecutionPolicy Bypass -EncodedCommand $encoded", (Split-Path -Parent $RequestFile),
            ($env:AGENT_DESKTOP_UPDATE_HIDDEN -eq '1'))
    } catch {
        $failure = $_.Exception.Message
        $bootstrapRequest = Read-JSON $RequestFile
        $failureDir = Split-Path -Parent $RequestFile
        $status = @{ schema = 1; token = $bootstrapRequest.token; state = 'failed'; error = $failure; at = [DateTime]::UtcNow.ToString('o') }
        [IO.File]::WriteAllText((Join-Path $failureDir 'status.json'), ($status | ConvertTo-Json -Compress))
        [IO.File]::WriteAllText((Join-Path $failureDir 'update.log'), "Bootstrap failed: $failure")
        Write-Host "[failed] $failure"
        exit 1
    }
    exit 0
}

$lock = $null
$transcript = $false
$exitCode = 0
try {
    if ([IO.Path]::GetFullPath($RequestFile) -ne (Join-Path $PSScriptRoot 'request.json')) { throw 'Unexpected request location.' }
    $script:request = Read-JSON $RequestFile
    if ($request.schema -ne 1 -or $request.token -notmatch '^[a-f0-9]{32,48}$' -or
        $request.parentPid -isnot [int] -or $request.parentPid -lt 0 -or
        -not [IO.Path]::IsPathRooted($request.repo)) { throw 'Invalid update request.' }
    Add-Type -Path (Join-Path $PSScriptRoot 'update-process.cs')
    $request.repo = [UpdateCommand]::CanonicalPath($request.repo).TrimEnd('\')
    $helperRoot = [UpdateCommand]::CanonicalPath($PSScriptRoot).TrimEnd('\')
    if ($request.repo -eq $helperRoot -or $helperRoot.StartsWith($request.repo + '\', [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Helper must be outside installation.'
    }
    Start-Transcript -Path (Join-Path $PSScriptRoot 'update.log') -Force | Out-Null
    $transcript = $true
    Write-Host "Agent Desktop update / repair: $($request.repo)"
    Write-Host "State and log: $PSScriptRoot"
    $hash = [Security.Cryptography.SHA256]::Create()
    $key = -join ($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($request.repo.ToLowerInvariant())) | ForEach-Object { $_.ToString('x2') })
    $lockDir = Join-Path $env:LOCALAPPDATA "AgentDesktop\updates\$key"
    New-Item -ItemType Directory -Path $lockDir -Force | Out-Null
    try { $lock = [IO.File]::Open((Join-Path $lockDir 'update.lock'), [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None) }
    catch { throw 'Another update/repair is running (exclusive process lock).' }

    $git = (Get-Command git.exe -CommandType Application | Select-Object -First 1).Source
    $node = [UpdateCommand]::CanonicalPath((Get-Command node.exe -CommandType Application | Select-Object -First 1).Source)
    if ($node.StartsWith($request.repo + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'System Node outside installation is required.' }
    $npmCommand = (Get-Command npm.cmd -CommandType Application | Select-Object -First 1).Source
    $npm = Join-Path (Split-Path -Parent $npmCommand) 'node_modules\npm\bin\npm-cli.js'
    if (-not (Test-Path -LiteralPath $npm -PathType Leaf)) { throw 'System npm-cli.js not found beside npm.cmd.' }
    $npm = [UpdateCommand]::CanonicalPath($npm)
    if ($npm.StartsWith($request.repo + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'System npm outside installation is required.' }
    $package = Read-JSON (Join-Path $request.repo 'package.json')
    if ($package.name -ne 'agent-desktop' -or $package.main -ne 'main.js') { throw 'Unknown installation.' }

    $script:observed = @{}
    $script:ownIds = New-Object 'System.Collections.Generic.HashSet[string]'
    $table = Process-Table
    # Exclude this helper's bootstrap ancestors, but not the Electron parent.
    $ancestor = @($table | Where-Object { $_.ProcessId -eq $PID }) | Select-Object -First 1
    while ($ancestor -and $ancestor.ParentProcessId -ne $request.parentPid) {
        $ancestor = @($table | Where-Object { $_.ProcessId -eq $ancestor.ParentProcessId }) | Select-Object -First 1
        if ($ancestor) { if (-not $ownIds.Add((Identity $ancestor))) { break } }
    }
    if ($request.parentPid -gt 0) {
        $parent = @($table | Where-Object { $_.ProcessId -eq $request.parentPid }) | Select-Object -First 1
        if (-not $parent) { throw 'App parent exited before readiness. Retry standalone recovery.' }
        if (-not $parent.CreationDate) { throw 'Cannot determine app creation time.' }
        $observed[(Identity $parent)] = $true
    }
    Capture-Processes $table
    if ($request.parentPid -eq 0 -and $observed.Count -gt 0) { throw 'Installation is still running. Close the app and its background tasks before standalone repair.' }
    Write-State 'ready' 'Helper ready. Waiting for explicit handoff and complete process exit.'
    $deadline = [DateTime]::UtcNow.AddSeconds($WaitSeconds)
    $armed = $false
    do {
        if (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'cancel.json')) { throw 'Handoff cancelled. App stays open.' }
        $go = $request.parentPid -eq 0
        $goFile = Join-Path $PSScriptRoot 'go.json'
        if (Test-Path -LiteralPath $goFile) {
            $ack = Read-JSON $goFile
            if ($ack.schema -ne 1 -or $ack.token -ne $request.token) { throw 'Invalid handoff confirmation.' }
            $go = $true
        }
        if ($go -and -not $armed) {
            Write-State 'armed' 'Handoff confirmed. Waiting for app and background processes.'
            $armed = $true
        }
        $table = Process-Table
        Capture-Processes $table
        $alive = @($table | Where-Object { $observed.ContainsKey((Identity $_)) })
        if ($go -and $alive.Count -eq 0) { break }
        if ([DateTime]::UtcNow -gt $deadline) { throw 'Timed out waiting for handoff/app/background exit. No update performed; no process killed.' }
        Start-Sleep -Milliseconds 250
    } while ($true)
    Write-State 'updating' 'All observed app processes exited.'
    $nodeVersion = Run-Tool $node @('--version') 30
    if ($nodeVersion -notmatch '^v(\d+)\.(\d+)\.' -or [int]$Matches[1] -lt 22 -or
        ([int]$Matches[1] -eq 22 -and [int]$Matches[2] -lt 12)) { throw 'System Node >= 22.12 required.' }
    $npmVersion = Run-Tool $node @($npm, '--version') 30
    if ($npmVersion -notmatch '^\d+\.\d+\.\d+') { throw 'System npm version check failed.' }
    $top = Run-Tool $git @('rev-parse', '--show-toplevel') 30
    if ([IO.Path]::GetFullPath($top) -ne [IO.Path]::GetFullPath($request.repo)) { throw 'Not the installation Git root.' }
    $status = Run-Tool $git @('status', '--porcelain') 30
    # npm 9/10 rewrites package-lock.json; restore it only if it is the sole change.
    if ("$status".Trim() -match '^M\s+package-lock\.json$') {
        Run-Tool $git @('checkout', '--', 'package-lock.json') 30 | Out-Null
        $status = Run-Tool $git @('status', '--porcelain') 30
    }
    if ($status) { throw 'Local changes present. Nothing overwritten; commit them separately before updating.' }
    Run-Tool $git @('pull', '--ff-only', 'origin', 'main') 120 | Out-Null
    Write-State 'installing' 'Installing exact lockfile dependencies.'
    Run-Tool $node @($npm, 'ci', '--include=dev', '--include=optional', '--no-audit', '--no-fund') 600 | Out-Null
    Write-State 'validating'
    Run-Tool $node @($npm, 'ls', '--all', '--include=dev', '--omit=optional', '--json') 120 | Out-Null
    Run-Tool $node @((Join-Path $PSScriptRoot 'update-validation.js'), $request.repo) 120 | Out-Null
    Write-State 'validated' 'Update and dependency validation successful. Starting app once.'
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = Join-Path $request.repo 'node_modules\electron\dist\electron.exe'
    $info.Arguments = Quote-Arg $request.repo
    $info.WorkingDirectory = $request.repo
    $info.UseShellExecute = $false
    # An inherited Electron mode flag must not turn a relaunch into Node mode.
    $info.EnvironmentVariables.Remove('ELECTRON_RUN_AS_NODE')
    $started = [Diagnostics.Process]::Start($info)
    if (-not $started) { throw 'App launch failed.' }
    if ($started.WaitForExit(2000)) { throw "App exited immediately: $($started.ExitCode). No automatic retry." }
    Write-State 'started' "App process started (PID $($started.Id)); no live UI health guarantee."
    $started.Dispose()
}
catch {
    $exitCode = 1
    $message = $_.Exception.Message
    try { Write-State 'failed' $message }
    catch { Write-Host "[failed] $message (status could not be written)" -ForegroundColor Red }
}
finally {
    if ($lock) { $lock.Dispose() }
    if ($transcript) { Stop-Transcript | Out-Null }
}
if (-not $NoPause) { Read-Host 'Press Enter to close this update window' | Out-Null }
exit $exitCode

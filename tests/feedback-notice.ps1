# Offline test using a disposable cursor and a fake response, without Gmail or D1.
$ErrorActionPreference='Stop'
$root=Join-Path $PSScriptRoot ('../.proof/test-notice-'+[guid]::NewGuid())
$script=Join-Path $root 'tools/feedback-notice.ps1'
New-Item -ItemType Directory (Split-Path $script) -Force | Out-Null
Copy-Item (Join-Path $PSScriptRoot '../tools/feedback-notice.ps1') $script
$cursor=Join-Path $root '.proof/notice/cursor.json'
function Invoke-RestMethod($Uri,$Method,$Headers,$MaximumRedirection,$TimeoutSec,[switch]$NoProxy){
    if($Headers.Authorization -notmatch '^Bearer [a-f0-9]{64}$'){throw 'Missing key'}
    if($offline){throw 'Test outage'}
    return [PSCustomObject]@{count=$total}
}
& $script Init
function Reset-TestCursor {
    '{"from":"2026-01-01 08:00:00","pending":null}' | Set-Content $cursor
}
Reset-TestCursor
$offline=$true
try { & $script Check;throw 'Should fail' } catch { if($_.Exception.Message -ne 'Test outage'){throw} }
$offline=$false
$total=3
$pending= & $script Check | ConvertFrom-Json
if($pending.count -ne 3 -or $pending.from -ne '2026-01-01 08:00:00'){throw 'Lost interval'}
$total=7
try { & $script Sent -Batch 'wrong';throw 'Should fail' } catch { if($_.Exception.Message -notmatch 'mismatched'){throw} }
if((& $script Check | ConvertFrom-Json).count -ne 3){throw 'Pending interval changed'}
& $script Sent -Batch $pending.batch
if((& $script Check | ConvertFrom-Json).count -ne 0){throw 'Duplicate after acknowledgement'}
Reset-TestCursor
$total=0
if((& $script Check | ConvertFrom-Json).count -ne 0){throw 'Empty batch'}
$total=2
if((& $script Check | ConvertFrom-Json).count -ne 0){throw 'Empty interval not checkpointed'}
'Notice checks passed, including failure, catch-up, acknowledgement and duplicate suppression.'

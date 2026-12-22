# On the owner's Windows PC. No Cloudflare or Gmail account tokens are needed by this script.
param([ValidateSet('Init','Preview','Check','Sent')][string]$Action='Check',[string]$Batch)
$ErrorActionPreference='Stop'
$folder=Join-Path $PSScriptRoot '../.proof/notice'
$secret=Join-Path $folder 'key.dpapi'
$cursor=Join-Path $folder 'cursor.json'
function Save-NoticeState($data){
    $data | ConvertTo-Json -Compress | Set-Content -LiteralPath "$cursor.tmp" -Encoding ascii
    [IO.File]::Move("$cursor.tmp",$cursor,$true)
}
$now=[DateTime]::UtcNow.AddHours(8)
$end=$now.Date.AddHours($(if($now.Hour -ge 20){20}elseif($now.Hour -ge 8){8}else{-4}))
$fmt='yyyy-MM-dd HH:mm:ss'
if($Action -eq 'Init'){
    if((Test-Path $secret) -or (Test-Path $cursor)){throw 'Notifier already initialized'}
    New-Item -Path $folder -ItemType Directory -Force | Out-Null
    $key=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLowerInvariant()
    ConvertTo-SecureString $key -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $secret
    $digest=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::ASCII.GetBytes($key))).ToLowerInvariant()
    Set-Content -LiteralPath (Join-Path $folder 'register.sql') -Value "INSERT OR IGNORE INTO notifier(digest) VALUES ('$digest');" -Encoding ascii
    Save-NoticeState @{from=$end.ToString($fmt);pending=$null}
    return
}
$state=Get-Content -LiteralPath $cursor -Raw | ConvertFrom-Json
if($Action -eq 'Sent'){
    if(!$Batch -or $Batch -cne $state.pending.batch){throw 'Missing or mismatched pending batch'}
    Save-NoticeState @{from=$state.pending.until;pending=$null}
    return
}
if($state.pending){$state.pending | ConvertTo-Json -Compress;return}
$from=$state.from
$until=$end.ToString($fmt)
if($Action -eq 'Preview'){$from=$end.AddHours(-12).ToString($fmt)}
if($from -ge $until){'{"count":0}';return}
$key=[System.Net.NetworkCredential]::new('',(Get-Content -LiteralPath $secret | ConvertTo-SecureString)).Password
$url='https://stoneside.pages.dev/api/feedback-count?from='+[Uri]::EscapeDataString($from)+'&until='+[Uri]::EscapeDataString($until)
$data=Invoke-RestMethod -Uri $url -Method Post -Headers @{Authorization="Bearer $key"} -MaximumRedirection 0 -TimeoutSec 30 -NoProxy
if($data.count -isnot [long] -and $data.count -isnot [int]){throw 'Invalid count'}
if($data.count -lt 0){throw 'Negative count'}
$notice=@{from=$from;until=$until;count=$data.count;batch='SS'+$end.ToString('yyyyMMddHH')}
if($Action -eq 'Check'){
    if($data.count -eq 0){Save-NoticeState @{from=$until;pending=$null}}
    else{Save-NoticeState @{from=$from;pending=$notice}}
}
$notice | ConvertTo-Json -Compress

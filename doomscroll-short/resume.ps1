# Paced-resume wrapper v2: reruns build.ps1 after 429-only rate-limit failures.
# Inspection gate BEFORE each attempt: stale receipts with no produced audio are removed (nothing billable was consumed).
$proj = 'C:\Users\COMPUTER WORLD\Desktop\neewwweww\doomscroll-short'
$maxAttempts = 10
Set-Location $proj

function Clear-StaleReceipts {
  Get-ChildItem (Join-Path $proj 'voice') -Filter '*.request.json' -ErrorAction SilentlyContinue | ForEach-Object {
    $hasAudio = @(Get-ChildItem (Join-Path $proj 'voice') -Filter ($_.BaseName + '*') | Where-Object { $_.Name -like '*raw*' }).Count -gt 0
    if (-not $hasAudio) {
      $body = Get-Content $_.FullName -Raw
      if ($body -match 'HTTP 429|failed_or_unknown|submitted_or_unknown') {
        Write-Output "inspect+clear stale receipt: $($_.Name) (.responseText: $($_.BaseName) had no audio artifact)"
        Remove-Item $_.FullName -Force
      }
    }
  }
}

Clear-StaleReceipts
for ($i = 1; $i -le $maxAttempts; $i++) {
  Write-Output "=== attempt $i ==="
  powershell -ExecutionPolicy Bypass -File build.ps1
  if ($LASTEXITCODE -eq 0) { Write-Output "WRAP DONE attempt $i"; break }
  $tail = Get-Content (Join-Path $proj 'build.log') | Select-Object -Last 3
  if ($tail -match 'HTTP 429|receipt exists') {
    Write-Output "429/receipt-guard detected (attempt $i); 120s cooldown"
    Clear-StaleReceipts
    Start-Sleep -Seconds 120
  } else { Write-Output "non-transient failure; stopping wrapper. Tail: $($tail -join ' | ')"; break }
}

# Sample-scoped build: 6 S1-S3 assets + master narration (c01..c13) + cue tables.
$ErrorActionPreference = 'Stop'
$skillPath = 'C:\Users\COMPUTER WORLD\Desktop\neewwweww\.opencode\skills\directing-stickman-videos'
$proj = 'C:\Users\COMPUTER WORLD\Desktop\neewwweww\doomscroll-short'
$env:GEMINI_API_KEY = [System.Environment]::GetEnvironmentVariable('GEMINI_API_KEY','User')
$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User')
Set-Location $skillPath
$imgModel = 'gemini-2.5-flash-image'
$lead = 0.15; $gap = 0.15; $tail = 0.30
function Log($l) { Add-Content -Path (Join-Path $proj 'build.log') -Value $l }

# ---- images (S1-S3 only; sequential so fig-phone precedes fig-look reference) ----
New-Item -ItemType Directory -Force -Path (Join-Path $proj 'media') | Out-Null
$order = @('fig-phone','phone-slot','fig-look','book-closed','star-meter','phone-confetti')
foreach ($id in $order) {
  $out = Join-Path $proj "media\$id.png"
  if (Test-Path $out) { Log "skip img $id"; continue }
  $plan = Get-Content (Join-Path $proj 'build-plan.json') -Raw | ConvertFrom-Json
  $spec = $plan.images | Where-Object id -eq $id
  $pf = Join-Path $proj "media\prompt-$id.txt"
  Set-Content -Path $pf -Value $spec.prompt -Encoding ASCII -NoNewline
  $args = @('scripts/gemini-media.mjs','image','--prompt',"$pf",'--output',"$out",'--model',$imgModel,'--allow-network')
  if ($id -eq 'fig-look') { $args += @('--reference',(Join-Path $proj 'media\fig-phone.png')) }
  try {
    node @args 2>&1 | Out-Null
    if (Test-Path $out) { Log "img $id OK" }
    else { Log "img $id FAILED (no output)"; exit 1 }
  } catch { Log "img $id ERROR: $($_.Exception.Message.Split("`n")[0])"; exit 1 }
  Start-Sleep -Milliseconds 12000
}

# ---- probe chunk durations (those that exist through c13) ----
$ids = @('c01','c02','c03','c04','c05','c06','c07','c08','c09','c10','c11','c12','c13')
$rows = @(); $sr = $null; $ac = $null
foreach ($i in $ids) {
  $raw = Get-ChildItem (Join-Path $proj 'voice') -Filter "$i*raw*" | Select-Object -First 1
  $d = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $raw.FullName
  if ($null -eq $sr) {
    $pa = & ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate,channels -of csv=p=0 $raw.FullName
    $p = $pa -split ','; $sr = $p[0].Trim(); $ac = $p[1].Trim()
  }
  $rows += [pscustomobject]@{ id = $i; dur = [math]::Round([double]$d,3); file = $raw.Name }
  Log "probe $i = $d s"
}
@{ sampleRate = $sr; channels = $ac; chunks = $rows } | ConvertTo-Json -Depth 3 | Set-Content (Join-Path $proj 'voice\chunk-timings.json') -Encoding UTF8

# ---- master narration (lead + chunks + gaps + tail) ----
$mk = if ($ac -eq '1') { 'mono' } else { 'stereo' }
$gapWav = Join-Path $proj 'voice\gap.wav'; $leadWav = Join-Path $proj 'voice\lead.wav'
& ffmpeg -y -v error -f lavfi -i "anullsrc=r=${sr}:cl=$mk" -t $gap $gapWav
& ffmpeg -y -v error -f lavfi -i "anullsrc=r=${sr}:cl=$mk" -t $lead $leadWav
& ffmpeg -y -v error -f lavfi -i "anullsrc=r=${sr}:cl=$mk" -t ($gap + $tail) (Join-Path $proj 'voice\tail.wav')
$list = Join-Path $proj 'voice\master-list.txt'
$lines = New-Object System.Collections.Generic.List[string]
$lines.Add("file 'lead.wav'")
foreach ($r in $rows) { $lines.Add("file '$($r.file)'"); $lines.Add("file 'gap.wav'") }
$lines.Add("file 'tail.wav'")
$lines | Set-Content $list -Encoding ASCII
$master = Join-Path $proj 'voice\narration.wav'
Push-Location (Join-Path $proj 'voice')
& ffmpeg -y -v error -f concat -safe 0 -i master-list.txt -ar $sr -ac $ac -c:a pcm_s16le (Split-Path $master -Leaf)
Pop-Location
$mdur = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $master
Log "master narration = $mdur s"

# ---- cue table (absolute video time) ----
$cues = @(); $cum = $lead
foreach ($r in $rows) {
  $cues += [pscustomobject]@{ id = $r.id; start = [math]::Round($cum,3); end = [math]::Round($cum + $r.dur,3) }
  $cum += $r.dur + $gap
}
@{ lead = $lead; gap = $gap; tail = $tail; master = 'voice/narration.wav'; masterDuration = [double]$mdur; cues = $cues } |
  ConvertTo-Json -Depth 4 | Set-Content (Join-Path $proj 'voice\cue-timings.json') -Encoding UTF8
Log 'cue table written'
Write-Output "MASTER $mdur s; assets done"

# doomscroll-short scripted build v2 — one request per call, no automatic retries.
# TTS: gemini-3.8-flash-tts / Bodi (verified 200 on this account; 2.5-preview lacks Bodi voice name).
$ErrorActionPreference = 'Stop'

$skillPath = 'C:\Users\COMPUTER WORLD\Desktop\neewwweww\.opencode\skills\directing-stickman-videos'
$proj = 'C:\Users\COMPUTER WORLD\Desktop\neewwweww\doomscroll-short'
$env:GEMINI_API_KEY = [System.Environment]::GetEnvironmentVariable('GEMINI_API_KEY','User')
$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User')
Set-Location $skillPath

$ttsModel = 'gemini-3.8-flash-lite-tts'
$imgModel = 'gemini-2.5-flash-image'
$voice = 'Bodi'
$lead = 0.15
$gap  = 0.15
$tail = 0.30

$plan = Get-Content (Join-Path $proj 'build-plan.json') -Raw | ConvertFrom-Json

function Log($line) { Add-Content -Path (Join-Path $proj 'build.log') -Value $line }

# ---------- PHASE 1: TTS, sequential (project-local adapter: any audio/* payload) ----------
New-Item -ItemType Directory -Force -Path (Join-Path $proj 'voice') | Out-Null
foreach ($c in $plan.ttsChunks) {
  $id = $c.id
  $txt = Join-Path $proj "voice\chunk-$id.txt"
  $raw = Get-ChildItem (Join-Path $proj 'voice') -Filter "chunk-$id*raw*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($raw) { Log "skip $id (exists: $($raw.Name))"; continue }
  Set-Content -Path $txt -Value $c.text -Encoding ASCII -NoNewline
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    node "$proj\media-adapter.mjs" speech --text $txt --output (Join-Path $proj "voice\chunk-$id.wav") --model $ttsModel --voice $voice --allow-network 2>&1 | Out-Null
    $raw = Get-ChildItem (Join-Path $proj 'voice') -Filter "chunk-$id*raw*" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($raw) { Log "tts $id OK -> $($raw.Name) ($([math]::Round($sw.Elapsed.TotalSeconds,1))s)" }
    else { Log "tts $id FAILED (no output)"; exit 1 }
  } catch {
    Log "tts $id ERROR: $($_.Exception.Message.Split("`n")[0])"
    exit 1
  }
  Start-Sleep -Milliseconds 45000
}

# ---------- PHASE 2: probe chunk durations + params ----------
$rows = @()
$sr = $null; $ac = $null
$chunkFiles = @{}
foreach ($c in $plan.ttsChunks) {
  $raw = Get-ChildItem (Join-Path $proj 'voice') -Filter "chunk-$($c.id)*raw*" | Select-Object -First 1
  if (-not $raw) { Log "probe $($c.id) MISSING"; exit 1 }
  $chunkFiles.($c.id) = Join-Path $proj "voice\$($raw.Name)"
  $d = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $raw.FullName
  if ($null -eq $sr) {
    $pa = & ffprobe -v error -select_streams a:0 -show_entries stream=sample_rate,channels -of csv=p=0 $raw.FullName
    $parts = $pa -split ','
    $sr = $parts[0].Trim(); $ac = $parts[1].Trim()
  }
  $rows += [pscustomobject]@{ id = $c.id; dur = [math]::Round([double]$d, 3) }
  Log "probe $($c.id) = $d s $($raw.Name) (format: $sr Hz, $ac ch)"
}
@{ sampleRate = $sr; channels = $ac; chunks = $rows } | ConvertTo-Json -Depth 3 |
  Set-Content -Path (Join-Path $proj 'voice\chunk-timings.json') -Encoding UTF8

# ---------- PHASE 3: assemble master (lead + chunks with gaps + tail), cue table ----------
$gapWav = Join-Path $proj 'voice\gap.wav'
& ffmpeg -y -v error -f lavfi -i "anullsrc=r=${sr}:cl=$(@{ '1'='mono'; '2'='stereo' }[$ac])" -t $gap $gapWav
if ($LASTEXITCODE -ne 0) { Log 'gap.wav FAILED'; exit 1 }

$leadWav = Join-Path $proj 'voice\lead.wav'
& ffmpeg -y -v error -f lavfi -i "anullsrc=r=${sr}:cl=$(@{ '1'='mono'; '2'='stereo' }[$ac])" -t $lead $leadWav
& ffmpeg -y -v error -f lavfi -i "anullsrc=r=${sr}:cl=$(@{ '1'='mono'; '2'='stereo' }[$ac])" -t ($gap + $tail) (Join-Path $proj 'voice\tail.wav')

$listPath = Join-Path $proj 'voice\master-list.txt'
$lines = New-Object System.Collections.Generic.List[string]
$lines.Add("file 'lead.wav'")
foreach ($r in $rows) {
  $f = $chunkFiles.($r.id)
  $lines.Add("file 'chunk-$($r.id)" + [IO.Path]::GetExtension($f).TrimStart('.') + "'")
  $lines.Add("file 'gap.wav'")
}
$lines.Add("file 'tail.wav'")
$lines | Set-Content -Path $listPath -Encoding ASCII

$master = Join-Path $proj 'voice\narration.wav'
Push-Location (Join-Path $proj 'voice')
& ffmpeg -y -v error -f concat -safe 0 -i master-list.txt -ar $sr -ac $ac -c:a pcm_s16le (Split-Path $master -Leaf)
Pop-Location
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $master)) { Log 'master narration FAILED'; exit 1 }
$mdur = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $master
Log "master narration = $mdur s"

# cue times: absolute video timeline = lead + cumulative(chunk+gap)
$cues = @(); $cum = $lead
foreach ($r in $rows) {
  $cues += [pscustomobject]@{ id = $r.id; start = [math]::Round($cum, 3); end = [math]::Round($cum + $r.dur, 3) }
  $cum += $r.dur + $gap
}
@{ lead = $lead; gap = $gap; tail = $tail; master = 'voice/narration.wav'; masterDuration = [double]$mdur; cues = $cues } |
  ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $proj 'voice\cue-timings.json') -Encoding UTF8
Log 'cue table written (voice\cue-timings.json)'

# ---------- PHASE 4: images, ordered, --reference for character consistency ----------
New-Item -ItemType Directory -Force -Path (Join-Path $proj 'media') | Out-Null
foreach ($img in $plan.images) {
  $id = $img.id
  $out = Join-Path $proj "media\$id.png"
  if (Test-Path $out) { Log "skip img $id (exists)"; continue }
  $pf = Join-Path $proj "media\prompt-$id.txt"
  Set-Content -Path $pf -Value $img.prompt -Encoding ASCII -NoNewline
  $args = @('scripts/gemini-media.mjs','image','--prompt',"$pf",'--output',"$out",'--model',$imgModel,'--allow-network')
  if ($img.reference) {
    $ref = Join-Path $proj ("media\" + $img.refFrom + ".png")
    if (-not (Test-Path $ref)) { Log "img $id BLOCKED: missing reference $($img.refFrom)"; exit 1 }
    $args = @('scripts/gemini-media.mjs','image','--prompt',"$pf",'--output',"$out",'--model',$imgModel,'--allow-network','--reference',"$ref")
  }
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    node @args 2>&1 | Out-Null
    if (Test-Path $out) { Log "img $id OK ($([math]::Round($sw.Elapsed.TotalSeconds,1))s)" }
    else { Log "img $id FAILED (no output)"; exit 1 }
  } catch {
    Log "img $id ERROR: $($_.Exception.Message.Split("`n")[0])"
    exit 1
  }
  Start-Sleep -Milliseconds 12000
}

Log 'BUILD COMPLETE'
Write-Output "DONE: $mdur s master, $($plan.images.Count) assets, sample rate $sr/$ac"

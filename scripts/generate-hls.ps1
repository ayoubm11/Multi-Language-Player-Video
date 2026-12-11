param(
  [string]$SourceDirectory = (Join-Path $PSScriptRoot "..\public\media\source"),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot "..\public\media\hls")
)

$ErrorActionPreference = "Stop"

function Get-MediaDuration {
  param([string]$Path, [switch]$VideoStream)
  $entries = if ($VideoStream) { "stream=duration" } else { "format=duration" }
  $selector = if ($VideoStream) { @("-select_streams", "v:0") } else { @() }
  $result = & ffprobe -v error @selector -show_entries $entries -of "default=noprint_wrappers=1:nokey=1" $Path
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) { throw "FFprobe could not inspect '$Path' (exit code $exitCode)." }
  $durationLines = @($result)
  if ($durationLines.Count -eq 0) { return $null }
  $duration = ([string]$durationLines[0]).Trim()
  if ($duration -match "^\d+(\.\d+)?$") { return [double]::Parse($duration, [Globalization.CultureInfo]::InvariantCulture) }
  return $null
}

function Test-MediaStream {
  param([string]$Path, [string]$Selector, [string]$ExpectedType)
  $result = & ffprobe -v error -select_streams $Selector -show_entries stream=codec_type -of "default=noprint_wrappers=1:nokey=1" $Path
  if ($LASTEXITCODE -ne 0 -or ($result -join "").Trim() -ne $ExpectedType) {
    throw "File '$Path' does not contain a readable $ExpectedType stream ($Selector)."
  }
}

foreach ($tool in @("ffmpeg", "ffprobe")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    throw "$tool is not installed or not on PATH. Install FFmpeg, reopen PowerShell, and try again."
  }
}

$videoPath = Join-Path $SourceDirectory "video.mp4"
$frenchName = "Fran" + [char]0x00E7 + "ais"
$arabicName = [string]::Concat([char]0x0627, [char]0x0644, [char]0x0639, [char]0x0631, [char]0x0628, [char]0x064A, [char]0x0629)
$audioFiles = @(
  @{ Code = "fr"; Name = $frenchName; Path = (Join-Path $SourceDirectory "audio-fr.mp3") },
  @{ Code = "en"; Name = "English"; Path = (Join-Path $SourceDirectory "audio-en.mp3") },
  @{ Code = "ar"; Name = $arabicName; Path = (Join-Path $SourceDirectory "audio-ar.mp3") }
)
$missing = @($videoPath) + @($audioFiles | ForEach-Object { $_.Path }) | Where-Object { -not (Test-Path -LiteralPath $_ -PathType Leaf) }
if ($missing.Count -gt 0) {
  throw "Missing source media:`n - $($missing -join "`n - ")`nSee public\media\source\README.md for the required files."
}

Test-MediaStream $videoPath "v:0" "video"
$videoDuration = Get-MediaDuration $videoPath -VideoStream
if (-not $videoDuration) { $videoDuration = Get-MediaDuration $videoPath }
if (-not $videoDuration -or $videoDuration -le 0) { throw "Could not determine the video duration." }
$videoDurationText = $videoDuration.ToString("0.###", [Globalization.CultureInfo]::InvariantCulture)
$resolutionResult = & ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of "csv=s=x:p=0" $videoPath
$resolutionExitCode = $LASTEXITCODE
$resolution = (@($resolutionResult) -join "").Trim()
if ($resolutionExitCode -ne 0 -or $resolution -notmatch "^\d+x\d+$") {
  throw "Could not determine the video resolution (FFprobe exit code $resolutionExitCode; output '$resolution')."
}

$audioDurations = @{}
foreach ($audio in $audioFiles) {
  Test-MediaStream $audio.Path "a:0" "audio"
  $audioDuration = Get-MediaDuration $audio.Path
  if (-not $audioDuration -or $audioDuration -le 0) { throw "Could not determine the duration of '$($audio.Path)'." }
  $audioDurations[$audio.Code] = $audioDuration
  $difference = $audioDuration - $videoDuration
  if ($difference -lt -1) {
    Write-Warning "$($audio.Name) audio is $([Math]::Round([Math]::Abs($difference), 2))s shorter than the video. Silence will be added after the complete source track; this does not repair missing dialogue or internal sync errors."
  } elseif ($difference -gt 1) {
    Write-Warning "$($audio.Name) audio is $([Math]::Round($difference, 2))s longer than the video. Its complete source will be encoded; playback may end with the video before the audio playlist finishes."
  }
}

$videoOutput = Join-Path $OutputDirectory "video"
$audioOutput = Join-Path $OutputDirectory "audio"
New-Item -ItemType Directory -Force -Path $videoOutput, (Join-Path $audioOutput "fr"), (Join-Path $audioOutput "en"), (Join-Path $audioOutput "ar") | Out-Null

Write-Host "1/5 Encoding the shared video stream ($resolution, $videoDurationText seconds)..." -ForegroundColor Cyan
$videoPlaylist = Join-Path $videoOutput "playlist.m3u8"
& ffmpeg -y -i $videoPath -map 0:v:0 -an -sn -dn -vf "setpts=PTS-STARTPTS" -c:v libx264 -preset veryfast -crf 23 -sc_threshold 0 -force_key_frames "expr:gte(t,n_forced*6)" -f hls -hls_time 6 -hls_playlist_type vod -hls_flags independent_segments -hls_segment_filename (Join-Path $videoOutput "segment_%05d.ts") $videoPlaylist
if ($LASTEXITCODE -ne 0) { throw "FFmpeg failed while generating the video playlist." }

$index = 2
foreach ($audio in $audioFiles) {
  $audioDuration = $audioDurations[$audio.Code]
  Write-Host "$index/5 Encoding the $($audio.Name) audio track ($([Math]::Round($audioDuration, 2)) seconds)..." -ForegroundColor Cyan
  $audioPlaylist = Join-Path (Join-Path $audioOutput $audio.Code) "playlist.m3u8"
  $ffmpegArguments = @(
    "-y", "-i", $audio.Path, "-map", "0:a:0", "-vn", "-sn", "-dn"
  )
  if ($audioDuration -lt $videoDuration) {
    $ffmpegArguments += @("-af", "asetpts=PTS-STARTPTS,apad", "-t", $videoDurationText)
  } else {
    $ffmpegArguments += @("-af", "asetpts=PTS-STARTPTS")
  }
  $ffmpegArguments += @(
    "-c:a", "libmp3lame", "-q:a", "2", "-ar", "48000", "-ac", "2",
    "-f", "hls", "-hls_time", "6", "-hls_playlist_type", "vod",
    "-hls_flags", "independent_segments",
    "-hls_segment_filename", (Join-Path (Split-Path $audioPlaylist) "segment_%05d.ts"),
    $audioPlaylist
  )
  & ffmpeg @ffmpegArguments
  if ($LASTEXITCODE -ne 0) { throw "FFmpeg failed while generating the $($audio.Name) audio playlist." }
  $index++
}

$masterPath = Join-Path $OutputDirectory "master.m3u8"
$master = @"
#EXTM3U
#EXT-X-VERSION:6
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="$frenchName",LANGUAGE="fr",DEFAULT=YES,AUTOSELECT=YES,URI="audio/fr/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="English",LANGUAGE="en",DEFAULT=NO,AUTOSELECT=YES,URI="audio/en/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="$arabicName",LANGUAGE="ar",DEFAULT=NO,AUTOSELECT=YES,URI="audio/ar/playlist.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=$resolution,AUDIO="audio"
video/playlist.m3u8
"@
[IO.File]::WriteAllText($masterPath, $master.Replace("`r`n", "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))

Write-Host "5/5 HLS master playlist created: $masterPath" -ForegroundColor Green
Write-Host "The French audio is the default. Audio starts at zero; short tracks are padded with silence and long tracks are trimmed to the video duration."

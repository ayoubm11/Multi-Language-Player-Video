#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source_dir="${1:-"$script_dir/../public/media/source"}"
output_dir="${2:-"$script_dir/../public/media/hls"}"

for tool in ffmpeg ffprobe; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    printf 'Error: %s is not installed or not on PATH.\n' "$tool" >&2
    exit 1
  fi
done

video="$source_dir/video.mp4"
audio_fr="$source_dir/audio-fr.mp3"
audio_en="$source_dir/audio-en.mp3"
audio_ar="$source_dir/audio-ar.mp3"
missing=()
for file in "$video" "$audio_fr" "$audio_en" "$audio_ar"; do
  [[ -f "$file" ]] || missing+=("$file")
done
if ((${#missing[@]})); then
  printf 'Error: required source media is missing:\n' >&2
  printf ' - %s\n' "${missing[@]}" >&2
  printf 'See public/media/source/README.md for the required files.\n' >&2
  exit 1
fi

check_stream() {
  local file="$1" selector="$2" expected="$3" actual
  actual="$(ffprobe -v error -select_streams "$selector" -show_entries stream=codec_type \
    -of default=noprint_wrappers=1:nokey=1 "$file")" || {
    printf 'Error: FFprobe could not inspect %s.\n' "$file" >&2
    exit 1
  }
  if [[ "$actual" != "$expected" ]]; then
    printf 'Error: %s must contain a readable %s stream (%s).\n' "$file" "$expected" "$selector" >&2
    exit 1
  fi
}

check_stream "$video" v:0 video
video_duration="$(ffprobe -v error -select_streams v:0 -show_entries stream=duration \
  -of default=noprint_wrappers=1:nokey=1 "$video")"
if [[ -z "$video_duration" || "$video_duration" == "N/A" ]]; then
  video_duration="$(ffprobe -v error -show_entries format=duration \
    -of default=noprint_wrappers=1:nokey=1 "$video")"
fi
if [[ ! "$video_duration" =~ ^[0-9]+([.][0-9]+)?$ ]]; then
  printf 'Error: could not determine the video duration.\n' >&2
  exit 1
fi
resolution="$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height \
  -of csv=s=x:p=0 "$video")"
if [[ ! "$resolution" =~ ^[0-9]+x[0-9]+$ ]]; then
  printf 'Error: could not determine the video resolution.\n' >&2
  exit 1
fi

mkdir -p "$output_dir/video" "$output_dir/audio/fr" "$output_dir/audio/en" "$output_dir/audio/ar"
printf '1/5 Encoding the shared video stream (%s, %ss)...\n' "$resolution" "$video_duration"
ffmpeg -y -i "$video" -map 0:v:0 -an -sn -dn -vf 'setpts=PTS-STARTPTS' -c:v libx264 -preset veryfast -crf 23 \
  -sc_threshold 0 -force_key_frames 'expr:gte(t,n_forced*6)' -f hls -hls_time 6 \
  -hls_playlist_type vod -hls_flags independent_segments \
  -hls_segment_filename "$output_dir/video/segment_%05d.ts" "$output_dir/video/playlist.m3u8"

encode_audio() {
  local file="$1" code="$2" name="$3" audio_duration difference
  check_stream "$file" a:0 audio
  audio_duration="$(ffprobe -v error -show_entries format=duration \
    -of default=noprint_wrappers=1:nokey=1 "$file")"
  if [[ ! "$audio_duration" =~ ^[0-9]+([.][0-9]+)?$ ]]; then
    printf 'Error: could not determine the duration of %s.\n' "$file" >&2
    exit 1
  fi
  difference="$(awk -v a="$audio_duration" -v v="$video_duration" 'BEGIN { d=a-v; if (d<0) d=-d; printf "%.2f", d }')"
  if awk -v d="$difference" 'BEGIN { exit !(d>1) }'; then
    printf 'Warning: %s audio differs from video by %ss. It will be padded with silence or trimmed at the video duration; voice speed is unchanged.\n' "$name" "$difference" >&2
  fi
  printf 'Encoding %s audio (%ss)...\n' "$name" "$audio_duration"
  ffmpeg -y -i "$file" -map 0:a:0 -vn -sn -dn -af 'asetpts=PTS-STARTPTS,apad' \
    -t "$video_duration" -c:a aac -b:a 128k -ar 48000 -ac 2 -f hls -hls_time 6 \
    -hls_playlist_type vod -hls_flags independent_segments \
    -hls_segment_filename "$output_dir/audio/$code/segment_%05d.ts" \
    "$output_dir/audio/$code/playlist.m3u8"
}

encode_audio "$audio_fr" fr Français
encode_audio "$audio_en" en English
encode_audio "$audio_ar" ar العربية

cat > "$output_dir/master.m3u8" <<'PLAYLIST'
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="Français",LANGUAGE="fr",DEFAULT=YES,AUTOSELECT=YES,URI="audio/fr/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="English",LANGUAGE="en",DEFAULT=NO,AUTOSELECT=YES,URI="audio/en/playlist.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="العربية",LANGUAGE="ar",DEFAULT=NO,AUTOSELECT=YES,URI="audio/ar/playlist.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=__RESOLUTION__,AUDIO="audio"
video/playlist.m3u8
PLAYLIST
sed -i "s/__RESOLUTION__/$resolution/" "$output_dir/master.m3u8"

printf '5/5 HLS master playlist created: %s/master.m3u8\n' "$output_dir"
printf 'French is the default. Audio starts at zero; short tracks are padded with silence and long tracks are trimmed to video duration.\n'

#!/usr/bin/env bash
# ffmpeg + ffprobe on a GitHub runner (2026-12-02: the runner images stopped shipping it, and one download came back broken,
# which failed the day's Reel). Tries, in order: already there; BtbN's static build on GitHub releases; johnvansickle's
# static build; apt. Each download is checked by running the binary before it is accepted.
set -u
ok() { command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null && ffmpeg -version >/dev/null 2>&1 && ffprobe -version >/dev/null 2>&1; }
if ok; then ffmpeg -version | head -1; exit 0; fi
try() {  # url  inner-dir-glob
  rm -rf /tmp/ffx && mkdir -p /tmp/ffx
  curl -fsSL --retry 3 --max-time 240 "$1" -o /tmp/ffx/a.tar.xz || return 1
  tar -xJf /tmp/ffx/a.tar.xz -C /tmp/ffx || return 1
  f=$(find /tmp/ffx -type f -name ffmpeg -perm -u+x | head -1); p=$(find /tmp/ffx -type f -name ffprobe -perm -u+x | head -1)
  [ -n "$f" ] && [ -n "$p" ] && "$f" -version >/dev/null 2>&1 || return 1
  sudo cp "$f" "$p" /usr/local/bin/
}
try https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz && ok && { ffmpeg -version | head -1; exit 0; }
try https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz && ok && { ffmpeg -version | head -1; exit 0; }
sudo timeout 300 apt-get update -qq && sudo timeout 300 apt-get install -y -qq ffmpeg
ok && { ffmpeg -version | head -1; exit 0; }
echo "ffmpeg could not be installed" >&2; exit 1

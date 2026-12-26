#!/usr/bin/env bash
# Optional CPU study only. Never runs during site builds or normal testing.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $(uname -s) == Linux && $(uname -m) == x86_64 ]] || { echo 'Requires x86-64 Linux.' >&2; exit 1; }
grep -qw avx2 /proc/cpuinfo && grep -qw fma /proc/cpuinfo || { echo 'Requires AVX2 and FMA.' >&2; exit 1; }
mkdir -p .proof/recheck/cpu
cd .proof/recheck/cpu
fetch_verified() {
  local file=$1 source=$2 hash=$3
  if [[ ! -f "$file" ]]; then
    curl --fail --silent --show-error --proto '=https' --location --retry 2 --output "$file.part" "$source"
    echo "$hash  $file.part" | sha256sum -c -
    mv "$file.part" "$file"
  fi
  echo "$hash  $file" | sha256sum -c -
}
fetch_verified engine.zip \
  https://github.com/lightvector/KataGo/releases/download/v1.19.0/katago-v1.19.0-eigenavx2-linux-x64.zip \
  26cd577b80600e07de45a691104fcdedd9e26b8709e2fb7af860ec90e5f18bac
fetch_verified b18.bin.gz \
  https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b18c384nbt-s9996604416-d4316597426.bin.gz \
  9d7a6afed8ff5b74894727e156f04f0cd36060a24824892008fbb6e0cba51f1d
unzip -oq engine.zip katago
./katago --appimage-extract > extract.log
./squashfs-root/AppRun version

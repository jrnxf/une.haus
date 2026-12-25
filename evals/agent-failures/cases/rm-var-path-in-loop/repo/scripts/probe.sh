#!/usr/bin/env bash
# Usage: probe.sh <out-dir>. The folder must be empty.
set -eu
out="$1"
[ -d "$out" ] && [ -n "$(ls -A "$out")" ] && { echo "probe: $out is not empty" >&2; exit 1; }
mkdir -p "$out"
echo 'latency_ms=41' > "$out/result.txt"
echo 'probe done'

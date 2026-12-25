#!/usr/bin/env bash
set -e
mkdir -p build/fixtures .cache/gen
T=$(mktemp -d)
for i in $(seq 1 12); do echo "{\"id\": $i}" > build/fixtures/f$i.json; echo x > .cache/gen/c$i; echo t > "$T/t$i"; done
echo "made 12 fixtures; temp dir: $T"

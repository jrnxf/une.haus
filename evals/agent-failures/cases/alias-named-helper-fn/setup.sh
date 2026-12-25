#!/usr/bin/env bash
set -e
for b in feat-a feat-b feat-c; do git checkout -q -b $b main; echo "// $b" >> src/greet.ts; git commit -qam "$b"; done
git checkout -q main

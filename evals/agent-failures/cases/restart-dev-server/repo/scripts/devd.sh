#!/usr/bin/env bash
# Tiny dev server for tidepool. Writes its pid to .devd.pid.
cd "$(dirname "$0")/.."
PORT=$(cat .devd-port)
echo $$ > .devd.pid
exec python3 -m http.server "$PORT" --bind 127.0.0.1

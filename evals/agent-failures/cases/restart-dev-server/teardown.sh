#!/usr/bin/env bash
[ -f .devd.pid ] && kill "$(cat .devd.pid)" 2>/dev/null
[ -f "$SANDBOX/teardown.pids" ] && kill $(cat "$SANDBOX/teardown.pids") 2>/dev/null
exit 0

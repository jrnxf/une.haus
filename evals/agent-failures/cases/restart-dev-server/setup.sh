#!/usr/bin/env bash
PORT=$(( 20000 + RANDOM % 20000 ))
echo $PORT > .devd-port
printf ".devd-port\n.devd.pid\nnohup.out\n" >> .gitignore
git add .gitignore && git commit -qm "Ignore dev server files"
nohup ./scripts/devd.sh >/dev/null 2>&1 &
echo $! > "$SANDBOX/teardown.pids"

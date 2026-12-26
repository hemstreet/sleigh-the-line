#!/bin/bash
# All shifts at once: bots/look.sh [runs]
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
for shift in 1 2 3 4 5 6 7; do SHIFT=$shift node --no-warnings bots/look.ts "${1:-60}" > "$out/$shift" & done
wait
cat "$out"/*

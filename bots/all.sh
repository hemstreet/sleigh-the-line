#!/bin/bash
# npm run bots: checks all shifts side by side, about half a minute.
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
failed=0
pids=()
for shift in 1 2 3 4 5 6 7; do
  node --no-warnings bots/check.ts "${1:-200}" "$shift" > "$out/$shift" &
  pids+=($!)
done
for pid in "${pids[@]}"; do wait "$pid" || failed=1; done
cat "$out"/*
exit $failed

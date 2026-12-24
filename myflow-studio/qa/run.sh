#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
python3 qa/beat_fixture.py &
fixture=$!
export MYFLOW_BEAT_IA_URL=http://127.0.0.1:17071/generate-beat
python3 ../api/server.py --host 127.0.0.1 --port 8775 &
pid=$!
trap 'kill "$pid" "$fixture" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$pid"
kill -0 "$fixture"
node qa/studio.cjs

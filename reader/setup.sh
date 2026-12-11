#!/usr/bin/env bash
# Sets up the Lose Your Faith reader on this machine. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")"
echo "== Hardware"
lscpu | grep -m1 "Model name" || true
MEM_GB=$(awk '/MemTotal/ {printf "%d", $2/1024/1024}' /proc/meminfo); echo "RAM: ${MEM_GB} GB"
if [ "$MEM_GB" -ge 12 ]; then MODEL=qwen2.5:7b-instruct; else MODEL=qwen2.5:3b-instruct; echo "WARNING: under 12 GB of RAM, using the smaller 3B model, which reads answers noticeably worse."; fi
echo "MODEL=$MODEL" > .env; echo "Model: $MODEL"
echo "== Docker"
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi
docker compose version >/dev/null
docker compose up -d --build
echo "== Pulling the model (a few GB, one time)"
docker compose exec -T ollama ollama pull "$MODEL"
docker compose restart reader
echo "== Waiting for the reader to warm up"
for i in $(seq 1 60); do curl -sf localhost:8080/health >/dev/null && break; sleep 5; done
./test.sh

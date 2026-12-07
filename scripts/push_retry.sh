#!/bin/bash
# 后台自动重试 push：先代理、后直连，每 60 秒一轮，最多 20 轮
cd /d/ai-judge-web || exit 1
for i in $(seq 1 20); do
  echo "[attempt $i] $(date '+%H:%M:%S')"
  if HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897 timeout 50 git -c http.proxy=http://127.0.0.1:7897 push origin main 2>&1 | grep -q "main -> main"; then
    echo "PUSH_OK_via_proxy attempt=$i"; exit 0
  fi
  if timeout 50 git -c http.proxy= push origin main 2>&1 | grep -q "main -> main"; then
    echo "PUSH_OK_direct attempt=$i"; exit 0
  fi
  sleep 60
done
echo "PUSH_FAILED after 20 attempts"

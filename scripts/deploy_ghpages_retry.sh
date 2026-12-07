#!/bin/bash
# gh-pages 部署重试：网络恢复后自动推送 + 开启 GitHub Pages
export PATH="$PATH:/c/Program Files/GitHub CLI"
cd /d/ai-judge-web/dist || exit 1
for i in $(seq 1 25); do
  echo "[attempt $i] $(date '+%H:%M:%S')"
  # 先代理后直连
  if HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897 timeout 50 \
       git -c http.proxy=http://127.0.0.1:7897 -c http.schannelCheckRevoke=false push -f origin gh-pages >/tmp/pg_push.log 2>&1; then
    echo "PUSH_OK_via_proxy attempt=$i"
  elif timeout 50 git -c http.proxy= -c http.schannelCheckRevoke=false push -f origin gh-pages >/tmp/pg_push.log 2>&1; then
    echo "PUSH_OK_direct attempt=$i"
  else
    tail -1 /tmp/pg_push.log
    sleep 60
    continue
  fi
  # push 成功 → 开启 GitHub Pages（已存在则更新）
  if gh api repos/Sbjxwjzp/ai-judge-web/pages >/dev/null 2>&1; then
    gh api -X PUT repos/Sbjxwjzp/ai-judge-web/pages -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null 2>&1
  else
    gh api -X POST repos/Sbjxwjzp/ai-judge-web/pages -f "source[branch]=gh-pages" -f "source[path]=/" >/dev/null 2>&1
  fi
  echo "PAGES_ENABLED url=$(gh api repos/Sbjxwjzp/ai-judge-web/pages --jq .html_url 2>/dev/null)"
  exit 0
done
echo "DEPLOY_FAILED after 25 attempts"

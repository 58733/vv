#!/system/bin/sh
# [COCKPIT] 扫描真实绝对路径与版本号 → ai_tools_manifest.json
# 由 App 启动或环境更新时调用；System Prompt 由 @dsh-android/cockpit-tools 读取注入。
set -u
WS="${DSH_ANDROID_WORKSPACE:-$(pwd)}"
OUT="$WS/.dsh/ai_tools_manifest.json"
mkdir -p "$WS/.dsh"
TOOLS="git java javac gradle aapt2 d8 apksigner sdkmanager node npm pnpm yarn python3 pip3 curl wget unzip zip tar rsync ffmpeg bash zsh jq sed awk"
TMP="$WS/.dsh/.tools.tmp"
: > "$TMP"
printf '{\n  "schema": 1,\n  "generatedAt": "%s",\n  "workspace": "%s",\n  "tools": {\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$WS" > "$OUT"
FIRST=1
for t in $TOOLS; do
  p="$(command -v "$t" 2>/dev/null || true)"
  v=""
  if [ -n "$p" ]; then
    case "$t" in
      git) v="$(git --version 2>/dev/null | head -1)" ;;
      java|javac) v="$("$t" -version 2>&1 | head -1)" ;;
      gradle) v="$(gradle --version 2>/dev/null | grep -i '^Gradle' | head -1)" ;;
      node) v="$(node --version 2>/dev/null)" ;;
      npm|pnpm|yarn) v="$("$t" --version 2>/dev/null | head -1)" ;;
      python3|pip3) v="$("$t" --version 2>/dev/null | head -1)" ;;
      ffmpeg) v="$(ffmpeg -version 2>/dev/null | head -1)" ;;
      bash|zsh) v="$("$t" --version 2>/dev/null | head -1)" ;;
      jq) v="$(jq --version 2>/dev/null)" ;;
      *) v="$("$t" --version 2>/dev/null | head -1)" ;;
    esac
  fi
  [ "$FIRST" -eq 1 ] || printf ',\n' >> "$OUT"
  FIRST=0
  esc_p="$(printf '%s' "$p" | sed 's/"/\\"/g')"
  esc_v="$(printf '%s' "$v" | sed 's/"/\\"/g' | tr '\n' ' ')"
  printf '    "%s": { "path": "%s", "version": "%s", "available": %s }' "$t" "$esc_p" "$esc_v" \
    "$([ -n "$p" ] && echo true || echo false)" >> "$OUT"
done
printf '\n  },\n  "install": {\n    "python": "pip3 install <pkg>",\n    "system": "apt-get install <pkg>",\n    "node": "npm install / pnpm add <pkg>",\n    "registry": "%s"\n  },\n  "network": "open: github.com gitlab.com gitee.com npmjs.com pypi.org"\n}\n' \
  "${DSH_ANDROID_REGISTRY:-https://registry.npmmirror.com}" >> "$OUT"
rm -f "$TMP"
echo "[cockpit] wrote $OUT"

#!/usr/bin/env bash
set -euo pipefail

REPO="${ZEMODEL_REPO:-changxuanhao/zemodel-skill}"
BRANCH="${ZEMODEL_BRANCH:-main}"
BASE="${ZEMODEL_BASE_URL:-https://www.zemodel.cn}"
BASE="${BASE%/}"

if ! command -v node >/dev/null 2>&1; then
  echo "需要 Node.js 18+，请先安装：https://nodejs.org/" >&2
  exit 1
fi

TARGET="${ZEMODEL_SKILL_DIR:-}"
if [ -z "$TARGET" ]; then
  if [ -d "$HOME/.claude" ]; then
    TARGET="$HOME/.claude/skills/zemodel"
  elif [ -d "$HOME/.agents" ]; then
    TARGET="$HOME/.agents/skills/zemodel"
  else
    TARGET="$HOME/.claude/skills/zemodel"
  fi
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "→ 下载择模 Skill：$REPO@$BRANCH"
URL="https://github.com/$REPO/archive/refs/heads/$BRANCH.zip"
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$URL" -o "$TMP/repo.zip"
else
  wget -q "$URL" -O "$TMP/repo.zip"
fi

mkdir -p "$TMP/src"
if command -v unzip >/dev/null 2>&1; then
  unzip -oq "$TMP/repo.zip" -d "$TMP/src"
else
  python3 -m zipfile -e "$TMP/repo.zip" "$TMP/src"
fi

SRC="$TMP/src/$(basename "$REPO")-$BRANCH"
if [ ! -d "$SRC" ]; then
  echo "解压后找不到源码目录：$SRC" >&2
  exit 1
fi

mkdir -p "$TARGET"
cp -R "$SRC/SKILL.md" "$SRC/scripts" "$SRC/references" "$TARGET/"

BASE_URL="$BASE" node - <<'NODE'
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const p = path.join(os.homedir(), '.zemodel', 'config.json');
fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 });
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
cfg.base_url = process.env.BASE_URL;
fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
try { fs.chmodSync(p, 0o600); } catch {}
NODE

echo "✓ 已安装到：$TARGET"
echo ""
echo "下一步："
echo "  1. 注册 / 登录：$BASE/?auth=register"
echo "  2. 创建 Key：$BASE/me#keys"
echo "  3. 执行：node \"$TARGET/scripts/zemodel.mjs\" config --key zm_你的密钥"
echo ""
node "$TARGET/scripts/zemodel.mjs" status
#!/usr/bin/env bash
# Build a zip for itch.io ("HTML" project type, "This file will be played in the browser").
# The 8k panoramas are left out to keep the upload small; the game falls back to 4k.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/echoes-of-union-depot-web.zip
zip -r -q dist/echoes-of-union-depot-web.zip index.html css js assets -x '*.DS_Store' 'assets/pano/meta.json' 'assets/pano/*-8k.webp'
ls -lh dist/echoes-of-union-depot-web.zip

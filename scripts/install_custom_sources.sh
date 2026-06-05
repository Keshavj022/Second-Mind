#!/usr/bin/env bash
# Lint + install every custom Coral source spec under coral-specs/.
# File-backed specs (apple_health, second_mind, youtube_history) carry a __SM_DATA__
# placeholder for the data directory; we substitute the absolute path before install.
# (The running backend does the same substitution at connect time.)
set -uo pipefail

DATA="${DATA_DIR:-$(pwd)/data}"
DATA="$(cd "$(dirname "$DATA")" 2>/dev/null && pwd)/$(basename "$DATA")" 2>/dev/null || DATA="$(pwd)/data"
mkdir -p "$DATA/.resolved"

install_spec() {
  local name="$1" mf="$2"
  [ -f "$mf" ] || return 0
  if grep -q "__SM_DATA__" "$mf"; then
    local out="$DATA/.resolved/$name.yaml"
    sed "s|__SM_DATA__|$DATA|g" "$mf" > "$out"
    echo "Linting $name (file-backed) ..."
    coral source lint "$out" || return 0
    coral source add --file "$out" 2>/dev/null || echo "  (install skipped/failed; data files may not exist yet)"
  else
    echo "Linting $name ..."
    coral source lint "$mf" || return 0
    coral source add --file "$mf" 2>/dev/null || echo "  (needs credentials; set env vars or use the API)"
  fi
}

for dir in coral-specs/*/; do
  name="$(basename "$dir")"
  install_spec "$name" "$dir/manifest.yaml"
done

# YouTube Takeout (file-backed) ships as a second manifest in coral-specs/youtube/.
[ -f coral-specs/youtube/takeout.yaml ] && install_spec "youtube_history" "coral-specs/youtube/takeout.yaml"

echo "Custom sources processed. Inspect with: coral source list"

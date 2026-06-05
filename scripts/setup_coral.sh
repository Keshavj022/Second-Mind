#!/usr/bin/env bash
# Set up Coral + install the bundled, community, and custom sources for Second Mind.
# Idempotent: safe to re-run. Group A/B install without prompting (creds come later
# via the API or env vars); custom specs are linted + installed (file specs are path-
# substituted). Run from the repo root.
set -uo pipefail

REPO="${CORAL_REPO_PATH:-vendor/coral}"

if ! command -v coral >/dev/null 2>&1; then
  echo "ERROR: 'coral' not found on PATH."
  echo "Install it (e.g. 'brew install coral' or see https://withcoral.com/docs/getting-started/installation),"
  echo "then re-run this script."
  exit 1
fi
echo "coral: $(coral --version)"

# 1) Clone the Coral repo (for community / Group B source specs) if missing.
if [ ! -d "$REPO/.git" ]; then
  echo "Cloning Coral repo into $REPO ..."
  git clone --depth 1 https://github.com/withcoral/coral.git "$REPO"
fi

# 2) Group A — bundled sources (credentials supplied later via env or the API).
for s in github notion slack; do
  echo "Adding bundled source: $s"
  coral source add "$s" 2>/dev/null || echo "  (already installed or needs credentials)"
done

# 3) Group B — community sources from the cloned repo.
for s in todoist cal hn; do
  mf="$REPO/sources/community/$s/manifest.yaml"
  if [ -f "$mf" ]; then
    echo "Adding community source: $s"
    coral source add --file "$mf" 2>/dev/null || echo "  (already installed or needs credentials)"
  else
    echo "  WARN: $mf not found"
  fi
done

# 4) Group C + internal — custom specs we author.
bash scripts/install_custom_sources.sh

echo "Done. Inspect with: coral source list"

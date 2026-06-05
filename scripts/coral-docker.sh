#!/usr/bin/env bash
# Wrapper that runs the Coral CLI inside the `secondmind-coral` Docker image, so the backend
# can use Coral on a host whose glibc is too old for the prebuilt binary.
#
# Point the backend at it:  CORAL_BIN=/abs/path/to/scripts/coral-docker.sh  (in .env)
#
# - The repo is mounted at the SAME absolute path inside the container so file-backed source
#   specs (second_mind Parquet, apple_health, coral-specs) resolve identically.
# - Coral's own state (installed sources, credentials) persists in a named docker volume.
# - `-i` keeps stdin open so `coral mcp-stdio` works as a long-lived MCP server.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="${CORAL_IMAGE:-secondmind-coral:latest}"

exec docker run --rm -i \
  -v secondmind_coral_home:/root/.coral \
  -v "$REPO:$REPO" \
  -w "$REPO" \
  --network host \
  "$IMAGE" "$@"

#!/usr/bin/env bash
# Proves that the development gallery is not part of a production bundle. Bundles each platform
# with `expo export`, one after the other, and searches the result (Hermes bytecode keeps string
# literals) for the gallery's marker. The marker of a production screen has to be found, so that
# an empty or unreadable bundle cannot pass.
#
#   scripts/check-gallery-excluded.sh [new-output-folder]
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2

# The screen, and one of its words: they are in different files.
GALLERY_MARKERS=('moneta-dev-gallery-4c1f' 'A card is for one object.')
PRODUCTION_MARKER='screen-settings'
out="${1:-$(mktemp -d)}"
mkdir -p "$out"
status=0

for platform in ios android; do
  dir="$out/$platform"
  [ -e "$dir" ] && { echo "$dir already exists, not touching it" >&2; exit 2; }
  CI=1 pnpm exec expo export --platform "$platform" --output-dir "$dir" >"$dir.log" 2>&1 ||
    { echo "$platform: the export failed, see $dir.log" >&2; exit 2; }
  if ! grep -rqaF "$PRODUCTION_MARKER" "$dir"; then
    echo "$platform: the production marker is missing, so this check saw nothing" >&2
    status=1
  elif grep -rqaF "${GALLERY_MARKERS[@]/#/-e}" "$dir"; then
    echo "$platform: FAIL, the gallery is in the production bundle" >&2
    status=1
  else
    echo "$platform: ok, the gallery is not in the production bundle"
  fi
done
exit "$status"

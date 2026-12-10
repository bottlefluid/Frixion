#!/usr/bin/env bash
# Publish the current tracked changes and rotate the three backups.
#
#   scripts/publish.sh "commit message" [paths...]
#
# Without paths, tracked changes are committed. Pass paths to include new
# files (for example: scripts/publish.sh "Add page" new-page.html).
#
# The rotation:
#   newest   -> this folder and origin/main
#   previous -> bottlefluid/frixionbackup
#   older    -> D:\Downloads\FrixionBackup
#
# Set YES=1 to skip the confirmation. Set DRY_RUN=1 to stop before the
# commit and any push.

set -euo pipefail

MAIN="${FRIXION_MAIN:-$(git -C "$(dirname "$0")" rev-parse --show-toplevel)}"
BACKUP_URL="${FRIXION_BACKUP_URL:-https://github.com/bottlefluid/frixionbackup.git}"
LOCAL_BACKUP="${FRIXION_LOCAL_BACKUP:-/d/Downloads/FrixionBackup}"
BRANCH="${FRIXION_BRANCH:-main}"
MESSAGE="${1:-}"

if [ -z "$MESSAGE" ]; then
  echo "usage: $0 \"commit message\" [paths...]" >&2
  exit 2
fi
shift

cd "$MAIN"
if [ "$(git branch --show-current)" != "$BRANCH" ]; then
  echo "Not on $BRANCH. Stop." >&2
  exit 1
fi

if [ "$#" -gt 0 ]; then
  git add -- "$@"
else
  git add -u
fi
if git diff --cached --quiet; then
  echo "No tracked changes to publish."
  exit 0
fi

echo "Files to publish:"
git diff --cached --stat
UNTRACKED=$(git status --short --untracked-files=normal | grep '^??' || true)
if [ -n "$UNTRACKED" ]; then
  echo "Untracked files (not copied to the backups):"
  printf '%s\n' "$UNTRACKED" | head -20
fi
if [ "${YES:-0}" != "1" ]; then
  read -r -p "Publish these files? [y/N] " answer
  if [ "$answer" != "y" ]; then
    echo "Stopped. Nothing was committed."
    exit 1
  fi
fi

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "DRY_RUN=1: stopped before the commit."
  exit 0
fi

PREV=$(git rev-parse HEAD)
git commit -m "$MESSAGE"
NEW=$(git rev-parse HEAD)
echo "Main commit: $(git rev-parse --short "$NEW") $(git log -1 --format=%s "$NEW")"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

# 1. Copy the old backup repo to a temp folder. Verify it before the swap.
git clone -q "$BACKUP_URL" "$WORK/backup"
mkdir -p "$WORK/local"
git -C "$WORK/backup" archive HEAD | tar -x -C "$WORK/local"
if [ ! -f "$WORK/local/index.html" ]; then
  echo "The backup repo has no index.html. Stop before changing the local backup." >&2
  exit 1
fi

# 2. Swap the verified copy into the local backup folder.
NEW_LOCAL="$LOCAL_BACKUP.new"
OLD_LOCAL="$LOCAL_BACKUP.old"
rm -rf "$NEW_LOCAL" "$OLD_LOCAL"
cp -a "$WORK/local" "$NEW_LOCAL"
if [ -d "$LOCAL_BACKUP" ]; then
  mv "$LOCAL_BACKUP" "$OLD_LOCAL"
fi
if ! mv "$NEW_LOCAL" "$LOCAL_BACKUP"; then
  if [ -d "$OLD_LOCAL" ]; then
    mv "$OLD_LOCAL" "$LOCAL_BACKUP"
  fi
  echo "Could not swap the local backup. The old copy is still in place." >&2
  exit 1
fi
rm -rf "$OLD_LOCAL"
printf 'Backup of %s\n' "$(git -C "$WORK/backup" log -1 --format='%h %s')" > "$LOCAL_BACKUP/BACKUP-INFO.txt"
echo "Local backup: $LOCAL_BACKUP"

# 3. Put the previous main commit in the backup repo.
cd "$WORK/backup"
if [ -f LICENSE ]; then
  cp LICENSE "$WORK/license"
fi
find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
git -C "$MAIN" archive "$PREV" | tar -x -C .
if [ ! -f LICENSE ] && [ -f "$WORK/license" ]; then
  cp "$WORK/license" LICENSE
fi
if [ ! -f index.html ] || [ ! -f "functions/api/admin/[[path]].js" ]; then
  echo "The previous snapshot is missing files. Stop before the push." >&2
  exit 1
fi
git add -A
if git diff --cached --quiet; then
  echo "Backup repo already matches $PREV."
else
  git commit -m "Backup: $(git -C "$MAIN" log -1 --format='%h %s' "$PREV")"
fi
echo "Backup commit: $(git rev-parse --short HEAD) $(git log -1 --format=%s HEAD)"

# 4. Push the backup first, then the new version.
git push origin "$BRANCH"
git -C "$MAIN" push origin "$BRANCH"
echo "Done."
echo "Main:   $(git -C "$MAIN" rev-parse --short HEAD)"
echo "Backup: $(git rev-parse --short HEAD)"
echo "Local:  $LOCAL_BACKUP"

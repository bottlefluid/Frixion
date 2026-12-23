#!/usr/bin/env bash
# Publish the files you name, and keep the old version in both backups.
#
#   scripts/publish.sh "commit message" file [more files...]
#
# Name every file that belongs to the change. Without names it only finishes a
# publish that stopped after its commit: it never picks changed files itself,
# because someone else's unfinished work may be in the same folder.
#
# It publishes without asking, so it can run as soon as the checks pass.
# Set ASK=1 to confirm first. Set DRY_RUN=1 to stop before the commit or push.
#
# If script.js changed but script.js?v= in index.html did not go up, the
# version is raised here: /script.js is cached for a year (see _headers), so a
# new script.js without a new ?v= never reaches a browser that already has it.
#
# A publish that stopped after its commit (a failed backup or push) is finished
# by the next run instead of being stranded, so automatic publishing recovers.
#
# What it leaves behind:
#   new version -> origin/main (live after GitHub Pages builds)
#   old version -> bottlefluid/frixionbackup (cloud)
#   old version -> D:\Downloads\FrixionBackup (local folder)

set -euo pipefail

MAIN="${FRIXION_MAIN:-$(git -C "$(dirname "$0")" rev-parse --show-toplevel)}"
BACKUP_URL="${FRIXION_BACKUP_URL:-https://github.com/bottlefluid/frixionbackup.git}"
LOCAL_BACKUP="${FRIXION_LOCAL_BACKUP:-/d/Downloads/FrixionBackup}"
BRANCH="${FRIXION_BRANCH:-main}"
MESSAGE="${1:-}"

if [ -z "$MESSAGE" ]; then
  echo "usage: $0 \"commit message\" file [more files...]" >&2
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
elif ! git diff --quiet; then
  echo "Name the files to publish. Changed files right now:" >&2
  git diff --name-only >&2
  exit 2
fi

if git diff --cached --quiet; then
  # No new change. Finish a publish that stopped after its commit, if there is one.
  git fetch -q origin "$BRANCH" || true
  AHEAD=0
  if git rev-parse --verify -q "origin/$BRANCH" >/dev/null; then
    AHEAD=$(git rev-list --count "origin/$BRANCH..HEAD")
  fi
  if [ "${AHEAD:-0}" -lt 1 ]; then
    echo "No tracked changes to publish."
    exit 0
  fi
  PREV=$(git rev-parse "origin/$BRANCH")
  echo "Resuming an unpublished commit: $(git log -1 --format='%h %s' HEAD)"
  if [ "${DRY_RUN:-0}" = "1" ]; then
    echo "DRY_RUN=1: stopped before the backup and any push."
    exit 0
  fi
else
  # /script.js is cached for a year, so a new script.js must come with a higher ?v= in index.html.
  if git diff --cached --name-only | grep -qx 'script.js'; then
    OLD_V=$(git show HEAD:index.html | grep -o 'script\.js?v=[0-9]*' | head -1 || true)
    NEW_V=$(git show :index.html | grep -o 'script\.js?v=[0-9]*' | head -1 || true)
    if [ -z "$OLD_V" ] || [ -z "$NEW_V" ]; then
      echo "Stop: index.html has no script.js?v= value to raise." >&2
      exit 1
    fi
    OLD_NUM=${OLD_V##*=}
    NEW_NUM=${NEW_V##*=}
    if [ "$NEW_NUM" -le "$OLD_NUM" ]; then
      NEXT=$((OLD_NUM + 1))
      sed -i "s/script\.js?v=$NEW_NUM/script.js?v=$NEXT/" index.html
      git add index.html
      echo "Raised script.js?v=$NEW_NUM to script.js?v=$NEXT."
    fi
    if command -v node >/dev/null 2>&1; then
      node --check script.js
    fi
  fi

  echo "Files to publish:"
  git diff --cached --stat

  UNTRACKED=$(git status --short --untracked-files=normal | grep '^??' || true)
  if [ -n "$UNTRACKED" ]; then
    echo "Untracked files (not copied to the backups):"
    printf '%s\n' "$UNTRACKED" | head -20
  fi

  if [ "${ASK:-0}" = "1" ]; then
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
  echo "Main commit: $(git rev-parse --short HEAD) $(git log -1 --format=%s HEAD)"
fi

WORK=$(mktemp -d)
trap 'cd "$MAIN" 2>/dev/null || true; rm -rf "$WORK"' EXIT

# 1. Clone the backup repo first: a network problem stops us before any swap.
git clone -q "$BACKUP_URL" "$WORK/backup"

# 2. The old version goes to the local backup folder. Check the copy, then swap it in.
mkdir -p "$WORK/local"
git -C "$MAIN" archive "$PREV" | tar -x -C "$WORK/local"
if [ ! -f "$WORK/local/index.html" ]; then
  echo "The old version is missing index.html. Stop before changing the local backup." >&2
  exit 1
fi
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
printf 'Old version %s\n' "$(git -C "$MAIN" log -1 --format='%h %s' "$PREV")" > "$LOCAL_BACKUP/BACKUP-INFO.txt"
echo "Local backup: $LOCAL_BACKUP ($(git -C "$MAIN" rev-parse --short "$PREV"))"

# 3. Put the same old version in the backup repo.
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
  echo "The old version is missing files. Stop before the push." >&2
  exit 1
fi
git add -A
if git diff --cached --quiet; then
  echo "Backup repo already matches the old version."
else
  git commit -m "Backup: $(git -C "$MAIN" log -1 --format='%h %s' "$PREV")"
fi
echo "Cloud backup commit: $(git rev-parse --short HEAD) $(git log -1 --format=%s HEAD)"

# 4. Push the backup first, then the new version.
git push origin "HEAD:$BRANCH"
echo "Cloud backup: $(git rev-parse --short HEAD)"
git -C "$MAIN" push origin "$BRANCH"
echo "Done. The old version is kept in the cloud and local backups."
echo "Main:   $(git -C "$MAIN" rev-parse --short HEAD)"
echo "Local:  $LOCAL_BACKUP"

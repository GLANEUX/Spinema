#!/usr/bin/env bash
# Copies the server's backups to this PC, already encrypted. Installed by scripts/setup-backup-pc.sh
# and run every hour by a systemd timer, whenever the PC is on (docs/deploiement.md).
# The PC fetches: the server has no access to it, so it can't erase the copies.
set -euo pipefail
umask 077
shopt -s nullglob

ROOT="${SPINEMA_BACKUP_DIR:-$HOME/spinema-sauvegardes}"
NOTIFY="${SPINEMA_NOTIFY:-$(cd "$(dirname "$0")" && pwd)/notify-windows.sh}"
DAY=86400
KEEP=$((14 * DAY))      # Same as on the server, and as promised in the privacy policy.
TOO_OLD=$((3 * DAY))    # Without a newer copy, something is wrong.
NOW="$(date +%s)"

mkdir -p "$ROOT/copies"
cd "$ROOT"
exec 9> .lock
flock -n 9 || { echo "Une copie est déjà en cours."; exit 0; }
rm -f copies/*.part

server() { timeout 900 ssh -n -F "$ROOT/ssh/config" spinema-sauvegardes "$@"; }

# Age of a dump in seconds, from its name. The names come from the server: anything unexpected is
# refused, and so is a date in the future, which would look recent forever.
age() {
  [[ "$1" =~ ^spinema-([0-9]{4})([0-9]{2})([0-9]{2})-([0-9]{2})([0-9]{2})([0-9]{2})\.sql\.gz$ ]] || return 1
  local r=("${BASH_REMATCH[@]}") made
  made="$(date -u -d "${r[1]}-${r[2]}-${r[3]} ${r[4]}:${r[5]}:${r[6]}" +%s 2>/dev/null)" || return 1
  ((made <= NOW + DAY)) || return 1
  echo $((NOW - made))
}

# The names sort by date: the last copy is the newest.
newest_age() {
  local files=(copies/spinema-*.sql.gz.gpg)
  if ((${#files[@]} == 0)); then echo "$NOW"; else age "$(basename "${files[-1]}" .gpg)"; fi
}

fetch() {
  local list name old status=0
  list="$(server list)" || { echo "Le serveur n'a pas donné la liste des sauvegardes." >&2; return 1; }
  [ -n "$list" ] || { echo "Le serveur n'a aucune sauvegarde." >&2; return 1; }
  while IFS= read -r name; do
    old="$(age "$name")" || { printf 'Nom refusé : %q\n' "$name" >&2; status=1; continue; }
    if ((old > KEEP)) || [ -e "copies/$name.gpg" ]; then continue; fi
    if server get "$name" > "copies/$name.part" && [ -s "copies/$name.part" ] &&
      mv "copies/$name.part" "copies/$name.gpg"; then
      echo "Copiée : $name"
    else
      rm -f "copies/$name.part"
      echo "Copie ratée : $name" >&2
      status=1
    fi
  done <<< "$list"
  return "$status"
}

# Erases the copies older than 14 days, but never the newest: if the server is gone, it is all that is left.
prune() {
  local files=(copies/spinema-*.sql.gz.gpg) file old
  ((${#files[@]} > 1)) || return 0
  for file in "${files[@]:0:${#files[@]}-1}"; do
    old="$(age "$(basename "$file" .gpg)")" || continue
    if ((old > KEEP)); then rm -- "$file"; echo "Effacée (plus de 14 jours) : $(basename "$file")"; fi
  done
}

STATUS=0
if (($(newest_age) >= DAY)); then fetch || STATUS=1; fi
prune

AGE="$(newest_age)"
if ((AGE > TOO_OLD)); then
  STATUS=1
  FAILURES=$(($(cat .failures 2>/dev/null || echo 0) + 1))
  echo "$FAILURES" > .failures
  # Third time in a row (the network may be late when the PC wakes up), then once a day.
  if ((FAILURES % 24 == 3)); then
    "$NOTIFY" "Aucune nouvelle sauvegarde depuis plus de 3 jours. Dans Ubuntu : journalctl --user -u spinema-sauvegardes" || true
  fi
else
  rm -f .failures
fi
exit "$STATUS"

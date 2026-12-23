#!/usr/bin/env bash
# Runs on the server as the "spinema" user: it is the forced command of the PC's backup key
# (installed by scripts/setup-backup-pc.sh), so that key can do two things and nothing else:
#   list          names of the dumps, newest first
#   get <name>    one dump, encrypted for the public key: the dumps never leave in clear
# Usage in authorized_keys: command="send-backups.sh <dumps folder> <public key file>"
set -euo pipefail
DIR="$1"
KEY="$2"
REQUEST="${SSH_ORIGINAL_COMMAND:-}"
NAME='spinema-[0-9]{8}-[0-9]{6}\.sql\.gz'

fail() { echo "$1" >&2; exit 1; }

cd "$DIR"
if [ "$REQUEST" = "list" ]; then
  find . -maxdepth 1 -type f -printf '%f\n' | { grep -xE "$NAME" || true; } | sort -r
elif [[ "$REQUEST" =~ ^get\ ($NAME)$ ]]; then
  FILE="${BASH_REMATCH[1]}"
  [ -f "$FILE" ] || fail "Sauvegarde introuvable : $FILE"
  # A dump cut short (full disk, stopped database) is not worth copying.
  END="$(gzip -dc "$FILE" | tail -n 20)" || fail "Sauvegarde abîmée : $FILE"
  [[ "$END" == *"PostgreSQL database dump complete"* ]] || fail "Sauvegarde incomplète : $FILE"
  # Throwaway GnuPG folder: nothing is kept on the server.
  GNUPGHOME="$(mktemp -d)"
  export GNUPGHOME
  trap 'rm -rf "$GNUPGHOME"' EXIT
  gpg --batch --quiet --no-options --no-autostart --trust-model always --recipient-file "$KEY" --encrypt < "$FILE"
else
  fail "Demande refusée."
fi

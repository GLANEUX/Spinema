#!/usr/bin/env bash
# Reads a copy back, with the passphrase chosen in scripts/setup-backup-pc.sh:
#   ./infra/backup-pc/restore-copy.sh                       # checks that the newest copy can be restored
#   ./infra/backup-pc/restore-copy.sh --dump > base.sql.gz  # decrypts it, to rebuild a server
# Another copy than the newest: COPY=<file> ./infra/backup-pc/restore-copy.sh
set -euo pipefail
umask 077
shopt -s nullglob
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${SPINEMA_BACKUP_DIR:-$HOME/spinema-sauvegardes}"

FILES=("$ROOT"/copies/spinema-*.sql.gz.gpg)
((${#FILES[@]} > 0)) || { echo "Aucune copie dans $ROOT/copies." >&2; exit 1; }
COPY="${COPY:-${FILES[-1]}}"
echo "Copie : $(basename "$COPY")" >&2
read -rsp "Phrase secrète des sauvegardes : " PASSPHRASE; echo >&2

decrypt() {
  gpg --homedir "$ROOT/gnupg" --batch --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --decrypt "$COPY" 3< <(printf '%s' "$PASSPHRASE")
}
decrypt > /dev/null || { echo "Phrase secrète refusée, ou copie illisible." >&2; exit 1; }
if [ "${1:-}" = "--dump" ]; then decrypt; else decrypt | "$HERE/../backup/restore-test.sh" -; fi

#!/usr/bin/env bash
# Copies the staging backups to this PC (WSL), encrypted, every hour when it is on. Run it yourself:
#   ./scripts/setup-backup-pc.sh
# Needs: the "vps2" SSH alias (root). Safe to run again: the keys already made are kept.
#
# On the PC: ~/spinema-sauvegardes (keys, copies, scripts) and a systemd timer of your user.
# On the server it only adds things: a script, a public key, and one line in the authorized_keys of
# the "spinema" user. That line lets this PC list the dumps and receive them encrypted, nothing else.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

SERVER="${SERVER:-vps2}"
ROOT="$HOME/spinema-sauvegardes"
UNITS="$HOME/.config/systemd/user"
for TOOL in gpg ssh ssh-keygen flock systemctl; do
  command -v "$TOOL" >/dev/null || { echo "Il manque « $TOOL » sur ce PC." >&2; exit 1; }
done
systemctl --user show-environment >/dev/null || { echo "systemd ne tourne pas dans ce WSL." >&2; exit 1; }
mkdir -p "$ROOT"/{bin,copies,gnupg,ssh}

echo "== Clé de chiffrement"
if [ -f "$ROOT/cle-publique.asc" ]; then
  echo "Déjà créée : clé et phrase secrète conservées."
else
  echo "Choisis une phrase secrète. Elle seule permet de relire les sauvegardes : range-la dans ton"
  echo "gestionnaire de mots de passe. Si tu la perds, les copies seront illisibles."
  read -rsp "Phrase secrète (16 caractères minimum) : " PASSPHRASE; echo
  read -rsp "Encore une fois : " AGAIN; echo
  [ "$PASSPHRASE" = "$AGAIN" ] || { echo "Les deux phrases ne correspondent pas." >&2; exit 1; }
  [ "${#PASSPHRASE}" -ge 16 ] || { echo "Trop courte : 16 caractères minimum." >&2; exit 1; }
  # The agent forgets the passphrase at once.
  printf 'default-cache-ttl 0\nmax-cache-ttl 0\n' > "$ROOT/gnupg/gpg-agent.conf"
  gpg --homedir "$ROOT/gnupg" --batch --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --quick-generate-key "Sauvegardes Spinema" future-default default never 3< <(printf '%s' "$PASSPHRASE")
  gpg --homedir "$ROOT/gnupg" --armor --export > "$ROOT/cle-publique.tmp"
  mv "$ROOT/cle-publique.tmp" "$ROOT/cle-publique.asc"
  unset PASSPHRASE AGAIN
fi

echo "== Clé SSH limitée aux sauvegardes"
[ -f "$ROOT/ssh/cle" ] || ssh-keygen -q -t ed25519 -N "" -C "spinema-sauvegardes-pc" -f "$ROOT/ssh/cle"
setting() { ssh -G "$SERVER" | awk -v name="$1" '$1 == name { print $2; exit }'; }
cat > "$ROOT/ssh/config" <<CONFIG
Host spinema-sauvegardes
  HostName $(setting hostname)
  Port $(setting port)
  User spinema
  IdentityFile "$ROOT/ssh/cle"
  IdentitiesOnly yes
  BatchMode yes
  StrictHostKeyChecking yes
  ConnectTimeout 15
  ServerAliveInterval 30
CONFIG

echo "== Serveur $SERVER"
# ssh joins its arguments into one command line: quote them (the SSH key contains spaces).
ssh "$SERVER" "bash -s -- $(printf '%q ' "$(cat "$ROOT/ssh/cle.pub")" \
  "$(base64 -w0 "$ROOT/cle-publique.asc")" "$(base64 -w0 infra/backup/send-backups.sh)")" <<'REMOTE'
set -euo pipefail
SSH_KEY="$1"; PUBLIC_KEY="$2"; SCRIPT="$3"
DUMPS=/opt/spinema-staging/backups
SEND=/usr/local/sbin/spinema-staging-send-backups
KEY=/etc/spinema-staging-backup-key.asc
AUTH=/home/spinema/.ssh/authorized_keys

# One command per line: "set -e" ignores a failure in the middle of "a && b".
place() { # <file> <mode>, with the content in base64 on the standard input
  base64 -d > "$1.new"
  chmod "$2" "$1.new"
  mv "$1.new" "$1"
}
# Root-owned: the key of the PC can't change what it is allowed to run.
place "$SEND" 755 <<< "$SCRIPT"
place "$KEY" 644 <<< "$PUBLIC_KEY"
# The other lines (deploy key of the CI) stay as they are.
awk '!/ spinema-sauvegardes-pc$/' "$AUTH" > "$AUTH.new"
echo "restrict,command=\"$SEND $DUMPS $KEY\" $SSH_KEY" >> "$AUTH.new"
chown spinema:spinema "$AUTH.new"
chmod 600 "$AUTH.new"
mv "$AUTH.new" "$AUTH"
echo "Serveur prêt."
REMOTE

echo "== Copie automatique"
install -m 700 infra/backup-pc/pull-backups.sh infra/backup-pc/notify-windows.sh "$ROOT/bin/"
mkdir -p "$UNITS"
install -m 644 infra/backup-pc/spinema-sauvegardes.{service,timer} "$UNITS/"
systemctl --user daemon-reload
systemctl --user enable --now --quiet spinema-sauvegardes.timer

echo "== Première copie"
# Through systemd, as every hour from now on.
systemctl --user start spinema-sauvegardes.service || {
  journalctl --user -u spinema-sauvegardes -n 20 --no-pager -o cat >&2; exit 1; }
echo "$(find "$ROOT/copies" -name '*.gpg' | wc -l) copies chiffrées dans $ROOT/copies"

echo "== Essai de restauration"
if docker info >/dev/null 2>&1; then
  ./infra/backup-pc/restore-copy.sh
else
  echo "Docker ne tourne pas. Lance-le, puis : ./infra/backup-pc/restore-copy.sh"
fi
echo "Terminé."

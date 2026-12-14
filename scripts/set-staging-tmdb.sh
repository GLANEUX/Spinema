#!/usr/bin/env bash
# Gives the staging API its TMDB key, so it can search films. Run it yourself:
#   ./scripts/set-staging-tmdb.sh
# Asks for the read access token shown on themoviedb.org (Settings > API > "API Read Access
# Token", it starts with eyJ). The token stays on the server (/opt/spinema-staging/.env).
# Needs: the "vps2" SSH alias (root).
set -euo pipefail

SERVER="${SERVER:-vps2}"
DIR=/opt/spinema-staging

read -rsp "Jeton d'accès en lecture TMDB (ne s'affiche pas) : " TMDB_TOKEN; echo
[[ "$TMDB_TOKEN" =~ ^eyJ[A-Za-z0-9._-]{20,2048}$ ]] || { echo "Jeton refusé : il commence par eyJ (pas la « clé d'API » courte)." >&2; exit 1; }

# Check the token with TMDB before storing it (sent in a header, never on a command line).
status=$(curl -s -o /dev/null -w '%{http_code}' -H @- https://api.themoviedb.org/3/authentication <<<"Authorization: Bearer $TMDB_TOKEN")
[ "$status" = 200 ] || { echo "TMDB refuse ce jeton (réponse $status)." >&2; exit 1; }

# The token goes through stdin, never on a command line.
ssh "$SERVER" "DIR=$DIR bash -s" <<REMOTE
set -euo pipefail
ENV="\$DIR/.env"
sed -i '/^TMDB_TOKEN=/d' "\$ENV"
echo "TMDB_TOKEN=$TMDB_TOKEN" >> "\$ENV"
chown spinema:spinema "\$ENV"; chmod 600 "\$ENV"
cd "\$DIR"
if grep -q 'TMDB_TOKEN' docker-compose.yml; then
  su -s /bin/bash spinema -c "docker compose up -d api" >/dev/null 2>&1 && echo "TMDB branché : l'API du staging cherche les films."
else
  echo "Jeton TMDB enregistré : actif au prochain déploiement du staging."
fi
REMOTE

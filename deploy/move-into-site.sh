#!/usr/bin/env bash
# Moves a running VoidBans from its own hostname into a folder of another website, reusing the Discord
# sign-in of an app already on that address. Run it in the VoidBans folder on the server, after `git pull`:
#
#   bash deploy/move-into-site.sh <old-host> <new-url> <sign-in-folder>
#   e.g. bash deploy/move-into-site.sh bans.example.com https://example.com/bans /suggestions
#
# It backs up the database, .env and the web server's file, builds while the old site keeps running, then
# switches. If anything before the switch fails, the settings are put back. Undo: bash <backups>/undo-move.sh
set -euo pipefail
[ $# -eq 3 ] || { sed -n '2,9p' "$0"; exit 2; }
OLD_HOST=$1
NEW_URL=${2%/}
SIGNIN=${3%/}
FOLDER="/${NEW_URL#https://*/}"
ORIGIN=${NEW_URL%"$FOLDER"}
CADDY=${CADDY:-voiddocs-caddy-1}
INTERNAL=${INTERNAL:-http://voidsuggest:3000}
BK=${BK:-/root/backups/voidbans}
cd "$(dirname "$0")/.."
APP=$(pwd)
say() { printf '\n== %s\n' "$*"; }
die() { echo "STOPPED: $*" >&2; exit 1; }

say "Checking"
[ -f .env ] || die "no .env here; run this in the folder VoidBans runs from"
grep -q BASE_PATH docker-compose.yml || die "the code is out of date; run git pull first"
command -v python3 >/dev/null || die "python3 is needed"
docker inspect "$CADDY" >/dev/null 2>&1 || die "web server container $CADDY not found"
CADDYFILE=$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy/Caddyfile"}}{{.Source}}{{end}}{{end}}')
if [ -z "$CADDYFILE" ]; then
  DIR=$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy"}}{{.Source}}{{end}}{{end}}')
  CADDYFILE="$DIR/Caddyfile"
fi
[ -f "$CADDYFILE" ] || die "could not find the web server's file on disk"
ROOT_DOMAIN=$(docker exec "$CADDY" printenv ROOT_DOMAIN 2>/dev/null || true)
NEW_CADDY=$(mktemp)
python3 deploy/caddy-into-folder.py "$CADDYFILE" "$OLD_HOST" "$NEW_URL" "$ROOT_DOMAIN" > "$NEW_CADDY"

say "Backing up to $BK"
mkdir -p "$BK" && chmod 700 "$BK"
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --no-tablespaces voidbans' > "$BK/before-move.sql"
tail -3 "$BK/before-move.sql" | grep -q "Dump completed" || die "the database backup is not complete"
cp .env "$BK/env-before-move"
cp "$CADDYFILE" "$BK/Caddyfile-before-move"
chmod 600 "$BK/before-move.sql" "$BK/env-before-move"
cat > "$BK/undo-move.sh" <<UNDO
#!/usr/bin/env bash
# Puts VoidBans back on $OLD_HOST. The database is not touched.
set -euo pipefail
cd "$APP"
cp "$BK/env-before-move" .env
docker compose build web
cat "$BK/Caddyfile-before-move" > "$CADDYFILE"
docker compose up -d web
docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile
echo "Put back."
UNDO

setenv() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else printf '%s=%s\n' "$1" "$2" >> .env; fi; }
restore_env() { cp "$BK/env-before-move" .env; echo "The settings were put back; nothing was switched." >&2; }
[ -z "$(tail -c1 .env)" ] || echo >> .env
trap restore_env ERR
setenv SITE_URL "$NEW_URL"
setenv BASE_PATH "$FOLDER"
setenv SHARED_SIGNIN_PATH "$SIGNIN"
setenv SHARED_SIGNIN_CHECK_URL ""

say "Building the new version (the old one keeps running)"
docker compose build migrate web

say "Checking the sign-in can be reached"
reaches() {
  docker compose run --rm --no-deps -T web node -e \
    'fetch(process.argv[1]).then(r=>r.json()).then(j=>process.exit("signedIn" in j?0:1)).catch(()=>process.exit(1))' "$1" >/dev/null 2>&1
}
if reaches "$INTERNAL$SIGNIN/api/me"; then
  setenv SHARED_SIGNIN_CHECK_URL "$INTERNAL$SIGNIN/api/me"
  echo "directly, at $INTERNAL$SIGNIN/api/me"
elif reaches "$ORIGIN$SIGNIN/api/me"; then
  echo "through $ORIGIN$SIGNIN/api/me"
else
  restore_env
  die "cannot reach the sign-in at $INTERNAL$SIGNIN or $ORIGIN$SIGNIN"
fi

say "Updating the database"
docker compose run --rm migrate

say "Checking the web server change"
cat "$NEW_CADDY" > "$CADDYFILE" # written in place, so the web server's container sees it
if ! docker exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile >/tmp/caddy-validate.log 2>&1; then
  cat "$BK/Caddyfile-before-move" > "$CADDYFILE"
  restore_env
  tail -5 /tmp/caddy-validate.log >&2
  die "the web server did not accept the change"
fi
trap - ERR

say "Switching"
docker compose up -d web
docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile
rm -f "$NEW_CADDY"

say "Checking the result"
OK=""
for _ in $(seq 1 45); do
  OK=$(docker compose exec -T web node -e 'fetch(process.argv[1]).then(r=>r.text()).then(t=>console.log(t))' "http://127.0.0.1:3300$FOLDER/api/me" 2>/dev/null || true)
  [ "$OK" = '{"staff":false}' ] && break
  sleep 2
done
[ "$OK" = '{"staff":false}' ] || die "the site is not answering; run: bash $BK/undo-move.sh"
echo "site is running"
PUBLIC=""
for _ in $(seq 1 15); do
  PUBLIC=$(curl -s -m 10 "$NEW_URL/api/me" || true)
  [ "$PUBLIC" = '{"staff":false}' ] && break
  sleep 2
done
if [ "$PUBLIC" = '{"staff":false}' ]; then
  echo "$NEW_URL answers"
else
  echo "WARNING: $NEW_URL does not answer yet. Check that the address reaches this server, not something in front of it."
fi
say "Done. To undo: bash $BK/undo-move.sh"

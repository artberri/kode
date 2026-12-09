#!/usr/bin/env bash
# Smoke test for host routing on the real Worker (docs/decisions/0008): builds
# the Worker once, serves it with the OpenNext preview (Wrangler on workerd),
# and requests kode.eus and app.kode.eus in turn, in both orders, checking each
# answer's status, redirect, headers and page metadata, and that none sets a
# cookie. Prints every failed check and exits 1 if there was one.
#
# Usage: scripts/check-hosts.sh   (or: bun run check:hosts)
#   CHECK_HOSTS_PORT  first port to try for the preview (default 8790)
set -euo pipefail

cd "$(dirname "$0")/.."

SITE_HOST="kode.eus"
APP_HOST="app.kode.eus"
TURNSTILE_ORIGIN="https://challenges.cloudflare.com"
TMP_DIR="$(mktemp -d)"
PREVIEW_PID=""
FAILURES=0
PORT=""

log() { printf 'check-hosts: %s\n' "$*" >&2; }

cleanup() {
	if [[ -n "$PREVIEW_PID" ]]; then
		# The preview runs in its own process group (set -m below), so this stops
		# Wrangler and workerd along with it.
		kill -TERM -- "-$PREVIEW_PID" 2>/dev/null || true
		wait "$PREVIEW_PID" 2>/dev/null || true
	fi
	rm -rf "$TMP_DIR"
}
trap cleanup EXIT

port_in_use() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

free_port() {
	local port="$1"
	while port_in_use "$port"; do
		port=$((port + 1))
	done
	printf '%s\n' "$port"
}

# --- Requests and checks ------------------------------------------------

CURRENT=""

# request <host> <path> [curl options...]: fetches the path on the host,
# through the preview, into $TMP_DIR/headers and $TMP_DIR/body; redirects are
# not followed.
request() {
	CURRENT="$1$2"
	curl --silent --show-error --max-time 30 \
		--resolve "$1:$PORT:127.0.0.1" \
		--dump-header "$TMP_DIR/headers" --output "$TMP_DIR/body" \
		${3+"${@:3}"} "http://$1:$PORT$2"
	tr -d '\r' <"$TMP_DIR/headers" >"$TMP_DIR/headers.lf"
	if [[ -n "$(header set-cookie)" ]]; then
		fail "sets a cookie: $(header set-cookie)"
	fi
}

fail() {
	printf 'FAIL %s: %s\n' "$CURRENT" "$*"
	FAILURES=$((FAILURES + 1))
}

# header <name>: the response's value for the header, empty when absent.
header() {
	grep -i "^$1:" "$TMP_DIR/headers.lf" | head -n 1 | sed -e 's/^[^:]*:[[:space:]]*//' || true
}

expect_status() {
	local status
	status="$(head -n 1 "$TMP_DIR/headers.lf" | cut -d ' ' -f 2)"
	[[ "$status" == "$1" ]] || fail "status $status, expected $1"
}

expect_header() {
	local value
	value="$(header "$1")"
	[[ "$value" == "$2" ]] || fail "$1 is '$value', expected '$2'"
}

expect_header_containing() {
	local value
	value="$(header "$1")"
	[[ "$value" == *"$2"* ]] || fail "$1 is '$value', expected it to contain '$2'"
}

expect_header_not_containing() {
	local value
	value="$(header "$1")"
	[[ "$value" != *"$2"* ]] || fail "$1 is '$value', expected it not to contain '$2'"
}

expect_header_present() {
	[[ -n "$(header "$1")" ]] || fail "no $1 header"
}

expect_no_header() {
	local value
	value="$(header "$1")"
	[[ -z "$value" ]] || fail "unexpected $1: '$value'"
}

expect_body() {
	grep -qF -- "$1" "$TMP_DIR/body" || fail "the page has no $1"
}

expect_no_body() {
	! grep -qF -- "$1" "$TMP_DIR/body" || fail "the page has $1"
}

# --- What each host answers ---------------------------------------------

check_app_host() {
	# The dashboard needs a session cookie, which this request doesn't send.
	request "$APP_HOST" "/"
	expect_status 307
	expect_header Location "/hasi-saioa"
	expect_header_present Content-Security-Policy
	expect_header_not_containing Content-Security-Policy "$TURNSTILE_ORIGIN"
	expect_header Cache-Control "private, no-store"
	expect_header X-Robots-Tag noindex

	request "$APP_HOST" "/unknown/path"
	expect_status 404
	expect_header_containing Cache-Control no-store
	expect_header X-Robots-Tag noindex

	request "$APP_HOST" "/sortu-kontua"
	expect_status 200
	expect_header Cache-Control "private, no-store"
	expect_header X-Robots-Tag noindex
	expect_body "<title>Sortu kontua · KODE</title>"
	expect_body '<meta name="robots" content="noindex"/>'
	# Only the sign-up and sign-in pages allow Turnstile (docs/decisions/0026).
	expect_header_containing Content-Security-Policy "script-src 'self' 'unsafe-inline' $TURNSTILE_ORIGIN;"
	expect_header_containing Content-Security-Policy "frame-src $TURNSTILE_ORIGIN;"

	request "$APP_HOST" "/hasi-saioa"
	expect_status 200
	expect_header Cache-Control "private, no-store"
	expect_body "<title>Hasi saioa · KODE</title>"
	expect_header_containing Content-Security-Policy "frame-src $TURNSTILE_ORIGIN;"

	# The code page needs the challenge cookie, which this request doesn't send.
	request "$APP_HOST" "/hasi-saioa/kodea"
	expect_status 307
	expect_header_not_containing Content-Security-Policy "$TURNSTILE_ORIGIN"
	expect_header Location "/hasi-saioa"

	# Signing out is a POST from the app host only: a GET has no handler, and a
	# post with no Origin is refused before anything changes.
	request "$APP_HOST" "/amaitu-saioa"
	expect_status 405

	request "$APP_HOST" "/amaitu-saioa" --request POST
	expect_status 403

	# The internal segment's own name is just another path on the app host.
	request "$APP_HOST" "/dashboard"
	expect_status 404
	expect_no_header Location
}

check_site_host() {
	request "$SITE_HOST" "/"
	expect_status 200
	expect_header_present Content-Security-Policy
	expect_header_not_containing Content-Security-Policy "$TURNSTILE_ORIGIN"
	expect_header Referrer-Policy strict-origin-when-cross-origin
	expect_no_header X-Robots-Tag
	expect_header_containing Cache-Control s-maxage
	expect_body "<title>KODE · QR kode sortzailea, euskaraz eta doan</title>"
	expect_no_body "<title>Arbela"
	expect_no_body 'content="noindex"'

	request "$SITE_HOST" "/dashboard"
	expect_status 308
	expect_header Location "https://$APP_HOST/"

	request "$SITE_HOST" "/dashboard/links/abc?y=1"
	expect_status 308
	expect_header Location "https://$APP_HOST/links/abc?y=1"

	# The terms and privacy pages are site pages, and like every site page they set no cookie.
	request "$SITE_HOST" "/baldintzak"
	expect_status 200
	expect_no_header Set-Cookie
	expect_body "Erabilera-baldintzak"

	request "$SITE_HOST" "/pribatutasuna"
	expect_status 200
	expect_no_header Set-Cookie
	expect_body "__Host-kode_session"

	# The terms and privacy pages live on the site; the app host sends them there.
	request "$APP_HOST" "/baldintzak"
	expect_status 308
	expect_header Location "https://$SITE_HOST/baldintzak"

	request "$APP_HOST" "/pribatutasuna"
	expect_status 308
	expect_header Location "https://$SITE_HOST/pribatutasuna"

	# The sign-in pages live on the app host only.
	request "$SITE_HOST" "/hasi-saioa"
	expect_status 404

	request "$SITE_HOST" "/dashboardx"
	expect_status 404
	expect_no_header Location
	expect_no_header X-Robots-Tag

	request "$SITE_HOST" "/dashboard-foo"
	expect_status 404
	expect_no_header Location
}

# check_assets <host> <build asset path>: public/ files and a build asset load
# as they are, without the dashboard's headers.
check_assets() {
	local path
	for path in /favicon.ico /icon.svg /manifest.webmanifest /fonts/unbounded-800-latin.ttf "$2"; do
		request "$1" "$path"
		expect_status 200
		expect_no_header X-Robots-Tag
		[[ "$(header Cache-Control)" != "private, no-store" ]] ||
			fail "has the dashboard's Cache-Control"
	done
}

# --- Run ----------------------------------------------------------------

log "building the Worker"
bun run paraglide
bun run queries
bun run db:migrate
node_modules/.bin/opennextjs-cloudflare build

PORT="$(free_port "${CHECK_HOSTS_PORT:-8790}")"
INSPECTOR_PORT="$(free_port $((PORT + 1000)))"
log "starting the preview on port $PORT"
# --infer-origin-from-routes=false keeps the request's own Host: by default
# Wrangler rewrites every request to the first route's host, kode.eus.
set -m
WRANGLER_SEND_METRICS=false node_modules/.bin/opennextjs-cloudflare preview \
	--port "$PORT" --inspector-port "$INSPECTOR_PORT" \
	--infer-origin-from-routes=false >"$TMP_DIR/preview.log" 2>&1 &
PREVIEW_PID=$!
set +m

for _ in $(seq 1 60); do
	if curl --silent --output /dev/null --max-time 2 "http://127.0.0.1:$PORT/"; then
		break
	fi
	if ! kill -0 "$PREVIEW_PID" 2>/dev/null; then
		cat "$TMP_DIR/preview.log" >&2
		log "error: the preview stopped before it answered"
		exit 1
	fi
	sleep 1
done

request "$SITE_HOST" "/"
ASSET="$(grep -o -E '/_next/static/[^"]+\.js' "$TMP_DIR/body" | head -n 1 || true)"
if [[ -z "$ASSET" ]]; then
	fail "no build asset found in the home page"
	ASSET="/_next/static/missing.js"
fi

# Both orders, app → site → app and site → app → site: nothing one host
# answers may leak into the next request on the other.
check_app_host
check_site_host
check_app_host
check_site_host
check_assets "$APP_HOST" "$ASSET"
check_assets "$SITE_HOST" "$ASSET"

if ((FAILURES > 0)); then
	log "$FAILURES check(s) failed"
	exit 1
fi
log "all checks passed"

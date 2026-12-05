#!/usr/bin/env bash
# One-command demo: a BUILT app over a fresh local database of invented data.
#
#   local-stack/demo/run.sh          # (re)build, reset the demo data, serve
#   local-stack/demo/run.sh down     # stop everything
#
# Nothing leaves this laptop. The draft writer is ALWAYS the local stand-in.
#
# Real topic suggestions, local runs only: DEMO_CONTENT_MODEL=<openai model> with
# OPENAI_API_KEY in this command's environment. Without both, no model is used.
set -euo pipefail

DEMO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DEMO/../.." && pwd)"
CONF="$ROOT/local-stack/demo.conf"
STATE="$ROOT/.local-stack-demo"
CMD="${1:-up}"

for candidate in "${START_SIMPLI_API_DIR:-}" "$HOME/Repos/start-simpli/start-simpli-api" "$ROOT/../start-simpli-api"; do
  if [ -n "$candidate" ] && [ -f "$candidate/tenant-starter/local-stack/stack.sh" ]; then
    STACK="$(cd "$candidate" && pwd)/tenant-starter/local-stack/stack.sh"; break
  fi
done
[ -n "${STACK:-}" ] || { echo "error: set START_SIMPLI_API_DIR to a start-simpli-api checkout that has tenant-starter/local-stack" >&2; exit 1; }

# shellcheck disable=SC1090
. "$CONF"
STUB_PORT="${DEMO_PORT_WRITER:-4415}"

stop() {
  "$STACK" down --config "$CONF"
  if [ -f "$STATE/run/writer.pid" ]; then
    kill "$(cat "$STATE/run/writer.pid")" 2>/dev/null || true
    rm -f "$STATE/run/writer.pid"
  fi
}

case "$CMD" in
  down) stop; exit 0 ;;
  up) ;;
  *) echo "usage: run.sh [up|down]" >&2; exit 1 ;;
esac

stop
for port in "$STACK_PORT_FRONTEND" "$STUB_PORT"; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "error: port $port is already in use" >&2; exit 1
  fi
done

mkdir -p "$STATE/run" "$STATE/logs"
rm -f "$STATE/tenant.sqlite3"
python3 "$DEMO/make_fixtures.py" "$STATE/fixtures"

cd "$ROOT"
[ -d node_modules ] || pnpm install --frozen-lockfile
export NEXT_PUBLIC_APP_SLUG="$STACK_SLUG" NEXT_PUBLIC_AUTH_HOST=/auth NEXT_PUBLIC_API_URL=
export DJANGO_API_URL="http://127.0.0.1:$STACK_PORT_TENANT" DJANGO_ALLOWED_HOSTS=localhost
export CENTRAL_API_URL="http://127.0.0.1:$STACK_PORT_DEVAUTH" NEXT_TELEMETRY_DISABLED=1
# Not optional and not overridable: a built app with this unset would use the app's own default writer.
export N8N_WRITER_WEBHOOK_URL="http://127.0.0.1:$STUB_PORT/"
# No model key reaches the demo unless one run asks for it by naming a model.
MODEL_KEY=""
if [ -n "${DEMO_CONTENT_MODEL:-}" ]; then MODEL_KEY="${OPENAI_API_KEY:-}"; fi
unset OPENAI_API_KEY ANTHROPIC_API_KEY CONTENT_MODEL
pnpm build

STUB_WRITER_PORT="$STUB_PORT" \
STUB_WRITER_TENANT_URL="http://127.0.0.1:$STACK_PORT_TENANT" \
STUB_WRITER_DEVAUTH_URL="http://127.0.0.1:$STACK_PORT_DEVAUTH" \
STUB_WRITER_DEVAUTH_CONFIG="$STACK_DEVAUTH_CONFIG" \
  nohup node local-stack/stub-writer.mjs >"$STATE/logs/writer.log" 2>&1 </dev/null &
echo $! >"$STATE/run/writer.pid"

# Started here, before the stack script, which would otherwise start `next dev`.
# The key goes to this one process: not the build, not the tenant, not the writer.
(
  if [ -n "$MODEL_KEY" ]; then
    export OPENAI_API_KEY="$MODEL_KEY" CONTENT_MODEL="$DEMO_CONTENT_MODEL"
    export TRANSLATION_MODEL="$DEMO_CONTENT_MODEL" TRANSLATION_ALLOWED_MODELS="$DEMO_CONTENT_MODEL"
  fi
  exec nohup node_modules/.bin/next start -p "$STACK_PORT_FRONTEND" -H 127.0.0.1
) >"$STATE/logs/frontend.log" 2>&1 </dev/null &
echo $! >"$STATE/run/frontend.pid"
unset MODEL_KEY

# https://feed.demo.invalid/ is an invented feed only this local tenant can read.
PYTHONPATH="$DEMO/feed${PYTHONPATH:+:$PYTHONPATH}" "$STACK" up --config "$CONF"
echo
echo "Demo: http://localhost:$STACK_PORT_GATEWAY  (sign in is pre-filled)"
echo "All data is invented. The writer is a local stand-in, not AI."
echo "To see collection: add the source feed.demo.invalid (invented articles)."

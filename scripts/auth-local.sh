#!/usr/bin/env bash
# Enciende o apaga en local lo que necesita el inicio de sesión: base, Auth, API,
# Kong y Mailpit. Va dentro de Ubuntu (WSL) porque la plantilla del correo se
# monta como volumen y el motor no admite rutas C:\ (docs/12).
#   wsl bash scripts/auth-local.sh start
#   wsl bash scripts/auth-local.sh stop
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(sed -n 's/^ *"version": "\(.*\)",*$/\1/p' node_modules/supabase/package.json | head -1)
cli="$HOME/.cache/nylo/supabase-$version"
if [ ! -x "$cli/package/bin/supabase" ]; then
  mkdir -p "$cli"
  curl -fsSL "https://registry.npmjs.org/@supabase/cli-linux-x64/-/cli-linux-x64-$version.tgz" | tar xz -C "$cli"
fi

case "${1:-}" in
  start)
    "$cli/package/bin/supabase" start \
      -x realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
    ;;
  stop) "$cli/package/bin/supabase" stop ;;
  *)
    echo "Uso: $0 start|stop" >&2
    exit 1
    ;;
esac

#!/bin/sh
set -eu

if [ "${SEED_DEMO:-false}" = "true" ]; then
    python -m app.tohum
fi

exec "$@"

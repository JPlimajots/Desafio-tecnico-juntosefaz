#!/bin/sh
# Aplica as migrations e popula o catálogo (idempotente) antes de subir a API.
set -e
npx prisma migrate deploy
if [ "${SEED_ON_START:-true}" = "true" ]; then
  node dist/seed.js
fi
exec node dist/server.js

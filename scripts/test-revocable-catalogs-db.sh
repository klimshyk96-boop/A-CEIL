#!/usr/bin/env bash
# A fresh local container, no production secrets or connection parameters.
set -euo pipefail
name="aceil-catalog-qa-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
docker run -d --rm --name "$name" -e POSTGRES_PASSWORD=aceil_fixture_only postgres:17 >/dev/null
for i in {1..60}; do
  if docker exec "$name" pg_isready -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
docker exec "$name" pg_isready -U postgres
for file in tests/sql/revocable-catalogs-fixture.sql supabase/migrations/20261210195306_revocable_catalog_rights_159.sql tests/sql/revocable-catalogs-acceptance.sql; do
  docker exec -i "$name" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres < "$file"
done

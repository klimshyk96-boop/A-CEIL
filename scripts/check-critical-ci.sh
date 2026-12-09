#!/usr/bin/env bash
# Fast safe gate for every PR/main push. No browser downloads or paid services.
set -euo pipefail
cd "$(dirname "$0")/.."

python3 scripts/check-runtime.py
node --check sw.js
node --check scripts/build-production.cjs
node --check tests/production-build-browser.test.cjs
node tests/room-product.test.cjs
node tests/stabilization51.test.cjs
node tests/project-save-context.test.cjs
node --check js/canvas/175-aceil-side-input-stepper.js
node tests/canvas-hit-guard.test.cjs
node tests/short-wall-draft.test.cjs
node --check js/projects/111-aceil-json-io.js
node tests/lidar-import.test.cjs
node --check js/projects/032-aceil-pending-sync-queue.js
node --check js/nomenclature/232-aceil-profile-coverage.js
node --check js/nomenclature/140-aceil-universal-autocount.js
node --check js/projects/230-aceil-project-archive.js
node --check js/projects/238-aceil-conflict-resolver.js
node --check js/admin/166-aceil-admin.js
node --check js/admin/admin-lazy-loader.js
node --check js/admin/ai-scan-lab.js
node --check js/admin/managed-catalogs.js
node tests/managed-catalogs.test.cjs
node tests/ai-scan-lab.test.cjs
node --check js/rooms/060-aceil-light-svg-icons.js
node --check js/i18n/013-aceil-i18n-core.js
node --check js/i18n/117-aceil-lang-switchers.js
node --check js/core/098-aceil-geometry-core.js
node --check js/canvas/190-aceil-honest-geometry.js
node --check js/nomenclature/025-aceil-state-persistence-nomenclature.js
node --check js/reports/184-aceil-estimate-variants-ui.js
node --check js/canvas/wall-elements-parallel.js
node --check js/canvas/135-aceil-curve-fixed-ends.js
node --check js/reports/237-aceil-image-report-pdf.js
node --check js/core/019-aceil-core-ui-rooms-bulk-walls.js
node --check js/canvas/renderer.js
node --check js/reports/224-aceil-report-diagonals-menu-fix.js
node --check js/reports/104-aceil-multiroom-report-sandbox-fix.js
node --check js/nomenclature/163-aceil-price-stability.js
node --check js/rooms/multiroom-lifecycle.js
node --check js/auth/033-aceil-supabase-auth-offline-access.js

for name in \
  security-config \
  startup-nonblocking \
  i18n-lazy \
  admin-lazy-loader \
  light-svg-idle-start \
  p0-hardening \
  pending-sync-queue \
  project-sync-revision \
  project-revision-content \
  project-mode \
  autocount-profile \
  profile-coverage-stress \
  price-stability \
  quote-copy-workflow \
  project-archive \
  project-compact-cards \
  demo-access-ui \
  demo-support-visible \
  demo-existing-user \
  admin-user-lists \
  access-revocation \
  support-contacts \
  report-link-snapshots \
  report-trash-preservation \
  report-publication-session \
  report-pdf-export \
  report-diagonal-choices \
  diagonal-visible-report \
  sync-conflict-resolver \
  legacy-report-privacy \
  pwa-icon \
  stability-regression \
  honest-geometry \
  incomplete-measurement-no-price \
  wall-inward-offset-concave \
  curve-corrupt-geometry
do
  echo "▶ Checking: $name"
  node "tests/$name.test.cjs"
done

node tests/i18n-runtime.test.cjs
node scripts/check-architecture.cjs
echo "A·CEIL critical smoke checks: PASS"

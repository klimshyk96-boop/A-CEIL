# Revocable owner catalogs — release 48 (draft, not deployed)

Approved behavior: independent owner switches for walls, ceiling elements, items/groups/prices, films, and shared projects. Revoke the supplied list without deleting personal data or historical room estimates. Projects retain existing selected/all and edit controls.

Production inspection (read-only): the test account has no owner film-copy grant, but the application's hardcoded MSD/KRALTON and automatic DESCOR/Lumfer/TEQTUM seeds recreate the standard list. Nomenclature currently combines items/groups/wall_presets/light_types in a single row; get_my_access reports personal-workspace access, not independent shared-list permissions. Ceiling safety code automatically restores default cards. There is a legacy broad nomenclature grant in production. Do not revoke unrelated users' existing permissions.

Implemented in this draft:
- SQL proposal for scoped owner grants and atomic server-authorized per-section reads. Explicit switch action transitions only the selected recipient to managed mode and disables legacy broad/copy access for that owner/recipient. Personal rows untouched. No raw owner table access under managed mode.
- Volatile client store: no localStorage, no stale response on account change, missing or revoked data omitted, online-only.
- Regression tests for store.

Required before release:
1. Wire managed status and controls into owner admin list (including distinct legacy-copy labeling). Keep current project switches.
2. Integrate final selection boundaries for wall presets, ceiling cards and source bindings, nomenclature definitions and pricing, film catalog and default seeding. In managed mode no ungranted built-ins. Keep own data and saved project snapshots separate; read-only supplied lists must never be saved into personal catalogs or copied by a fallback. Do not auto-delete old copies (no provenance); present explicit review/isolation of legacy rows, preserving them in recovery.
3. Invalidate on session change, logout, loss of network, user_access Realtime and foreground recheck. Close/refresh already-open selection menus; reject stale selections. No promise to remotely erase previously downloaded independent copies or devices that cannot receive revocation offline.
4. Cover legacy broad RLS/RPC paths, permissions of old client versions, owner and member/expired-demo tests, exact per-section read, invalid target, concurrent toggle, historical prices, offline and online revocation. Verify wall source includes both legacy wall_presets and nomenclature.wall_presets; film built-in definition/price assembly must honor granted scope. Verify RLS and grants in test DB. Use CLI-created migration; no production DDL yet.
5. Browser tests on both iOS-size and Android-size viewport, owner administration, non-owner with all OFF, independent ON/OFF, personal entries and historical projects unchanged, across login/device changes. Do not merge until all above are complete.

Existing data copied before this feature cannot reliably be distinguished from personal modifications; do not classify by matching names or IDs alone.

2026-12-06 follow-up: shared store now has a real static runtime entry, lifecycle invalidation, and CI coverage. Admin switches use dedicated per-kind RPCs, displayed only after the rights RPC returns a real boolean managed status; the SQL remains under drafts and is not deployed. Initial conversion retains other legacy granted scopes rather than silently revoking them. Picker selection and separation from legacy independent copies remain release blockers. No production version bump yet.

Follow-up: corrected startup browser test's expected module count; managed snapshots now expire after 10 seconds, preserve known managed status during same-account invalidation, reject duplicate owners, and expose explicit server revalidation for selection. SQL draft reads both wall catalog storage formats without changing any personal rows. The live menu integration and actual database permission tests are still required; this is not a release. No production DDL applied.

Wall editor integration: a separate online-only shared-list picker now selects owner wall presets into the active room editor without writing the personal catalog. The save pipeline revalidates the selection against the server; shared list invalidation clears the open list and pending selection outside its own request. Local preset edit buttons are blocked for a shared selection. This is a partial integration, not release-ready; the shared picker must still be tested against an actual staged database, and legacy independent copies/defaults plus ceiling, nomenclature and film selection remain unresolved. Startup count tests now follow the audited runtime-order manifest rather than stale literal counts.

2026-12-08: shared-list browser store now reads the canonical lexical Supabase auth/client variables (rather than stale window copies). Observed expiry, offline state, and account changes destroy snapshots instead of permitting old data to reappear when the session/network resumes. Tests cover reconnect and account switch-back. No release or database write performed by this change.

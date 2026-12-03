# Production asset optimization — 20261203-optimized-assets33

Source files remain independently editable and preserve the existing runtime-order manifest. Vercel builds a separate dist directory. Dependencies are exact-pinned in the install command; no minification of vendor files, no renamed identifiers, no tree-shaking of the global classic-script runtime. Adjacent standalone IIFEs are combined only when the AST and runtime references allow it. Other scripts, including URL-dependent loaders, stay separate.

Critical auth styles are extracted from the existing stylesheets; the full CSS remains in original cascade order after the auth markup. This is not a complete auth/editor code split: those scripts remain necessary for the existing global runtime. Existing lazy admin, language and PDF loaders are retained. No project database changes.

CI must test both the source and the exact production build, including auth layout at 320/390/1440 px, application APIs, project/geometry regressions and offline PWA. Build logs report actual script counts and gzip byte sizes; Lighthouse scores are measured separately on the public site. No claim of a guaranteed 90 score.

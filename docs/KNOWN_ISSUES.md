# Known issues
- d1_migrations absent in both DBs, although baseline tables exist. Reconcile schema/indexes and establish tracked baseline before migration.
- One actual pending application; do not approve until independently authorized administrator and MFA are established.
- Preview config differs from actual Worker bindings; blind Wrangler deployment could disable preview auth.
- No live instructor browser session or new end-to-end regression yet.
- R2/Pay/Telegram not implemented; no commercial content readiness.

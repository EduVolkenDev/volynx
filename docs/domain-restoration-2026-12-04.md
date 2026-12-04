# Official domains restored — 2026-12-04

The user explicitly requested restoring volynx.world and the original service subdomains as official URLs. No DNS, custom-domain aliases, customer records, mail addresses or stored content were deleted or migrated.

## Official endpoints

- Portal: https://volynx.world — Pages volynx.
- Daily: https://daily.volynx.world — Pages volynxdaily; source commit 6c4a78b.
- CVitae: https://cvitae.volynx.world — Pages cvitae (manual deployment); source commit d7e40a9.
- API: https://api.volynx.world — Worker volynx-publisher; deployment 83565f3fddaf4c169c8f29718cb48605.
- QR: https://qr.volynx.world — Worker volynx-qr-resolver; deployment 84b567d9748c4af0a313ed2307ced35b.
- Console staging: https://console-staging.volynx.world — existing isolated Worker and Cloudflare Access. No production console was created.

All corresponding eduardovolken.com aliases remain active. API host classification and CORS support both sets of exact platform hosts. Canonicals, sitemap, navigation, API configuration, QR generators and fallback/payment destinations now use original hosts. Saved continuity records using the migration aliases are translated back to exact original origins. Auth bridge and return-path protections remain unchanged.

## Source and deployment safety

Repositories were clean apart from the 16 pre-existing local Supabase edits and were in sync with origin/main before edits. Changes are targeted URL edits rather than a blanket commit revert. Active Worker sources/settings were backed up before patching, checked for intervening changes, and all R2/secret/plain-text bindings were compared unchanged after upload. Source backups are in the task workspace work/domain-restore-20261204.

The 16 local Supabase edits are byte-for-byte identical to the saved December 1 patch. They were neither modified nor staged/published. They are obsolete migration drafts and must not be deployed accidentally. Supabase management access for zdmpzrderifgqmqivjoy remains unauthorized; no alternative account or credentials were used. Existing deployed configuration was not changed during this restoration.

## Validation

DNS public delegation is back on bowen.ns.cloudflare.com and magali.ns.cloudflare.com. Original service hosts have valid TLS. Portal/Daily/CVitae responded 200; QR root points to https://volynx.world/qrgen/; API route method/CORS guards and Console Access were checked independently of root status.

Builds: portal 105 pages, Daily 21, CVitae 10. CVitae tests: 7 passed. Portal QR/customer-publication tests: 31 passed and 1 skipped. Return-path tests: 5 passed. Worker tests covered old/new API hostnames, six exact CORS origins, hostile-origin rejection, production checkout guards and QR defaults without external payment/database calls.

No real login, charge, confirmation email or password reset was initiated. Serving an auth page or accepting preflight is not proof of a completed authenticated session.

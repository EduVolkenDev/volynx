# VOLYNX domain migration — 2026-12-01

Historical migration record. On 2026-12-04 the user restored volynx.world and its original subdomains as official URLs. See domain-restoration-2026-12-04.md. The eduardovolken.com service aliases remain active.

## Confirmed service mapping

| Service | New hostname | Existing Cloudflare target |
|---|---|---|
| Portal | volynx.eduardovolken.com | Pages volynx / volynx.pages.dev |
| Daily | daily.eduardovolken.com | Pages volynxdaily / volynxdaily.pages.dev |
| CVitae | cvitae.eduardovolken.com | Pages cvitae / cvitae-8ol.pages.dev (manual deploy) |
| API | api.eduardovolken.com | Worker volynx-publisher |
| QR | qr.eduardovolken.com | Worker volynx-qr-resolver |
| Console staging | console-staging.eduardovolken.com | Worker volynx-console-staging-isolated; browser binding pending verification |

No production console hostname is established. Monitoring/probe Workers remain isolated.

## Worker releases

The publisher was downloaded from the active deployment before patching. Six targeted sections changed: exact CORS origins, default CORS origin, production checkout origin, API hostname, and checkout success/cancel defaults. Customer-site routing, R2 and all secret bindings were preserved and compared after upload.

Publisher deployment: 31b5804a69244dfcaf9c09fe28ed7157. Review artifact: patches/20261201-publisher-domain-migration.patch.

QR deployment: 65b12fa5ef5a4db3838ffdff6fb1d426. Only the root redirect changed to https://volynx.eduardovolken.com/qrgen/. Resolver and backend binding unchanged.

## Supabase operations blocked by account permission

Project zdmpzrderifgqmqivjoy repeatedly denied list_edge_functions with MCP -32600 “You do not have permission to perform this action”. Do not use alternate credentials or dashboard to circumvent this denial. Source changes are prepared separately; they are NOT deployed by the Pages build.

After legitimate permission is restored:

1. Inspect Auth URL configuration; set Site URL to https://volynx.eduardovolken.com and allow the actual new callback/recovery/signup routes for portal, Daily and CVitae. Preserve existing callbacks as requested. Do not grant wildcard access to all eduardovolken.com subdomains.
2. Update FRONTEND_ORIGIN and VOLYNX_PUBLIC_URL to https://volynx.eduardovolken.com where currently set to the old portal. Update VOLYNX_ALLOWED_ORIGINS with the exact portal/Daily/CVitae HTTPS origins, preserving required existing values.
3. Publish all nine consumers of _shared/edge-security.ts: create-pix-checkout, paypal-create-order, paypal-capture-order, create-portal-session, qrgen-export, create-checkout-session, ai-gateway, ai-tools, ai-builder.
4. Publish changed standalone functions: analytics-summary, lab-usage-summary, track-analytics-event, admin-vouchers, notify-world-inquiry, qr-resolve, stripe-webhook, send-purchase-email. Preserve JWT settings and secrets. Review configured environment overrides before deploying.
5. Verify preflight, actual login/recovery callbacks, protected APIs, premium dynamic QR exports and checkout guard paths. No real purchases or unnecessary emails were used in migration verification.

## Deliberately retained references / external blockers

- Emails @volynx.world are retained; no verified replacement mailbox was supplied. Mail delivery and domain ownership need separate registrar/mail verification.
- Customer-published Builder and PropertyFlow hostnames, publication namespaces and customer records remain unchanged. The old domain is publicly delegated to parking nameservers, so those legacy links and already printed QR codes are not repaired by migrating service hosts. Recover domain control or plan an explicit customer migration; do not silently move tenants onto eduardovolken.com.
- Legacy platform hosts remain in compatibility lists. Exact old continuity origins are translated to the new hosts; arbitrary origins are rejected.
- Auth bridge retains legacy cookie handling and uses host-only cookies on the new hosts. It does not share credentials across unrelated eduardovolken.com properties. Existing sessions on the old domain do not automatically transfer.
- Historical docs and archived launch wording may mention volynx.world. Current service links/canonical URLs are migrated; historical records are not blanket-rewritten.
- volynx-core and volynx-os exist as separate repositories/legacy deployments without a confirmed active public hostname requiring migration. They are not substituted for the confirmed API/portal.

## Validation

Portal build: 105 pages. Daily build: 21 pages. CVitae build: 10 pages, 7 tests passed.
Portal QR/customer-publication tests: 31 passed, 1 skipped. Auth return-path tests: 5 passed. A separate cross-repository identity check expects a missing local folder volynx-daily-os and could not run here.
Worker tests verified exact CORS allow/deny, both API hosts, production payment guards and QR root/noise routes without invoking payment/database operations.
Live custom-host checks with public Cloudflare IP and valid TLS: API GET /api/check-permission = 405; API OPTIONS with Daily origin = 204 and matching allow-origin; QR root = 302 to the new QRGen. Normal DNS resolution must be confirmed separately after propagation.

> Historical design proposal recovered from a September worktree. The schema descriptions below describe that source snapshot, not the current database. Existing PropertyFlow migrations and current RLS contracts take precedence; this module is not wired to an uploader. No migration or production claim is made by this integration.

# PropertyFlow tenant asset contract

**Status:** safe client groundwork only
**Product identity:** Jhonatan Peterson
**Scope:** property details, property status and property images

This document records the integration boundary for the Jhonatan Peterson PropertyFlow flow. It does not create a second database, a second tenant system, a Supabase project, credentials, a deployment or a production change.

## What already exists in VOLYNX

The existing Core migration at `supabase/migrations/202605240001_volynx_os_core.sql` already provides the reusable foundation:

- `organizations` and `organization_members` for tenant ownership and membership;
- `sites` linked to an organization;
- `media_assets` linked to an organization and optionally a site;
- `is_org_member(uuid)` and `has_org_role(uuid, text[])` security-definer helpers;
- editor management policies for organization-scoped content and media;
- published snapshots for public rendering without exposing draft tables.

The current schema does not yet provide a property entity, a property-specific image relation, a content-hash column, a dedicated Storage bucket policy, or public filtering for property status. The current `apps/volynx-os` app is a product/delivery surface, not an implemented property dashboard. The external `parisnez` repository and its 19-property JSON catalogue are not present in this worktree.

## Safe groundwork implemented

`apps/volynx-os/lib/propertyflow-assets.ts` is a client-safe contract for the future dashboard:

- accepts image MIME types and rejects video/non-image files fail-closed;
- converts in the browser to WebP at quality `0.8` with a maximum long edge of `2400` pixels;
- draws into a fresh canvas, so EXIF/GPS metadata is not copied into the output;
- computes a SHA-256 content hash over the converted bytes;
- creates Storage paths as `{organization UUID}/{property UUID}/{asset UUID}.webp`;
- returns a metadata-only row shape compatible with the existing `media_assets` table;
- never uploads a file, chooses a tenant, or bypasses RLS.

The module is intentionally not an uploader. Upload orchestration must be added only after the coordinated schema exposes the property and membership contract below.

## Required contract from the coordinated multi-tenant migration

The other multi-tenant implementation should provide one canonical property domain, extending the existing Core rather than creating a parallel system. The minimum relational shape is:

### `properties`

| Field | Requirement |
|---|---|
| `id` | `uuid` primary key; this UUID is the Storage folder identifier |
| `organization_id` | `uuid` FK to `organizations`, not nullable |
| `site_id` | `uuid` FK to `sites`, not nullable; must belong to the same organization |
| `slug` | tenant/site-scoped stable public identifier |
| `title` | editable display title |
| `details` | structured JSON or explicit columns for the existing catalogue fields |
| `status` | check constraint: `draft`, `published`, `archived`; default `draft` |
| `created_by` | authenticated user UUID |
| timestamps | `created_at` and `updated_at` with the existing trigger convention |

Required uniqueness: `(site_id, slug)`. Add a constraint or trigger that prevents a `site_id` from being paired with a different `organization_id`.

### `property_images`

Use a property-specific relation, or extend `media_assets` only if the coordinated design explicitly chooses that route. In either case the canonical metadata must include:

| Field | Requirement |
|---|---|
| tenant/property relation | `organization_id`, `site_id`, `property_id`; all scope checks enforced in the database |
| Storage identity | bucket `property-images`; path `{organization UUID}/{property UUID}/{asset UUID}.webp` |
| content identity | first-class `content_hash` containing the 64-character SHA-256 hex digest |
| output metadata | MIME `image/webp`, byte size, width, height, original filename, alt text and ordering |
| audit metadata | `created_by`, `created_at`, and optional source MIME type |

The database must enforce deduplication by content hash within the tenant's agreed scope. If one binary may be referenced by multiple properties, use a unique tenant-level binary row plus a property relation; if every row is property-owned, enforce `(organization_id, property_id, content_hash)`. Do not rely on a client-side hash check as the authority.

## RLS and Storage acceptance criteria

- Staff reads and writes are scoped by `organization_id` and `site_id` through `is_org_member` / `has_org_role`.
- `owner`, `admin` and `editor` can manage property details and image metadata; `viewer` can read only what the coordinated product contract allows.
- A tenant member cannot insert or update a row whose site/property belongs to another organization.
- Draft and archived properties are never returned by an anonymous/public property query.
- Public reads require both `properties.status = 'published'` and `sites.status = 'published'`.
- The `property-images` bucket rejects videos and does not use user filenames as object paths.
- Storage object policies validate both UUID folders and the property-to-organization relationship; a database metadata row alone is not sufficient authorization.
- The public site must use the published-only query/snapshot path. If the bucket remains private, a server/Edge signed-URL path must check published status before issuing a URL.

## Intended upload sequence after the schema is available

1. Authenticate with the existing Supabase client and resolve the selected organization/site from membership, never from an arbitrary browser-supplied tenant slug.
2. Create a property draft through the canonical property table.
3. Convert each selected image with `convertPropertyImageToWebp`.
4. Check the returned SHA-256 against the database's authoritative deduplication key.
5. Upload the WebP to the UUID-scoped Storage path.
6. Insert the metadata row using `createPropertyImageMediaAssetInsert` or the equivalent `property_images` adapter.
7. If metadata insertion fails after Storage upload, remove the orphan object through a controlled cleanup path.
8. Publish the property only through the coordinated status/RLS contract; public rendering then filters to published properties and images.

No step above is claimed as live or production-proven by this groundwork.

## Explicitly not done

- no schema migration, table, bucket or Storage policy was added;
- no `parisnez` catalogue was copied into VOLYNX;
- no dashboard route or public Jhonatan Peterson page was invented;
- no credentials, Supabase project, production data, deploy, push or commit was touched.

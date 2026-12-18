import { describe, expect, it } from "vitest"
import {
  PROPERTYFLOW_PROPERTY_IMAGE_POLICY,
  buildPropertyImageStoragePath,
  createPropertyImageMediaAssetInsert,
  isUuid,
  validatePropertyImageFile
} from "@/lib/propertyflow-assets"

const organizationId = "11111111-1111-4111-8111-111111111111"
const siteId = "22222222-2222-4222-8222-222222222222"
const propertyId = "33333333-3333-4333-8333-333333333333"
const assetId = "44444444-4444-4444-8444-444444444444"
const contentHash = "a".repeat(64)

describe("PropertyFlow property image contract", () => {
  it("keeps the approved browser conversion policy explicit", () => {
    expect(PROPERTYFLOW_PROPERTY_IMAGE_POLICY).toMatchObject({
      bucket: "property-images",
      maxLongEdge: 2400,
      webpQuality: 0.8,
      outputMimeType: "image/webp",
      hashAlgorithm: "SHA-256",
      rejectVideo: true
    })
  })

  it("builds a UUID-scoped WebP path without a user filename", () => {
    expect(buildPropertyImageStoragePath({ organizationId, propertyId, assetId })).toBe(
      `${organizationId}/${propertyId}/${assetId}.webp`
    )
  })

  it("rejects videos and non-images before conversion", () => {
    expect(validatePropertyImageFile({ type: "video/mp4" })).toEqual({
      ok: false,
      error: "Video files are not accepted in the property image bucket."
    })
    expect(validatePropertyImageFile({ type: "application/pdf" }).ok).toBe(false)
    expect(validatePropertyImageFile({ type: "image/jpeg" })).toEqual({ ok: true })
  })

  it("fails closed for malformed storage identifiers", () => {
    expect(isUuid(organizationId)).toBe(true)
    expect(isUuid("../../other-tenant")).toBe(false)
    expect(() => buildPropertyImageStoragePath({ organizationId, propertyId, assetId: "unsafe" })).toThrow(
      "assetId must be a UUID."
    )
  })

  it("creates metadata only and preserves the tenant/property scope", () => {
    const row = createPropertyImageMediaAssetInsert({
      organizationId,
      siteId,
      propertyId,
      assetId,
      sourceMimeType: "image/jpeg",
      originalFilename: "front\u0000-view.jpg",
      converted: {
        blob: new Blob(["webp-bytes"], { type: "image/webp" }),
        contentHash,
        width: 2400,
        height: 1600
      },
      altText: "Front view",
      sortOrder: 2,
      createdBy: "55555555-5555-4555-8555-555555555555"
    })

    expect(row.bucket).toBe("property-images")
    expect(row.path).toBe(`${organizationId}/${propertyId}/${assetId}.webp`)
    expect(row.mime_type).toBe("image/webp")
    expect(row.url).toBeNull()
    expect(row.metadata).toMatchObject({
      property_id: propertyId,
      content_hash: contentHash,
      sort_order: 2,
      exif_stripped: true,
      conversion: "browser-webp"
    })
    expect(row.metadata.source_filename).toBe("front-view.jpg")
  })
})

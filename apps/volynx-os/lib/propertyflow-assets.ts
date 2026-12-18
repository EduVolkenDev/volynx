/**
 * Browser-side asset contract for the PropertyFlow property image flow.
 *
 * This module deliberately does not upload, create database rows, or select a
 * tenant. Those responsibilities belong to the existing organization/site
 * architecture and its RLS policies. The functions here make the client-side
 * representation safe and deterministic before an integration is added.
 */

export const PROPERTYFLOW_PROPERTY_IMAGE_POLICY = {
  bucket: "property-images",
  maxLongEdge: 2400,
  webpQuality: 0.8,
  outputMimeType: "image/webp",
  outputExtension: ".webp",
  hashAlgorithm: "SHA-256",
  rejectVideo: true,
  exifStrippedBy: "canvas-render",
  storagePath: "{organizationId}/{propertyId}/{assetId}.webp"
} as const

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type PropertyImageValidation =
  | { ok: true }
  | { ok: false; error: string }

export type ConvertedPropertyImage = {
  blob: Blob
  contentHash: string
  width: number
  height: number
  sourceMimeType: string
  originalFilename: string
}

export type PropertyImageMetadataInput = {
  organizationId: string
  siteId: string
  propertyId: string
  assetId: string
  sourceMimeType: string
  originalFilename: string
  converted: Pick<ConvertedPropertyImage, "blob" | "contentHash" | "width" | "height">
  altText?: string | null
  sortOrder?: number
  createdBy?: string | null
}

/** Shape of the metadata row accepted by the existing public.media_assets table. */
export type PropertyImageMediaAssetInsert = {
  organization_id: string
  site_id: string
  bucket: typeof PROPERTYFLOW_PROPERTY_IMAGE_POLICY.bucket
  path: string
  url: null
  filename: string
  mime_type: typeof PROPERTYFLOW_PROPERTY_IMAGE_POLICY.outputMimeType
  size_bytes: number
  alt_text: string | null
  title: null
  tags: string[]
  metadata: {
    asset_id: string
    property_id: string
    content_hash: string
    hash_algorithm: typeof PROPERTYFLOW_PROPERTY_IMAGE_POLICY.hashAlgorithm
    source_mime_type: string
    source_filename: string
    width: number
    height: number
    sort_order: number
    exif_stripped: true
    conversion: "browser-webp"
  }
  created_by: string | null
}

export function isUuid(value: string) {
  return UUID_PATTERN.test(value)
}

function requireUuid(value: string, field: string) {
  if (!isUuid(value)) {
    throw new Error(`${field} must be a UUID.`)
  }

  return value.toLowerCase()
}

/**
 * Generates a path without user-controlled filenames. The first two folders
 * are the tenant and property UUIDs, which keeps Storage policy evaluation
 * independent from display names or slugs.
 */
export function buildPropertyImageStoragePath(input: {
  organizationId: string
  propertyId: string
  assetId: string
}) {
  const organizationId = requireUuid(input.organizationId, "organizationId")
  const propertyId = requireUuid(input.propertyId, "propertyId")
  const assetId = requireUuid(input.assetId, "assetId")

  return `${organizationId}/${propertyId}/${assetId}${PROPERTYFLOW_PROPERTY_IMAGE_POLICY.outputExtension}`
}

export function validatePropertyImageFile(file: Pick<File, "type">): PropertyImageValidation {
  const mimeType = file.type.trim().toLowerCase()

  if (PROPERTYFLOW_PROPERTY_IMAGE_POLICY.rejectVideo && mimeType.startsWith("video/")) {
    return { ok: false, error: "Video files are not accepted in the property image bucket." }
  }

  if (!mimeType.startsWith("image/")) {
    return { ok: false, error: "Select an image file to upload." }
  }

  return { ok: true }
}

function cleanOriginalFilename(filename: string) {
  const basename = filename.split(/[\\/]/).pop() || "property-image"
  const clean = basename.replace(/[\u0000-\u001f\u007f]/g, "").trim()

  return (clean || "property-image").slice(0, 160)
}

export async function sha256Hex(input: Blob | ArrayBuffer) {
  const bytes = input instanceof Blob ? await input.arrayBuffer() : input
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes)

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("The browser could not encode this image as WebP."))
          return
        }

        resolve(blob)
      },
      PROPERTYFLOW_PROPERTY_IMAGE_POLICY.outputMimeType,
      PROPERTYFLOW_PROPERTY_IMAGE_POLICY.webpQuality
    )
  })
}

/**
 * Converts an image entirely in the browser. Drawing into a fresh canvas
 * writes a new WebP and therefore does not carry EXIF/GPS metadata forward.
 */
export async function convertPropertyImageToWebp(file: File): Promise<ConvertedPropertyImage> {
  const validation = validatePropertyImageFile(file)

  if (!validation.ok) {
    throw new Error(validation.error)
  }

  if (typeof globalThis.createImageBitmap !== "function" || typeof document === "undefined") {
    throw new Error("Browser image conversion is unavailable in this environment.")
  }

  const bitmap = await globalThis.createImageBitmap(file, { imageOrientation: "from-image" })

  try {
    const sourceLongEdge = Math.max(bitmap.width, bitmap.height)
    const scale = Math.min(1, PROPERTYFLOW_PROPERTY_IMAGE_POLICY.maxLongEdge / sourceLongEdge)
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement("canvas")
    const context = canvas.getContext("2d", { alpha: false })

    if (!context) {
      throw new Error("The browser could not prepare an image canvas.")
    }

    canvas.width = width
    canvas.height = height
    context.drawImage(bitmap, 0, 0, width, height)

    const blob = await canvasBlob(canvas)

    return {
      blob,
      contentHash: await sha256Hex(blob),
      width,
      height,
      sourceMimeType: file.type,
      originalFilename: cleanOriginalFilename(file.name)
    }
  } finally {
    bitmap.close()
  }
}

export function createPropertyImageMediaAssetInsert(
  input: PropertyImageMetadataInput
): PropertyImageMediaAssetInsert {
  const organizationId = requireUuid(input.organizationId, "organizationId")
  const siteId = requireUuid(input.siteId, "siteId")
  const propertyId = requireUuid(input.propertyId, "propertyId")
  const assetId = requireUuid(input.assetId, "assetId")
  const sourceValidation = validatePropertyImageFile({ type: input.sourceMimeType })

  if (!sourceValidation.ok) {
    throw new Error(sourceValidation.error)
  }

  if (!/^[a-f0-9]{64}$/i.test(input.converted.contentHash)) {
    throw new Error("contentHash must be a SHA-256 hex digest.")
  }

  return {
    organization_id: organizationId,
    site_id: siteId,
    bucket: PROPERTYFLOW_PROPERTY_IMAGE_POLICY.bucket,
    path: buildPropertyImageStoragePath({ organizationId, propertyId, assetId }),
    url: null,
    filename: `${assetId}${PROPERTYFLOW_PROPERTY_IMAGE_POLICY.outputExtension}`,
    mime_type: PROPERTYFLOW_PROPERTY_IMAGE_POLICY.outputMimeType,
    size_bytes: input.converted.blob.size,
    alt_text: input.altText?.trim() || null,
    title: null,
    tags: ["propertyflow", "property-image"],
    metadata: {
      asset_id: assetId,
      property_id: propertyId,
      content_hash: input.converted.contentHash.toLowerCase(),
      hash_algorithm: PROPERTYFLOW_PROPERTY_IMAGE_POLICY.hashAlgorithm,
      source_mime_type: input.sourceMimeType,
      source_filename: cleanOriginalFilename(input.originalFilename),
      width: input.converted.width,
      height: input.converted.height,
      sort_order: Math.max(0, Math.floor(input.sortOrder ?? 0)),
      exif_stripped: true,
      conversion: "browser-webp"
    },
    created_by: input.createdBy ?? null
  }
}

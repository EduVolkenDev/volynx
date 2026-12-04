import path from "node:path"

const workspaceRoot = path.resolve(process.cwd(), "../..")

/** @type {import('next').NextConfig} */
const nextConfig = {
  typedRoutes: false,
  // OpenNext sets the tracing root to match the layout it expects in the bundle.
  outputFileTracingRoot: process.env.NEXT_PRIVATE_OUTPUT_TRACE_ROOT ?? workspaceRoot,
  outputFileTracingIncludes: {
    "/api/downloads/propertyflow": ["./storage/propertyflow/*.zip"],
    "/api/downloads/propertyflow/entitlement": ["./storage/propertyflow/*.zip"]
  },
  images: {
    unoptimized: true
  }
}

export default nextConfig

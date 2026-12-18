import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("multi-tenant")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function MultiTenantPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "multi-tenant", searchParams })
}

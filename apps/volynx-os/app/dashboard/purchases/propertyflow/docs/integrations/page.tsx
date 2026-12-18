import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("integrations")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function IntegrationsPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "integrations", searchParams })
}

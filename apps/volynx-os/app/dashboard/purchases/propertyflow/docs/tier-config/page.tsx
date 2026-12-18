import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("tier-config")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function TierConfigPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "tier-config", searchParams })
}

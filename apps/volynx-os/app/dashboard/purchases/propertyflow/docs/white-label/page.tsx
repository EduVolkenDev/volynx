import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("white-label")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function WhiteLabelPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "white-label", searchParams })
}

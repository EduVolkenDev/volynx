import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("customization")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function CustomizationPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "customization", searchParams })
}

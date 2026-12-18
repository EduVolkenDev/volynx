import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("setup")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function SetupPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "setup", searchParams })
}

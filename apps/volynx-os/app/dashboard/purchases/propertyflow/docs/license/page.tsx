import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("license")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function LicensePage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "license", searchParams })
}

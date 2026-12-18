import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("admin")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function AdminPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "admin", searchParams })
}

import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("migration-toolkit")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function MigrationToolkitPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "migration-toolkit", searchParams })
}

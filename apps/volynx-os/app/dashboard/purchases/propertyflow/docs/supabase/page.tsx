import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("supabase")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function SupabasePage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "supabase", searchParams })
}

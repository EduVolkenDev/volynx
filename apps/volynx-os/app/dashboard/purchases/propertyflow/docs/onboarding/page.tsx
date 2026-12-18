import { metadataForPropertyFlowDoc, renderPropertyFlowDoc } from "../doc-page"

export const metadata = metadataForPropertyFlowDoc("onboarding")

type DocPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function OnboardingPage({ searchParams }: DocPageProps) {
  return renderPropertyFlowDoc({ slug: "onboarding", searchParams })
}

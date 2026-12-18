import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DataFreshness } from '../../components/console/DataFreshness'
import { ModuleCard } from '../../components/console/ModuleCard'

const aggregate = {
  status: 'unknown' as const,
  source: null,
  lastCheckedAt: null,
  stale: false
}

describe('Health provenance copy', () => {
  it('distinguishes missing aggregate coverage from missing component data', () => {
    const html = renderToStaticMarkup(createElement(ModuleCard, {
      title: 'Health',
      module: { state: 'ready', data: aggregate },
      missingSourceLabel: 'Product-wide coverage unverified'
    }))
    expect(html).toContain('Product-wide coverage unverified')
    expect(html).toContain('text-zinc-400')
    expect(html).not.toContain('No data source')
    expect(html).toContain('Unknown')
  })

  it('preserves the generic fallback for genuinely source-free modules', () => {
    const html = renderToStaticMarkup(createElement(DataFreshness, { observation: aggregate }))
    expect(html).toContain('No data source')
  })

  it('continues to display source and check time for a sourced component', () => {
    const html = renderToStaticMarkup(createElement(DataFreshness, {
      observation: { source: 'supabase-auth-health', lastCheckedAt: '2026-10-04T02:24:53Z', stale: false }
    }))
    expect(html).toContain('supabase-auth-health')
    expect(html).toContain('Last checked')
    expect(html).not.toContain('Product-wide coverage unverified')
  })
})

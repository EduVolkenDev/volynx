import { describe, expect, it, vi } from 'vitest'
import { collectCoreAuthHealth, CORE_AUTH_HEALTH_URL, STAGING_SUPABASE_URL } from './monitoring-collector'

const env = { STAGING_SUPABASE_SECRET_KEY: 'sb_secret_TEST_NOT_REAL', CORE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_TEST_NOT_REAL' }
const check = {
  id: '00000000-0000-4000-8000-000000000001',
  platform_organization_id: '35f12a5a-2d36-4db2-8586-373215aa47f0',
  product_id: '4fecfbc3-0ab4-40b7-9dfe-0429ac36618a',
  environment_id: '6e8cb1aa-e249-4324-91a5-4a0627f61cc2',
  provider: 'supabase', check_kind: 'auth_health', target: CORE_AUTH_HEALTH_URL,
  enabled: true, interval_seconds: 180
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })

function harness(options: { checks?: unknown; probe?: Response | Error; write?: Response } = {}) {
  const calls: Array<{ url: URL; init: RequestInit }> = []
  const fetcher = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(input.toString())
    calls.push({ url, init })
    if (url.pathname === '/rest/v1/cloud_monitoring_checks') return json(options.checks ?? [check])
    if (url.href === CORE_AUTH_HEALTH_URL) {
      if (options.probe instanceof Error) throw options.probe
      return options.probe ?? json({ name: 'GoTrue', version: 'test' })
    }
    if (url.pathname === '/rest/v1/cloud_monitoring_results') return options.write ?? new Response(null, { status: 201 })
    throw new Error('unexpected request')
  }) as unknown as typeof fetch
  const run = () => collectCoreAuthHealth(env, fetcher, () => new Date('2026-10-04T12:00:00Z'))
  return { run, calls }
}

describe('isolated Core Auth collector', () => {
  it('records only a sourced component observation from a valid GoTrue response', async () => {
    const { run, calls } = harness()
    expect(await run()).toBe('recorded')
    expect(calls).toHaveLength(3)
    expect(calls[0].url.origin).toBe(STAGING_SUPABASE_URL)
    expect(calls[0].url.searchParams.get('limit')).toBe('2')
    expect(calls.every(call => call.init.redirect === 'manual')).toBe(true)
    expect(calls[1].url.href).toBe(CORE_AUTH_HEALTH_URL)
    expect(calls[1].init.headers).toMatchObject({ apikey: env.CORE_SUPABASE_PUBLISHABLE_KEY })
    const record = JSON.parse(String(calls[2].init.body))
    expect(record).toMatchObject({ check_id: check.id, status: 'operational', source: 'supabase-auth-health',
      checked_at: '2026-10-04T12:00:00.000Z', result: {}, failure_code: null })
    expect(record.latency_ms).toBeGreaterThanOrEqual(0)
    expect(JSON.stringify(record)).not.toMatch(/sb_secret_|sb_publishable_|GoTrue|version/)
  })

  it('does not probe or write when no enabled check is configured', async () => {
    for (const checks of [[], [{ ...check, enabled: false }]]) {
      const { run, calls } = harness({ checks })
      expect(await run()).toBe('not_configured')
      expect(calls).toHaveLength(1)
    }
  })

  it('rejects duplicate, cross-tenant, wrong-target and wrong-frequency checks before probing', async () => {
    for (const checks of [[check, check], [{ ...check, product_id: 'different' }],
      [{ ...check, target: 'https://evil.example/collect' }], [{ ...check, interval_seconds: 60 }]]) {
      const { run, calls } = harness({ checks })
      await expect(run()).rejects.toThrow(/monitoring_check_(ambiguous|mismatch)/)
      expect(calls).toHaveLength(1)
    }
  })

  it('treats a server error as degraded, but credentials, malformed body and network failure as unknown', async () => {
    const cases: Array<[Response | Error, string, string]> = [
      [json({}, 503), 'degraded', 'auth_health_server_error'],
      [json({}, 401), 'unknown', 'auth_health_unverified'],
      [new Response(null, { status: 302, headers: { Location: 'https://evil.example' } }), 'unknown', 'auth_health_unverified'],
      [json({ name: 'Other' }), 'unknown', 'unexpected_health_response'],
      [new Error('private provider detail'), 'unknown', 'auth_health_probe_failed']
    ]
    for (const [probe, status, failureCode] of cases) {
      const { run, calls } = harness({ probe })
      expect(await run()).toBe('recorded')
      const record = JSON.parse(String(calls[2].init.body))
      expect(record).toMatchObject({ status, failure_code: failureCode })
      expect(JSON.stringify(record)).not.toContain('private provider detail')
    }
  })

  it('fails closed on missing keys or database write failure', async () => {
    const { run, calls } = harness({ write: json({ message: 'private database detail' }, 403) })
    await expect(run()).rejects.toThrow('monitoring_result_write_failed')
    expect(calls).toHaveLength(3)
    await expect(collectCoreAuthHealth({}, vi.fn() as unknown as typeof fetch, () => new Date('2026-10-04T12:00:00Z'))).rejects.toThrow('monitoring_credentials_missing')
  })

  it('stops writing after the staging expiry', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch
    expect(await collectCoreAuthHealth({}, fetcher, () => new Date('2026-10-11T00:00:00Z'))).toBe('expired')
    expect(fetcher).not.toHaveBeenCalled()
  })
})

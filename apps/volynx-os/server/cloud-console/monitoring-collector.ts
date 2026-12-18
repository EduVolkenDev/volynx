/** Narrow tenant-zero probe. It never reads arbitrary targets or stores provider responses. */
export const CORE_AUTH_HEALTH_URL = 'https://zdmpzrderifgqmqivjoy.supabase.co/auth/v1/health'
export const STAGING_SUPABASE_URL = 'https://xdkbxquwttnhweannsil.supabase.co'
const source = 'supabase-auth-health'
const intervalSeconds = 180
// Staging proof has a hard stop: no indefinite result/audit growth on a free project.
const expiresAt = Date.parse('2026-10-11T00:00:00Z')
const scope = {
  platform_organization_id: '35f12a5a-2d36-4db2-8586-373215aa47f0',
  product_id: '4fecfbc3-0ab4-40b7-9dfe-0429ac36618a',
  environment_id: '6e8cb1aa-e249-4324-91a5-4a0627f61cc2'
} as const

export type MonitoringEnv = {
  STAGING_SUPABASE_SECRET_KEY?: string
  CORE_SUPABASE_PUBLISHABLE_KEY?: string
}

type Check = typeof scope & {
  id: string
  provider: string
  check_kind: string
  target: string | null
  enabled: boolean
  interval_seconds: number | null
}

export type CollectionResult = 'recorded' | 'not_configured' | 'expired'

/** Secret bindings are Worker-only. No credential, response body, or target is logged. */
export async function collectCoreAuthHealth(
  env: MonitoringEnv,
  fetcher: typeof fetch = fetch,
  clock: () => Date = () => new Date()
): Promise<CollectionResult> {
  if (clock().getTime() >= expiresAt) return 'expired'
  const stagingKey = env.STAGING_SUPABASE_SECRET_KEY
  const coreKey = env.CORE_SUPABASE_PUBLISHABLE_KEY
  if (!stagingKey || !coreKey || !stagingKey.startsWith('sb_secret_') || !coreKey.startsWith('sb_publishable_')) {
    throw new Error('monitoring_credentials_missing')
  }

  const checksUrl = new URL('/rest/v1/cloud_monitoring_checks', STAGING_SUPABASE_URL)
  checksUrl.searchParams.set('select', 'id,platform_organization_id,product_id,environment_id,provider,check_kind,target,enabled,interval_seconds')
  for (const [key, value] of Object.entries(scope)) checksUrl.searchParams.set(key, `eq.${value}`)
  checksUrl.searchParams.set('provider', 'eq.supabase')
  checksUrl.searchParams.set('check_kind', 'eq.auth_health')
  checksUrl.searchParams.set('limit', '2')
  const checksResponse = await fetcher(checksUrl, {
    headers: { apikey: stagingKey, Accept: 'application/json' },
    // Cloudflare Workers do not support redirect: 'error'; manual never follows a Location.
    redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(8000)
  })
  if (!checksResponse.ok) throw new Error('monitoring_check_read_failed')
  const checks: unknown = await checksResponse.json()
  if (!Array.isArray(checks) || checks.length > 1) throw new Error('monitoring_check_ambiguous')
  if (checks.length === 0 || checks[0]?.enabled === false) return 'not_configured'
  const check = checks[0] as Check
  if (check.platform_organization_id !== scope.platform_organization_id ||
      check.product_id !== scope.product_id || check.environment_id !== scope.environment_id ||
      check.provider !== 'supabase' || check.check_kind !== 'auth_health' ||
      check.target !== CORE_AUTH_HEALTH_URL || check.interval_seconds !== intervalSeconds ||
      check.enabled !== true || !/^[0-9a-f-]{36}$/i.test(check.id)) {
    throw new Error('monitoring_check_mismatch')
  }

  const started = Date.now()
  let status: 'operational' | 'degraded' | 'unknown' = 'unknown'
  let failureCode: string | null = null
  try {
    const response = await fetcher(CORE_AUTH_HEALTH_URL, {
      headers: { apikey: coreKey, Accept: 'application/json' },
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(8000)
    })
    if (response.status === 200) {
      const body: unknown = await response.json()
      if (body && typeof body === 'object' && !Array.isArray(body) &&
          (body as { name?: unknown }).name === 'GoTrue') status = 'operational'
      else failureCode = 'unexpected_health_response'
    } else if (response.status >= 500 && response.status <= 599) {
      status = 'degraded'
      failureCode = 'auth_health_server_error'
    } else {
      failureCode = 'auth_health_unverified'
    }
  } catch {
    failureCode = 'auth_health_probe_failed'
  }
  const checkedAt = clock().toISOString()
  const latencyMs = Math.max(0, Date.now() - started)
  const writeResponse = await fetcher(new URL('/rest/v1/cloud_monitoring_results', STAGING_SUPABASE_URL), {
    method: 'POST',
    headers: { apikey: stagingKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ ...scope, check_id: check.id, status, source,
      checked_at: checkedAt, latency_ms: latencyMs, failure_code: failureCode, result: {} }),
    redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(8000)
  })
  if (!writeResponse.ok) throw new Error('monitoring_result_write_failed')
  return 'recorded'
}

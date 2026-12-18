import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

// Deliberately pinned to the isolated Console staging project. Never run this
// against Volynx Core; it registers identity only, not provider observations.
const projectRef = 'xdkbxquwttnhweannsil'
const email = 'eduardo@eduardovolken.com'
const credentialsPath = fileURLToPath(new URL('../.env.console-staging.local', import.meta.url))
if (existsSync(credentialsPath)) process.loadEnvFile(credentialsPath)
const secretKey = process.env.VOLYNX_CONSOLE_STAGING_SECRET_KEY
assert.ok(secretKey?.startsWith('sb_secret_'), 'Isolated staging secret key required')
const admin = createClient(`https://${projectRef}.supabase.co`, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function checked(query, label) {
  const { data, error } = await query
  if (error) throw new Error(`${label}: ${error.code ?? 'request_failed'} ${error.message}`)
  return data
}

async function ensure(table, filters, expected, insert) {
  let query = admin.from(table).select('*')
  for (const [column, value] of Object.entries(filters)) query = query.eq(column, value)
  const current = await checked(query.maybeSingle(), `Read ${table}`)
  if (current) {
    for (const [column, value] of Object.entries(expected)) {
      assert.equal(current[column], value, `Unexpected ${table}.${column}; refusing to overwrite`)
    }
    return current
  }
  return checked(admin.from(table).insert({ id: randomUUID(), ...insert }).select('*').single(), `Insert ${table}`)
}

const { data: users, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 100 })
if (usersError) throw usersError
const matches = users.users.filter(user => user.email?.toLowerCase() === email)
assert.equal(matches.length, 1, 'Expected exactly one invited staging Auth user')
const userId = matches[0].id

const org = await ensure('organizations', { slug: 'volynx' },
  { name: 'VOLYNX', owner_id: userId }, { name: 'VOLYNX', slug: 'volynx', owner_id: userId })
await ensure('cloud_console_members', { platform_organization_id: org.id, user_id: userId },
  { role: 'volynx_admin' }, { platform_organization_id: org.id, user_id: userId, role: 'volynx_admin' })
const client = await ensure('cloud_clients', { platform_organization_id: org.id, slug: 'volynx' },
  { name: 'VOLYNX' }, { platform_organization_id: org.id, name: 'VOLYNX', slug: 'volynx' })
await ensure('cloud_client_members', { client_id: client.id, user_id: userId },
  { role: 'client_admin' }, { client_id: client.id, user_id: userId, role: 'client_admin' })
const product = await ensure('cloud_products', { volynx_id: 'VOLYNX-CORE-001' },
  { platform_organization_id: org.id, client_id: client.id, name: 'VOLYNX Core' },
  { platform_organization_id: org.id, client_id: client.id, volynx_id: 'VOLYNX-CORE-001', name: 'VOLYNX Core', slug: 'volynx-core' })
const environment = await ensure('cloud_environments', { product_id: product.id, environment_key: 'production' },
  { platform_organization_id: org.id, name: 'Production', kind: 'production' },
  { platform_organization_id: org.id, product_id: product.id, environment_key: 'production', name: 'Production', kind: 'production', status: 'unknown' })

console.log(JSON.stringify({ projectRef, email, userId, organizationId: org.id,
  clientId: client.id, productId: product.id, environmentId: environment.id,
  environmentStatus: environment.status }))

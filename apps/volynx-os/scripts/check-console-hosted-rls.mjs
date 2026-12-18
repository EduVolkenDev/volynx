import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

// Intentionally pinned to the disposable Console project. Never accept a URL or
// project ref from the caller; this script must not run against Volynx Core.
const projectRef = 'xdkbxquwttnhweannsil'
const url = `https://${projectRef}.supabase.co`
const localCredentials = fileURLToPath(new URL('../.env.console-staging.local', import.meta.url))
if (existsSync(localCredentials)) process.loadEnvFile(localCredentials)
const secretKey = process.env.VOLYNX_CONSOLE_STAGING_SECRET_KEY
const publishableKey = process.env.VOLYNX_CONSOLE_STAGING_PUBLISHABLE_KEY
assert.ok(secretKey?.startsWith('sb_secret_'), 'Staging secret key required')
assert.ok(publishableKey?.startsWith('sb_publishable_'), 'Staging publishable key required')
assert.equal(process.env.VOLYNX_CONSOLE_STAGING_CLEANUP_ACK, 'audit-org-manual',
  'Explicit audit/org cleanup acknowledgement required')

const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(url, secretKey, options)
const publicClient = createClient(url, publishableKey, options)
const marker = randomUUID().replaceAll('-', '').slice(0, 12)
const password = `${randomUUID()}Aa!9`
const users = [
  { key: 'A', org: 'A', role: 'client_admin' },
  { key: 'B', org: 'A', role: 'client_viewer' },
  { key: 'C', org: 'B', role: 'client_viewer' },
]
const organizations = []
const inserted = []

async function insert(table, row) {
  const { error } = await admin.from(table).insert(row)
  if (error) throw new Error(`${table} insert: ${error.code} ${error.message}`)
  inserted.push({ table, id: row.id })
}

async function queryAs(user, table, columns = 'id') {
  const client = createClient(url, publishableKey, {
    ...options,
    global: { headers: { Authorization: `Bearer ${user.token}` } },
  })
  return client.from(table).select(columns)
}

async function checkEmpty(table) {
  const { count, error } = await admin.from(table).select('id', { head: true, count: 'exact' })
  assert.ifError(error)
  assert.equal(count, 0, `Refusing to mix fixtures with existing ${table} rows`)
}

let success = false
try {
  for (const table of ['organizations', 'cloud_clients', 'cloud_products', 'cloud_audit_events']) {
    await checkEmpty(table)
  }
  const anonymous = await publicClient.from('cloud_clients').select('id')
  assert.equal(anonymous.data, null)
  assert.ok(anonymous.error, 'Anonymous client read should fail')

  for (const user of users) {
    user.email = `console-e2e-${marker}-${user.key.toLowerCase()}@example.test`
    const { data, error } = await admin.auth.admin.createUser({
      email: user.email, password, email_confirm: true,
    })
    assert.ifError(error)
    user.userId = data.user.id
  }
  for (const name of ['A', 'B']) {
    const id = randomUUID()
    organizations.push(id)
    for (const user of users.filter(item => item.org === name)) user.orgId = id
    await insert('organizations', { id, name: `Console E2E ${marker} ${name}`, slug: `console-e2e-${marker}-${name.toLowerCase()}` })
  }
  for (const user of users) {
    user.clientId = randomUUID()
    user.productId = randomUUID()
    user.environmentId = randomUUID()
    await insert('cloud_clients', { id: user.clientId, platform_organization_id: user.orgId, name: `E2E Client ${user.key}`, slug: `console-e2e-${marker}-${user.key.toLowerCase()}` })
    await insert('cloud_client_members', { id: randomUUID(), client_id: user.clientId, user_id: user.userId, role: user.role })
    await insert('cloud_products', { id: user.productId, platform_organization_id: user.orgId, client_id: user.clientId, volynx_id: `VLX-E2E${marker.toUpperCase()}${user.key}-001`, name: `E2E Product ${user.key}`, slug: `e2e-${user.key.toLowerCase()}` })
    await insert('cloud_environments', { id: user.environmentId, platform_organization_id: user.orgId, product_id: user.productId, environment_key: 'production', name: 'Production' })
    const { data, error } = await publicClient.auth.signInWithPassword({ email: user.email, password })
    assert.ifError(error)
    assert.ok(data.session?.access_token, `Missing session for ${user.key}`)
    user.token = data.session.access_token
  }
  console.log('PASS: 3 hosted Auth sessions, 3 clients, 2 organizations')

  for (const viewer of users) {
    for (const [table, expected] of [
      ['cloud_clients', viewer.clientId],
      ['cloud_products', viewer.productId],
      ['cloud_environments', viewer.environmentId],
    ]) {
      const { data, error } = await queryAs(viewer, table)
      assert.ifError(error)
      assert.deepEqual(data.map(row => row.id), [expected], `${viewer.key}: ${table} leaked rows`)
    }
    const privateColumn = await queryAs(viewer, 'cloud_deployments', 'commit_sha')
    assert.equal(privateColumn.data, null)
    assert.equal(privateColumn.error?.code, '42501')
    console.log(`PASS: ${viewer.key} sees own client/product/environment only; private column denied`)
  }

  const invalidEvidence = await admin.from('cloud_resources').insert({
    platform_organization_id: users[0].orgId, product_id: users[0].productId,
    environment_id: users[0].environmentId, provider: 'e2e', resource_kind: 'database',
    name: 'Unevidenced resource', status: 'operational',
  })
  assert.equal(invalidEvidence.error?.code, '23514')
  await insert('cloud_resources', {
    id: randomUUID(), platform_organization_id: users[0].orgId,
    product_id: users[0].productId, environment_id: users[0].environmentId,
    provider: 'e2e', resource_kind: 'database', name: 'E2E evidence',
    status: 'operational', source: 'hosted-e2e-test', checked_at: new Date().toISOString(),
  })
  for (const viewer of users) {
    const { data, error } = await queryAs(viewer, 'cloud_resources')
    assert.ifError(error)
    assert.equal(data.length, viewer.key === 'A' ? 1 : 0, `${viewer.key}: resource leak`)
  }
  console.log('PASS: positive status requires evidence; resource visible only to owner')
  success = true
} catch (error) {
  console.error(`FAIL: ${error.message}`)
  process.exitCode = 1
} finally {
  let cleanupFailed = false
  const order = ['cloud_resources', 'cloud_environments', 'cloud_products', 'cloud_client_members', 'cloud_clients']
  for (const table of order) {
    for (const row of inserted.filter(item => item.table === table).reverse()) {
      const { error } = await admin.from(table).delete().eq('id', row.id)
      if (error) { cleanupFailed = true; console.error(`CLEANUP ERROR ${table} ${row.id}: ${error.code} ${error.message}`) }
    }
  }
  for (const user of users.filter(item => item.userId)) {
    if (user.token) {
      const { error } = await admin.auth.admin.signOut(user.token, 'global')
      if (error) { cleanupFailed = true; console.error(`CLEANUP ERROR session ${user.userId}: ${error.message}`) }
    }
    const { error } = await admin.auth.admin.deleteUser(user.userId)
    if (error) { cleanupFailed = true; console.error(`CLEANUP ERROR auth user ${user.userId}: ${error.message}`) }
  }
  if (cleanupFailed) process.exitCode = 1
  // The append-only audit table references the organizations. These IDs must
  // be passed to the separately reviewed, transaction-scoped SQL cleanup.
  console.log(`STAGING_AUDIT_ORG_IDS=${organizations.join(',')}`)
  console.log(`STAGING_MARKER=${marker}`)
  console.log(`RESULT: ${success ? 'tests passed' : 'tests failed'}; ${cleanupFailed ? 'row/user cleanup incomplete' : 'rows/users cleaned'}; audit/org cleanup still required`)
}

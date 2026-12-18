import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

// Manual two-phase hosted Worker test. Only the isolated staging project and
// existing VOLYNX staging organization are allowed. No production fallback.
const projectRef = 'xdkbxquwttnhweannsil'
const organizationId = '35f12a5a-2d36-4db2-8586-373215aa47f0'
const marker = 'hosted-worker-20261004'
const mode = process.argv[2]
assert.ok(mode === 'prepare' || mode === 'cleanup', 'Use prepare or cleanup')
const envPath = fileURLToPath(new URL('../.env.console-staging.local', import.meta.url))
if (existsSync(envPath)) process.loadEnvFile(envPath)
const secretKey = process.env.VOLYNX_CONSOLE_STAGING_SECRET_KEY
assert.ok(secretKey?.startsWith('sb_secret_'), 'Isolated staging secret key required')
const admin = createClient(`https://${projectRef}.supabase.co`, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const fixtures = ['A', 'B'].map(key => ({
  key,
  email: `console-${marker}-${key.toLowerCase()}@example.test`,
  slug: `console-${marker}-${key.toLowerCase()}`,
  productId: `VLX-HOSTEDWORKER20261004${key}-001`,
}))

async function checked(query, label) {
  const { data, error } = await query
  if (error) throw new Error(`${label}: ${error.code ?? 'request_failed'} ${error.message}`)
  return data
}

async function userFor(email) {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 })
    if (error) throw error
    const matches = data.users.filter(user => user.email?.toLowerCase() === email)
    assert.ok(matches.length <= 1, `Duplicate Auth users for ${email}`)
    if (matches.length) return matches[0]
    if (data.users.length < 100) return null
  }
  throw new Error('Too many Auth users to verify fixture identity')
}

async function fixtureClient(fixture) {
  const rows = await checked(admin.from('cloud_clients')
    .select('id,platform_organization_id,name,slug')
    .eq('platform_organization_id', organizationId).eq('slug', fixture.slug), 'Read fixture client')
  assert.ok(rows.length <= 1, `Duplicate fixture client ${fixture.slug}`)
  if (!rows.length) return null
  assert.equal(rows[0].name, `Hosted Worker Test ${fixture.key}`)
  return rows[0]
}

async function cleanup() {
  for (const fixture of fixtures) {
    const client = await fixtureClient(fixture)
    const user = await userFor(fixture.email)
    if (client) {
      const products = await checked(admin.from('cloud_products')
        .select('id,platform_organization_id,client_id,volynx_id')
        .eq('client_id', client.id), 'Read fixture products')
      assert.ok(products.length <= 1, 'Unexpected extra fixture product')
      for (const product of products) {
        assert.equal(product.platform_organization_id, organizationId)
        assert.equal(product.volynx_id, fixture.productId)
        const environments = await checked(admin.from('cloud_environments')
          .select('id,platform_organization_id,product_id,environment_key')
          .eq('product_id', product.id), 'Read fixture environments')
        assert.ok(environments.length <= 1, 'Unexpected extra fixture environment')
        for (const environment of environments) {
          assert.equal(environment.platform_organization_id, organizationId)
          assert.equal(environment.environment_key, 'production')
          await checked(admin.from('cloud_environments').delete().eq('id', environment.id), 'Delete fixture environment')
        }
        await checked(admin.from('cloud_products').delete().eq('id', product.id), 'Delete fixture product')
      }
      const memberships = await checked(admin.from('cloud_client_members')
        .select('id,client_id,user_id,role').eq('client_id', client.id), 'Read fixture memberships')
      assert.ok(memberships.length <= 1, 'Unexpected extra fixture membership')
      for (const membership of memberships) {
        assert.equal(membership.user_id, user?.id)
        assert.equal(membership.role, 'client_viewer')
        await checked(admin.from('cloud_client_members').delete().eq('id', membership.id), 'Delete fixture membership')
      }
      await checked(admin.from('cloud_clients').delete().eq('id', client.id), 'Delete fixture client')
    }
    if (user) {
      assert.equal(user.email?.toLowerCase(), fixture.email)
      const { error } = await admin.auth.admin.deleteUser(user.id)
      if (error) throw error
    }
    assert.equal(await fixtureClient(fixture), null)
    assert.equal(await userFor(fixture.email), null)
  }
  console.log('PASS: temporary clients, products, environments, memberships and Auth users absent')
  console.log('NOTE: append-only staging audit events remain as intended')
}

if (mode === 'cleanup') {
  await cleanup()
} else {
  assert.equal(process.env.VOLYNX_CONSOLE_HOSTED_WORKER_SHOW_PASSWORD, '1',
    'Prepare prints an ephemeral test password; explicit opt-in required')
  const organization = await checked(admin.from('organizations')
    .select('id,slug,name').eq('id', organizationId).single(), 'Read staging organization')
  assert.deepEqual(organization, { id: organizationId, slug: 'volynx', name: 'VOLYNX' })
  for (const fixture of fixtures) {
    assert.equal(await fixtureClient(fixture), null, 'Fixture client already exists; run cleanup first')
    assert.equal(await userFor(fixture.email), null, 'Fixture user already exists; run cleanup first')
  }
  const password = `${randomUUID()}Aa!9`
  try {
    for (const fixture of fixtures) {
      const { data, error } = await admin.auth.admin.createUser({
        email: fixture.email, password, email_confirm: true,
      })
      if (error) throw error
      const clientId = randomUUID()
      const productId = randomUUID()
      const environmentId = randomUUID()
      await checked(admin.from('cloud_clients').insert({
        id: clientId, platform_organization_id: organizationId,
        slug: fixture.slug, name: `Hosted Worker Test ${fixture.key}`,
      }), 'Insert fixture client')
      await checked(admin.from('cloud_client_members').insert({
        id: randomUUID(), client_id: clientId, user_id: data.user.id, role: 'client_viewer',
      }), 'Insert fixture membership')
      await checked(admin.from('cloud_products').insert({
        id: productId, platform_organization_id: organizationId, client_id: clientId,
        volynx_id: fixture.productId, name: `Hosted Worker Test ${fixture.key}`, slug: fixture.slug,
      }), 'Insert fixture product')
      await checked(admin.from('cloud_environments').insert({
        id: environmentId, platform_organization_id: organizationId,
        product_id: productId, environment_key: 'production', name: 'Production', status: 'unknown',
      }), 'Insert fixture environment')
      fixture.clientId = clientId
      fixture.productUuid = productId
      fixture.environmentId = environmentId
    }
  } catch (failure) {
    try { await cleanup() } catch (cleanupFailure) {
      throw new AggregateError([failure, cleanupFailure], 'Fixture setup and cleanup both failed')
    }
    throw failure
  }
  console.log(JSON.stringify({ projectRef, marker, password,
    fixtures: fixtures.map(({ key, email, clientId, productUuid, environmentId }) =>
      ({ key, email, clientId, productUuid, environmentId })) }))
  console.log('Run cleanup immediately after the hosted browser check; do not use these accounts elsewhere')
}

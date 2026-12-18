import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = fileURLToPath(new URL('../', import.meta.url))
const projectRef = 'zdmpzrderifgqmqivjoy'
const endpoint = `https://${projectRef}.supabase.co`
const marker = randomUUID().replaceAll('-', '').slice(0, 12)
const created = []

if (process.env.CLOUD_CONSOLE_HOSTED_E2E !== projectRef ||
    readFileSync(`${root}supabase/.temp/project-ref`, 'utf8').trim() !== projectRef) {
  throw new Error('Hosted Console probe requires the exact linked VolynxCore project and explicit opt-in')
}

function cli(args, timeout = 60000) {
  const result = spawnSync('supabase', args, { cwd: root, encoding: 'utf8', timeout, maxBuffer: 4 * 1024 * 1024 })
  if (result.error || result.status !== 0) throw new Error(`Supabase CLI failed: ${result.error?.message ?? result.stderr?.slice(0, 500)}`)
  return JSON.parse(result.stdout)
}

function query(sql) {
  return cli(['db', 'query', '--linked', '--workdir', root, '--agent=no', '--output', 'json', sql])
}

function check(result, label) {
  if (result.error) throw new Error(`${label}: ${result.error.code ?? result.error.message}`)
  return result.data
}

const keys = cli(['projects', 'api-keys', '--project-ref', projectRef, '--output', 'json'])
const anonKey = keys.find(key => key.name === 'anon' && key.type === 'legacy')?.api_key
const serviceKey = keys.find(key => key.name === 'service_role' && key.type === 'legacy')?.api_key
assert.ok(anonKey && serviceKey, 'Expected existing anon and server-only service keys')
const admin = createClient(endpoint, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

const fixture = {
  clients: [randomUUID(), randomUUID(), randomUUID()],
  products: [randomUUID(), randomUUID(), randomUUID()],
  environments: [randomUUID(), randomUUID(), randomUUID()]
}

async function cleanup() {
  if (created.length === 0) return
  const errors = []
  for (const user of [...created].reverse()) {
    const deleted = await admin.auth.admin.deleteUser(user.id)
    if (deleted.error) errors.push(`auth user ${user.id}: ${deleted.error.message}`)
  }
  for (const user of [...created].reverse()) {
    try {
      const profile = check(await admin.from('profiles').select('id,email,org_id').eq('id', user.id).maybeSingle(), 'read test profile')
      if (profile) {
        assert.equal(profile.email, user.email, 'Refusing to remove an unexpected profile')
        if (!user.orgId) user.orgId = profile.org_id
        assert.equal(profile.org_id, user.orgId, 'Refusing to remove an unexpected profile organization')
        check(await admin.from('profiles').delete().eq('id', user.id), 'remove test profile')
      }
      if (user.orgId) {
        const org = check(await admin.from('organizations').select('id,name').eq('id', user.orgId).maybeSingle(), 'read test organization')
        if (org) {
          assert.equal(org.name, user.email, 'Refusing to remove an unexpected organization')
          check(await admin.from('organizations').delete().eq('id', user.orgId), 'remove test organization')
        }
      }
    } catch (error) {
      errors.push(`${user.id}: ${error.message}`)
    }
  }
  if (errors.length) throw new Error(`Cleanup incomplete for marker ${marker}: ${errors.join('; ')}`)
  const ids = created.map(user => `'${user.id}'`).join(',')
  const orgIds = created.filter(user => user.orgId).map(user => `'${user.orgId}'`).join(',') || 'NULL'
  const remaining = query(`SELECT (SELECT count(*) FROM auth.users WHERE id IN (${ids})) AS auth_users, (SELECT count(*) FROM public.profiles WHERE id IN (${ids})) AS profiles, (SELECT count(*) FROM public.organizations WHERE id IN (${orgIds})) AS organizations, (SELECT count(*) FROM public.cloud_audit_events WHERE platform_organization_id IN (${orgIds})) AS cloud_audit`)
  assert.deepEqual(remaining, [{ auth_users: 0, profiles: 0, organizations: 0, cloud_audit: 0 }], `Cleanup verification failed for marker ${marker}`)
}

function scopedFixtureSql() {
  const [a, b, c] = created
  const [clientA, clientB, clientC] = fixture.clients
  const [productA, productB, productC] = fixture.products
  const [envA, envB, envC] = fixture.environments
  const tag = marker.toUpperCase()
  return `
BEGIN;
INSERT INTO public.cloud_clients(id,platform_organization_id,name,slug) VALUES
  ('${clientA}','${a.orgId}','Probe A','probe-${marker}-a'),
  ('${clientB}','${a.orgId}','Probe B','probe-${marker}-b'),
  ('${clientC}','${c.orgId}','Probe C','probe-${marker}-c');
INSERT INTO public.cloud_client_members(client_id,user_id,role) VALUES
  ('${clientA}','${a.id}','client_viewer'),
  ('${clientB}','${b.id}','client_viewer'),
  ('${clientC}','${c.id}','client_viewer');
INSERT INTO public.cloud_products(id,platform_organization_id,client_id,volynx_id,name,slug) VALUES
  ('${productA}','${a.orgId}','${clientA}','VLX-${tag}A-001','Probe A','probe-${marker}-a'),
  ('${productB}','${a.orgId}','${clientB}','VLX-${tag}B-001','Probe B','probe-${marker}-b'),
  ('${productC}','${c.orgId}','${clientC}','VLX-${tag}C-001','Probe C','probe-${marker}-c');
INSERT INTO public.cloud_environments(id,platform_organization_id,product_id,environment_key,name) VALUES
  ('${envA}','${a.orgId}','${productA}','production','Production'),
  ('${envB}','${a.orgId}','${productB}','production','Production'),
  ('${envC}','${c.orgId}','${productC}','production','Production');
SET LOCAL ROLE authenticated;
DO $probe$
BEGIN
  PERFORM set_config('request.jwt.claim.sub','${a.id}',true);
  IF (SELECT count(id) FROM public.cloud_products) <> 1 OR NOT EXISTS (SELECT 1 FROM public.cloud_products WHERE id='${productA}') THEN
    RAISE EXCEPTION 'client A product isolation failed';
  END IF;
  IF (SELECT count(id) FROM public.cloud_clients) <> 1 OR (SELECT count(id) FROM public.cloud_environments) <> 1 THEN
    RAISE EXCEPTION 'client A catalog isolation failed';
  END IF;
  PERFORM set_config('request.jwt.claim.sub','${b.id}',true);
  IF (SELECT count(id) FROM public.cloud_products) <> 1 OR NOT EXISTS (SELECT 1 FROM public.cloud_products WHERE id='${productB}') THEN
    RAISE EXCEPTION 'client B same-organization isolation failed';
  END IF;
  PERFORM set_config('request.jwt.claim.sub','${c.id}',true);
  IF (SELECT count(id) FROM public.cloud_products) <> 1 OR NOT EXISTS (SELECT 1 FROM public.cloud_products WHERE id='${productC}') THEN
    RAISE EXCEPTION 'client C cross-organization isolation failed';
  END IF;
END;
$probe$;
SELECT 1 AS hosted_rls_passed;
ROLLBACK;`
}

console.log(`Hosted Console probe marker: ${marker}`)
let failure
try {
  for (const label of ['a', 'b', 'c']) {
    const email = `cloud-console-probe-${marker}-${label}@example.test`
    const password = `${randomBytes(24).toString('base64url')}aA1!`
    const response = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (response.error || !response.data.user) throw response.error ?? new Error('Could not create test user')
    const user = { id: response.data.user.id, email, orgId: null, password, token: null }
    created.push(user)
    const profile = check(await admin.from('profiles').select('org_id,email').eq('id', user.id).single(), 'read new profile')
    assert.equal(profile.email, email)
    user.orgId = profile.org_id
    const org = check(await admin.from('organizations').select('name').eq('id', user.orgId).single(), 'read new organization')
    assert.equal(org.name, email)
    const auth = createClient(endpoint, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const signedIn = await auth.auth.signInWithPassword({ email, password })
    if (signedIn.error || !signedIn.data.session) throw signedIn.error ?? new Error('Password login failed')
    assert.equal(signedIn.data.user.id, user.id)
    user.token = signedIn.data.session.access_token
    const client = createClient(endpoint, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${user.token}` } }
    })
    assert.deepEqual(check(await client.from('cloud_products').select('id'), 'empty tenant read'), [])
    const privateColumn = await client.from('cloud_deployments').select('commit_sha')
    assert.equal(privateColumn.data, null)
    assert.equal(privateColumn.error?.code, '42501')
  }
  const fixtureResult = query(scopedFixtureSql())
  assert.deepEqual(fixtureResult, [{ hosted_rls_passed: 1 }])
  const persisted = check(await admin.from('cloud_clients').select('id').in('id', fixture.clients), 'check rollback')
  assert.deepEqual(persisted, [], 'Rolled-back tenant fixtures must not persist')
  console.log('Hosted password login, direct Data API grants, and transactional tenant RLS: passed')
  if (process.env.CLOUD_CONSOLE_BROWSER_HOLD === '1') {
    console.log(`Temporary browser login: ${created[0].email} / ${created[0].password}`)
    console.log('Press Enter to remove the test users, or wait three minutes for automatic cleanup.')
    await new Promise(resolve => {
      const onInput = () => { clearTimeout(timer); resolve() }
      const timer = setTimeout(() => { process.stdin.off('data', onInput); resolve() }, 180000)
      process.stdin.once('data', onInput)
      process.stdin.resume()
    })
    process.stdin.pause()
  }
} catch (error) {
  failure = error
} finally {
  try { await cleanup(); console.log('Synthetic accounts, profiles, organizations, and audit: removed') }
  catch (error) { failure = failure ? new AggregateError([failure, error], 'Probe and cleanup failed') : error }
}
if (failure) throw failure

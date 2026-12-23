import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../public/js/vx-auth-bridge.js', import.meta.url), 'utf8');
const keys = ['volynx_access_token', 'volynx_refresh_token', 'volynx_user_email'];
const pair = (label, email = `${label}@example.invalid`) => Object.fromEntries(keys.map((key, i) => [key, [label + '-access', label + '-refresh', email][i]]));
function setup({ local = {}, shared = {}, failWrite = false, cookieJar } = {}) {
  const values = new Map(Object.entries(local));
  const cookies = cookieJar || new Map(Object.entries(shared).map(([key, value]) => [key, encodeURIComponent(value)]));
  const writes = [], events = [], handlers = new Map();
  const window = { addEventListener: (name, fn) => handlers.set(name, fn), dispatchEvent: event => events.push(event) };
  const document = {
    get cookie() { return [...cookies].map(([key, value]) => `${key}=${value}`).join('; '); },
    set cookie(raw) {
      writes.push(raw);
      const [entry] = raw.split(';'); const split = entry.indexOf('=');
      const key = entry.slice(0, split), value = entry.slice(split + 1);
      if (raw.includes('Max-Age=0')) cookies.delete(key); else cookies.set(key, value);
    },
  };
  runInNewContext(source, {
    window, document, location: { hostname: 'cvitae.volynx.world', protocol: 'https:' },
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => { if (failWrite) throw Error('fixture: storage unavailable'); values.set(key, String(value)); },
      removeItem: key => values.delete(key),
    },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options?.detail; } },
  });
  return { values, cookies, writes, events, bridge: window.VxAuthBridge, emit: event => handlers.get('storage')?.(event), shared: key => decodeURIComponent(cookies.get(key) || '') };
}

test('shared login replaces a stale local session as a complete pair without publishing the old session', () => {
  const fresh = pair('fresh'), old = pair('old');
  const h = setup({ local: { ...old, volynx_session: JSON.stringify({ access_token: old[keys[0]], refresh_token: old[keys[1]], user: { id: 'old-user' } }) }, shared: fresh });
  for (const key of keys) { assert.equal(h.values.get(key), fresh[key]); assert.equal(h.shared(key), fresh[key]); }
  const session = JSON.parse(h.values.get('volynx_session'));
  assert.equal(session.access_token, fresh[keys[0]]); assert.equal(session.refresh_token, fresh[keys[1]]);
  assert.equal(session.user?.id, undefined, 'No old identity metadata may survive a different session');
  assert.equal(h.writes.length, 0, 'Loading another product must not overwrite the shared login');
});

test('switching accounts preserves account-scoped project drafts, language and backup data', () => {
  const h = setup({ local: { ...pair('owner'), 'cvitae-draft-owner': 'original', 'vx-command-center-qa': 'original-tasks', volynx_lang: 'pt' }, shared: pair('qa') });
  assert.equal(h.values.get(keys[0]), 'qa-access');
  assert.equal(h.values.get('cvitae-draft-owner'), 'original'); assert.equal(h.values.get('vx-command-center-qa'), 'original-tasks'); assert.equal(h.values.get('volynx_lang'), 'pt');
});

test('partial shared cookies never mix credentials or publish an old local session during load', () => {
  for (const shared of [{ volynx_access_token: 'new-access' }, { volynx_refresh_token: 'new-refresh' }]) {
    const old = pair('old'); const h = setup({ local: old, shared });
    assert.equal(h.values.get(keys[0]), old[keys[0]]); assert.equal(h.values.get(keys[1]), old[keys[1]]);
    assert.equal(h.writes.length, 0);
  }
});

test('an empty product imports a complete shared session and builds a matching session object', () => {
  const h = setup({ shared: pair('qa') }); const session = JSON.parse(h.values.get('volynx_session'));
  assert.equal(session.access_token, 'qa-access'); assert.equal(session.refresh_token, 'qa-refresh'); assert.equal(session.user.email, 'qa@example.invalid');
});

test('legacy complete local sessions migrate when there are no shared credentials; incomplete sessions are not broadcast', () => {
  const h = setup({ local: pair('local') }); assert.equal(h.shared(keys[0]), 'local-access'); assert.equal(h.shared(keys[1]), 'local-refresh');
  for (const local of [{ volynx_access_token: 'alone' }, { volynx_refresh_token: 'alone' }]) assert.equal(setup({ local }).writes.length, 0);
});

test('missing shared email never retains another identity label', () => {
  const fresh = pair('fresh'); delete fresh.volynx_user_email;
  const h = setup({ local: pair('old'), shared: fresh });
  assert.equal(h.values.get(keys[2]), ''); assert.equal(JSON.parse(h.values.get('volynx_session')).user, null);
});

test('explicit login persists a complete pair and removes stale shared email when absent', () => {
  const h = setup({ shared: pair('old') });
  assert.throws(() => h.bridge.persistSession({ access_token: 'partial' }), /complete session/);
  h.bridge.persistSession({ access_token: 'new-access', refresh_token: 'new-refresh' });
  assert.equal(h.shared(keys[0]), 'new-access'); assert.equal(h.shared(keys[1]), 'new-refresh'); assert.equal(h.shared(keys[2]), '');
  assert.ok(h.writes.every(raw => raw.includes('; Secure') && raw.includes('; SameSite=Lax') && raw.includes('; Domain=.volynx.world')));
});

test('logout removes only authentication state and sends no credentials in lifecycle events', () => {
  const h = setup({ local: { ...pair('qa'), volynx_lang: 'pt', 'cvitae-draft-qa': 'keep' }, shared: pair('qa') }); h.bridge.clear();
  for (const key of [...keys, 'volynx_session']) assert.equal(h.values.has(key), false);
  for (const key of keys) assert.equal(h.cookies.has(key), false);
  assert.equal(h.values.get('cvitae-draft-qa'), 'keep'); assert.equal(h.values.get('volynx_lang'), 'pt');
  assert.ok(h.events.length); assert.ok(h.events.every(e => e.type === 'vx:session-changed' && e.detail === undefined));
});

test('storage notifications publish the current complete snapshot instead of a stale event value', () => {
  const h = setup({ shared: pair('old') }); Object.entries(pair('new')).forEach(([key, value]) => h.values.set(key, value));
  h.emit({ key: keys[0], newValue: 'stale-event-access' });
  assert.equal(h.shared(keys[0]), 'new-access'); assert.equal(h.shared(keys[1]), 'new-refresh');
});

test('unavailable local storage cannot roll back a valid shared login', () => {
  const h = setup({ local: pair('old'), shared: pair('fresh'), failWrite: true });
  assert.equal(h.shared(keys[0]), 'fresh-access'); assert.equal(h.shared(keys[1]), 'fresh-refresh'); assert.equal(h.writes.length, 0);
  assert.equal(h.values.has(keys[0]), false); assert.equal(h.values.has(keys[1]), false);
});


test('a new main-site login survives opening and reloading both products with old account caches', () => {
  const main = setup({ local: pair('owner'), shared: pair('owner') });
  main.bridge.persistSession({ access_token: 'qa-access', refresh_token: 'qa-refresh', user: { email: 'qa@example.invalid' } });
  const daily = setup({ local: pair('owner'), cookieJar: main.cookies });
  const cv = setup({ local: { ...pair('old-qa'), volynx_session: JSON.stringify({ user: { id: 'old-user' } }) }, cookieJar: main.cookies });
  const cvReload = setup({ local: Object.fromEntries(cv.values), cookieJar: main.cookies });
  for (const context of [main, daily, cv, cvReload]) {
    assert.equal(context.values.get(keys[0]), 'qa-access'); assert.equal(context.values.get(keys[1]), 'qa-refresh');
    assert.equal(context.shared(keys[0]), 'qa-access'); assert.equal(context.shared(keys[1]), 'qa-refresh');
  }
  assert.equal(daily.writes.length + cv.writes.length + cvReload.writes.length, 0);
});

test('malformed shared encoding is not imported as half a session or rolled back', () => {
  const cookieJar = new Map([[keys[0], '%E0%A4%A'], [keys[1], 'fresh-refresh']]);
  const h = setup({ local: pair('old'), cookieJar });
  assert.equal(h.values.get(keys[0]), 'old-access'); assert.equal(h.values.get(keys[1]), 'old-refresh');
  assert.equal(h.writes.length, 0); assert.equal(cookieJar.get(keys[0]), '%E0%A4%A');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = read('public/scripts/auth-entry-errors.js');
const returnSource = read('public/js/vx-return.js');
const expired = '?error=invalid_request&error_code=bad_oauth_state&error_description=OAuth+state+has+expired';
function setup({ path = '/', search = expired, hash = '', next, ready = 'complete', helper = true } = {}) {
  const events = new Map();
  const values = new Map(next ? [['volynx_post_login_next', next]] : []);
  const parts = ['expired', 'cancelled', 'failed'].map(kind => ({ hidden: true, getAttribute: () => kind }));
  const notice = { hidden: true, querySelectorAll: () => parts };
  const historyPaths = [], redirects = [];
  const location = { pathname: path, search, hash, origin: 'https://volynx.world', replace: value => redirects.push(value) };
  const window = { location };
  const document = {
    readyState: ready, documentElement: {},
    getElementById: id => id === 'oauthEntryError' ? notice : null,
    querySelectorAll: () => [], addEventListener: (type, handler) => {
      const handlers = events.get(type) || []; handlers.push(handler); events.set(type, handlers);
    },
  };
  const context = { window, document, URL, URLSearchParams,
    history: { replaceState(_state, _title, path) { historyPaths.push(path); } },
    localStorage: {
      getItem(key) { assert.equal(key, 'volynx_post_login_next', 'Do not read session credentials'); return values.get(key) ?? null; },
      setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key),
    },
    fetch() { throw new Error('Error handling must not request authentication or refresh'); },
  };
  if (helper) runInNewContext(returnSource, context);
  const helperRedirects = redirects.splice(0);
  const storageBefore = [...values];
  runInNewContext(source, context);
  return { notice, parts, historyPaths, redirects, helperRedirects, values, storageBefore,
    domReady() { for (const handler of events.get('DOMContentLoaded') || []) handler(); },
  };
}
test('expired OAuth returning to home leads to a clean internal login, without replay', () => {
  const h = setup(); const target = new URL(h.redirects[0], 'https://volynx.world');
  assert.equal(target.pathname, '/login/'); assert.equal(target.searchParams.get('auth_error'), 'expired');
  assert.equal(target.searchParams.get('next'), '/profile/'); assert.deepEqual(h.historyPaths, ['/']);
  assert.deepEqual([...h.values], h.storageBefore);
});
test('stored product task and query/hash remain the validated destination', () => {
  const next = '/dev-journey/student/?course=starter#lesson-2';
  const h = setup({ next });
  assert.equal(new URL(h.redirects[0], 'https://volynx.world').searchParams.get('next'), next);
});
test('explicit safe return takes precedence over stored return', () => {
  const h = setup({ search: expired + '&next=%2Fqrgen%2F', next: '/profile/' });
  assert.equal(new URL(h.redirects[0], 'https://volynx.world').searchParams.get('next'), '/qrgen/');
});
test('unsafe external and auth returns fall back to an internal profile', () => {
  for (const next of ['//evil.invalid', 'https://evil.invalid/', '/login/', '/auth/oauth/', '/\\evil.invalid', '/%6cogin/']) {
    const h = setup({ next }); assert.equal(new URL(h.redirects[0], 'https://volynx.world').searchParams.get('next'), '/profile/');
  }
});
test('callback secrets, arbitrary descriptions and hash are not forwarded', () => {
  const h = setup({ search: expired + '&code=fixture-code&access_token=fixture-access&refresh_token=fixture-refresh&state=fixture-state', hash: '#provider_token=fixture-provider' });
  assert.doesNotMatch(h.redirects[0], /fixture|error_description|access_token|refresh_token|provider_token|state=/);
});
test('cancelled and invalid OAuth have separate bounded messages', () => {
  for (const [search, kind] of [['?error=access_denied', 'cancelled'], ['?error_code=bad_oauth_callback', 'failed'], ['?error_code=bad_oauth_state', 'failed']]) {
    const h = setup({ search }); assert.equal(new URL(h.redirects[0], 'https://volynx.world').searchParams.get('auth_error'), kind);
  }
});
test('both PKCE expired/missing errors instruct a fresh login', () => {
  for (const code of ['flow_state_expired', 'flow_state_not_found']) {
    const h = setup({ search: '?error_code=' + code });
    assert.equal(new URL(h.redirects[0], 'https://volynx.world').searchParams.get('auth_error'), 'expired');
  }
});
test('fragment-based OAuth errors are handled without forwarding the fragment', () => {
  const h = setup({ search: '', hash: '#error=access_denied&error_description=untrusted' });
  assert.match(h.redirects[0], /auth_error=cancelled/); assert.doesNotMatch(h.redirects[0], /untrusted|#/);
});
test('ordinary pages and successful callback parameters are unaffected', () => {
  for (const options of [{ search: '' }, { search: '?error=unrelated' }, { search: '?code=fixture-code' }, { search: '', hash: '#access_token=fixture&refresh_token=fixture' }, { path: '/qrgen/' }, { path: '/auth/oauth/' }]) {
    const h = setup(options); assert.deepEqual(h.redirects, []); assert.deepEqual(h.historyPaths, []); assert.equal(h.notice.hidden, true);
  }
});
test('recovery callbacks retain their dedicated flow', () => {
  for (const options of [{ search: expired + '&type=recovery' }, { hash: '#type=recovery&access_token=fixture' }]) {
    const h = setup(options); assert.deepEqual(h.redirects, []); assert.deepEqual(h.historyPaths, []); assert.equal(h.notice.hidden, true);
  }
});
test('login notice is shown only for recognized error markers and never redirects again', () => {
  const h = setup({ path: '/login/', search: '?auth_error=expired&next=%2Fprofile%2F' });
  assert.equal(h.notice.hidden, false); assert.equal(h.parts[0].hidden, false);
  assert.equal(h.parts[1].hidden, true); assert.equal(h.parts[2].hidden, true);
  assert.deepEqual(h.redirects, []); assert.deepEqual(h.historyPaths, ['/login/?next=%2Fprofile%2F']);
});
test('untrusted and repeated error markers do not become HTML or callbacks', () => {
  const h = setup({ path: '/login/', search: '?auth_error=%3Cscript%3E' });
  assert.equal(h.notice.hidden, true); assert.deepEqual(h.redirects, []);
});
test('direct login error is cleaned before DOM and rendered after DOM readiness', () => {
  const h = setup({ path: '/login/', search: expired + '&state=fixture&next=%2Fqrgen%2F', ready: 'loading' });
  assert.equal(h.notice.hidden, true); assert.deepEqual(h.historyPaths, ['/login/?next=%2Fqrgen%2F']);
  h.domReady(); assert.equal(h.notice.hidden, false); assert.equal(h.parts[0].hidden, false);
});
test('missing return helper uses a fixed internal destination without touching storage', () => {
  const h = setup({ helper: false, next: '//evil.invalid/' });
  assert.equal(new URL(h.redirects[0], 'https://volynx.world').searchParams.get('next'), '/profile/');
  assert.deepEqual([...h.values], h.storageBefore);
});
test('layout runs error handling before continuity, scoped to home and login', () => {
  const layout = read('src/layouts/FlagshipLayout.astro');
  assert.ok(layout.indexOf('/js/vx-return.js') < layout.indexOf('/scripts/auth-entry-errors.js'));
  assert.ok(layout.indexOf('/scripts/auth-entry-errors.js') < layout.indexOf('/js/vx-continuity.js'));
  assert.match(layout, /Astro\.url\.pathname === "\/"/);
  const page = read('src/pages/login/index.astro');
  assert.match(page, /id="oauthEntryError"[^>]*role="status"[^>]*hidden/);
  assert.match(page, /This sign-in attempt expired\./); assert.match(page, /Esta tentativa de acesso expirou\./);
  assert.match(page, /Não é necessário redefinir sua senha/);
  assert.match(page, /data-oauth-error-kind\]\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /#oauthEntryError strong\s*\{\s*display:\s*block/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
function load(relative) { return readFileSync(new URL(relative, root), 'utf8'); }
function shared() {
  const source = stripTypeScriptTypes(load('_shared/edge-security.ts').replace(/^import .*;\n/gm, '').replace(/^export /gm, ''));
  const context = { URL, Request, Response, Deno: { env: { get: () => '' } } };
  return runInNewContext(source + '\n({isAllowedOrigin,isAllowedReturnUrl,corsHeaders,rejectUnexpectedOrigin})', context);
}
test('existing and provisioned Daily/CVitae aliases work without allowing unrelated origins', () => {
  const api = shared();
  for (const origin of ['https://volynx.world','https://daily.volynx.world','https://cvitae.volynx.world','https://daily.eduardovolken.com','https://cvitae.eduardovolken.com']) {
    const req = new Request('https://fixture.invalid', { headers: { Origin: origin } });
    assert.equal(api.isAllowedOrigin(origin), true);
    assert.equal(api.corsHeaders(req)['Access-Control-Allow-Origin'], origin);
    assert.equal(api.rejectUnexpectedOrigin(req), null);
    assert.equal(api.isAllowedReturnUrl(origin + '/login/', 'https://volynx.world'), true);
  }
  for (const origin of ['https://evil.invalid','https://daily.eduardovolken.com.evil.invalid','http://daily.eduardovolken.com']) {
    const req = new Request('https://fixture.invalid', { headers: { Origin: origin } });
    assert.equal(api.isAllowedOrigin(origin), false);
    assert.equal(api.corsHeaders(req)['Access-Control-Allow-Origin'], undefined);
    assert.equal(api.rejectUnexpectedOrigin(req).status, 403);
  }
});
test('both production domains receive production handling; defaults and catalog stay canonical', () => {
  for (const relative of ['create-checkout-session/index.ts','create-pix-checkout/index.ts','create-portal-session/index.ts','paypal-create-order/index.ts']) {
    const source = load(relative);
    const body = source.match(/function isProductionFrontend\(\): boolean \{([\s\S]*?)\n\}/)[1];
    for (const [origin, expected] of [['https://volynx.world',true],['https://volynx.eduardovolken.com',true],['https://preview.invalid',false],['invalid',false]]) {
      assert.equal(runInNewContext('(function(){'+body+'})()', { FRONTEND_ORIGIN: origin, URL }), expected, relative + origin);
    }
    assert.match(source, /FRONTEND_ORIGIN.*\|\| "https:\/\/volynx\.world"/);
  }
  assert.match(load('create-checkout-session/index.ts'), /ICON_CATALOG_URL = "https:\/\/volynx\.world\//);
  assert.match(load('qrgen-export/index.ts'), /QR_HOST = "qr\.volynx\.world"/);
});

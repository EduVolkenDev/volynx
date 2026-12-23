/*! Explain rejected OAuth attempts without reusing their state or credentials. */
(function () {
  'use strict';
  var path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path !== '/' && path !== '/login') return;
  var query = new URLSearchParams(window.location.search);
  var fragment = new URLSearchParams(window.location.hash.slice(1));
  // Recovery has its own verifier and must never be treated as social login.
  if (query.get('type') === 'recovery' || fragment.get('type') === 'recovery'
      || window.VxReturn?.redirectingRecovery) return;

  var code = query.get('error_code') || fragment.get('error_code') || '';
  var error = query.get('error') || fragment.get('error') || '';
  var description = query.get('error_description') || fragment.get('error_description') || '';
  var kind = '';
  if (code === 'flow_state_expired' || code === 'flow_state_not_found'
      || (code === 'bad_oauth_state' && /^OAuth state has expired\.?$/i.test(description))) {
    kind = 'expired';
  } else if (error === 'access_denied') {
    kind = 'cancelled';
  } else if (code === 'bad_oauth_state' || code === 'bad_oauth_callback') {
    kind = 'failed';
  }

  if (path === '/') {
    if (!kind) return;
    var next = '/profile/';
    try {
      var candidate = window.VxReturn?.paramPath() || window.VxReturn?.storedPath();
      next = window.VxReturn?.safePath(candidate) || next;
    } catch (_) { /* Storage may be unavailable; keep the internal fallback. */ }
    var target = new URL('/login/', window.location.origin);
    target.searchParams.set('auth_error', kind);
    target.searchParams.set('next', next);
    // Do not copy the callback URL, raw provider descriptions or credentials.
    history.replaceState(null, '', '/');
    window.location.replace(target.pathname + target.search);
    return;
  }

  var marker = query.get('auth_error');
  if (!kind && ['expired', 'cancelled', 'failed'].indexOf(marker) !== -1) kind = marker;
  if (!kind) return;
  // Remove callback parameters before the rest of the page can propagate them.
  ['auth_error', 'error', 'error_code', 'error_description', 'code', 'state',
    'access_token', 'refresh_token', 'provider_token', 'provider_refresh_token',
    'token_hash', 'token_type', 'expires_in', 'expires_at'].forEach(function (key) { query.delete(key); });
  history.replaceState(null, '', window.location.pathname + (query.size ? '?' + query.toString() : ''));

  function showNotice() {
    var notice = document.getElementById('oauthEntryError');
    if (!notice) return;
    notice.querySelectorAll('[data-oauth-error-kind]').forEach(function (item) {
      item.hidden = item.getAttribute('data-oauth-error-kind') !== kind;
    });
    notice.hidden = false;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showNotice);
  else showNotice();
})();

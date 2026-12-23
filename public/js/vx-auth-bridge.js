/*! vx-auth-bridge.js — shares VOLYNX session across volynx.world subdomains.
 * Writes access_token / refresh_token / email to cookies scoped to ".volynx.world"
 * so localStorage state logged on daily.volynx.world is honored on volynx.world,
 * cvitae.volynx.world, etc. On load: a complete shared session replaces the
 * local snapshot, including stale sessions from an earlier login. On login/logout: call VxAuthBridge.sync()
 * or VxAuthBridge.clear().
 *
 * This script MUST load before any other auth-dependent script.
 */
(function () {
  var KEYS = ['volynx_access_token', 'volynx_refresh_token', 'volynx_user_email'];
  var COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
  var host = (typeof location !== 'undefined' && location.hostname) || '';
  var isProd = /(^|\.)volynx\.world$/.test(host);
  var DOMAIN = isProd ? '; Domain=.volynx.world' : '';
  var SECURE = (typeof location !== 'undefined' && location.protocol === 'https:') ? '; Secure' : '';
  var SAMESITE = '; SameSite=Lax';

  function writeCookie(name, value) {
    if (value == null) return;
    try {
      document.cookie = name + '=' + encodeURIComponent(String(value)) +
        '; Path=/' + DOMAIN + '; Max-Age=' + COOKIE_MAX_AGE + SECURE + SAMESITE;
    } catch (_) {}
  }

  function deleteCookie(name) {
    try {
      document.cookie = name + '=; Path=/' + DOMAIN + '; Max-Age=0' + SECURE + SAMESITE;
    } catch (_) {}
  }

  function readCookie(name) {
    try {
      var m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&') + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    } catch (_) { return ''; }
  }

  function localSnapshot() {
    try {
      return KEYS.map(function (key) { return localStorage.getItem(key) || ''; });
    } catch (_) { return null; }
  }

  function sharedSnapshot() { return KEYS.map(readCookie); }

  function sync() {
    var values = localSnapshot();
    // Never publish half a session or retain another account's email label.
    if (!values || !values[0] || !values[1]) return false;
    KEYS.forEach(function (key, index) {
      if (values[index]) writeCookie(key, values[index]);
      else deleteCookie(key);
    });
    notifySessionChange();
    return true;
  }

  // The browser storage event only notifies other documents, not this tab.
  // Send no credentials or identity data with the local lifecycle signal.
  function notifySessionChange() {
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('vx:session-changed'));
    }
  }

  function persistSession(session, email) {
    if (!session || !session.access_token || !session.refresh_token) {
      throw new Error('Authentication did not return a complete session.');
    }
    localStorage.setItem('volynx_access_token', session.access_token);
    localStorage.setItem('volynx_refresh_token', session.refresh_token);
    localStorage.setItem('volynx_user_email', email || (session.user && session.user.email) || '');
    localStorage.setItem('volynx_session', JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at || null,
      expires_in: session.expires_in || null,
      user: session.user || null
    }));
    sync();
  }

  function clear() {
    KEYS.forEach(function (k) {
      try { localStorage.removeItem(k); } catch (_) {}
      deleteCookie(k);
    });
    try { localStorage.removeItem('volynx_session'); } catch (_) {}
    notifySessionChange();
  }

  // The complete shared pair is the cross-product source on page load.
  // Import together: never combine one product's access token with another
  // session's refresh token or keep identity metadata from the previous login.
  function hydrate() {
    var shared = sharedSnapshot();
    if (!shared[0] || !shared[1]) return false;
    var local = localSnapshot();
    try {
      var session = JSON.parse(localStorage.getItem('volynx_session') || 'null');
      if (local && shared.every(function (value, index) { return value === local[index]; }) &&
          session && session.access_token === shared[0] && session.refresh_token === shared[1]) return false;
    } catch (_) {}
    try {
      KEYS.forEach(function (key, index) { localStorage.setItem(key, shared[index]); });
      localStorage.setItem('volynx_session', JSON.stringify({
        access_token: shared[0], refresh_token: shared[1],
        user: shared[2] ? { email: shared[2] } : null
      }));
    } catch (_) {
      // A failed local write must not leave a mixed pair or roll shared state back.
      KEYS.concat('volynx_session').forEach(function (key) {
        try { localStorage.removeItem(key); } catch (_) {}
      });
      return false;
    }
    notifySessionChange();
    return true;
  }

  var sharedOnLoad = sharedSnapshot();
  if (sharedOnLoad[0] && sharedOnLoad[1]) hydrate();
  // Migrate legacy local sign-ins only when no shared pair is being written.
  // In particular, do not publish stale local credentials over partial cookies.
  else if (!sharedOnLoad[0] && !sharedOnLoad[1]) sync();

  // Cross-tab sync within the same origin (storage event)
  try {
    window.addEventListener('storage', function (e) {
      if (!e || !e.key || KEYS.indexOf(e.key) === -1) return;
      var values = localSnapshot();
      if (!values) return;
      if (!values[0] && !values[1]) clear();
      else sync();
    });
  } catch (_) {}

  window.VxAuthBridge = { sync: sync, clear: clear, hydrate: hydrate, persistSession: persistSession };
})();

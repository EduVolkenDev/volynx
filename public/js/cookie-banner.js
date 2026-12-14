(function initCookieBanner() {
  const STORAGE_KEY = 'volynx_consent_v1';
  const banner = document.getElementById('vxCookie');
  if (!banner) return;

  function getConsent() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
  }

  function saveConsent(analytics, marketing) {
    const value = { essential: true, analytics: !!analytics, marketing: !!marketing, ts: Date.now() };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch {}
    window.dispatchEvent(new CustomEvent('volynx:consent', { detail: value }));
    updateMetaPixel(value);
    hide();
  }

  let pixelStarted = false;
  let pageViewSent = false;

  function updateMetaPixel(consent) {
    const allowed = consent?.marketing === true;
    if (!allowed) {
      if (pixelStarted) window.fbq('consent', 'revoke');
      return;
    }

    const publicPages = ['/', '/en', '/pt', '/pt-br'];
    const pathname = window.location.pathname.replace(/\/$/, '') || '/';
    if (!publicPages.includes(pathname)) return;

    if (!pixelStarted) {
      if (!window.fbq) {
        const pixel = function () {
          if (pixel.callMethod) pixel.callMethod.apply(pixel, arguments);
          else pixel.queue.push(arguments);
        };
        pixel.push = pixel;
        pixel.loaded = true;
        pixel.version = '2.0';
        pixel.queue = [];
        window.fbq = window._fbq = pixel;
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(script);
      }
      window.fbq('set', 'autoConfig', false, '1873883916968074');
      window.fbq('init', '1873883916968074');
      pixelStarted = true;
    }
    window.fbq('consent', 'grant');
    if (!pageViewSent) {
      window.fbq('trackSingle', '1873883916968074', 'PageView');
      pageViewSent = true;
    }
  }

  function show() { banner.classList.add('vx-cookie--show'); }
  function hide() { banner.classList.remove('vx-cookie--show'); }

  function openPreferences() {
    const consent = getConsent();
    const analyticsToggle = document.getElementById('vxConsentAnalytics');
    const panel = document.getElementById('vxCookiePanel');
    if (analyticsToggle) analyticsToggle.checked = consent?.analytics === true;
    document.getElementById('vxConsentMarketing').checked = consent?.marketing === true;
    if (panel) panel.style.display = 'block';
    show();
  }

  updateMetaPixel(getConsent());
  if (typeof getConsent()?.marketing !== 'boolean') {
    setTimeout(show, 800);
  }

  document.getElementById('vxCookieAccept')?.addEventListener('click', () => saveConsent(true, true));
  document.getElementById('vxCookieReject')?.addEventListener('click', () => saveConsent(false, false));

  document.getElementById('vxCookiePrefs')?.addEventListener('click', () => {
    const panel = document.getElementById('vxCookiePanel');
    if (panel) panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  });

  window.addEventListener('volynx:open-consent-preferences', openPreferences);

  document.getElementById('vxCookieSave')?.addEventListener('click', () => {
    const analytics = document.getElementById('vxConsentAnalytics')?.checked ?? false;
    const marketing = document.getElementById('vxConsentMarketing').checked;
    saveConsent(analytics, marketing);
  });
})();

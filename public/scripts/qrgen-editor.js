/* global QRCodeStyling, VxPlan */
(function () {
  "use strict";

  const DEFAULT_DATA = "https://volynx.world";
  const QRGEN_STORAGE_KEY = "volynx_qrgen_projects_v1";
  const USAGE_STORAGE_KEY = "volynx_qrgen_exports_v1";
  const FREE_EXPORT_LIMIT = 3;
  const SAVE_LIMIT_FREE = 3;
  const VX_SVG_EXPORT_COST = 4;
  const DEBOUNCE_MS = 190;
  const ADMIN_EMAIL_ALLOWLIST = ["edupelomundo13@gmail.com"];
  const USER_QR_MANAGER_PATH = "/profile/qr-codes/";
  const USER_PROFILE_PATH = "/profile/";
  const ADMIN_HOME_PATH = "/admin/codes/";
  const ADMIN_QR_MANAGER_PATH = "/admin/codes/?tab=qr";
  const QR_HOST = "https://qr.volynx.world";
  const SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const SLUG_LEN = 7;
  const MAX_COLLISION_RETRIES = 3;

  const PLAN_ORDER = { free: 0, launch: 1, pro: 2, studio: 3 };
  const PLAN_LABELS = { free: "Free", launch: "Launch", pro: "Pro", studio: "Studio" };
  const PLAN_LIMITS = { free: 1, launch: 5, pro: 20, studio: 50, teams: 200, enterprise: -1 };
  const CURRENCIES = ["GBP", "EUR", "BRL"];
  const PLAN_COPY = {
    free: "Live preview, basic static QR and standard PNG export.",
    launch: "More static exports, HD PNG and saved project workflow.",
    pro: "Brand-grade exports with SVG, transparent background and logo export.",
    studio: "Dynamic QR path, campaigns, analytics and client organization."
  };

  const FALLBACK_PLANS = [
    {
      id: "free",
      name: "QRGen Free",
      image: "/assets/qrgen.webp",
      price: { GBP: "£0", EUR: "€0", BRL: "R$0" },
      copy: "For fast static QR drafts and standard PNGs.",
      features: ["Live preview", "Static QR", "Basic colors", "3 free exports/week"],
      cta: "Open QRGen",
      href: "/qrgen/",
      lookupKey: ""
    },
    {
      id: "launch",
      name: "QRGen Launch",
      image: "/assets/qrgen/qrgen-icon3.webp",
      price: { GBP: "£11", EUR: "€13", BRL: "R$69" },
      copy: "For real campaigns that need HD assets.",
      features: ["HD PNG", "More saved projects", "Gradient styles", "No friction for launch work"],
      cta: "Get Launch",
      href: "/checkout/?lookup_key=builder_launch&next=/qrgen/",
      lookupKey: "builder_launch"
    },
    {
      id: "pro",
      name: "QRGen Pro",
      image: "/assets/qrgen/qrgen-icon4.webp",
      price: { GBP: "£24", EUR: "€28", BRL: "R$149" },
      copy: "For brand-safe and print-ready exports.",
      features: ["SVG vector", "Transparent background", "Logo export", "4096px PNG"],
      cta: "Go Pro",
      href: "/checkout/?lookup_key=builder_pro&next=/qrgen/",
      lookupKey: "builder_pro"
    },
    {
      id: "studio",
      name: "QRGen Studio",
      image: "/assets/qrgen/qrgen-icon5.webp",
      price: { GBP: "£54", EUR: "€63", BRL: "R$349" },
      copy: "For dynamic QR campaigns and client work.",
      features: ["Dynamic QR direction", "Campaign organization", "Analytics path", "Client/project workflow"],
      cta: "Get Studio",
      href: "/checkout/?lookup_key=builder_studio&next=/qrgen/",
      lookupKey: "builder_studio"
    }
  ];

  function normalizeCurrency(value) {
    const code = String(value || "").toUpperCase();
    return CURRENCIES.includes(code) ? code : "GBP";
  }

  function currentCurrencyFromPage() {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlCurrency = normalizeCurrency(params.get("currency") || "");
      if (urlCurrency && params.get("currency")) {
        try { localStorage.setItem("volynx_currency", urlCurrency); } catch (_) {}
        return urlCurrency;
      }
      return normalizeCurrency(localStorage.getItem("volynx_currency") || "GBP");
    } catch (_) {
      return "GBP";
    }
  }

  function normalizePlans(rows) {
    const source = Array.isArray(rows) && rows.length ? rows : FALLBACK_PLANS;
    return source.map((plan, index) => {
      const fallback = FALLBACK_PLANS[index] || FALLBACK_PLANS[0];
      return {
        ...fallback,
        ...plan,
        price: plan?.price && typeof plan.price === "object" ? plan.price : fallback.price,
        features: Array.isArray(plan?.features) && plan.features.length ? plan.features : fallback.features,
        cta: String(plan?.cta || fallback.cta || ""),
        href: String(plan?.href || fallback.href || ""),
        lookupKey: String(plan?.lookupKey || fallback.lookupKey || ""),
      };
    });
  }

  const PLANS = normalizePlans(window.VOLYNX_QRGEN_PLANS);
  let currentCurrency = currentCurrencyFromPage();

  const I18N = {
    pt: {
      "hero.kicker": "VOLYNX QRGen",
      "hero.title": "Crie um código QR alinhado à sua marca.",
      "hero.subtitle": "Crie códigos QR limpos, personalizados e prontos para exportação, com prévia em tempo real, controles inteligentes e suporte a campanhas dinâmicas.",
      "plan.status": "Plano atual do QRGen",
      "plan.free_copy": "Prévia em tempo real e exportação PNG padrão.",
      "plan.cta": "Desbloquear Pro",
      "editor.kicker": "Editor",
      "editor.title": "Conteúdo e controles de marca",
      "content.legend": "Projeto",
      "content.name": "Nome do código QR",
      "content.static": "Código QR estático",
      "content.dynamic": "Código QR dinâmico",
      "content.value": "Link, texto ou destino da campanha",
      "content.example": "Prévia de exemplo: insira seu conteúdo para personalizar.",
      "style.legend": "Estilo visual",
      "style.dots": "Estilo dos pontos",
      "style.dots_rounded": "Arredondado",
      "style.dots_dots": "Pontos",
      "style.dots_square": "Quadrado",
      "style.corners": "Estilo dos cantos",
      "style.color_mode": "Modo de cor",
      "style.color_solid": "Sólida",
      "style.color_gradient": "Gradiente - Launch",
      "style.color_metallic": "Metálico - Pro",
      "style.metallic_preset": "Acabamento metálico",
      "style.metallic_chrome": "Cromo",
      "style.metallic_gold": "Ouro",
      "style.metallic_rose": "Metal rosé",
      "style.metallic_volynx": "Verde-azulado VOLYNX",
      "style.error": "Correção de erro",
      "style.dot_color": "Cor do código QR",
      "style.dot_color_2": "Final do gradiente",
      "style.bg": "Fundo",
      "style.preview_size": "Tamanho da prévia",
      "style.margin": "Margem segura",
      "brand.legend": "Marca e segurança de impressão",
      "brand.logo": "Logotipo central",
      "brand.logo_note": "A exportação com logotipo é um recurso do QRGen Pro. Ela fica oculta na prévia Free.",
      "brand.logo_size": "Tamanho do logotipo",
      "brand.logo_margin": "Margem do logotipo",
      "preview.kicker": "Prévia em tempo real",
      "preview.title": "Cada alteração é exibida imediatamente.",
      "preview.note": "Prévia de exemplo: insira seu conteúdo para personalizar.",
      "preview.locked_kicker": "Prévia limitada",
      "preview.locked_title": "Os recursos premium ficam ocultos na prévia Free.",
      "preview.locked_copy": "Esta prévia permanece básica. Faça upgrade para aplicar o recurso selecionado e exportá-lo.",
      "preview.locked_cta": "Ver planos",
      "preview.locked_message": "Este recurso premium está oculto na prévia Free. Faça upgrade para aplicá-lo.",
      "export.kicker": "Exportação",
      "export.note": "Para impressão em grande formato, prefira SVG ou PNG em alta resolução.",
      "export.format": "Formato",
      "export.size": "Tamanho de exportação",
      "export.transparent": "Fundo transparente",
      "export.button": "Exportar código QR final",
      "project.save": "Salvar projeto",
      "projects.kicker": "Projetos",
      "projects.title": "Meus QRs",
      "projects.copy": "Reabra seus designs salvos e QRs gerenciados. Entre para recuperar os designs salvos na sua conta.",
      "dynamic.title": "Códigos QR dinâmicos e campanhas",
      "dynamic.copy": "Atualize o destino de um QR dinâmico gerenciado depois da impressão e organize os projetos no seu gerenciador QR.",
      "dynamic.create_title": "Criar código QR dinâmico gerenciado",
      "dynamic.login_required": "Entre na sua conta para criar códigos QR dinâmicos que poderão ser editados posteriormente.",
      "dynamic.target": "Destino final",
      "dynamic.label": "Etiqueta interna",
      "dynamic.create_button": "Criar código QR gerenciado",
      "dynamic.creating": "Criando...",
      "dynamic.created": "Código QR dinâmico criado:",
      "runtime.dynamic_ready": "Código QR dinâmico gerenciado pronto. A exportação agora usa o link curto editável da VOLYNX.",
      "runtime.dynamic_before_print": "Crie o código QR gerenciado antes de imprimir, para manter futuras edições de destino disponíveis.",
      "runtime.live_preview": "Prévia em tempo real. A exportação gera o arquivo final na qualidade selecionada.",
      "dynamic.quota_unlimited": "Códigos QR dinâmicos ilimitados",
      "dynamic.quota": "{used}/{limit} códigos QR dinâmicos ativos",
      "dynamic.err_url": "Informe um destino http ou https válido.",
      "dynamic.err_login": "Entre na sua conta para criar códigos QR dinâmicos e editáveis.",
      "dynamic.err_quota": "Você atingiu o limite do plano. Faça upgrade ou pause um código QR.",
      "dynamic.err_generic": "Não foi possível criar o código QR dinâmico. Tente novamente.",
      "dynamic.err_collision": "O endereço gerado já está em uso. Tente novamente.",
      "dynamic.item1": "Destino editável depois da impressão",
      "dynamic.item2": "Registros de QR dinâmicos gerenciados",
      "dynamic.item3": "Organização por campanha e cliente",
      "dynamic.manage": "Abrir gerenciador de códigos QR dinâmicos",
      "plans.kicker": "Planos QRGen",
      "plans.title": "Muito mais do que um gerador gratuito de códigos QR.",
      "account.product": "Área QRGen",
      "account.guest": "Sem login ativo",
      "account.login": "Entrar",
      "account.signup": "Criar conta",
      "account.profile": "Perfil",
      "account.codes": "Meus códigos QR",
      "account.admin": "Admin",
      "account.admin_codes": "Administração de códigos QR",
      "dynamic.admin_manage": "Abrir administração de códigos QR",
      "account.logout": "Sair",
      "projects.empty": "Nenhum projeto de código QR foi salvo. Salve este design para criar seu primeiro rascunho local.",
      "projects.dynamic_preview": "Prévia dinâmica",
      "projects.open": "Abrir",
      "projects.clone": "Duplicar",
      "projects.delete": "Excluir",
      "projects.loaded": "Projeto carregado.",
      "projects.not_found": "Este projeto salvo não foi encontrado neste navegador.",
      "projects.duplicated": "Projeto duplicado no editor. Salve para criar um novo rascunho.",
      "projects.deleted": "Projeto excluído.",
      "plans.free.copy": "Para rascunhos rápidos de códigos QR estáticos e arquivos PNG padrão.",
      "plans.free.f1": "Prévia em tempo real",
      "plans.free.f2": "Código QR estático",
      "plans.free.f3": "Cores básicas",
      "plans.free.f4": "3 exportações gratuitas por semana",
      "plans.launch.copy": "Para campanhas que precisam de arquivos em alta resolução.",
      "plans.launch.f1": "PNG HD",
      "plans.launch.f2": "Mais projetos salvos",
      "plans.launch.f3": "Estilos em gradiente",
      "plans.launch.f4": "Fluxo sem atrito para lançar",
      "plans.pro.copy": "Para exportações seguras para marca e impressão.",
      "plans.pro.f1": "SVG vetorial",
      "plans.pro.f2": "Fundo transparente",
      "plans.pro.f3": "Exportação com logo",
      "plans.pro.f4": "PNG 4096px",
      "plans.studio.copy": "Para campanhas dinâmicas e trabalho com clientes.",
      "plans.studio.f1": "Suporte a códigos QR dinâmicos",
      "plans.studio.f2": "Organização por campanha",
      "plans.studio.f3": "Estrutura de métricas preparada",
      "plans.studio.f4": "Fluxo por cliente/projeto"
    }
  };

  let previewQr = null;
  let logoDataUrl = "";
  let activeProjectId = null;
  let previewTimer = null;
  let currentPlan = "free";
  let remotePlan = "";
  let remoteAdminBypass = false;
  let isAdminBypass = false;

  function $(id) {
    return document.getElementById(id);
  }

  function q(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qa(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  function weekKey() {
    const d = new Date();
    const day = d.getDay();
    const daysFromMonday = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + daysFromMonday);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  function normalizePlan(raw) {
    const p = String(raw || "free").toLowerCase();
    if (p === "studio" || p === "teams" || p === "enterprise") return "studio";
    if (p === "pro" || p === "business" || p === "diamond") return "pro";
    if (p === "launch") return "launch";
    return "free";
  }

  function bestPlan(...plans) {
    return plans
      .map(normalizePlan)
      .reduce((best, plan) => (PLAN_ORDER[plan] > PLAN_ORDER[best] ? plan : best), "free");
  }

  function refreshPlan() {
    try {
      const cached = window.VxPlan?.getCachedRelaxed?.() || window.VxPlan?.getCached?.();
      isAdminBypass = detectAdminHint() || remoteAdminBypass || cached?.isBlackDiamond === true;
      currentPlan = isAdminBypass ? "studio" : normalizePlan(remotePlan || cached?.plan);
    } catch (_) {
      isAdminBypass = detectAdminHint();
      currentPlan = isAdminBypass ? "studio" : "free";
    }

    const label = $("qgPlanLabel");
    const copy = $("qgPlanCopy");
    if (label) label.textContent = isAdminBypass ? "QRGen Admin" : `QRGen ${PLAN_LABELS[currentPlan]}`;
    if (copy) {
      copy.textContent = isAdminBypass
        ? (getLang() === "pt" ? "Bypass admin ativo. Exportações e recursos premium liberados." : "Admin bypass active. Premium exports and features are unlocked.")
        : (PLAN_COPY[currentPlan] || PLAN_COPY.free);
    }
    document.documentElement.setAttribute("data-qrgen-plan", currentPlan);
    document.documentElement.setAttribute("data-qrgen-admin", isAdminBypass ? "1" : "0");
    updatePlanLocks();
  }

  function decodeJwtPayload(token) {
    try {
      const payload = String(token || "").split(".")[1];
      if (!payload) return null;
      let normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
      normalized = normalized.padEnd(normalized.length + (4 - normalized.length % 4) % 4, "=");
      return JSON.parse(atob(normalized));
    } catch (_) {
      return null;
    }
  }

  function getAuthToken() {
    try {
      return localStorage.getItem("volynx_access_token") || "";
    } catch (_) {
      return "";
    }
  }

  function getSession() {
    try {
      const raw = localStorage.getItem("volynx_session");
      const stored = raw ? JSON.parse(raw) : {};
      const accessToken = getAuthToken() || stored.access_token || "";
      if (!accessToken) return null;
      const payload = decodeJwtPayload(accessToken);
      const userId = stored?.user?.id || payload?.sub || "";
      if (!userId) return null;
      return {
        ...stored,
        access_token: accessToken,
        refresh_token: localStorage.getItem("volynx_refresh_token") || stored.refresh_token || "",
        user: {
          ...(stored.user || {}),
          id: userId,
          email: stored?.user?.email || localStorage.getItem("volynx_user_email") || payload?.email || "",
        },
      };
    } catch (_) {
      return null;
    }
  }

  async function ensureSession() {
    try { window.VxAuthBridge?.hydrate?.(); } catch (_) {}
    try { await window.vxEnsureFreshToken?.(); } catch (_) {}
    return getSession();
  }

  function detectAdminHint() {
    try {
      if (window.VX_IS_ADMIN === true) return true;
      if (document.documentElement.classList.contains("vx-admin")) return true;
      if (document.body?.classList.contains("vx-admin")) return true;
      if (localStorage.getItem("volynx_is_admin") === "1") return true;
      const payload = decodeJwtPayload(getAuthToken());
      const email = String(payload?.email || localStorage.getItem("volynx_user_email") || "").toLowerCase();
      if (email && ADMIN_EMAIL_ALLOWLIST.includes(email)) return true;
      if (payload?.app_metadata?.is_admin === true) return true;
      return false;
    } catch (_) {
      return false;
    }
  }

  function getSessionUserId() {
    return decodeJwtPayload(getAuthToken())?.sub || "";
  }

  function generateSlug() {
    const buf = new Uint8Array(SLUG_LEN);
    crypto.getRandomValues(buf);
    let out = "";
    for (let i = 0; i < SLUG_LEN; i += 1) {
      out += SLUG_ALPHABET[buf[i] % SLUG_ALPHABET.length];
    }
    return out;
  }

  function normalizeTargetUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return raw;
    return `https://${raw}`;
  }

  function isValidHttpUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  async function loadConfig() {
    try {
      const res = await fetch("/config.json", { cache: "no-store", signal: AbortSignal.timeout(15000) });
      return res.ok ? await res.json() : {};
    } catch (_) {
      return {};
    }
  }

  async function refreshRemoteEntitlement() {
    if (!hasFreshAuth()) return;
    const uid = getSessionUserId();
    if (!uid) return;
    const cfg = await loadConfig();
    const supabaseUrl = String(cfg.supabaseUrl || cfg.supabase_url || "").replace(/\/$/, "");
    const anonKey = cfg.supabaseAnonKey || cfg.anonKey || "";
    const token = getAuthToken();
    if (!supabaseUrl || !anonKey || !token) return;

    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=is_admin,plan,builder_plan,is_black_diamond`, {
        signal: AbortSignal.timeout(15000),
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
          Accept: "application/json"
        }
      });
      if (!res.ok) return;
      const rows = await res.json();
      const profile = Array.isArray(rows) ? rows[0] : null;
      if (!profile || !hasFreshAuth() || getSessionUserId() !== uid || getAuthToken() !== token) return;

      if (profile.is_admin) {
        remoteAdminBypass = true;
        isAdminBypass = true;
        currentPlan = "studio";
        try {
          localStorage.setItem("volynx_is_admin", "1");
          localStorage.setItem("volynx_is_admin_ts", String(Date.now()));
        } catch (_) {}
      } else if (profile.is_black_diamond) {
        remoteAdminBypass = true;
        isAdminBypass = true;
        currentPlan = "studio";
      } else {
        remoteAdminBypass = false;
        remotePlan = normalizePlan(profile.builder_plan);
      }

      refreshPlan();
      renderPlans();
      syncAccountBar();
      schedulePreview();
    } catch (err) {
      console.warn("[qrgen] entitlement refresh failed", err);
    }
  }

  function dynamicMessage(text, kind) {
    const el = $("qgDynamicMessage");
    if (!el) return;
    el.textContent = text || "";
    el.dataset.kind = kind || "";
  }

  function setDynamicShortUrl(url) {
    const el = $("qgDynamicShortUrl");
    if (el) el.value = url || "";
  }

  function getDynamicShortUrl() {
    return getFieldValue("qgDynamicShortUrl", "").trim();
  }

  async function fetchQrProfile(cfg, session) {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(session.user.id)}&select=plan,builder_plan,is_admin,is_black_diamond`, {
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${session.access_token}`,
        Accept: "application/json"
      }
    });
    if (!res.ok) return { plan: "free", is_admin: false, is_black_diamond: false };
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0] : { plan: "free", is_admin: false, is_black_diamond: false };
  }

  async function fetchActiveQrCount(cfg, session) {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/qr_codes?owner_id=eq.${encodeURIComponent(session.user.id)}&status=in.(active,paused,grace)&select=id`, {
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${session.access_token}`,
        Prefer: "count=exact"
      }
    });
    if (!res.ok) return 0;
    const rows = await res.json();
    return Array.isArray(rows) ? rows.length : 0;
  }

  function updateDynamicQuota(used, limit) {
    const el = $("qgDynamicQuota");
    if (!el) return;
    el.textContent = limit === -1
      ? tq("dynamic.quota_unlimited", "Unlimited dynamic QRs")
      : tq("dynamic.quota", `${used}/${limit} active dynamic QRs`).replace("{used}", used).replace("{limit}", limit);
    el.dataset.state = limit !== -1 && used >= limit ? "full" : "ok";
  }

  async function refreshDynamicPanel() {
    const dynamicForm = $("qgDynamicForm");
    if (!dynamicForm || getMode() !== "dynamic") return;

    const login = $("qgDynamicLogin");
    const fields = $("qgDynamicFields");
    const session = await ensureSession();

    if (!session) {
      if (login) login.hidden = false;
      if (fields) fields.hidden = true;
      updateDynamicQuota(0, PLAN_LIMITS.free);
      return;
    }

    if (login) login.hidden = true;
    if (fields) fields.hidden = false;

    const cfg = await loadConfig();
    const supabaseUrl = String(cfg.supabaseUrl || cfg.supabase_url || "").replace(/\/$/, "");
    const supabaseAnonKey = cfg.supabaseAnonKey || cfg.anonKey || "";
    if (!supabaseUrl || !supabaseAnonKey) return;
    const normalizedCfg = { supabaseUrl, supabaseAnonKey };
    const profile = await fetchQrProfile(normalizedCfg, session);
    const resolvedPlan = normalizePlan(profile.builder_plan);
    const limit = profile.is_admin || profile.is_black_diamond ? -1 : (PLAN_LIMITS[resolvedPlan] ?? PLAN_LIMITS.free);
    const used = await fetchActiveQrCount(normalizedCfg, session);
    updateDynamicQuota(used, limit);
  }

  async function createDynamicQrRecord(targetUrl, label) {
    const session = await ensureSession();
    if (!session) {
      dynamicMessage(tq("dynamic.err_login", "Sign in to create editable dynamic QRs."), "warn");
      refreshDynamicPanel();
      return null;
    }

    const cfg = await loadConfig();
    const supabaseUrl = String(cfg.supabaseUrl || cfg.supabase_url || "").replace(/\/$/, "");
    const supabaseAnonKey = cfg.supabaseAnonKey || cfg.anonKey || "";
    if (!supabaseUrl || !supabaseAnonKey) {
      dynamicMessage(tq("dynamic.err_generic", "Could not create the dynamic QR. Try again."), "err");
      return null;
    }

    let lastError = "";
    for (let attempt = 0; attempt < MAX_COLLISION_RETRIES; attempt += 1) {
      const res = await fetch(`${supabaseUrl}/rest/v1/qr_codes`, {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
          Prefer: "return=representation"
        },
        body: JSON.stringify({
          owner_id: session.user.id,
          slug: generateSlug(),
          target_url: targetUrl,
          label: label || null
        })
      });

      if (res.ok) {
        const rows = await res.json();
        return Array.isArray(rows) ? rows[0] : null;
      }

      lastError = await res.text();
      if (lastError.includes("23505") || lastError.includes("qr_codes_slug_key")) continue;
      if (lastError.includes("qr_quota_exceeded")) {
        dynamicMessage(tq("dynamic.err_quota", "You hit your plan limit. Upgrade or pause one QR."), "warn");
        return null;
      }
      break;
    }

    console.error("[qrgen] dynamic QR create failed", lastError);
    dynamicMessage(
      lastError.includes("23505")
        ? tq("dynamic.err_collision", "Rare slug collision. Try again.")
        : tq("dynamic.err_generic", "Could not create the dynamic QR. Try again."),
      "err"
    );
    return null;
  }

  async function createDynamicQr() {
    if ($("qgCreateDynamicBtn")?.disabled) return;
    const targetInput = $("qgDynamicTarget");
    const labelInput = $("qgDynamicLabel");
    const btn = $("qgCreateDynamicBtn");
    const target = normalizeTargetUrl(targetInput?.value || "");
    const label = String(labelInput?.value || "").trim();

    if (targetInput) targetInput.value = target;
    if (!isValidHttpUrl(target)) {
      dynamicMessage(tq("dynamic.err_url", "Enter a valid http or https destination."), "warn");
      targetInput?.focus({ preventScroll: true });
      return;
    }

    const original = btn?.textContent;
    if (btn) {
      btn.disabled = true;
      btn.textContent = tq("dynamic.creating", "Creating...");
    }

    try {
      const created = await createDynamicQrRecord(target, label);
      if (!created?.slug) return;
      const shortUrl = `${QR_HOST}/${created.slug}`;
      setDynamicShortUrl(shortUrl);
      refreshSavedWorkspace();
      dynamicMessage(`${tq("dynamic.created", "Dynamic QR created:")} ${shortUrl}`, "ok");
      if (window.VxLab) {
        await window.VxLab.recordUsage?.("qr-gen", "dynamic", "completed", {
          quantity: 1,
          metadata: { mode: "dynamic", label: label || null },
        });
        VxLab.recordEvent("qr-gen", "dynamic", "Dynamic QR created");
        VxLab.savePreset("qr-gen", {
          mode: "dynamic",
          host: QR_HOST,
          label: label || "none",
        });
      }
      if (labelInput) labelInput.value = "";
      renderPreview();
      refreshDynamicPanel();
    } catch (error) {
      console.warn("[qrgen] dynamic QR creation failed", error);
      dynamicMessage(tq("dynamic.err_generic", "Could not create the dynamic QR. Try again."), "err");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = original || tq("dynamic.create_button", "Create managed QR");
      }
    }
  }

  function hasFreshAuth() {
    try {
      const token = getAuthToken();
      const payload = decodeJwtPayload(token);
      if (!payload?.exp) return false;
      return payload.exp * 1000 > Date.now() + 30000;
    } catch (_) {
      return false;
    }
  }

  function getAccountLabel() {
    try {
      const session = JSON.parse(localStorage.getItem("volynx_session") || "{}");
      const meta = session?.user?.user_metadata || {};
      const name = meta.full_name || meta.username || meta.name || "";
      const email = localStorage.getItem("volynx_user_email") || session?.user?.email || "";
      return name || email || "";
    } catch (_) {
      return localStorage.getItem("volynx_user_email") || "";
    }
  }

  function syncAccountBar() {
    const authed = hasFreshAuth();
    const html = document.documentElement;
    const body = document.body;
    html.classList.toggle("vx-authed", authed);
    body?.classList.toggle("vx-authed", authed);

    qa("[data-qg-auth]").forEach((el) => {
      const expected = el.getAttribute("data-qg-auth");
      el.hidden = expected === "in" ? !authed : authed;
    });

    const status = $("qgAccountStatus");
    if (status) {
      const lang = getLang();
      const label = getAccountLabel();
      if (authed) {
        status.textContent = label
          ? (lang === "pt" ? `Conectado como ${label}` : `Signed in as ${label}`)
          : (lang === "pt" ? "Conectado" : "Signed in");
      } else {
        status.textContent = lang === "pt" ? "Sem login ativo" : "Not signed in";
      }
    }

    syncAdminLinks();
  }

  function setRoleLink(role, href, label) {
    qa(`[data-qg-role-link="${role}"]`).forEach((el) => {
      el.setAttribute("href", href);
      if (label) el.textContent = label;
    });
  }

  function syncAdminLinks() {
    const admin = isAdminBypass || detectAdminHint();
    if (admin) {
      setRoleLink("profile", ADMIN_HOME_PATH, tq("account.admin", "Admin"));
      setRoleLink("codes", ADMIN_QR_MANAGER_PATH, tq("account.admin_codes", "QR Admin"));
      setRoleLink("dynamic-manager", ADMIN_QR_MANAGER_PATH, tq("dynamic.admin_manage", "Open QR admin"));
      return;
    }

    setRoleLink("profile", USER_PROFILE_PATH, tq("account.profile", "Profile"));
    setRoleLink("codes", USER_QR_MANAGER_PATH, tq("account.codes", "My QRs"));
    setRoleLink("dynamic-manager", USER_QR_MANAGER_PATH, tq("dynamic.manage", "Open dynamic QR manager"));
  }

  function signOutQrGen() {
    try { window.VxAuthBridge?.clear?.(); } catch (_) {}
    try { window.VxPlan?.clearCache?.(); } catch (_) {}
    try {
      [
        "volynx_access_token",
        "volynx_refresh_token",
        "volynx_session",
        "volynx_user_email",
        "volynx_plan_cache"
      ].forEach((key) => localStorage.removeItem(key));
    } catch (_) {}

    document.documentElement.classList.remove("vx-authed");
    document.body?.classList.remove("vx-authed");
    remotePlan = "";
    remoteAdminBypass = false;
    isAdminBypass = false;
    currentPlan = "free";
    refreshPlan();
    renderPlans();
    syncAccountBar();
    refreshDynamicPanel();
    refreshSavedWorkspace();
    setMessage(getLang() === "pt" ? "Sessão encerrada." : "Signed out.", "ok");
  }

  function canAccess(requiredPlan) {
    if (isAdminBypass || detectAdminHint()) return true;
    return PLAN_ORDER[currentPlan] >= PLAN_ORDER[requiredPlan || "free"];
  }

  function getLang() {
    try {
      const lang = localStorage.getItem("volynx_lang") || document.documentElement.lang || "en";
      return String(lang).toLowerCase().startsWith("pt") ? "pt" : "en";
    } catch (_) {
      return "en";
    }
  }

  function applyLocalI18n() {
    const lang = getLang();
    const dict = I18N[lang] || {};
    qa("[data-qg-i18n]").forEach((el) => {
      const key = el.getAttribute("data-qg-i18n");
      if (!el.dataset.qgDefaultText) el.dataset.qgDefaultText = el.textContent;
      const fallback = lang === "en" ? el.dataset.qgDefaultText : "";
      el.textContent = dict[key] || fallback || el.textContent;
    });
  }

  function tq(key, fallback) {
    const dict = I18N[getLang()] || {};
    return dict[key] || fallback;
  }

  function getFieldValue(id, fallback) {
    const el = $(id);
    return el ? el.value : fallback;
  }

  function getMode() {
    return q('input[name="qrMode"]:checked')?.value || "static";
  }

  function getState() {
    return {
      projectName: getFieldValue("qgProjectName", "Campaign QR").trim() || "Campaign QR",
      mode: getMode(),
      content: getFieldValue("qgContent", "").trim(),
      dynamicTarget: getFieldValue("qgDynamicTarget", "").trim(),
      dynamicLabel: getFieldValue("qgDynamicLabel", "").trim(),
      dynamicShortUrl: getDynamicShortUrl(),
      dotsType: getFieldValue("qgDotsType", "rounded"),
      cornerStyle: getFieldValue("qgCornerStyle", "extra-rounded"),
      colorMode: getFieldValue("qgColorMode", "solid"),
      dotColor: getFieldValue("qgDotColor", "#111827"),
      dotColor2: getFieldValue("qgDotColor2", "#20e3b2"),
      metallicPreset: getFieldValue("qgMetallicPreset", "chrome"),
      bgColor: getFieldValue("qgBgColor", "#ffffff"),
      previewSize: numberValue("qgPreviewSize", 320),
      exportSize: getFieldValue("qgExportFormat", "png") === "png" ? 1024 : numberValue("qgExportSize", 1024),
      margin: numberValue("qgMargin", 12),
      logoSize: numberValue("qgLogoSize", 0.22),
      logoMargin: numberValue("qgLogoMargin", 10),
      errorCorrection: getFieldValue("qgErrorCorrection", "H"),
      exportFormat: getFieldValue("qgExportFormat", "png"),
      transparent: $("qgTransparent")?.checked || false,
      logoDataUrl
    };
  }

  function numberValue(id, fallback) {
    const n = Number(getFieldValue(id, fallback));
    return Number.isFinite(n) ? n : fallback;
  }

  function getQrData(state, mode) {
    if (state.mode === "dynamic") return state.dynamicShortUrl || `${QR_HOST}/preview`;
    return state.content || DEFAULT_DATA;
  }

  function makeGradient(c1, c2) {
    return {
      type: "linear",
      rotation: Math.PI / 4,
      colorStops: [
        { offset: 0, color: c1 },
        { offset: 1, color: c2 }
      ]
    };
  }

  function makeMetallicGradient(preset) {
    const palettes = {
      chrome: ["#f8fafc", "#94a3b8", "#ffffff", "#475569", "#dbeafe"],
      gold: ["#fff7cc", "#f5c451", "#fff2a8", "#a16207", "#fde68a"],
      rose: ["#ffe4e6", "#fb7185", "#fff1f2", "#9f1239", "#fecdd3"],
      volynx: ["#eaffff", "#7df9ff", "#20e3b2", "#148ea9", "#f8fafc"]
    };
    const colors = palettes[preset] || palettes.chrome;
    return {
      type: "linear",
      rotation: Math.PI / 4,
      colorStops: colors.map((color, index) => ({
        offset: index / (colors.length - 1),
        color
      }))
    };
  }

  function colorOptionsForState(state) {
    if (state.colorMode === "solid") {
      return { color: state.dotColor };
    }
    if (state.colorMode === "metallic") {
      return { gradient: makeMetallicGradient(state.metallicPreset) };
    }
    return { gradient: makeGradient(state.dotColor, state.dotColor2) };
  }

  function getPreviewState(state) {
    if (isAdminBypass || detectAdminHint()) return state;
    const preview = { ...state };

    if (!canAccess("launch") && preview.colorMode === "gradient") preview.colorMode = "solid";
    if (!canAccess("pro") && preview.colorMode === "metallic") preview.colorMode = "solid";
    if (!canAccess("launch") && preview.dotsType === "classy") preview.dotsType = "rounded";
    if (!canAccess("pro") && preview.dotsType === "extra-rounded") preview.dotsType = "rounded";
    if (!canAccess("pro") && preview.cornerStyle === "dot") preview.cornerStyle = "extra-rounded";
    if (!canAccess("pro")) {
      preview.logoDataUrl = "";
      preview.transparent = false;
    }
    return preview;
  }

  function buildQrOptions(state, context) {
    const mode = context?.mode || "preview";
    const sourceState = mode === "preview" ? getPreviewState(state) : state;
    const size = context?.size || (mode === "preview" ? sourceState.previewSize : sourceState.exportSize);
    const bg = sourceState.transparent && mode === "export" ? "rgba(255,255,255,0)" : sourceState.bgColor;
    const data = getQrData(sourceState, mode);
    const colorOptions = colorOptionsForState(sourceState);

    return {
      width: size,
      height: size,
      type: context?.type || "canvas",
      data,
      margin: sourceState.margin,
      image: sourceState.logoDataUrl || undefined,
      qrOptions: {
        errorCorrectionLevel: sourceState.errorCorrection || "H"
      },
      dotsOptions: {
        type: sourceState.dotsType,
        ...colorOptions
      },
      cornersSquareOptions: {
        type: sourceState.cornerStyle || "extra-rounded",
        ...colorOptions
      },
      cornersDotOptions: {
        type: sourceState.cornerStyle === "dot" ? "dot" : "square",
        ...colorOptions
      },
      backgroundOptions: {
        color: bg
      },
      imageOptions: {
        crossOrigin: "anonymous",
        margin: sourceState.logoMargin,
        imageSize: sourceState.logoSize
      }
    };
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    const box = $("qgPreview");
    box?.classList.add("is-updating");
    previewTimer = setTimeout(renderPreview, DEBOUNCE_MS);
  }

  function renderPreview() {
    const box = $("qgPreview");
    if (!box || typeof QRCodeStyling === "undefined") return;
    const state = getState();
    const options = buildQrOptions(state, { mode: "preview", size: state.previewSize });

    try {
      if (!previewQr) {
        previewQr = new QRCodeStyling(options);
        box.innerHTML = "";
        previewQr.append(box);
      } else if (previewQr.update) {
        previewQr.update(options);
      } else {
        previewQr = new QRCodeStyling(options);
        box.innerHTML = "";
        previewQr.append(box);
      }
    } catch (err) {
      console.error("[qrgen] preview render failed", err);
      box.innerHTML = "";
      previewQr = new QRCodeStyling(options);
      previewQr.append(box);
    }

    box.classList.remove("is-updating");
    updateNotices(state);
    updateLocks();
    updatePreviewGate(state);
  }

  function updateNotices(state) {
    const example = !state.content && state.mode !== "dynamic";
    const dynamic = state.mode === "dynamic";
    const notice = $("qgPreviewNote");
    const inline = $("qgExampleNotice");
    const text = dynamic
      ? state.dynamicShortUrl
        ? tq("runtime.dynamic_ready", "Managed dynamic QR ready. Export now uses the editable VOLYNX short link.")
        : tq("runtime.dynamic_before_print", "Create the managed QR before printing so future destination edits stay possible.")
      : example
        ? tq("content.example", "Preview example: enter your content to customize it.")
        : tq("runtime.live_preview", "Live preview. Export generates the final file at the selected quality.");

    if (notice) notice.textContent = text;
    if (inline) inline.textContent = text;

    const warnings = buildWarnings(getPreviewState(state));
    renderWarnings(warnings);

    const health = $("qgHealthBadge");
    if (health) {
      health.textContent = warnings.length ? "Check scan safety" : "Scan-ready";
      health.dataset.state = warnings.length ? "warn" : "ok";
    }
  }

  function buildWarnings(state) {
    const warnings = [];
    if (state.mode === "dynamic" && !state.dynamicShortUrl) {
      warnings.push("Create the managed QR before exporting so the printed code uses the editable short link.");
    }
    if (state.colorMode === "solid" && !state.transparent) {
      const ratio = contrastRatio(state.dotColor, state.bgColor);
      if (ratio < 3.2) warnings.push("Low contrast may make this QR Code harder to scan.");
    }
    if (state.margin < 8) warnings.push("Small margins can hurt scans on print. Keep a quiet zone around the QR.");
    if (state.logoDataUrl && state.logoSize > 0.30 && state.errorCorrection !== "H") {
      warnings.push("Large center logos scan better with brand-safe error correction.");
    }
    if (state.colorMode === "gradient") warnings.push("Gradient QRs should be tested on the final printed size.");
    if (state.colorMode === "metallic") warnings.push("Metallic QRs look premium, but test the final file on the real print material before production.");
    return warnings;
  }

  function renderWarnings(warnings) {
    const wrap = $("qgWarnings");
    if (!wrap) return;
    wrap.innerHTML = warnings.map((w) => `<div class="qrgen-warning">${escapeHtml(w)}</div>`).join("");
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "").trim();
    if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function luminance(rgb) {
    if (!rgb) return 0;
    const values = [rgb.r, rgb.g, rgb.b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    });
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  }

  function contrastRatio(a, b) {
    const l1 = luminance(hexToRgb(a));
    const l2 = luminance(hexToRgb(b));
    const light = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (light + 0.05) / (dark + 0.05);
  }

  function updateLocks() {
    const state = getState();
    const selectedLocks = getSelectedLockedFeatures(state);
    const message = $("qgMessage");
    if (!message || document.activeElement === message) return;
    if (message.textContent.trim()) return;
    if (selectedLocks.length) {
      setMessage(`${selectedLocks[0].label} is available on QRGen ${PLAN_LABELS[selectedLocks[0].plan]}. ${tq("preview.locked_message", "This premium feature is hidden from the Free preview. Upgrade to apply it.")}`, "warn", false);
    }
  }

  function getSelectedLockedFeatures(state) {
    const locks = [];
    if (state.dotsType === "classy" && !canAccess("launch")) locks.push({ plan: "launch", label: "Classy dot style" });
    if (state.dotsType === "extra-rounded" && !canAccess("pro")) locks.push({ plan: "pro", label: "Extra-rounded dot style" });
    if (state.cornerStyle === "dot" && !canAccess("pro")) locks.push({ plan: "pro", label: "Dot corner style" });
    if (state.colorMode === "gradient" && !canAccess("launch")) locks.push({ plan: "launch", label: "Gradient styles" });
    if (state.colorMode === "metallic" && !canAccess("pro")) locks.push({ plan: "pro", label: "Metallic styles" });
    if (state.exportFormat === "png-hd" && !canAccess("launch")) locks.push({ plan: "launch", label: "HD PNG export" });
    if (state.exportFormat === "svg" && !canAccess("pro")) locks.push({ plan: "pro", label: "SVG export" });
    if (state.exportSize >= 2048 && !canAccess("launch")) locks.push({ plan: "launch", label: "2048px export" });
    if (state.exportSize >= 4096 && !canAccess("pro")) locks.push({ plan: "pro", label: "4096px export" });
    if (state.transparent && !canAccess("pro")) locks.push({ plan: "pro", label: "Transparent background" });
    if (state.logoDataUrl && !canAccess("pro")) locks.push({ plan: "pro", label: "Logo export" });
    return locks;
  }

  function isPremiumExportRequest(state) {
    return state.exportFormat === "png-hd"
      || state.exportFormat === "svg"
      || state.exportSize >= 2048
      || state.colorMode === "gradient"
      || state.colorMode === "metallic"
      || state.dotsType === "classy"
      || state.dotsType === "extra-rounded"
      || state.cornerStyle === "dot"
      || state.transparent
      || Boolean(state.logoDataUrl);
  }

  async function requestPremiumExport(state) {
    const session = await ensureSession();
    if (!session) {
      setMessage(getLang() === "pt"
        ? "Entre na sua conta para confirmar a autorização desta exportação premium."
        : "Sign in to confirm authorization for this premium export.", "warn", false);
      window.VxLab?.confirmLogin?.(
        window.VxLab?.currentReturnPath?.() || "/qrgen/",
        getLang() === "pt"
          ? "Entre para exportar recursos premium. Você voltará ao QRGen depois do login."
          : "Sign in to export premium features. You will return to QRGen after login."
      );
      return false;
    }

    const cfg = await loadConfig();
    const functionsUrl = String(cfg.functionsUrl || `${String(cfg.supabaseUrl || "").replace(/\/$/, "")}/functions/v1`).replace(/\/$/, "");
    if (!functionsUrl || functionsUrl === "/functions/v1") {
      setMessage(getLang() === "pt"
        ? "Não foi possível confirmar a autorização premium. Tente novamente em instantes."
        : "Premium authorization could not be confirmed. Please try again in a moment.", "err", false);
      return false;
    }

    try {
      const response = await fetch(`${functionsUrl}/qrgen-export`, {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          request: {
            content: getQrData(state, "export"),
            mode: state.mode,
            dynamicShortUrl: state.dynamicShortUrl,
            format: state.exportFormat,
            exportFormat: state.exportFormat,
            exportSize: state.exportSize,
            margin: state.margin,
            colorMode: state.colorMode,
            dotColor: state.dotColor,
            dotColor2: state.dotColor2,
            metallicPreset: state.metallicPreset,
            bgColor: state.bgColor,
            dotsType: state.dotsType,
            cornerStyle: state.cornerStyle,
            transparent: state.transparent,
            logoDataUrl: state.logoDataUrl,
            logoSize: state.logoSize,
            logoMargin: state.logoMargin,
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.error === "plan_required") {
          const required = PLAN_LABELS[normalizePlan(data.required_plan)] || "paid plan";
          const message = getLang() === "pt"
            ? `Esta exportação exige QRGen ${required}. O arquivo premium não foi gerado.`
            : `This export requires QRGen ${required}. The premium file was not generated.`;
          setMessage(message, "warn", false);
          window.VxLab?.confirmUpgrade?.(`${message}\n\n${getLang() === "pt" ? "Clique em OK para ver os planos." : "Click OK to view plans."}`);
        } else {
          setMessage(getLang() === "pt"
            ? "Não foi possível confirmar sua autorização premium. Nenhum arquivo foi gerado."
            : "Premium authorization could not be confirmed. No file was generated.", "err", false);
        }
        return false;
      }

      if (!data.ok || !data.svg) throw new Error("Invalid premium export response");
      // Authorization stays server-side. Render the approved settings with the
      // same engine as the preview so dot styles, corners and margins match.
      const extension = state.exportFormat === "svg" ? "svg" : "png";
      const renderer = new QRCodeStyling(buildQrOptions(state, {
        mode: "export",
        size: state.exportSize,
        type: extension === "svg" ? "svg" : "canvas",
      }));
      const output = await renderer.getRawData(extension);
      if (!output?.size) throw new Error("Empty QR export");
      saveBlob(output, data.filename || `volynx-qrgen-premium.${state.exportFormat === "svg" ? "svg" : "png"}`);
      try {
        await window.VxLab?.recordEvent?.("qr-gen", "export", `${state.exportFormat.toUpperCase()} premium export authorized by server`);
        await window.VxLab?.savePreset?.("qr-gen", {
          mode: state.mode,
          format: state.exportFormat,
          color: state.colorMode,
          size: String(state.exportSize),
          payment: "plan/server-authorized",
        });
      } catch (error) {
        console.warn("[qrgen] premium export metadata logging failed", error);
      }
      setMessage(getLang() === "pt" ? "Exportação premium concluída. Teste o QR antes de enviar para impressão." : "Premium export complete. Test the QR before sending to print.", "ok");
      showExportSuccess();
      return true;
    } catch (error) {
      console.error("[qrgen] premium export failed", error);
      setMessage(getLang() === "pt"
        ? "A exportação premium está indisponível. Nenhum arquivo foi gerado. Tente novamente."
        : "Premium export is unavailable. No file was generated. Please try again.", "err", false);
      return false;
    }
  }

  function updatePreviewGate(state) {
    const gate = $("qgPreviewGate");
    if (!gate) return;
    const locked = getSelectedLockedFeatures(state);
    gate.hidden = !locked.length;
    if (!locked.length) return;

    const kicker = $("qgPreviewGateEyebrow");
    const title = $("qgPreviewGateTitle");
    const copy = $("qgPreviewGateCopy");
    const cta = $("qgPreviewGateCta");
    if (kicker) kicker.textContent = tq("preview.locked_kicker", "Limited preview");
    if (title) title.textContent = tq("preview.locked_title", "Premium features are hidden from the Free preview.");
    if (copy) copy.textContent = tq("preview.locked_copy", "This preview stays basic. Upgrade to apply the selected feature and export it.");
    if (cta) {
      cta.textContent = tq("preview.locked_cta", "View plans");
      cta.href = "/pricing/#qrgen-plans";
    }
  }

  function updatePlanLocks() {
    qa("[data-plan-required]").forEach((el) => {
      const required = normalizePlan(el.getAttribute("data-plan-required"));
      const locked = !canAccess(required);
      el.disabled = locked;
      el.classList.toggle("is-locked", locked);
      if (locked) el.title = `QRGen ${PLAN_LABELS[required]} required`;
      else el.removeAttribute("title");
    });

    ["qgDotsType", "qgCornerStyle", "qgColorMode", "qgExportFormat", "qgExportSize"].forEach((id) => {
      const select = $(id);
      const selected = select?.selectedOptions?.[0];
      if (!select || !selected?.disabled) return;
      const fallback = Array.from(select.options).find((option) => !option.disabled);
      if (fallback) select.value = fallback.value;
    });

    const transparent = $("qgTransparent");
    if (transparent && !canAccess("pro")) transparent.checked = false;
    updateConditionalControls();
  }

  function validateExport(state) {
    if (state.mode === "dynamic" && !state.dynamicShortUrl) {
      return {
        ok: false,
        kind: "warn",
        message: "Create the managed dynamic QR first. Export must use the editable VOLYNX short link, not a preview."
      };
    }
    const locked = getSelectedLockedFeatures(state);
    if (locked.length) {
      const item = locked[0];
      if (canUseVxForLockedExport(state, locked)) {
        return {
          ok: false,
          kind: "warn",
          action: "vx_svg_export",
          cost: VX_SVG_EXPORT_COST,
          message: `SVG vector export is included in QRGen Pro, or you can use ${VX_SVG_EXPORT_COST} VX for this export only.`
        };
      }
      return {
        ok: false,
        kind: "warn",
        action: "upgrade",
        message: `${item.label} is available on QRGen ${PLAN_LABELS[item.plan]}. Use the available free export or upgrade to unlock it.`
      };
    }
    if (currentPlan === "free" && getUsage().used >= FREE_EXPORT_LIMIT) {
      return {
        ok: false,
        kind: "warn",
        action: window.VxLab?.hasAccessToken() ? "upgrade" : "login",
        message: `Free export limit reached for this week (${FREE_EXPORT_LIMIT}). QRGen Launch unlocks a production workflow.`
      };
    }
    return { ok: true };
  }

  function canUseVxForLockedExport(state, locked) {
    // Keep the one-off VX path closed until it can receive the same
    // server-authorized export receipt as plan-based premium exports.
    return false;
  }

  async function spendVxForSvgExport(state) {
    if (!window.VxLab || typeof window.VxLab.spendVxAction !== "function") {
      setMessage("VX checkout is not ready yet. Try again in a moment or use QRGen Pro.", "err");
      return false;
    }
    const result = await window.VxLab.spendVxAction({
      tool: "qr-gen",
      action: "svg_export",
      actionClass: "pro",
      tokens: VX_SVG_EXPORT_COST,
      title: "Use VX for SVG export?",
      message: `SVG is included in QRGen Pro. You can also spend ${VX_SVG_EXPORT_COST} VX now to export this one SVG without changing your plan.`,
      loginMessage: `Sign in to use ${VX_SVG_EXPORT_COST} VX for SVG export. You will return to QRGen after login.`,
      description: `QRGen SVG export: ${state.projectName || "QR project"}`
    });
    if (!result.ok) {
      if (result.error === "cancelled") {
        setMessage("SVG export cancelled. You can use PNG standard for free or upgrade to QRGen Pro.", "warn");
      } else if (result.error === "not_authenticated") {
        setMessage(`Sign in to use ${VX_SVG_EXPORT_COST} VX for SVG export.`, "warn", false);
      } else {
        setMessage(result.error === "insufficient_balance"
          ? `Not enough VX for SVG export. This action needs ${VX_SVG_EXPORT_COST} VX.`
          : "Could not spend VX for SVG export. Try again.",
          "err",
          false
        );
      }
      return false;
    }
    setMessage(`VX confirmed. ${result.spent || VX_SVG_EXPORT_COST} VX used for this SVG export.`, "ok", false);
    return true;
  }

  function getUsage() {
    try {
      const raw = localStorage.getItem(USAGE_STORAGE_KEY);
      const week = weekKey();
      if (!raw) return { week, used: 0 };
      const parsed = JSON.parse(raw);
      return parsed.week === week ? parsed : { week, used: 0 };
    } catch (_) {
      return { week: weekKey(), used: 0 };
    }
  }

  function incrementUsage() {
    const usage = getUsage();
    usage.used += 1;
    try { localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(usage)); } catch (_) {}
  }

  function fileNameForState(state) {
    return `volynx-qrgen-${state.projectName || "qr"}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "volynx-qrgen";
  }

  function saveBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function showExportSuccess() {
    window.VxLab?.notifySuccess?.({
      kind: "export",
      tool: "qr-gen",
      event: "qr_export_success"
    });
  }

  let exportInProgress = false;

  async function exportFinal() {
    if (exportInProgress) return;
    exportInProgress = true;
    const button = $("qgExportBtn");
    const label = button?.textContent;
    if (button) {
      button.disabled = true;
      button.textContent = getLang() === "pt" ? "Exportando..." : "Exporting...";
      button.setAttribute("aria-busy", "true");
    }
    setMessage(getLang() === "pt" ? "Preparando exportação..." : "Preparing export...", "info", false);
    try {
      await performExport();
    } catch (error) {
      console.error("[qrgen] export failed", error);
      setMessage(getLang() === "pt"
        ? "Não foi possível exportar. Verifique sua conexão e tente novamente."
        : "Export failed. Check your connection and try again.", "err", false);
    } finally {
      exportInProgress = false;
      if (button) {
        button.disabled = false;
        button.textContent = label;
        button.removeAttribute("aria-busy");
      }
    }
  }

  async function performExport() {
    await refreshRemoteEntitlement();
    const state = getState();
    const validation = validateExport(state);
    if (!validation.ok) {
      if (validation.action === "vx_svg_export") {
        setMessage(validation.message, validation.kind || "warn", false);
        const paidWithVx = await spendVxForSvgExport(state);
        if (!paidWithVx) return;
        await exportQrFile(state, { vxCost: VX_SVG_EXPORT_COST });
        return;
      }
      if (validation.action === "upgrade" && isPremiumExportRequest(state)) {
        await requestPremiumExport(state);
        return;
      }
      if (validation.action === "login" && window.VxLab) {
        VxLab.confirmLogin(
          VxLab.currentReturnPath(),
          "Sign in to continue exporting in QRGen. You will return to this editor after login."
        );
        return;
      }
      if (validation.action === "upgrade" && window.VxLab) {
        setMessage(validation.message, validation.kind || "warn", false);
        VxLab.confirmUpgrade(`${validation.message}\n\nClick OK to see upgrade options.`);
        return;
      }
      setMessage(validation.message, validation.kind || "warn");
      return;
    }

    if (isPremiumExportRequest(state)) {
      await requestPremiumExport(state);
      return;
    }
    await exportQrFile(state);
  }

  async function exportQrFile(state, options) {
    const exportOptions = options || {};
    const btn = $("qgExportBtn");
    const original = btn?.textContent;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Exporting...";
    }

    try {
      const size = state.exportFormat === "png" ? 1024 : state.exportSize;
      const extension = state.exportFormat === "svg" ? "svg" : "png";
      const exportQr = new QRCodeStyling(buildQrOptions(state, { mode: "export", size, type: extension === "svg" ? "svg" : "canvas" }));

      if (exportQr.getRawData) {
        const blob = await exportQr.getRawData(extension);
        if (!blob?.size) throw new Error("Empty QR export");
        if (blob) {
          saveBlob(blob, `${fileNameForState(state)}.${extension}`);
          incrementUsage();
          if (window.VxLab) {
            await Promise.resolve(window.VxLab.recordUsage?.("qr-gen", "export", "completed", {
              quantity: 1,
              output_bytes: blob.size,
              metadata: { format: extension, size, paid_with_vx: Boolean(exportOptions.vxCost) },
            })).catch(error => console.warn("[qrgen] usage logging failed", error));
            VxLab.recordEvent("qr-gen", "export", exportOptions.vxCost ? `${extension.toUpperCase()} exported via VX` : `${extension.toUpperCase()} exported`);
            VxLab.savePreset("qr-gen", {
              mode: state.mode,
              format: extension,
              color: state.colorMode,
              size: String(size),
              payment: exportOptions.vxCost ? `${exportOptions.vxCost} VX` : "plan/free",
            });
          }
          setMessage(exportOptions.vxCost
            ? `Export complete. ${exportOptions.vxCost} VX used for this SVG export. Test the QR before sending to print.`
            : "Export complete. Test the QR before sending to print.",
            "ok"
          );
          showExportSuccess();
          return;
        }
      }

      await exportQr.download({ name: fileNameForState(state), extension });
      incrementUsage();
      if (window.VxLab) {
        await Promise.resolve(window.VxLab.recordUsage?.("qr-gen", "export", "completed", {
          quantity: 1,
          metadata: { format: extension, size, paid_with_vx: Boolean(exportOptions.vxCost) },
        })).catch(error => console.warn("[qrgen] usage logging failed", error));
        VxLab.recordEvent("qr-gen", "export", exportOptions.vxCost ? `${extension.toUpperCase()} exported via VX` : `${extension.toUpperCase()} exported`);
        VxLab.savePreset("qr-gen", {
          mode: state.mode,
          format: extension,
          color: state.colorMode,
          size: String(size),
          payment: exportOptions.vxCost ? `${exportOptions.vxCost} VX` : "plan/free",
        });
      }
      setMessage(exportOptions.vxCost
        ? `Export complete. ${exportOptions.vxCost} VX used for this SVG export. Test the QR before sending to print.`
        : "Export complete. Test the QR before sending to print.",
        "ok"
      );
      showExportSuccess();
    } catch (err) {
      console.error("[qrgen] export failed", err);
      setMessage(getLang() === "pt" ? "Não foi possível exportar este QR. Tente PNG padrão ou simplifique o design." : "Could not export this QR. Try PNG standard or simplify the design.", "err", false);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = original || "Export final QR";
      }
    }
  }

  function setMessage(text, kind, clearLater = true) {
    const el = $("qgMessage");
    if (!el) return;
    clearTimeout(setMessage.timer);
    el.textContent = text || "";
    el.dataset.kind = kind || "";
    if (clearLater && text) {
      setMessage.timer = setTimeout(() => {
        if (el.textContent === text) {
          el.textContent = "";
          el.dataset.kind = "";
        }
      }, 6000);
    }
  }

  function getProjects() {
    try {
      const raw = localStorage.getItem(QRGEN_STORAGE_KEY);
      const rows = raw ? JSON.parse(raw) : [];
      return Array.isArray(rows) ? rows : [];
    } catch (_) {
      return [];
    }
  }

  function saveProjects(rows) {
    try {
      localStorage.setItem(QRGEN_STORAGE_KEY, JSON.stringify(rows));
      return true;
    } catch (_) {
      setMessage(getLang() === "pt"
        ? "Não foi possível salvar. O armazenamento deste navegador está cheio ou indisponível."
        : "Could not save. Browser storage is full or unavailable.", "err", false);
      return false;
    }
  }

  function clearRestoreParam(name) {
    if (!window.history?.replaceState) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete(name);
      history.replaceState({}, "", url.pathname + url.search + url.hash);
    } catch (_) {}
  }

  function restoreProjectFromUrl(finalAttempt) {
    let projectId = "";
    try {
      projectId = new URLSearchParams(window.location.search).get("project") || "";
    } catch (_) {}
    if (!projectId) return false;

    const row = getWorkspaceProjects().find((item) => item?.id === projectId);
    if (!row) {
      if (finalAttempt || !getAuthToken()) {
        clearRestoreParam("project");
        setMessage(tq("projects.not_found", "Saved project was not found in this workspace."), "warn");
      }
      return false;
    }

    clearRestoreParam("project");
    activeProjectId = row.managed ? null : row.id;
    applyState(row.state);
    setMessage(tq("projects.loaded", "Project loaded."), "ok");
    return true;
  }

  async function saveProject() {
    const state = getState();
    const rows = getProjects();
    if (currentPlan === "free" && !rows.some((row) => row.id === activeProjectId) && rows.length >= SAVE_LIMIT_FREE) {
      setMessage(`Free project limit reached (${SAVE_LIMIT_FREE}). QRGen Launch unlocks more saved drafts.`, "warn");
      return;
    }

    const now = new Date().toISOString();
    const storedState = {
      ...state,
      logoDataUrl: state.logoDataUrl && state.logoDataUrl.length < 700000 ? state.logoDataUrl : ""
    };

    const previousProjectId = activeProjectId;
    if (activeProjectId && !rows.some((row) => row.id === activeProjectId)) activeProjectId = null;
    if (activeProjectId) {
      const idx = rows.findIndex((row) => row.id === activeProjectId);
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], name: state.projectName, state: storedState, updated_at: now };
      }
    } else {
      activeProjectId = crypto.randomUUID ? crypto.randomUUID() : `qg_${Date.now()}`;
      rows.unshift({
        id: activeProjectId,
        name: state.projectName,
        state: storedState,
        created_at: now,
        updated_at: now
      });
    }

    if (!saveProjects(rows)) {
      activeProjectId = previousProjectId;
      return;
    }
    const savedProject = rows.find((item) => item.id === activeProjectId);
    renderProjects();
    let synced = false;
    if (savedProject && window.VxLab?.syncArtifact) {
      try { synced = await VxLab.syncArtifact("qr-project", savedProject); } catch (_) {}
    }
    if (savedProject) {
      window.VxContinuity?.record?.({
        surface: "qrgen",
        resourceKey: savedProject.id,
        title: savedProject.name || "QR project",
        detail: savedProject.state?.mode === "dynamic" ? "Managed QR campaign ready to continue." : "QR design saved and ready to continue.",
        path: `/qrgen/?project=${encodeURIComponent(savedProject.id)}`,
        actionLabel: "Continue design",
        status: "draft",
        metadata: { mode: savedProject.state?.mode || "static" }
      });
    }
    renderProjects();
    if (window.VxLab) {
      window.VxLab.recordUsage?.("qr-gen", "save", "completed", {
        quantity: 1,
        metadata: { mode: state.mode, format: state.exportFormat },
      });
      VxLab.recordEvent("qr-gen", "save", "QR draft saved");
      VxLab.savePreset("qr-gen", {
        mode: state.mode,
        format: state.exportFormat,
        color: state.colorMode,
        dots: state.dotsType,
      });
    }
    const savedMessage = synced
      ? (getLang() === "pt" ? "QR salvo na sua conta e neste navegador." : "QR saved to your account and this browser.")
      : (getLang() === "pt" ? "QR salvo neste navegador. Entre e salve novamente para confirmar a cópia na sua conta." : "QR saved in this browser. Sign in and save again to confirm the account copy.");
    setMessage(savedMessage, synced ? "ok" : "warn", false);
    window.VxLab?.notifySuccess?.({
      kind: "save",
      tool: "qr-gen",
      event: "qr_project_save_success"
    });
  }

  function applyState(state) {
    if (!state) return;
    setValue("qgProjectName", state.projectName || "Campaign QR");
    setValue("qgContent", state.content || "");
    setValue("qgDynamicTarget", state.dynamicTarget || "");
    setValue("qgDynamicLabel", state.dynamicLabel || "");
    setDynamicShortUrl(state.dynamicShortUrl || "");
    setRadio("qrMode", state.mode || "static");
    setValue("qgDotsType", state.dotsType || "rounded");
    setValue("qgCornerStyle", state.cornerStyle || "extra-rounded");
    setValue("qgColorMode", state.colorMode || "solid");
    setValue("qgDotColor", state.dotColor || "#111827");
    setValue("qgDotColor2", state.dotColor2 || "#20e3b2");
    setValue("qgMetallicPreset", state.metallicPreset || "chrome");
    setValue("qgBgColor", state.bgColor || "#ffffff");
    setValue("qgPreviewSize", state.previewSize || 320);
    setValue("qgExportSize", state.exportSize || 1024);
    setValue("qgMargin", state.margin ?? 12);
    setValue("qgLogoSize", state.logoSize || 0.22);
    setValue("qgLogoMargin", state.logoMargin ?? 10);
    setValue("qgErrorCorrection", state.errorCorrection || "H");
    setValue("qgExportFormat", state.exportFormat || "png");
    const transparent = $("qgTransparent");
    if (transparent) transparent.checked = !!state.transparent;
    logoDataUrl = state.logoDataUrl || "";
    updateConditionalControls();
    updateModeUi();
    schedulePreview();
  }

  function setValue(id, value) {
    const el = $(id);
    if (el) el.value = value;
  }

  function setRadio(name, value) {
    const el = q(`input[name="${name}"][value="${value}"]`);
    if (el) el.checked = true;
  }

  let managedProjects = [];
  let managedSessionKey = "";
  let projectsRequest = 0;

  function savedSessionKey(session) {
    return session ? JSON.stringify([session.user.id, session.access_token]) : "";
  }

  function getWorkspaceProjects() {
    const drafts = getProjects();
    const savedLinks = new Set(drafts.map((row) => row.state?.dynamicShortUrl).filter(Boolean));
    const accountRows = managedSessionKey === savedSessionKey(getSession()) ? managedProjects : [];
    return [...drafts, ...accountRows.filter((row) => !savedLinks.has(row.state.dynamicShortUrl))];
  }

  async function refreshSavedWorkspace() {
    const request = ++projectsRequest;
    const status = $("qgProjectsStatus");
    if (status) status.textContent = getLang() === "pt" ? "Carregando QRs da conta..." : "Loading account QRs...";
    try {
      const session = await ensureSession();
      if (request !== projectsRequest) return;
      managedProjects = [];
      managedSessionKey = savedSessionKey(session);
      if (!session) {
        if (status) status.textContent = getLang() === "pt"
          ? "Entre para acessar os QRs salvos na sua conta."
          : "Sign in to access QRs saved to your account.";
        renderProjects();
        return;
      }
      const cfg = await loadConfig();
      const base = String(cfg.supabaseUrl || cfg.supabase_url || "").replace(/\/$/, "");
      const key = cfg.supabaseAnonKey || cfg.anonKey;
      if (!base || !key) throw new Error("QR account configuration unavailable");
      const response = await fetch(`${base}/rest/v1/qr_codes?owner_id=eq.${encodeURIComponent(session.user.id)}&select=id,slug,label,target_url,status,created_at,updated_at&order=updated_at.desc`, {
        headers: { apikey: key, Authorization: `Bearer ${session.access_token}` },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("Saved QRs unavailable");
      const rows = await response.json();
      if (request !== projectsRequest || managedSessionKey !== savedSessionKey(getSession())) return;
      if (!Array.isArray(rows) || rows.some((row) => !row || typeof row.id !== "string" || typeof row.slug !== "string")) throw new Error("Invalid saved QR response");
      managedProjects = rows.map((row) => ({
        id: `managed:${row.id}`,
        managed: true,
        name: row.label || row.slug,
        updated_at: row.updated_at || row.created_at,
        status: row.status,
        state: {
          projectName: row.label || row.slug,
          mode: "dynamic",
          dynamicTarget: row.target_url,
          dynamicLabel: row.label || "",
          dynamicShortUrl: `${QR_HOST}/${row.slug}`,
        },
      }));
      await window.VxLab?.syncCloud?.();
      if (request !== projectsRequest || managedSessionKey !== savedSessionKey(getSession())) return;
      if (status) status.textContent = "";
      renderProjects();
      restoreProjectFromUrl(true);
    } catch (error) {
      if (request !== projectsRequest) return;
      console.warn("[qrgen] saved workspace unavailable", error);
      if (status) status.textContent = getLang() === "pt"
        ? "Não foi possível carregar os QRs da conta. Recarregue para tentar novamente."
        : "Account QRs could not be loaded. Reload to try again.";
      renderProjects();
    }
  }

  function renderProjects() {
    const wrap = $("qgProjects");
    if (!wrap) return;
    const rows = getWorkspaceProjects();
    if (!rows.length) {
      wrap.innerHTML = `<div class="qrgen-empty">${escapeHtml(tq("projects.empty", "No saved QR projects yet. Save this design to create your first local draft."))}</div>`;
      return;
    }
    wrap.innerHTML = rows.map((row) => {
      const summary = row.state?.mode === "dynamic"
        ? row.state.dynamicShortUrl || tq("projects.dynamic_preview", "Dynamic QR")
        : (row.state?.content || DEFAULT_DATA);
      const date = row.updated_at ? new Date(row.updated_at).toLocaleDateString(getLang() === "pt" ? "pt-BR" : "en-GB") : "";
      const openLabel = tq("projects.open", "Open");
      const cloneLabel = tq("projects.clone", "Clone");
      const deleteLabel = tq("projects.delete", "Delete");
      return `
        <article class="qrgen-project" data-id="${escapeHtml(row.id)}">
          <div>
            <strong>${escapeHtml(row.name || "QR project")}</strong>
            <span>${escapeHtml(summary).slice(0, 96)} - ${escapeHtml(date)}</span>
          </div>
          <div class="qrgen-project__actions">
            <button type="button" class="qrgen-project-action" data-action="load" aria-label="${escapeHtml(openLabel)}">
              <span>${escapeHtml(openLabel)}</span>
            </button>
            <button type="button" class="qrgen-project-action" data-action="duplicate" aria-label="${escapeHtml(cloneLabel)}">
              <span>${escapeHtml(cloneLabel)}</span>
            </button>
            ${row.managed ? `<a class="qrgen-project-action" href="${isAdminBypass ? ADMIN_QR_MANAGER_PATH : USER_QR_MANAGER_PATH}">${escapeHtml(getLang() === "pt" ? "Gerenciar" : "Manage")}</a>` : `<button type="button" class="qrgen-project-action is-danger" data-action="delete" aria-label="${escapeHtml(deleteLabel)}">
              <span>${escapeHtml(deleteLabel)}</span>
            </button>` }
          </div>
        </article>
      `;
    }).join("");
  }

  function handleProjectAction(event) {
    const btn = event.target.closest("[data-action]");
    if (!btn) return;
    const card = event.target.closest("[data-id]");
    const id = card?.dataset.id;
    if (!id) return;
    const rows = getWorkspaceProjects();
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    const action = btn.dataset.action;

    if (action === "load") {
      activeProjectId = row.managed ? null : id;
      applyState(row.state);
      window.VxContinuity?.record?.({
        surface: "qrgen",
        resourceKey: row.id,
        title: row.name || "QR project",
        detail: row.state?.mode === "dynamic" ? "Managed QR campaign ready to continue." : "QR design ready to continue.",
        path: `/qrgen/?project=${encodeURIComponent(row.id)}`,
        actionLabel: "Continue design",
        status: "draft",
        metadata: { mode: row.state?.mode || "static" }
      });
      $("qgEditor")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setMessage(tq("projects.loaded", "Project loaded."), "ok");
    }

    if (action === "duplicate") {
      activeProjectId = null;
      applyState({ ...row.state, dynamicShortUrl: "", projectName: `${row.name || "QR project"} copy` });
      setMessage(tq("projects.duplicated", "Project duplicated into the editor. Save it as a new draft."), "ok");
    }

    if (action === "delete") {
      if (!saveProjects(getProjects().filter((item) => item.id !== id))) return;
      if (window.VxLab?.deleteArtifact) VxLab.deleteArtifact("qr-project", id);
      if (activeProjectId === id) activeProjectId = null;
      renderProjects();
      setMessage(tq("projects.deleted", "Project deleted."), "ok");
    }
  }

  function renderPlans() {
    const wrap = $("qgPlanGrid");
    if (!wrap) return;
    wrap.innerHTML = PLANS.map((plan) => `
      <article class="qrgen-plan-card ${plan.id === currentPlan ? "is-current" : ""}">
        ${plan.image ? `<div class="qrgen-plan-card__visual" aria-hidden="true"><img src="${escapeHtml(plan.image)}" alt="" width="720" height="720" loading="lazy" decoding="async" /></div>` : ""}
        <h3>${escapeHtml(plan.name)}</h3>
        <strong>${escapeHtml(plan.price?.[currentCurrency] || plan.price?.GBP || "")}</strong>
        <p>${escapeHtml(tq(`plans.${plan.id}.copy`, plan.copy))}</p>
        <ul>${plan.features.map((feature, index) => `<li>${escapeHtml(tq(`plans.${plan.id}.f${index + 1}`, feature))}</li>`).join("")}</ul>
        <a class="qrgen-link-button qrgen-plan-card__cta ${plan.lookupKey ? "vx-checkout-btn" : ""}" href="${escapeHtml(planHref(plan))}" ${plan.lookupKey ? `data-lookup="${escapeHtml(plan.lookupKey)}" data-label="${escapeHtml(planCta(plan))}"` : ""}>${escapeHtml(planCta(plan))}</a>
      </article>
    `).join("");
  }

  function planCta(plan) {
    if (plan.id === currentPlan) {
      return getLang() === "pt" ? "Plano atual" : "Current plan";
    }
    return plan.cta || (plan.id === "free" ? "Open QRGen" : "Upgrade");
  }

  function planHref(plan) {
    if (plan.id === "free") return "/qrgen/";
    if (!plan.lookupKey) return plan.href || "/pricing/#qrgen-plans";
    const params = new URLSearchParams({
      lookup_key: plan.lookupKey,
      currency: currentCurrency.toLowerCase(),
      next: "/qrgen/",
    });
    return `/checkout/?${params.toString()}`;
  }

  function syncCurrencyButtons() {
    qa("[data-qg-currency]").forEach((btn) => {
      const active = normalizeCurrency(btn.getAttribute("data-qg-currency")) === currentCurrency;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function setQrGenCurrency(value) {
    currentCurrency = normalizeCurrency(value);
    try { localStorage.setItem("volynx_currency", currentCurrency); } catch (_) {}
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("currency", currentCurrency);
      history.replaceState(null, "", url.toString());
    } catch (_) {}
    syncCurrencyButtons();
    renderPlans();
  }

  function updateConditionalControls() {
    const mode = getFieldValue("qgColorMode", "solid");
    qa(".qg-solid-only").forEach((el) => {
      el.style.display = mode === "solid" || mode === "gradient" ? "grid" : "none";
    });
    qa(".qg-gradient-only").forEach((el) => {
      el.style.display = mode === "gradient" ? "grid" : "none";
    });
    qa(".qg-metallic-only").forEach((el) => {
      el.style.display = mode === "metallic" ? "grid" : "none";
    });
  }

  function updateModeUi() {
    const dynamic = getMode() === "dynamic";
    document.body?.classList.toggle("is-qrgen-dynamic", dynamic);
    document.body?.classList.toggle("is-qrgen-static", !dynamic);
    const dynamicForm = $("qgDynamicForm");
    if (dynamicForm) dynamicForm.hidden = !dynamic;
    qa(".qg-static-field").forEach((el) => {
      el.hidden = dynamic;
    });
    if (dynamic) {
      refreshDynamicPanel();
    } else {
      dynamicMessage("", "");
    }
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function bind() {
    const editor = $("qgEditor");
    if (editor) {
      editor.addEventListener("input", (event) => {
        if (["qgContent", "qgDynamicTarget", "qgDynamicLabel"].includes(event.target?.id)) activeProjectId = null;
        if (event.target?.id === "qgDynamicTarget") setDynamicShortUrl("");
        updateConditionalControls();
        schedulePreview();
      });
      editor.addEventListener("change", (event) => {
        updateConditionalControls();
        if (event.target?.name === "qrMode") updateModeUi();
        schedulePreview();
      });
    }

    $("qgLogo")?.addEventListener("change", (event) => {
      const file = event.target?.files?.[0];
      if (!file) {
        logoDataUrl = "";
        schedulePreview();
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        logoDataUrl = String(ev.target?.result || "");
        schedulePreview();
      };
      reader.readAsDataURL(file);
    });

    ["qgExportFormat", "qgExportSize", "qgTransparent"].forEach((id) => {
      $(id)?.addEventListener("change", () => {
        if (id === "qgExportFormat" && $("qgExportFormat").value === "png") {
          setValue("qgExportSize", "1024");
        }
        if (id === "qgExportSize" && Number($("qgExportSize").value) > 1024
            && $("qgExportFormat").value === "png") {
          setValue("qgExportFormat", "png-hd");
        }
        schedulePreview();
      });
    });
    $("qgExportBtn")?.addEventListener("click", exportFinal);
    $("qgSaveBtn")?.addEventListener("click", saveProject);
    $("qgLogoutBtn")?.addEventListener("click", signOutQrGen);
    $("qgCreateDynamicBtn")?.addEventListener("click", createDynamicQr);
    $("qgProjects")?.addEventListener("click", handleProjectAction);
    qa("[data-qg-currency]").forEach((btn) => {
      btn.addEventListener("click", () => setQrGenCurrency(btn.getAttribute("data-qg-currency")));
    });

    window.addEventListener("storage", (event) => {
      if (["volynx_plan_cache", "volynx_access_token", "volynx_session", "volynx_user_email"].includes(event.key)) {
        refreshPlan();
        renderPlans();
        syncAccountBar();
        schedulePreview();
      }
      if (event.key === "volynx_currency") {
        currentCurrency = normalizeCurrency(event.newValue || "GBP");
        syncCurrencyButtons();
        renderPlans();
      }
    });

    window.addEventListener("vx:plan-ready", () => {
      refreshPlan();
      renderPlans();
      syncAccountBar();
      schedulePreview();
    });

    window.addEventListener("vx:admin-detected", () => {
      remoteAdminBypass = true;
      isAdminBypass = true;
      refreshPlan();
      renderPlans();
      syncAccountBar();
      schedulePreview();
    });

    window.addEventListener("vx:lang-changed", () => {
      applyLocalI18n();
      refreshPlan();
      renderPlans();
      renderProjects();
      syncAccountBar();
      updateNotices(getState());
    });

    window.addEventListener("vx:currency-changed", (event) => {
      currentCurrency = normalizeCurrency(event.detail?.code || event.detail?.currency || currentCurrency);
      syncCurrencyButtons();
      renderPlans();
    });

    window.addEventListener("vx:lab-cloud-synced", () => {
      renderProjects();
      restoreProjectFromUrl(true);
    });
  }

  function init() {
    applyLocalI18n();
    refreshPlan();
    syncAccountBar();
    syncCurrencyButtons();
    renderPlans();
    renderProjects();
    updateConditionalControls();
    updateModeUi();
    bind();
    restoreProjectFromUrl();
    renderPreview();
    refreshRemoteEntitlement();
    refreshSavedWorkspace();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.VxQRGenProduct = {
    buildQrOptions,
    getState,
    renderPreview,
    getProjects,
    currentPlan: () => currentPlan
  };
})();

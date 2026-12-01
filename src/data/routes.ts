/**
 * VOLYNX — Central Route Map
 * Every internal link in the platform MUST use this file.
 * No hardcoded paths anywhere else.
 */

export const ROUTES = {
  // ── Core ──────────────────────────────
  home: "/",
  core: "/",
  corePreview: "/core-preview/",
  impactMap: "/impact-map/",
  platform: "/platform/", // legacy alias; the unified entry is ROUTES.home
  world: "/world/",
  worldOpportunities: "/world/opportunities/",
  worldOpportunityDetail: "/world/opportunities/detail/",
  worldWorkspace: "/world/workspace/",
  adminWorldOpportunities: "/admin/world-opportunities/",
  about: "/about/",
  contact: "/contact/",
  support: "/support/",
  pricing: "/pricing/",
  docs: "/docs/",
  propertyflowGuide: "/docs/propertyflow/",
  manifesto: "/manifesto/",
  changelog: "/changelog/",
  status: "/status/",

  // ── Auth ──────────────────────────────
  login: "/login/",
  signup: "/signup/",
  authConfirm: "/auth/confirm/",
  authRecover: "/auth/recover/",

  // ── Account ───────────────────────────
  account: "/account/",
  profile: "/profile/",
  profileQrCodes: "/profile/qr-codes/",
  recarregar: "/recarregar/",
  delivery: "/delivery/",
  checkout: "/checkout/",

  // ── Products ──────────────────────────
  products: "/products/",
  agencyKit: "/products/agency-launch-kit/",
  agencyKitPreview: "/products/agency-launch-kit/preview/",
  portfolioKit: "/products/portfolio-pro-kit/",
  portfolioKitPreview: "/products/portfolio-pro-kit/preview/",
  saasSystem: "/products/saas-landing-system/",
  saasSystemPreview: "/products/saas-landing-system/preview/",
  propertyflow: "/products/propertyflow/",
  iconsStore: "/products/volynx-icons-store/",
  landingExpress: "/landing/",

  // ── Services ──────────────────────────
  services: "/services/",
  conversionFix: "/services/conversion-fix/",
  maintenance: "/maintenance/",
  designStudio: "/design-studio/",

  // ── Dev Hub ───────────────────────────
  devHub: "/dev-hub/",
  builder: "/builder/",
  builderLegacy: "/builder/",  // alias for backwards-compat (unified into /builder/)
  dashboard: "/dashboard/",
  propertyflowStudio: "/dashboard/propertyflow/",
  // Canonical public all-purchases hub. Legacy dashboard links redirect here.
  purchases: "/delivery/",
  propertyflowDelivery: "/dashboard/purchases/propertyflow",
  iconsDelivery: "/dashboard/purchases/icons",
  kitsDelivery: "/dashboard/purchases/kits",

  // ── Lab (Free) ────────────────────────
  lab: "/volynx-lab/",
  labEducation: "/volynx-lab/education/",
  cheatcodes: "/volynx-lab/education/cheatcodes/",
  labConverter: "/volynx-lab/converter/",
  labImageScaler: "/volynx-lab/image-scaler/",
  labImageSuite: "/volynx-lab/image-suite/",
  labLumina: "/volynx-lab/lumina/",
  qrgen: "/qrgen/",
  labQrGen: "/qrgen/",

  // ── Studio (Pro) — unified into Lab; aliases kept for backwards-compat ──
  studio: "/volynx-lab/",
  studioConverter: "/volynx-lab/converter/",
  studioImageScaler: "/volynx-lab/image-scaler/",
  studioImageSuite: "/volynx-lab/image-suite/",
  studioLumina: "/volynx-lab/lumina/",
  studioQrGen: "/qrgen/",

  // ── VIP / Vouchers ──────────────────
  activate: "/activate/",
  blackDiamond: "/invite/black-diamond/",

  // ── Admin (gated by profiles.is_admin) ───
  adminCodes: "/admin/codes/",
  adminVouchers: "/admin/codes/?tab=vouchers",
  adminQrCodes: "/admin/codes/?tab=qr",
  adminAnalytics: "/admin/analytics/",

  // ── Campaign landings ─────────────────
  tiktokLanding: "/tiktok/",
  signalDrop: "/signal-drop/",

  // ── Other ─────────────────────────────
  launch2026: "/volynx-launch/",
  devJourney: "/dev-journey/",
  devJourneyStudent: "/dev-journey/student/",
  devJourneyChecklist: "/dev-journey/checklist/",
  devJourneySubmit: "/dev-journey/submit/",
  devJourneyVerify: "/dev-journey/verify/",
  tools: "/tools/",

  // ── Legal ─────────────────────────────
  privacy: "/privacy/",
  terms: "/terms/",
  disclaimer: "/disclaimer/",

  // ── Ecosystem (subdomains) ────────────
  cvitae: "https://cvitae.eduardovolken.com",
  daily: "https://daily.eduardovolken.com",

  // ── External ──────────────────────────
  email: "mailto:hello@volynx.world",
} as const;

/**
 * Public product decision pages. A discovery CTA should land here before it
 * can enter checkout; the pages either render a tailored offer preview or
 * hand off to an existing product/kit page that already contains its demo.
 */
const PRODUCT_PREVIEW_ROUTES: Record<string, string> = {
  bundle_volynx_daily_pro: "/products/offers/volynx-essential/",
  bundle_volynx_daily_studio: "/products/offers/volynx-complete/",
  builder_launch: "/products/offers/builder-launch/",
  builder_pro: "/products/offers/builder-pro/",
  builder_studio: "/products/offers/builder-studio/",
  builder_teams: "/products/offers/builder-teams/",
  studio_pro: "/products/offers/studio-pro/",
  daily_pro: "/products/offers/daily-pro/",
  daily_diamond: "/products/offers/daily-diamond/",
  cvitae_business: "/products/offers/cvitae-business/",
  tokens_starter: "/products/offers/vx-starter/",
  tokens_core: "/products/offers/vx-core/",
  tokens_pro: "/products/offers/vx-pro/",
  tokens_scale: "/products/offers/vx-scale/",

  kit_portfolio_personal: ROUTES.portfolioKitPreview,
  kit_portfolio_commercial: ROUTES.portfolioKitPreview,
  kit_portfolio_studio: ROUTES.portfolioKitPreview,
  kit_agency_personal: ROUTES.agencyKitPreview,
  kit_agency_commercial: ROUTES.agencyKitPreview,
  kit_agency_studio: ROUTES.agencyKitPreview,
  kit_saas_personal: ROUTES.saasSystemPreview,
  kit_saas_commercial: ROUTES.saasSystemPreview,
  kit_saas_studio: ROUTES.saasSystemPreview,
  pf_starter: ROUTES.propertyflow,
  pf_professional: ROUTES.propertyflow,
  pf_white_label: ROUTES.propertyflow,
  icons_pack_entry: ROUTES.iconsStore,
  icons_pack_mixed: ROUTES.iconsStore,
  icons_pack_curated: ROUTES.iconsStore,
  icons_pack_premium: ROUTES.iconsStore,
  icons_pack_signature: ROUTES.iconsStore,
  icons_pack_hyper: ROUTES.iconsStore,
};

export type RouteKey = keyof typeof ROUTES;

export function checkoutHref(
  lookupKey: string,
  options?: {
    currency?: string;
    next?: string;
  },
) {
  const params = new URLSearchParams({ lookup_key: lookupKey });

  if (options?.currency) {
    params.set("currency", options.currency.toLowerCase());
  }

  if (options?.next) {
    params.set("next", options.next);
  }

  return `${ROUTES.checkout}?${params.toString()}`;
}

export function productPreviewHref(lookupKey: string, previewSlug?: string) {
  if (previewSlug) return `/products/offers/${previewSlug}/`;
  return PRODUCT_PREVIEW_ROUTES[lookupKey] || ROUTES.products;
}

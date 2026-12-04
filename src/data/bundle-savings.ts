import { productOfferAmount } from './product-offers.ts';
import type { Currency, Locale } from './pricing.ts';

export function savingsPercent(separate: number, bundle: number): number | null {
  if (!Number.isSafeInteger(separate) || !Number.isSafeInteger(bundle) || separate <= 0 || bundle < 0 || bundle >= separate) return null;
  return Math.round((separate - bundle) * 10000 / separate) / 100;
}

// Reuse the existing integer catalogue used by product offer previews.
// Checkout prices and access remain controlled by the server.
export function bundleSavingsLabel(id: string, currency: Currency, locale: Locale): string {
  const lookups = id === 'bundle_complete'
    ? ['builder_studio', 'daily_diamond', 'bundle_volynx_daily_studio']
    : id === 'bundle_essential' ? ['builder_pro', 'daily_pro', 'bundle_volynx_daily_pro'] : null;
  const fallback = locale === 'pt' ? 'Compare os planos incluídos' : 'Compare included plans';
  if (!lookups) return fallback;
  const [builder, daily, bundle] = lookups.map(lookup => productOfferAmount(lookup, currency));
  if (builder === null || daily === null || bundle === null) return fallback;
  const percent = savingsPercent(builder + daily, bundle);
  if (percent === null) return fallback;
  const formatted = new Intl.NumberFormat(locale === 'pt' ? 'pt-BR' : 'en-GB', { maximumFractionDigits: 2 }).format(percent);
  return locale === 'pt' ? `Economize ${formatted}% vs. separado` : `Save ${formatted}% vs. separate`;
}

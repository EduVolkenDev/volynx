import type { LangPair, KitPreview } from './kit-previews';

export type KitTier = {
  name: string;
  lookup: string;
  prices: { gbp: string; eur: string; brl: string };
  features: LangPair[];
};
const bi = (en: string, pt: string): LangPair => ({ en, pt });
// Preserved from the existing product pages. Presentation changes do not change offers.
export const kitTiers: Record<KitPreview['id'], KitTier[]> = {
  portfolio: [
    { name: 'Starter', lookup: 'kit_portfolio_personal', prices: { gbp: '£47', eur: '€54', brl: 'R$329' }, features: [bi('Hero minimal, feature split, value grid, FAQ and CTA.', 'Hero minimal, split de features, grid de valor, FAQ e CTA.')] },
    { name: 'Pro', lookup: 'kit_portfolio_commercial', prices: { gbp: '£117', eur: '€136', brl: 'R$819' }, features: [bi('Adds split hero, logo cloud, workflow and single pricing.', 'Acrescenta hero em split, logo cloud, workflow e pricing único.')] },
    { name: 'Studio', lookup: 'kit_portfolio_studio', prices: { gbp: '£247', eur: '€287', brl: 'R$1.720' }, features: [bi('Adds extra pages, case study support and dark/light mode.', 'Acrescenta páginas extras, suporte a case studies e modo dark/light.')] },
  ],
  agency: [
    { name: 'Starter', lookup: 'kit_agency_personal', prices: { gbp: '£87', eur: '€101', brl: 'R$609' }, features: [bi('6 sections', '6 seções'), bi('Agency positioning', 'Posicionamento de agência'), bi('Preview-match guarantee', 'Garantia preview-fiel')] },
    { name: 'Agency Pro', lookup: 'kit_agency_commercial', prices: { gbp: '£187', eur: '€217', brl: 'R$1.290' }, features: [bi('10 sections', '10 seções'), bi('Proposal-ready offer', 'Oferta pronta pra proposta'), bi('Client delivery allowed', 'Entrega ao cliente permitida')] },
    { name: 'Studio', lookup: 'kit_agency_studio', prices: { gbp: '£347', eur: '€399', brl: 'R$2.390' }, features: [bi('13+ sections', '13+ seções'), bi('Services detail + case study', 'Detalhe de serviços + case study'), bi('Proposal template', 'Template de proposta')] },
  ],
  saas: [
    { name: 'Launch', lookup: 'kit_saas_personal', prices: { gbp: '£77', eur: '€89', brl: 'R$539' }, features: [bi('6 sections', '6 seções'), bi('Product hero + pricing', 'Hero do produto + pricing'), bi('Preview-match guarantee', 'Garantia preview-fiel')] },
    { name: 'Growth', lookup: 'kit_saas_commercial', prices: { gbp: '£177', eur: '€205', brl: 'R$1.240' }, features: [bi('10 sections', '10 seções'), bi('Feature split + metrics', 'Split de features + métricas'), bi('Client-ready positioning', 'Posicionamento pronto pra cliente')] },
    { name: 'Scale', lookup: 'kit_saas_studio', prices: { gbp: '£327', eur: '€379', brl: 'R$2.290' }, features: [bi('14+ sections', '14+ seções'), bi('Docs + roadmap starters', 'Docs + roadmap inicial'), bi('Dark/light mode', 'Dark/light mode')] },
  ],
};

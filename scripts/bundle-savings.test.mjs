import assert from 'node:assert/strict';
import test from 'node:test';
import { bundleSavingsLabel, savingsPercent } from '../src/data/bundle-savings.ts';
test('Complete savings follow each unchanged local catalogue price with conventional two-decimal rounding', () => {
 for (const [currency,percent] of [['GBP','6.82'],['EUR','5.88'],['BRL','3.35']]) assert.equal(bundleSavingsLabel('bundle_complete',currency,'en'),`Save ${percent}% vs. separate`);
 assert.equal(bundleSavingsLabel('bundle_complete','GBP','pt'),'Economize 6,82% vs. separado');
});
test('invalid comparisons never advertise a discount', () => {
 for (const [a,b] of [[0,1],[100,100],[100,101],[-1,1],[1.5,1]]) assert.equal(savingsPercent(a,b),null);
 assert.equal(bundleSavingsLabel('unknown','GBP','en'),'Compare included plans');
});

test('bundle and constituent prices displayed in pricing match the existing offer catalogue in every currency', async () => {
 const { sitePricing } = await import('../src/data/pricing.ts');
 const { productOfferAmount } = await import('../src/data/product-offers.ts');
 const entries = [
  [sitePricing.builderPlans.find(p=>p.id==='pro'),'builder_pro'],
  [sitePricing.builderPlans.find(p=>p.id==='studio'),'builder_studio'],
  ...sitePricing.dailyPlans.filter(p=>p.id!=='daily_free').map(p=>[p,p.id]),
  [sitePricing.bundles[0],'bundle_volynx_daily_pro'],
  [sitePricing.bundles[1],'bundle_volynx_daily_studio'],
 ];
 for(const [plan,lookup] of entries)for(const currency of ['GBP','EUR','BRL']) {
  const display=plan.price[currency].replace(/[^\d.,]/g,'');
  const normalized=currency==='GBP'?display.replaceAll(',',''):display.replaceAll('.','').replace(',','.');
  assert.equal(Math.round(Number(normalized)*100),productOfferAmount(lookup,currency),`${lookup}/${currency}`);
 }
});

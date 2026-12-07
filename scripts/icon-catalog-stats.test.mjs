import test from 'node:test';
import assert from 'node:assert/strict';
import { iconCatalogStats, collectionGroupName } from '../src/lib/icon-catalog-stats.ts';
test('colorways and everyday sets remain two storefront families', () => {
  assert.deepEqual(iconCatalogStats([{collection:'Soft Blue'},{collection:'Soft Red'},{collection:'Day by Day'},{collection:'Daily Common II'}]), {icons:4,families:2});
});
test('a new variant changes icons, while a new collection changes families', () => {
  const initial=[{collection:'Soft Blue'}];
  assert.deepEqual(iconCatalogStats([...initial,{collection:'Soft Green'}]),{icons:2,families:1});
  assert.deepEqual(iconCatalogStats([...initial,{collection:'New Collection'}]),{icons:2,families:2});
});
test('hidden showcase and category fallback preserve storefront behavior', () => {
  assert.equal(collectionGroupName({collection:'Purple Icons'}),null);
  assert.equal(collectionGroupName({category:'Other'}),'Other');
  assert.deepEqual(iconCatalogStats([]),{icons:0,families:0});
  assert.deepEqual(iconCatalogStats([{collection:'Abstract'},{collection:'Soft Blue'}]),{icons:1,families:1});
  assert.deepEqual(iconCatalogStats([{collection:'Purple Icons'},{category:'Other'}]),{icons:2,families:1});
});

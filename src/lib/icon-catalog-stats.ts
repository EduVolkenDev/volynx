// Keep the existing storefront grouping identical in static HTML and hydration.
export const HIDDEN_STOREFRONT_COLLECTIONS = new Set(["Abstract"]);
export const HIDDEN_COLLECTION_SHOWCASE = new Set(["Purple Icons"]);
export const COLLECTION_FAMILIES = [
  { name: "Soft Spectrum", collections: ["Soft Blue", "Soft Dark Blue", "Soft Green", "Soft Orange", "Soft Red"], descriptor: { en: "5 colorways", pt: "5 cores" } },
  { name: "Daily Essentials", collections: ["Day by Day", "Daily Common", "Daily Common II"], descriptor: { en: "3 everyday sets", pt: "3 conjuntos essenciais" } },
] as const;
export function collectionFamily(collection: string) {
  return COLLECTION_FAMILIES.find(family => family.name === collection || family.collections.includes(collection as never));
}
type CatalogIcon = { collection?: string; category?: string };
export function collectionGroupName(icon: CatalogIcon) {
  const sourceName = icon.collection || icon.category || "Icon Pack";
  if (HIDDEN_COLLECTION_SHOWCASE.has(sourceName)) return null;
  return collectionFamily(sourceName)?.name || sourceName;
}
export function isStorefrontIcon(icon: CatalogIcon) {
  return !HIDDEN_STOREFRONT_COLLECTIONS.has(String(icon?.collection || ""));
}
export function iconCatalogStats(icons: readonly CatalogIcon[]) {
  const visible = icons.filter(isStorefrontIcon);
  const families = new Set(visible.map(collectionGroupName).filter(name => name !== null));
  return { icons: visible.length, families: families.size };
}

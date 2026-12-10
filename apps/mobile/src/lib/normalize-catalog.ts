import type { CatalogProduct } from "@/lib/types"

export function normalizeCatalog(products: CatalogProduct[]): CatalogProduct[] {
  const unique = new Map<string, CatalogProduct>()
  for (const product of products) {
    // Older snapshots only retained catalog_id. Variant IDs retain server identity.
    const id = product.medusaId || (product.variants.length
      ? `legacy:${product.variants.map((variant) => variant.id).sort().join(":")}`
      : product.id)
    if (!unique.has(id)) unique.set(id, { ...product, id })
  }
  return [...unique.values()]
}

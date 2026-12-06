import type { CartItem, Product, ProductVariant } from "@/types/storefront"
import { getVietnamRegionId } from "@/lib/api/live-catalog"
import { sdk } from "@/lib/api/sdk"

const CART_ID_KEY = "peakgear-medusa-cart-id"
const PLACEHOLDER = "/images/placeholder.svg"
const CART_FIELDS = [
  "id",
  "currency_code",
  "item_subtotal",
  "discount_total",
  "*items",
  "items.metadata",
  "items.discount_total",
  "items.adjustments.id",
  "items.adjustments.code",
  "items.adjustments.amount",
  "*items.variant",
  "*items.variant.options",
  "*items.variant.options.option",
  "*items.variant.product",
  "items.variant.product.handle",
  "items.variant.product.metadata",
].join(",")

type MedusaOption = {
  value?: string | null
  option?: { title?: string | null } | null
}

type MedusaAdjustment = {
  code?: string | null
  amount?: number | string | null
}

type MedusaLine = {
  id: string
  title?: string | null
  quantity?: number | null
  unit_price?: number | string | null
  discount_total?: number | string | null
  thumbnail?: string | null
  product_id?: string | null
  product_title?: string | null
  product_handle?: string | null
  variant_id?: string | null
  variant_sku?: string | null
  variant_title?: string | null
  metadata?: Record<string, unknown> | null
  adjustments?: MedusaAdjustment[] | null
  variant?: {
    sku?: string | null
    title?: string | null
    product?: {
      handle?: string | null
      thumbnail?: string | null
      title?: string | null
      metadata?: Record<string, unknown> | null
    } | null
    options?: MedusaOption[] | null
  } | null
}

type MedusaCart = {
  id: string
  items?: MedusaLine[] | null
}

let cartIdMemory: string | null = null
let ensurePromise: Promise<string> | null = null

function readStoredCartId(): string | null {
  if (typeof window === "undefined") return cartIdMemory
  return cartIdMemory || window.localStorage.getItem(CART_ID_KEY)
}

function rememberCartId(id: string) {
  cartIdMemory = id
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CART_ID_KEY, id)
  }
}

export function forgetMedusaCart() {
  cartIdMemory = null
  ensurePromise = null
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(CART_ID_KEY)
  }
}

function optionValue(line: MedusaLine, title: string): string | undefined {
  const match = (line.variant?.options || []).find(
    (option) => (option.option?.title || "").trim().toLowerCase() === title
  )
  const value = match?.value?.trim()
  return value || undefined
}

function finiteAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  return null
}

function finderLineDiscount(line: MedusaLine): number {
  const finderAdjustments = (line.adjustments || []).filter(
    (adjustment) => adjustment.code === "finder-bundle"
  )
  if (finderAdjustments.length > 0) {
    return finderAdjustments.reduce(
      (sum, adjustment) => sum + (finiteAmount(adjustment.amount) || 0),
      0
    )
  }
  return finiteAmount(line.discount_total) ?? 0
}

async function hydrateProductMetadata(cart: MedusaCart): Promise<void> {
  const ids = [...new Set(
    (cart.items || []).flatMap((line) => {
      if (!line.product_id || line.variant?.product?.metadata) return []
      return [line.product_id]
    })
  )]
  if (ids.length === 0) return

  const { products } = await sdk.store.product.list({
    id: ids,
    limit: ids.length,
    fields: "id,handle,title,thumbnail,metadata",
  })
  const byId = new Map(products.map((product) => [product.id, product]))

  for (const line of cart.items || []) {
    if (!line.product_id) continue
    const product = byId.get(line.product_id)
    if (!product) continue
    const current = line.variant?.product
    const nextProduct = {
      handle: product.handle || current?.handle || line.product_handle,
      thumbnail: product.thumbnail || current?.thumbnail,
      title: product.title || current?.title,
      metadata: (product.metadata || null) as Record<string, unknown> | null,
    }
    if (line.variant) {
      line.variant.product = nextProduct
    } else {
      line.variant = { product: nextProduct }
    }
  }
}

async function mapHydratedCart(cart: MedusaCart): Promise<CartItem[]> {
  await hydrateProductMetadata(cart)
  return mapMedusaCart(cart)
}

export function mapMedusaCart(cart: MedusaCart): CartItem[] {
  return (cart.items || []).flatMap((line) => {
    const price = finiteAmount(line.unit_price)
    if (price == null) return []
    const name = line.product_title || line.variant?.product?.title || line.title || "Sản phẩm"
    const image = line.thumbnail || line.variant?.product?.thumbnail || PLACEHOLDER
    const isCombo = line.variant?.product?.metadata?.kind === "combo"
    const comboHandle = line.variant?.product?.handle || line.product_handle || ""
    const finder = !isCombo && line.metadata?.bundle_source === "finder"
    const bundleIdValue = line.metadata?.bundle_id
    const bundleId = typeof bundleIdValue === "string" ? bundleIdValue : undefined
    return [
      {
        id: line.id,
        medusaLineId: line.id,
        productId: line.product_id || line.variant_id || line.id,
        sku: isCombo && comboHandle ? comboHandle : line.variant_sku || line.variant?.sku || line.variant_id || line.id,
        name,
        title: name,
        image,
        thumbnail: image,
        price,
        unitPrice: price,
        quantity: line.quantity || 1,
        variantSize: optionValue(line, "kích thước"),
        variantColor: optionValue(line, "màu"),
        bundleId: finder ? bundleId : undefined,
        bundleTitle: isCombo ? name : finder ? "Bộ trang bị Gear-Finder" : undefined,
        bundleSource: isCombo ? ("preset" as const) : finder ? ("finder" as const) : undefined,
        bundleDiscountRate: finder ? 10 : undefined,
        discountAmount: finder ? finderLineDiscount(line) : undefined,
      },
    ]
  })
}

async function retrieveCart(cartId: string): Promise<MedusaCart> {
  const { cart } = await sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS })
  return cart
}

export async function loadMedusaCartItems(): Promise<CartItem[]> {
  const cartId = readStoredCartId()
  if (!cartId) return []
  try {
    const cart = await retrieveCart(cartId)
    rememberCartId(cart.id)
    return mapHydratedCart(cart)
  } catch {
    forgetMedusaCart()
    return []
  }
}

async function ensureCartId(): Promise<string> {
  const existing = readStoredCartId()
  if (existing) return existing
  if (!ensurePromise) {
    ensurePromise = (async () => {
      const regionId = await getVietnamRegionId()
      const { cart } = await sdk.store.cart.create({ region_id: regionId })
      rememberCartId(cart.id)
      return cart.id
    })().finally(() => {
      ensurePromise = null
    })
  }
  return ensurePromise
}

function isMissingCart(error: unknown): boolean {
  return (error as { status?: number })?.status === 404
}

async function withCart(run: (cartId: string) => Promise<MedusaCart>): Promise<CartItem[]> {
  const cartId = await ensureCartId()
  try {
    const cart = await run(cartId)
    rememberCartId(cart.id)
    return mapHydratedCart(cart)
  } catch (error) {
    if (!isMissingCart(error)) throw error
    forgetMedusaCart()
    const nextId = await ensureCartId()
    const cart = await run(nextId)
    rememberCartId(cart.id)
    return mapHydratedCart(cart)
  }
}

export function resolveFinderVariantId(product: Product): string | null {
  const match = (product.variants || []).find(
    (variant) => variant.price === product.price && variant.stock > 0
  )
  return match?.id || null
}

export function resolveVariantId(
  product: Product,
  variantColor?: string,
  variantSize?: string,
  variantSku?: string
): string | null {
  const variants = product.variants || []
  const matches = (variant: ProductVariant) => {
    if (variantSku && variant.sku !== variantSku) return false
    if (variantColor && variant.color !== variantColor) return false
    if (variantSize && variant.size !== variantSize) return false
    return true
  }
  const found = variants.find(matches) || (variants.length === 1 ? variants[0] : undefined)
  return found?.id || null
}

export async function addMedusaFinderBundle(
  items: { variant_id: string; quantity: number }[]
): Promise<CartItem[]> {
  return withCart(async (cartId) => {
    const { cart } = await sdk.client.fetch<{ cart: MedusaCart }>(`/store/carts/${cartId}/bundles`, {
      method: "POST",
      body: { source: "finder", items },
    })
    return cart
  })
}

export async function addMedusaLineItem(variantId: string, quantity: number): Promise<CartItem[]> {
  return withCart(async (cartId) => {
    const { cart } = await sdk.store.cart.createLineItem(
      cartId,
      { variant_id: variantId, quantity },
      { fields: CART_FIELDS }
    )
    return cart
  })
}

export async function updateMedusaLineItem(lineId: string, quantity: number): Promise<CartItem[]> {
  const cartId = readStoredCartId()
  if (!cartId) return []
  const { cart } = await sdk.store.cart.updateLineItem(
    cartId,
    lineId,
    { quantity },
    { fields: CART_FIELDS }
  )
  rememberCartId(cart.id)
  return mapHydratedCart(cart)
}

export async function removeMedusaLineItem(lineId: string): Promise<CartItem[]> {
  return removeMedusaLineItems([lineId])
}

export async function removeMedusaLineItems(lineIds: string[]): Promise<CartItem[]> {
  const cartId = readStoredCartId()
  if (!cartId || lineIds.length === 0) return []
  for (const lineId of lineIds) {
    await sdk.store.cart.deleteLineItem(cartId, lineId)
  }
  const cart = await retrieveCart(cartId)
  rememberCartId(cart.id)
  return mapHydratedCart(cart)
}

import { getRegionId } from "@/lib/catalog-api"
import { readJson, removeJson, writeJson } from "@/lib/db"
import { sdk } from "@/lib/medusa"
import type { CartLine } from "@/lib/types"

const CART_KEY = "cart_id"
const CART_FIELDS = [
  "id",
  "currency_code",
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

let ensurePromise: Promise<string> | null = null

function amount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  return null
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null
  const status = (error as { status?: unknown }).status
  return typeof status === "number" ? status : null
}

function isMissingCart(error: unknown): boolean {
  return statusOf(error) === 404
}

function optionValue(line: MedusaLine, title: string): string | undefined {
  const match = (line.variant?.options || []).find(
    (option) => (option.option?.title || "").trim().toLowerCase() === title
  )
  const value = match?.value?.trim()
  return value || undefined
}

function finderDiscount(line: MedusaLine): number {
  const adjustments = (line.adjustments || []).filter((item) => item.code === "finder-bundle")
  if (adjustments.length > 0) {
    return adjustments.reduce((sum, item) => sum + (amount(item.amount) || 0), 0)
  }
  return amount(line.discount_total) ?? 0
}

function mapCart(cart: MedusaCart): CartLine[] {
  const lines: CartLine[] = []
  for (const line of cart.items || []) {
    const price = amount(line.unit_price)
    if (price == null) continue
    const name = line.product_title || line.variant?.product?.title || line.title || "Sản phẩm"
    const image = line.thumbnail || line.variant?.product?.thumbnail || ""
    const isCombo = line.variant?.product?.metadata?.kind === "combo"
    const comboHandle = line.variant?.product?.handle || line.product_handle || ""
    const finder = !isCombo && line.metadata?.bundle_source === "finder"
    const bundleIdValue = line.metadata?.bundle_id
    const bundleId = typeof bundleIdValue === "string" ? bundleIdValue : undefined
    lines.push({
      id: line.id,
      name,
      image,
      price,
      quantity: line.quantity || 1,
      sku: isCombo && comboHandle ? comboHandle : line.variant_sku || line.variant?.sku || line.variant_id || line.id,
      variantSize: optionValue(line, "kích thước"),
      variantColor: optionValue(line, "màu"),
      bundleId: finder ? bundleId : undefined,
      bundleSource: isCombo ? "preset" : finder ? "finder" : undefined,
      discountAmount: finder ? finderDiscount(line) : undefined,
    })
  }
  return lines
}

async function hydrate(cart: MedusaCart): Promise<void> {
  const ids = [
    ...new Set(
      (cart.items || []).flatMap((line) => {
        if (!line.product_id || line.variant?.product?.metadata) return []
        return [line.product_id]
      })
    ),
  ]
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
    if (line.variant) line.variant.product = nextProduct
    else line.variant = { product: nextProduct }
  }
}

async function mapHydrated(cart: MedusaCart): Promise<CartLine[]> {
  await hydrate(cart)
  return mapCart(cart)
}

async function retrieve(cartId: string): Promise<MedusaCart> {
  const { cart } = await sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS })
  return cart
}

async function remember(cartId: string) {
  await writeJson(CART_KEY, cartId)
}

export async function ensureCartId(): Promise<string> {
  const existing = await readJson<string>(CART_KEY)
  if (existing) return existing
  if (!ensurePromise) {
    ensurePromise = (async () => {
      const regionId = await getRegionId()
      const { cart } = await sdk.store.cart.create({ region_id: regionId })
      await remember(cart.id)
      return cart.id
    })().finally(() => {
      ensurePromise = null
    })
  }
  return ensurePromise
}

async function withCart(run: (cartId: string) => Promise<MedusaCart>): Promise<CartLine[]> {
  const cartId = await ensureCartId()
  try {
    const cart = await run(cartId)
    await remember(cart.id)
    return mapHydrated(cart)
  } catch (error) {
    if (!isMissingCart(error)) throw error
    await removeJson(CART_KEY)
    const nextId = await ensureCartId()
    const cart = await run(nextId)
    await remember(cart.id)
    return mapHydrated(cart)
  }
}

export async function loadCart(): Promise<CartLine[]> {
  const cartId = await readJson<string>(CART_KEY)
  if (!cartId) return []
  try {
    const cart = await retrieve(cartId)
    await remember(cart.id)
    return mapHydrated(cart)
  } catch (error) {
    if (!isMissingCart(error)) throw error
    await removeJson(CART_KEY)
    await ensureCartId()
    return []
  }
}

export async function addLine(variantId: string, quantity: number): Promise<CartLine[]> {
  return withCart(async (cartId) => {
    const { cart } = await sdk.store.cart.createLineItem(
      cartId,
      { variant_id: variantId, quantity },
      { fields: CART_FIELDS }
    )
    return cart
  })
}

export async function addFinderLines(items: { variant_id: string; quantity: number }[]): Promise<CartLine[]> {
  return withCart(async (cartId) => {
    const { cart } = await sdk.client.fetch<{ cart: MedusaCart }>(`/store/carts/${cartId}/bundles`, {
      method: "POST",
      body: { source: "finder", items },
    })
    return cart
  })
}

export async function updateLine(lineId: string, quantity: number): Promise<CartLine[]> {
  const cartId = await readJson<string>(CART_KEY)
  if (!cartId) return []
  const { cart } = await sdk.store.cart.updateLineItem(cartId, lineId, { quantity }, { fields: CART_FIELDS })
  await remember(cart.id)
  return mapHydrated(cart)
}

export async function removeLines(lineIds: string[]): Promise<CartLine[]> {
  const cartId = await readJson<string>(CART_KEY)
  if (!cartId || lineIds.length === 0) return []
  for (const lineId of lineIds) {
    await sdk.store.cart.deleteLineItem(cartId, lineId)
  }
  const cart = await retrieve(cartId)
  await remember(cart.id)
  return mapHydrated(cart)
}

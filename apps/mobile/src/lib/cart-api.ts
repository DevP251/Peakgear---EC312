import { getRegionId } from "@/lib/catalog-api"
import { readJson, removeJson, writeJson } from "@/lib/db"
import { sdk } from "@/lib/medusa"
import { isNetworkError } from "@/lib/network"
import { mapStoreLines, type StoreLine } from "@/lib/store-lines"
import type { CartLine } from "@/lib/types"

const CART_KEY = "cart_id"
const CART_FIELDS = [
  "id",
  "customer_id",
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

type MedusaCart = {
  id: string
  customer_id?: string | null
  items?: StoreLine[] | null
}

let cartIdMemory: string | null = null
let cartIdLoaded = false
let ensurePromise: Promise<string> | null = null
let cartLoadGeneration = 0

export function cartGeneration() {
  return cartLoadGeneration
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null
  const status = (error as { status?: unknown }).status
  return typeof status === "number" ? status : null
}

function isMissingCart(error: unknown): boolean {
  return statusOf(error) === 404
}

function mapCart(cart: MedusaCart): CartLine[] {
  return mapStoreLines(cart.items)
}

async function hydrate(cart: MedusaCart): Promise<void> {
  const ids = [
    ...new Set(
      (cart.items || []).flatMap((line: StoreLine) => {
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
  try {
    await hydrate(cart)
  } catch (error) {
    if (!isNetworkError(error)) throw error
  }
  return mapCart(cart)
}

async function retrieve(cartId: string): Promise<MedusaCart> {
  const { cart } = await sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS })
  return cart
}

async function readStoredCartId(): Promise<string | null> {
  if (cartIdLoaded) return cartIdMemory
  const generation = cartLoadGeneration
  const stored = await readJson<string>(CART_KEY)
  if (generation !== cartLoadGeneration) return cartIdMemory
  cartIdMemory = stored
  cartIdLoaded = true
  return cartIdMemory
}

async function remember(cartId: string, generation = cartLoadGeneration) {
  if (generation !== cartLoadGeneration) return
  cartIdMemory = cartId
  cartIdLoaded = true
  await writeJson(CART_KEY, cartId)
  if (generation !== cartLoadGeneration) await removeJson(CART_KEY)
}

async function clearStoredCart() {
  cartIdMemory = null
  cartIdLoaded = true
  await removeJson(CART_KEY)
}

export async function currentCartId(): Promise<string | null> {
  return readStoredCartId()
}

export async function forgetCart() {
  cartLoadGeneration += 1
  ensurePromise = null
  await clearStoredCart()
}

function switchedAccount() {
  return new Error("Giỏ hàng đã đổi theo tài khoản.")
}

async function openCustomerCartId(generation: number): Promise<string | null> {
  const result = await sdk.client.fetch<{ cart_id: string | null }>("/store/customers/me/cart")
  if (generation !== cartLoadGeneration) throw switchedAccount()
  if (!result.cart_id) return null
  try {
    await retrieve(result.cart_id)
  } catch (error) {
    if (generation !== cartLoadGeneration) throw switchedAccount()
    if (isMissingCart(error)) return null
    throw error
  }
  if (generation !== cartLoadGeneration) throw switchedAccount()
  await remember(result.cart_id, generation)
  return result.cart_id
}

async function cartIdForEdit(generation: number): Promise<string> {
  const local = await readStoredCartId()
  if (generation !== cartLoadGeneration) throw switchedAccount()
  if (local) return local
  const adopted = await openCustomerCartId(generation)
  if (generation !== cartLoadGeneration) throw switchedAccount()
  if (!adopted) throw new Error("Không tìm thấy giỏ hàng.")
  return adopted
}

export async function ensureCartId(): Promise<string> {
  const existing = await readStoredCartId()
  if (existing) return existing
  if (!ensurePromise) {
    const generation = cartLoadGeneration
    const promise = (async () => {
      const adopted = await openCustomerCartId(generation)
      if (adopted) return adopted
      const regionId = await getRegionId()
      const { cart } = await sdk.store.cart.create({ region_id: regionId })
      if (generation !== cartLoadGeneration) throw switchedAccount()
      await sdk.store.cart.transferCart(cart.id)
      if (generation !== cartLoadGeneration) throw switchedAccount()
      await remember(cart.id, generation)
      return cart.id
    })()
    ensurePromise = promise
    void promise.finally(() => {
      if (ensurePromise === promise) ensurePromise = null
    })
  }
  return ensurePromise
}

async function withCart(run: (cartId: string) => Promise<MedusaCart>): Promise<CartLine[]> {
  const generation = cartLoadGeneration
  const cartId = await ensureCartId()
  if (generation !== cartLoadGeneration) throw switchedAccount()
  try {
    const cart = await run(cartId)
    if (generation !== cartLoadGeneration) throw switchedAccount()
    await remember(cart.id, generation)
    return mapHydrated(cart)
  } catch (error) {
    if (!isMissingCart(error)) throw error
    if (generation !== cartLoadGeneration) throw switchedAccount()
    await clearStoredCart()
    const nextId = await ensureCartId()
    if (generation !== cartLoadGeneration) throw switchedAccount()
    const cart = await run(nextId)
    if (generation !== cartLoadGeneration) throw switchedAccount()
    await remember(cart.id, generation)
    return mapHydrated(cart)
  }
}

async function loadStoredCart(generation: number): Promise<CartLine[]> {
  const cartId = await readStoredCartId()
  if (!cartId || generation !== cartLoadGeneration) return []
  try {
    const cart = await retrieve(cartId)
    if (generation !== cartLoadGeneration) return []
    await remember(cart.id, generation)
    return mapHydrated(cart)
  } catch (error) {
    if (generation !== cartLoadGeneration) return []
    if (!isMissingCart(error)) throw error
    await clearStoredCart()
    return []
  }
}

export async function loadCustomerCart(customerId: string): Promise<CartLine[]> {
  const generation = cartLoadGeneration
  const result = await sdk.client.fetch<{ cart_id: string | null }>("/store/customers/me/cart")
  if (generation !== cartLoadGeneration) return []
  if (await readStoredCartId()) return loadStoredCart(generation)
  if (!result.cart_id) return []
  try {
    const cart = await retrieve(result.cart_id)
    if (generation !== cartLoadGeneration) return []
    if (await readStoredCartId()) return loadStoredCart(generation)
    if (cart.customer_id !== customerId) return []
    await remember(cart.id, generation)
    return mapHydrated(cart)
  } catch (error) {
    if (generation !== cartLoadGeneration) return []
    if (isMissingCart(error)) return []
    throw error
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
  const generation = cartLoadGeneration
  const cartId = await cartIdForEdit(generation)
  const { cart } = await sdk.store.cart.updateLineItem(cartId, lineId, { quantity }, { fields: CART_FIELDS })
  if (generation !== cartLoadGeneration) throw switchedAccount()
  await remember(cart.id, generation)
  return mapHydrated(cart)
}

export async function removeLines(lineIds: string[]): Promise<CartLine[]> {
  const generation = cartLoadGeneration
  if (lineIds.length === 0) return []
  const cartId = await cartIdForEdit(generation)
  for (const lineId of lineIds) {
    if (generation !== cartLoadGeneration) throw switchedAccount()
    await sdk.store.cart.deleteLineItem(cartId, lineId)
  }
  const cart = await retrieve(cartId)
  if (generation !== cartLoadGeneration) throw switchedAccount()
  await remember(cart.id, generation)
  return mapHydrated(cart)
}

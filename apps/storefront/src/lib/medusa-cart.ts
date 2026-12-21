import type { CartItem, Order, Product, ProductVariant } from "@/types/storefront"
import { getVietnamRegionId } from "@/lib/api/live-catalog"
import { sdk } from "@/lib/api/sdk"

const CART_ID_KEY = "peakgear-medusa-cart-id"
const PLACEHOLDER = "/images/placeholder.svg"
const CART_FIELDS = [
  "id",
  "customer_id",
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
  customer_id?: string | null
  items?: MedusaLine[] | null
}

let cartIdMemory: string | null = null
let ensurePromise: Promise<string> | null = null
let cartLoadGeneration = 0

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
  cartLoadGeneration += 1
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
        bulky: lineIsBulky(line),
      },
    ]
  })
}

async function retrieveCart(cartId: string): Promise<MedusaCart> {
  const { cart } = await sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS })
  return cart
}

export type MedusaShippingOption = {
  id: string
  name: string
  amount: number
  description: string
  code: string
}

type StoreShippingOption = {
  id?: string
  name?: string | null
  amount?: number | string | null
  type?: { code?: string | null; description?: string | null } | null
}

export async function listMedusaShippingOptions(): Promise<MedusaShippingOption[]> {
  const cartId = readStoredCartId()
  if (!cartId) return []
  const { shipping_options } = await sdk.store.fulfillment.listCartOptions({
    cart_id: cartId,
  })
  return ((shipping_options || []) as StoreShippingOption[]).flatMap((option) => {
    const amount = finiteAmount(option.amount)
    if (!option.id || amount == null) return []
    return [
      {
        id: option.id,
        name: option.name || "Giao hàng",
        amount,
        description: option.type?.description || "",
        code: option.type?.code || "",
      },
    ]
  })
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

export async function loadCustomerCart(customerId: string): Promise<CartItem[]> {
  const generation = cartLoadGeneration
  const result = await sdk.client.fetch<{ cart_id: string | null }>("/store/customers/me/cart")
  if (generation !== cartLoadGeneration) return []
  if (readStoredCartId()) return loadMedusaCartItems()
  if (!result.cart_id) return []
  try {
    const cart = await retrieveCart(result.cart_id)
    if (generation !== cartLoadGeneration || readStoredCartId()) return loadMedusaCartItems()
    if (cart.customer_id && cart.customer_id !== customerId) return []
    rememberCartId(cart.id)
    return mapHydratedCart(cart)
  } catch {
    return []
  }
}

async function ensureCartId(): Promise<string> {
  const existing = readStoredCartId()
  if (existing) return existing
  if (!ensurePromise) {
    const generation = cartLoadGeneration
    ensurePromise = (async () => {
      const regionId = await getVietnamRegionId()
      const { cart } = await sdk.store.cart.create({ region_id: regionId })
      if (generation !== cartLoadGeneration) {
        throw new Error("Giỏ hàng đã đổi theo tài khoản.")
      }
      await sdk.store.cart.transferCart(cart.id)
      if (generation !== cartLoadGeneration) {
        throw new Error("Giỏ hàng đã đổi theo tài khoản.")
      }
      rememberCartId(cart.id)
      return cart.id
    })().finally(() => {
      ensurePromise = null
    })
  }
  return ensurePromise
}

const BULKY_GEAR_GROUPS = new Set(["tent", "pole"])

function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined
  const record = error as { status?: number; response?: { status?: number } }
  return record.status || record.response?.status
}

function isMissingCart(error: unknown): boolean {
  return statusOf(error) === 404
}

function lineIsBulky(line: MedusaLine): boolean {
  const metadata = line.variant?.product?.metadata
  const group = metadata?.gear_group
  if (typeof group === "string" && BULKY_GEAR_GROUPS.has(group)) return true
  const components = metadata?.components
  if (!Array.isArray(components)) return false
  return components.some((component) => {
    if (!component || typeof component !== "object") return false
    const record = component as Record<string, unknown>
    if (record.category_group === "shelter") return true
    return typeof record.gear_group === "string" && BULKY_GEAR_GROUPS.has(record.gear_group)
  })
}

export function cartNeedsBulkyShipping(items: CartItem[]): boolean {
  return items.some((item) => item.bulky)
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

const ORDER_FIELDS = [
  "id",
  "created_at",
  "email",
  "item_subtotal",
  "discount_total",
  "shipping_total",
  "total",
  "metadata",
  "*items",
  "items.metadata",
  "items.discount_total",
  "items.adjustments.code",
  "items.adjustments.amount",
  "*items.variant",
  "*items.variant.product",
  "items.variant.product.handle",
  "items.variant.product.metadata",
  "*shipping_methods",
  "*shipping_address",
].join(",")

export type PlaceMedusaOrderInput = {
  email: string
  fullName: string
  phone: string
  address: string
  ward: string
  district: string
  province: string
  note?: string
  shippingOptionId: string
  paymentMethod: "cod" | "bank_transfer"
  vatInvoice?: {
    companyName: string
    taxId: string
    email: string
  }
}

type CompletedOrder = MedusaCart & {
  created_at?: string | null
  email?: string | null
  item_subtotal?: number | string | null
  discount_total?: number | string | null
  shipping_total?: number | string | null
  total?: number | string | null
  metadata?: Record<string, unknown> | null
  shipping_methods?: { name?: string | null }[] | null
  shipping_address?: {
    first_name?: string | null
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
    phone?: string | null
  } | null
}

function metadataText(metadata: Record<string, unknown> | null | undefined, key: string): string {
  const value = metadata?.[key]
  return typeof value === "string" ? value : ""
}

export function mapMockPaymentStatus(
  method: string,
  metadata?: Record<string, unknown> | null
): "cod" | "unpaid" | "paid" | "pending_refund" | "refunded" | undefined {
  const status = metadataText(metadata, "payment_status") || metadataText(metadata, "mock_payment_status")
  if (status === "refunded") return "refunded"
  if (status === "pending_refund") return "pending_refund"
  if (method === "cod") return "cod"
  if (method !== "bank_transfer" && method !== "ewallet") return undefined
  return status === "paid" ? "paid" : "unpaid"
}

function mapPlacedOrder(order: CompletedOrder, input: PlaceMedusaOrderInput): Order {
  const lines = mapMedusaCart(order)
  const address = order.shipping_address
  const street = [address?.address_1, address?.address_2].filter(Boolean).join(", ")
  const subtotal = finiteAmount(order.item_subtotal) ?? 0
  const discountTotal = finiteAmount(order.discount_total) ?? 0
  const shippingTotal = finiteAmount(order.shipping_total) ?? 0
  const total = finiteAmount(order.total) ?? subtotal - discountTotal + shippingTotal
  const merchandise = Math.max(0, subtotal - discountTotal)
  const company = metadataText(order.metadata, "vat_company")
  const taxId = metadataText(order.metadata, "vat_tax_id")
  const vatEmail = metadataText(order.metadata, "vat_email")

  return {
    id: order.id,
    createdAt: order.created_at || new Date().toISOString(),
    status: "pending",
    customer: {
      email: order.email || input.email,
      first_name: address?.first_name || input.fullName,
      phone: address?.phone || input.phone,
    },
    shipping_address: {
      first_name: address?.first_name || input.fullName,
      address_1: street || input.address,
      city: address?.city || input.province,
      province: address?.province || input.district,
      postal_code: address?.postal_code || "",
      country_code: address?.country_code || "vn",
      phone: address?.phone || input.phone,
    },
    items: lines.map((line) => ({
      lineId: line.medusaLineId || line.id,
      productId: line.productId,
      sku: line.sku,
      title: line.title || line.name || "Sản phẩm",
      quantity: line.quantity,
      unit_price: line.unitPrice || line.price,
      thumbnail: line.thumbnail || line.image,
      bundleId: line.bundleId,
      bundleTitle: line.bundleTitle,
      bundleDiscountRate: line.bundleDiscountRate,
      isCombo: line.bundleSource === "preset",
    })),
    shipping_method: {
      name: order.shipping_methods?.[0]?.name || "Giao hàng",
      price: shippingTotal,
    },
    payment_method: metadataText(order.metadata, "payment_method") || input.paymentMethod,
    payment_status: mapMockPaymentStatus(
      metadataText(order.metadata, "payment_method") || input.paymentMethod,
      order.metadata
    ),
    subtotal,
    discount_total: discountTotal,
    shipping_total: shippingTotal,
    vat_total: Math.round((merchandise * 8) / 108),
    total,
    note: metadataText(order.metadata, "note") || undefined,
    vatInvoice: company
      ? { companyName: company, taxId, email: vatEmail }
      : undefined,
  }
}

export async function placeMedusaOrder(input: PlaceMedusaOrderInput): Promise<Order> {
  const cartId = readStoredCartId()
  if (!cartId) {
    throw new Error("Giỏ hàng không còn. Vui lòng thêm sản phẩm rồi thử lại.")
  }

  const token = await sdk.client.getToken()
  if (!token) {
    throw new Error("Vui lòng đăng nhập để đặt hàng.")
  }
  await sdk.store.cart.transferCart(cartId)

  const metadata: Record<string, string> = {
    payment_method: input.paymentMethod,
  }
  if (input.note) metadata.note = input.note
  if (input.vatInvoice) {
    metadata.vat_company = input.vatInvoice.companyName
    metadata.vat_tax_id = input.vatInvoice.taxId
    metadata.vat_email = input.vatInvoice.email
  }

  const shippingAddress = {
    first_name: input.fullName,
    address_1: input.address,
    address_2: input.ward,
    city: input.province,
    province: input.district,
    country_code: "vn",
    phone: input.phone,
  }

  await sdk.store.cart.update(cartId, {
    email: input.email,
    shipping_address: shippingAddress,
    billing_address: shippingAddress,
    metadata,
  })
  await sdk.store.cart.addShippingMethod(cartId, {
    option_id: input.shippingOptionId,
  })

  const { cart: paymentCart } = await sdk.store.cart.retrieve(cartId)
  try {
    await sdk.store.payment.initiatePaymentSession(paymentCart, {
      provider_id: "pp_system_default",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    if (!/already|exist/i.test(message)) throw error
  }

  const result = await sdk.store.cart.complete(cartId, { fields: ORDER_FIELDS })
  if (result.type !== "order") {
    const message = result.error?.message || "Không hoàn tất được đơn hàng."
    throw new Error(message)
  }

  forgetMedusaCart()
  return mapPlacedOrder(result.order as CompletedOrder, input)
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

export async function clearMedusaCartLines(): Promise<void> {
  const cartId = readStoredCartId()
  if (!cartId) return
  let cart: MedusaCart
  try {
    cart = await retrieveCart(cartId)
  } catch (error) {
    if (isMissingCart(error)) {
      forgetMedusaCart()
      return
    }
    throw error
  }
  const lineIds = (cart.items || []).map((line) => line.id).filter((id): id is string => Boolean(id))
  for (const lineId of lineIds) {
    await sdk.store.cart.deleteLineItem(cartId, lineId)
  }
  forgetMedusaCart()
}

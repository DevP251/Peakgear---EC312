import { sdk } from "@/lib/medusa"
import { isNetworkError, markOffline, markOnline } from "@/lib/network"
import { readOrders, saveOrders } from "@/lib/snapshot"
import { mapStoreLines, readAmount, type StoreLine } from "@/lib/store-lines"
import { readCustomerId } from "@/lib/token-storage"
import type { CartLine } from "@/lib/types"

const ORDER_FIELDS = [
  "id",
  "display_id",
  "status",
  "fulfillment_status",
  "created_at",
  "email",
  "metadata",
  "item_subtotal",
  "discount_total",
  "shipping_total",
  "total",
  "*items",
  "items.title",
  "items.product_title",
  "items.quantity",
  "items.thumbnail",
  "items.metadata",
  "items.adjustments.code",
  "items.adjustments.amount",
  "*items.variant",
  "*items.variant.product",
  "items.variant.product.metadata",
  "*shipping_methods",
  "*shipping_address",
].join(",")

const BADGE_LABEL = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
} as const

const PAYMENT_LABEL = {
  cod: "Thanh toán khi nhận hàng",
  paid: "Đã thanh toán",
  unpaid: "Chưa thanh toán",
} as const

export type OrderBadge = keyof typeof BADGE_LABEL
export type PaymentState = keyof typeof PAYMENT_LABEL

export type OrderAddress = {
  name: string
  phone: string
  line: string
}

export type OrderSummary = {
  id: string
  code: string
  createdAt: string | null
  badge: OrderBadge
  badgeLabel: string
  paymentState: PaymentState | null
  paymentLabel: string | null
  total: number
  previewTitle: string
  previewQuantity: number
  previewImage: string | null
}

export type CustomerOrder = {
  id: string
  code: string
  badge: OrderBadge
  badgeLabel: string
  lines: CartLine[]
  address: OrderAddress | null
  shippingName: string
  shippingTotal: number
  subtotal: number
  finderDiscount: number
  total: number
  paymentMethod: string
  paymentState: PaymentState | null
  paymentLabel: string | null
  paymentUrl?: string
}

export type StoredOrder = CustomerOrder & {
  createdAt: string | null
  previewTitle: string
  previewQuantity: number
  previewImage: string | null
}

type StoreAddress = {
  first_name?: string | null
  phone?: string | null
  address_1?: string | null
  address_2?: string | null
  province?: string | null
  city?: string | null
}

type StoreOrder = {
  id?: string
  display_id?: number | string | null
  status?: string | null
  fulfillment_status?: string | null
  created_at?: string | Date | null
  email?: string | null
  metadata?: Record<string, unknown> | null
  item_subtotal?: unknown
  shipping_total?: unknown
  total?: unknown
  items?: StoreLine[] | null
  shipping_methods?: { name?: string | null }[] | null
  shipping_address?: StoreAddress | null
}

const orderDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

type PaymentLink = {
  url: string
  paid: boolean
}

const linkRequests = new Map<string, Promise<PaymentLink>>()

function metadataText(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key]
  return typeof value === "string" ? value : ""
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null
  const status = (error as { status?: unknown }).status
  return typeof status === "number" ? status : null
}

function apiError(error: unknown, fallback: string): Error {
  const status = statusOf(error)
  if (status === 401 || status === 403) return new Error("Vui lòng đăng nhập.")
  if (status === 404) return new Error("Không tìm thấy đơn hàng.")
  const message = error instanceof Error ? error.message.trim() : ""
  if (message && !/^unauthorized$/i.test(message)) return new Error(message)
  return new Error(fallback)
}

function orderReadError(error: unknown): Error {
  return apiError(error, "Không tải được đơn hàng.")
}

function mapBadge(status: string | null | undefined, fulfillment: string | null | undefined): OrderBadge {
  if (status === "canceled" || status === "cancelled" || fulfillment === "canceled") return "cancelled"
  if (status === "completed" || fulfillment === "delivered") return "completed"
  if (
    fulfillment === "shipped" ||
    fulfillment === "partially_shipped" ||
    fulfillment === "partially_delivered"
  ) {
    return "shipping"
  }
  if (fulfillment === "fulfilled" || fulfillment === "partially_fulfilled") return "confirmed"
  return "pending"
}

export function paymentState(method: string, metadata?: Record<string, unknown> | null): PaymentState | null {
  if (method === "cod") return "cod"
  if (method !== "bank_transfer" && method !== "ewallet") return null
  return metadataText(metadata, "mock_payment_status") === "paid" ? "paid" : "unpaid"
}

function orderCode(id: string, displayId: number | string | null | undefined) {
  const numeric = typeof displayId === "number" ? displayId : typeof displayId === "string" ? Number(displayId) : Number.NaN
  if (Number.isFinite(numeric) && numeric > 0) return `#${numeric}`
  return id
}

function trimmed(value: string | null | undefined) {
  return value?.trim() || ""
}

function createdAtOf(value: string | Date | null | undefined): string | null {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  return trimmed(value) || null
}

function mapAddress(address: StoreAddress | null | undefined): OrderAddress | null {
  if (!address) return null
  const name = trimmed(address.first_name)
  const phone = trimmed(address.phone)
  const line = [address.address_1, address.address_2, address.province, address.city].map(trimmed).filter(Boolean).join(", ")
  if (!name && !phone && !line) return null
  return { name, phone, line }
}

function paymentLabelOf(order: StoreOrder): string | null {
  const state = paymentState(metadataText(order.metadata, "payment_method"), order.metadata)
  return state ? PAYMENT_LABEL[state] : null
}

function mapSummary(order: StoreOrder): OrderSummary {
  if (!order.id) throw new Error("Không tìm thấy đơn hàng.")
  const first = order.items?.[0]
  const quantity = readAmount(first?.quantity) ?? 0
  const badge = mapBadge(order.status, order.fulfillment_status)
  const createdAt = createdAtOf(order.created_at)
  return {
    id: order.id,
    code: orderCode(order.id, order.display_id),
    createdAt,
    badge,
    badgeLabel: BADGE_LABEL[badge],
    paymentState: paymentState(metadataText(order.metadata, "payment_method"), order.metadata),
    paymentLabel: paymentLabelOf(order),
    total: readAmount(order.total) ?? 0,
    previewTitle: trimmed(first?.product_title) || trimmed(first?.title) || "Sản phẩm",
    previewQuantity: quantity > 0 ? quantity : 0,
    previewImage: trimmed(first?.thumbnail) || null,
  }
}

export function formatOrderDate(value: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return orderDateFormatter.format(date)
}

function mapOrder(order: StoreOrder): CustomerOrder {
  if (!order.id) throw new Error("Không tìm thấy đơn hàng.")
  const lines = mapStoreLines(order.items)
  const method = metadataText(order.metadata, "payment_method")
  const state = paymentState(method, order.metadata)
  const subtotal = readAmount(order.item_subtotal) ?? lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const finderDiscount = lines.reduce((sum, line) => sum + (line.discountAmount || 0), 0)
  const shippingTotal = readAmount(order.shipping_total) ?? 0
  const total = readAmount(order.total) ?? Math.max(0, subtotal - finderDiscount) + shippingTotal
  const badge = mapBadge(order.status, order.fulfillment_status)
  return {
    id: order.id,
    code: orderCode(order.id, order.display_id),
    badge,
    badgeLabel: BADGE_LABEL[badge],
    lines,
    address: mapAddress(order.shipping_address),
    shippingName: order.shipping_methods?.[0]?.name || "Giao hàng",
    shippingTotal,
    subtotal,
    finderDiscount,
    total,
    paymentMethod: method,
    paymentState: state,
    paymentLabel: state ? PAYMENT_LABEL[state] : null,
  }
}

function mapStored(order: StoreOrder): StoredOrder {
  const detail = mapOrder(order)
  const summary = mapSummary(order)
  return {
    ...detail,
    createdAt: summary.createdAt,
    previewTitle: summary.previewTitle,
    previewQuantity: summary.previewQuantity,
    previewImage: summary.previewImage,
  }
}

function toSummary(order: StoredOrder): OrderSummary {
  return {
    id: order.id,
    code: order.code,
    createdAt: order.createdAt,
    badge: order.badge,
    badgeLabel: order.badgeLabel,
    paymentState: order.paymentState,
    paymentLabel: order.paymentLabel,
    total: order.total,
    previewTitle: order.previewTitle,
    previewQuantity: order.previewQuantity,
    previewImage: order.previewImage,
  }
}

async function rememberStored(order: StoredOrder) {
  const customerId = await readCustomerId()
  if (!customerId) return
  const current = (await readOrders<StoredOrder>(customerId)) ?? []
  const previous = current.find((item) => item.id === order.id)
  const nextOrder: StoredOrder = {
    ...order,
    paymentUrl: order.paymentUrl || previous?.paymentUrl,
  }
  const next = previous
    ? current.map((item) => (item.id === order.id ? nextOrder : item))
    : [nextOrder, ...current]
  try {
    await saveOrders(customerId, next)
  } catch {
    // Đơn trên màn hình vẫn là bản server vừa tải.
  }
}

export async function rememberPaymentUrl(orderId: string, url: string) {
  const customerId = await readCustomerId()
  if (!customerId || !url) return
  const current = await readOrders<StoredOrder>(customerId)
  if (!current) return
  const index = current.findIndex((item) => item.id === orderId)
  if (index < 0) return
  const next = current.slice()
  next[index] = { ...current[index], paymentUrl: url }
  try {
    await saveOrders(customerId, next)
  } catch {
    // QR trên màn hình vẫn dùng link vừa tạo.
  }
}

async function hydrateItems(items: StoreLine[] | null | undefined) {
  const ids = [
    ...new Set(
      (items || []).flatMap((line) => {
        if (!line.product_id || line.variant?.product?.metadata) return []
        return [line.product_id]
      })
    ),
  ]
  if (ids.length === 0 || !items) return
  const { products } = await sdk.store.product.list({
    id: ids,
    limit: ids.length,
    fields: "id,handle,title,thumbnail,metadata",
  })
  const byId = new Map(products.map((product) => [product.id, product]))
  for (const line of items) {
    if (!line.product_id) continue
    const product = byId.get(line.product_id)
    if (!product) continue
    const current = line.variant?.product
    const nextProduct = {
      handle: product.handle || current?.handle,
      thumbnail: product.thumbnail || current?.thumbnail,
      title: product.title || current?.title,
      metadata: (product.metadata || null) as Record<string, unknown> | null,
    }
    if (line.variant) line.variant.product = nextProduct
    else line.variant = { product: nextProduct }
  }
}

class OrderSessionChanged extends Error {}

async function assertOrderSession(customerId: string | null) {
  if (await readCustomerId() !== customerId) throw new OrderSessionChanged("Phiên đăng nhập đã thay đổi.")
}

async function fetchStoredOrders(customerId: string | null): Promise<StoredOrder[]> {
  const pageSize = 50
  const rows = new Map<string, StoreOrder>()
  for (let offset = 0; ; offset += pageSize) {
    await assertOrderSession(customerId)
    const { orders, count } = await sdk.store.order.list({
      fields: ORDER_FIELDS,
      limit: pageSize,
      offset,
      order: "-created_at",
    })
    const page = orders ?? []
    const before = rows.size
    for (const order of page) if (order.id) rows.set(order.id, order)
    if (page.length < pageSize || offset + page.length >= count || rows.size === before) break
  }
  await assertOrderSession(customerId)
  const stored = [...rows.values()]
  try {
    await hydrateItems(stored.flatMap((order) => order.items || []))
  } catch (error) {
    if (!isNetworkError(error)) throw error
  }
  return stored.map(mapStored)
}

export async function listCustomerOrders(): Promise<OrderSummary[]> {
  const customerId = await readCustomerId()
  try {
    const stored = await fetchStoredOrders(customerId)
    await assertOrderSession(customerId)
    if (customerId) {
      try {
        await saveOrders(customerId, stored)
      } catch {
        // Danh sách trên màn hình vẫn là bản server vừa tải.
      }
    }
    markOnline()
    return stored.map(toSummary)
  } catch (error) {
    if (!isNetworkError(error)) throw orderReadError(error)
    await assertOrderSession(customerId)
    markOffline()
    const cached = customerId ? await readOrders<StoredOrder>(customerId) : null
    if (!cached) throw new Error("Chưa có đơn đã lưu trên máy.")
    return cached.map(toSummary)
  }
}

export async function cancelCustomerOrder(id: string): Promise<void> {
  const orderId = id.trim()
  if (!orderId) throw new Error("Không tìm thấy đơn hàng.")
  try {
    await sdk.client.fetch(`/store/orders/${orderId}/cancel`, { method: "POST" })
  } catch (error) {
    throw apiError(error, "Không hủy được đơn hàng.")
  }
}

export async function getCustomerOrder(id: string): Promise<CustomerOrder> {
  const orderId = id.trim()
  if (!orderId) throw new Error("Không tìm thấy đơn hàng.")
  try {
    // Store retrieve drops order metadata. List keeps payment_method and mock_payment_status.
    const { orders } = await sdk.store.order.list({
      id: orderId,
      fields: ORDER_FIELDS,
      limit: 1,
    })
    const order = (orders || []).find((item) => item.id === orderId)
    if (!order) throw new Error("Không tìm thấy đơn hàng.")
    try {
      await hydrateItems(order.items)
    } catch (error) {
      if (!isNetworkError(error)) throw error
    }
    const stored = mapStored(order)
    await rememberStored(stored)
    markOnline()
    return stored
  } catch (error) {
    if (error instanceof Error && error.message === "Không tìm thấy đơn hàng.") throw error
    if (!isNetworkError(error)) throw orderReadError(error)
    markOffline()
    const customerId = await readCustomerId()
    const cached = customerId ? await readOrders<StoredOrder>(customerId) : null
    const found = cached?.find((item) => item.id === orderId)
    if (!found) throw new Error("Không có đơn này trong dữ liệu đã lưu.")
    return found
  }
}

export function requestMockPaymentLink(orderId: string): Promise<PaymentLink> {
  const existing = linkRequests.get(orderId)
  if (existing) return existing
  const request = sdk.client
    .fetch<PaymentLink>(`/store/orders/${orderId}/mock-payment-link`, { method: "POST" })
    .catch((error: unknown) => {
      linkRequests.delete(orderId)
      throw error
    })
  linkRequests.set(orderId, request)
  return request
}

export function browserPaymentUrl(url: string): string {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = "10.0.2.2"
    }
    return parsed.toString()
  } catch {
    return url
  }
}

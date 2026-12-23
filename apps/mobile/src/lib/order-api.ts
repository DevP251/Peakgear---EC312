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
  "*items.detail",
  "items.id",
  "items.title",
  "items.product_title",
  "items.product_id",
  "items.variant.product.id",
  "items.quantity",
  "items.thumbnail",
  "items.metadata",
  "items.adjustments.code",
  "items.adjustments.amount",
  "*items.variant",
  "*items.variant.product",
  "items.variant.product.metadata",
  "items.detail.return_requested_quantity",
  "items.detail.return_received_quantity",
  "items.detail.return_dismissed_quantity",
  "*shipping_methods",
  "*shipping_address",
  "fulfillments",
  "fulfillments.id",
  "fulfillments.canceled_at",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.labels.tracking_number",
  "fulfillments.labels.tracking_url",
].join(",")

const BADGE_LABEL = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
  returned: "Đã trả hàng",
  partially_returned: "Trả một phần",
  return_requested: "Đã yêu cầu trả hàng",
} as const

const PAYMENT_LABEL = {
  cod: "Thanh toán khi nhận hàng",
  paid: "Đã thanh toán",
  unpaid: "Chưa thanh toán",
  refunded: "Đã hoàn tiền",
  pending_refund: "Chờ hoàn tiền",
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
  paymentMethod: string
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
  tracking: OrderTracking[]
}

export type OrderTracking = {
  trackingNumber: string
  trackingUrl: string | null
  shippedAt: string | null
  deliveredAt: string | null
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
  fulfillments?: StoreFulfillment[] | null
}

type StoreFulfillment = {
  id?: string | null
  canceled_at?: string | Date | null
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  labels?: { tracking_number?: string | null; tracking_url?: string | null }[] | null
}

const orderDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

export type OrderPayment = {
  paid: boolean
  expired: boolean
  amount: number
  code: string
  qr_url?: string | null
  bank_code?: string | null
  account_number?: string | null
  account_name?: string | null
  expires_at?: string | null
}

export type RefundAccount = {
  refund_bank_name: string
  refund_account_number: string
  refund_account_name: string
}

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

function hasOpenReturnRequest(items: StoreOrder["items"]) {
  return (items || []).some((item) => {
    const requested = Number(item.detail?.return_requested_quantity ?? 0)
    const received = Number(item.detail?.return_received_quantity ?? 0)
    const dismissed = Number(item.detail?.return_dismissed_quantity ?? 0)
    return requested > received + dismissed
  })
}

function receivedReturnStatus(items: StoreOrder["items"]) {
  const lines = items || []
  if (!lines.some((item) => Number(item.detail?.return_received_quantity ?? 0) > 0)) return null
  const allReceived = lines.every((item) => {
    const quantity = Number(item.quantity ?? 0)
    return quantity > 0 && Number(item.detail?.return_received_quantity ?? 0) >= quantity
  })
  return allReceived ? "returned" as const : "partially_returned" as const
}

function mapBadge(
  status: string | null | undefined,
  fulfillment: string | null | undefined,
  items?: StoreOrder["items"]
): OrderBadge {
  if (status === "canceled" || status === "cancelled") return "cancelled"
  if (fulfillment === "returned") return "returned"
  if (fulfillment === "partially_returned") return "partially_returned"
  if (hasOpenReturnRequest(items)) return "return_requested"
  const received = receivedReturnStatus(items)
  if (received) return received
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

function mapTracking(fulfillments: StoreFulfillment[] | null | undefined): OrderTracking[] {
  const rows: OrderTracking[] = []
  for (const fulfillment of fulfillments || []) {
    if (fulfillment.canceled_at) continue
    const shippedAt = createdAtOf(fulfillment.shipped_at)
    if (!shippedAt) continue
    const deliveredAt = createdAtOf(fulfillment.delivered_at)
    for (const label of fulfillment.labels || []) {
      const trackingNumber = trimmed(label.tracking_number)
      const trackingUrl = trimmed(label.tracking_url) || null
      if (!trackingNumber && !trackingUrl) continue
      rows.push({ trackingNumber, trackingUrl, shippedAt, deliveredAt })
    }
  }
  return rows
}

function remapStoredPayment(order: StoredOrder): StoredOrder {
  const method = order.paymentMethod || ""
  const state = order.paymentState ?? paymentState(method)
  return {
    ...order,
    paymentState: state,
    paymentLabel: state ? PAYMENT_LABEL[state] : null,
    tracking: order.tracking || [],
  }
}

export function paymentState(method: string, metadata?: Record<string, unknown> | null): PaymentState | null {
  const status = metadataText(metadata, "payment_status") || metadataText(metadata, "mock_payment_status")
  if (status === "refunded" || status === "pending_refund") return status
  if (method === "cod") return "cod"
  if (method !== "bank_transfer" && method !== "ewallet") return null
  return status === "paid" ? "paid" : "unpaid"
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
  const badge = mapBadge(order.status, order.fulfillment_status, order.items)
  const createdAt = createdAtOf(order.created_at)
  return {
    id: order.id,
    code: orderCode(order.id, order.display_id),
    createdAt,
    badge,
    badgeLabel: BADGE_LABEL[badge],
    paymentMethod: metadataText(order.metadata, "payment_method"),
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
  const badge = mapBadge(order.status, order.fulfillment_status, order.items)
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
    tracking: mapTracking(order.fulfillments),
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
  const stored = remapStoredPayment(order)
  return {
    id: stored.id,
    code: stored.code,
    createdAt: stored.createdAt,
    badge: stored.badge,
    badgeLabel: stored.badgeLabel,
    paymentMethod: stored.paymentMethod,
    paymentState: stored.paymentState,
    paymentLabel: stored.paymentLabel,
    total: stored.total,
    previewTitle: stored.previewTitle,
    previewQuantity: stored.previewQuantity,
    previewImage: stored.previewImage,
  }
}

async function rememberStored(order: StoredOrder, customerId: string | null) {
  await assertOrderSession(customerId)
  if (!customerId) return
  const current = (await readOrders<StoredOrder>(customerId)) ?? []
  await assertOrderSession(customerId)
  const previous = current.find((item) => item.id === order.id)
  const next = previous
    ? current.map((item) => (item.id === order.id ? order : item))
    : [order, ...current]
  try {
    await saveOrders(customerId, next)
  } catch {
    // Đơn trên màn hình vẫn là bản server vừa tải.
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

export async function cancelCustomerOrder(id: string, refund?: RefundAccount): Promise<void> {
  const orderId = id.trim()
  if (!orderId) throw new Error("Không tìm thấy đơn hàng.")
  try {
    await sdk.client.fetch(`/store/orders/${orderId}/cancel`, { method: "POST", body: refund ?? {} })
  } catch (error) {
    throw apiError(error, "Không hủy được đơn hàng.")
  }
}

export type OrderReturnItemState = {
  id: string
  remaining_quantity: number
  combo: boolean
}

export type OrderReturnState = {
  order_id: string
  eligible: boolean
  reason: string | null
  delivered_at: string | null
  items: OrderReturnItemState[]
}

export type OrderReturnRequest = RefundAccount & {
  items: { id: string; quantity: number }[]
  unused_with_tags: true
  note?: string
}

export async function getOrderReturnState(id: string): Promise<OrderReturnState> {
  const orderId = id.trim()
  if (!orderId) throw new Error("Không tìm thấy đơn hàng.")
  try {
    return await sdk.client.fetch<OrderReturnState>(`/store/orders/${orderId}/returns`, { method: "GET" })
  } catch (error) {
    if (isNetworkError(error)) throw error
    throw apiError(error, "Không tải được điều kiện trả hàng.")
  }
}

export async function requestOrderReturn(
  id: string,
  input: OrderReturnRequest
): Promise<{ id: string; order_id: string; status: string }> {
  const orderId = id.trim()
  if (!orderId) throw new Error("Không tìm thấy đơn hàng.")
  try {
    return await sdk.client.fetch(`/store/orders/${orderId}/returns`, {
      method: "POST",
      body: input,
    })
  } catch (error) {
    if (isNetworkError(error)) throw error
    throw apiError(error, "Không gửi được yêu cầu trả hàng.")
  }
}

export async function getCustomerOrder(id: string): Promise<CustomerOrder> {
  const customerId = await readCustomerId()
  const orderId = id.trim()
  if (!orderId) throw new Error("Không tìm thấy đơn hàng.")
  try {
    // Store retrieve drops order metadata. List keeps the payment and refund status.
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
    await rememberStored(stored, customerId)
    markOnline()
    return stored
  } catch (error) {
    if (error instanceof Error && error.message === "Không tìm thấy đơn hàng.") throw error
    if (!isNetworkError(error)) throw orderReadError(error)
    markOffline()
    await assertOrderSession(customerId)
    const cached = customerId ? await readOrders<StoredOrder>(customerId) : null
    const found = cached?.find((item) => item.id === orderId)
    if (!found) throw new Error("Không có đơn này trong dữ liệu đã lưu.")
    return remapStoredPayment(found)
  }
}

export async function getOrderPayment(orderId: string): Promise<OrderPayment> {
  return sdk.client.fetch<OrderPayment>(`/store/orders/${orderId}/payment`, { method: "GET" })
}

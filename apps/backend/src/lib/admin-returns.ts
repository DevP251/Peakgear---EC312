import {
  isPendingRefundStatus,
  isRefundedStatus,
  paymentStatusOf,
  readableAmount,
} from "./order-payment"

export const RETURN_QUEUES = [
  "action",
  "receive",
  "refund",
  "received",
  "refunded",
  "all",
] as const

export type ReturnQueue = (typeof RETURN_QUEUES)[number]

export type AdminReturnItemRow = {
  quantity?: number | null
  received_quantity?: number | null
}

export type AdminReturnRow = {
  id: string
  order_id?: string | null
  order?: { id?: string | null } | null
  status?: string | null
  created_at?: string | Date | null
  requested_at?: string | Date | null
  received_at?: string | Date | null
  canceled_at?: string | Date | null
  items?: AdminReturnItemRow[] | null
}

export type AdminReturnOrder = {
  id: string
  display_id?: number | string | null
  email?: string | null
  created_at?: string | Date | null
  status?: string | null
  fulfillment_status?: string | null
  metadata?: Record<string, unknown> | null
  customer?: {
    first_name?: string | null
    last_name?: string | null
    email?: string | null
  } | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
  } | null
}

export type AdminReturnQueueItem = {
  id: string
  return_id: string | null
  order_id: string
  display_id: string
  customer: string
  created_at: string
  return_status: string | null
  payment_status: string
  queue: Exclude<ReturnQueue, "action" | "all">
  action_label: string
  refund_amount: number
  item_quantity: number
}

export type AdminReturnQueueResponse = {
  counts: Record<ReturnQueue, number>
  returns: AdminReturnQueueItem[]
}

function asIso(value: string | Date | null | undefined) {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toISOString()
}

function customerName(order: AdminReturnOrder | undefined) {
  const first =
    order?.shipping_address?.first_name || order?.customer?.first_name || ""
  const last = order?.shipping_address?.last_name || order?.customer?.last_name || ""
  const name = `${first} ${last}`.trim()
  return name || order?.email || order?.customer?.email || "Khách"
}

function itemQuantity(items: AdminReturnItemRow[] | null | undefined) {
  return (items || []).reduce((sum, item) => {
    const quantity = Number(item.quantity ?? 0)
    return sum + (Number.isFinite(quantity) ? quantity : 0)
  }, 0)
}

function isOpenReturn(status?: string | null) {
  return status === "requested" || status === "open"
}

function isReceivedReturn(status?: string | null) {
  return status === "received" || status === "partially_received"
}

export function queueForReturn(
  orderReturn: AdminReturnRow,
  order?: AdminReturnOrder
): Exclude<ReturnQueue, "action" | "all"> | null {
  if (orderReturn.canceled_at || orderReturn.status === "canceled") return null
  if (isOpenReturn(orderReturn.status)) return "receive"
  if (isPendingRefundStatus(order?.metadata)) return "refund"
  if (isRefundedStatus(order?.metadata)) return "refunded"
  if (isReceivedReturn(orderReturn.status)) return "received"
  return null
}

export function actionLabel(queue: Exclude<ReturnQueue, "action" | "all">) {
  if (queue === "receive") return "Cần nhận hàng"
  if (queue === "refund") return "Chờ hoàn tiền"
  if (queue === "refunded") return "Đã hoàn tiền"
  return "Đã nhận hàng"
}

function toQueueItem(
  id: string,
  orderReturn: AdminReturnRow | null,
  order: AdminReturnOrder,
  queue: Exclude<ReturnQueue, "action" | "all">
): AdminReturnQueueItem {
  const refundAmount = readableAmount(order.metadata?.refund_amount)
  return {
    id,
    return_id: orderReturn?.id || null,
    order_id: order.id,
    display_id: String(order.display_id || ""),
    customer: customerName(order),
    created_at: asIso(orderReturn?.requested_at || orderReturn?.created_at || order.created_at),
    return_status: orderReturn?.status || null,
    payment_status: paymentStatusOf(order.metadata),
    queue,
    action_label: actionLabel(queue),
    refund_amount: Number.isFinite(refundAmount) ? refundAmount : 0,
    item_quantity: itemQuantity(orderReturn?.items),
  }
}

export function buildReturnQueue(
  returns: AdminReturnRow[],
  orders: AdminReturnOrder[]
): AdminReturnQueueItem[] {
  const ordersById = new Map(orders.map((order) => [order.id, order]))
  const coveredOrders = new Set<string>()
  const rows: AdminReturnQueueItem[] = []

  for (const orderReturn of returns) {
    const orderId = orderReturn.order_id || orderReturn.order?.id || ""
    const order = ordersById.get(orderId)
    if (!order) continue
    const queue = queueForReturn(orderReturn, order)
    if (!queue) continue
    coveredOrders.add(order.id)
    rows.push(toQueueItem(orderReturn.id, orderReturn, order, queue))
  }

  for (const order of orders) {
    if (coveredOrders.has(order.id)) continue
    if (isPendingRefundStatus(order.metadata)) {
      rows.push(toQueueItem(`refund_${order.id}`, null, order, "refund"))
      continue
    }
    if (isRefundedStatus(order.metadata)) {
      rows.push(toQueueItem(`refunded_${order.id}`, null, order, "refunded"))
    }
  }

  return rows.sort((left, right) => {
    const leftTime = Date.parse(left.created_at || "")
    const rightTime = Date.parse(right.created_at || "")
    return (Number.isFinite(rightTime) ? rightTime : 0) - (Number.isFinite(leftTime) ? leftTime : 0)
  })
}

export function filterReturnQueue(
  rows: AdminReturnQueueItem[],
  queue: ReturnQueue = "action",
  orderId?: string
) {
  const scoped = orderId ? rows.filter((row) => row.order_id === orderId) : rows
  if (queue === "all") return scoped
  if (queue === "action") {
    return scoped.filter((row) => row.queue === "receive" || row.queue === "refund")
  }
  return scoped.filter((row) => row.queue === queue)
}

export function countReturnQueue(rows: AdminReturnQueueItem[]): Record<ReturnQueue, number> {
  return {
    action: rows.filter((row) => row.queue === "receive" || row.queue === "refund").length,
    receive: rows.filter((row) => row.queue === "receive").length,
    refund: rows.filter((row) => row.queue === "refund").length,
    received: rows.filter((row) => row.queue === "received").length,
    refunded: rows.filter((row) => row.queue === "refunded").length,
    all: rows.length,
  }
}

export function parseReturnQueue(value: unknown): ReturnQueue {
  return RETURN_QUEUES.includes(value as ReturnQueue) ? (value as ReturnQueue) : "action"
}

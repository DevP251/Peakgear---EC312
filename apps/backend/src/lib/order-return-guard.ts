import { isComboMetadata } from "./combo"
import {
  isPaidStatus,
  isPendingRefundStatus,
  isRefundedStatus,
  metadataText as paymentMetadataText,
} from "./order-payment"

const ONLINE_METHODS = new Set(["bank_transfer"])
const RETURN_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

export type ReturnGuardItem = {
  id: string
  quantity?: number | null
  metadata?: Record<string, unknown> | null
  product?: { metadata?: Record<string, unknown> | null } | null
  variant?: { product?: { metadata?: Record<string, unknown> | null } | null } | null
  detail?: {
    quantity?: number | null
    return_requested_quantity?: number | null
    return_received_quantity?: number | null
    return_dismissed_quantity?: number | null
    written_off_quantity?: number | null
  } | null
}

export type ReturnGuardOrder = {
  id: string
  status?: string | null
  customer_id?: string | null
  metadata?: Record<string, unknown> | null
  fulfillment_status?: string | null
  fulfillments?: { delivered_at?: string | Date | null; canceled_at?: string | Date | null }[] | null
  items?: ReturnGuardItem[] | null
}

export type ReturnRequestItem = {
  id: string
  quantity: number
}

function metadataText(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key]
  return typeof value === "string" ? value : ""
}

function asTime(value: string | Date | null | undefined) {
  if (!value) return Number.NaN
  const time = value instanceof Date ? value.getTime() : Date.parse(value)
  return Number.isFinite(time) ? time : Number.NaN
}

export function latestDeliveredAt(order: ReturnGuardOrder): number | null {
  let latest: number | null = null
  for (const fulfillment of order.fulfillments || []) {
    if (fulfillment.canceled_at) continue
    const time = asTime(fulfillment.delivered_at)
    if (!Number.isFinite(time)) continue
    if (latest == null || time > latest) latest = time
  }
  return latest
}

export function remainingReturnQuantity(item: ReturnGuardItem) {
  const quantity = Number(item.detail?.quantity ?? item.quantity ?? 0)
  const requested = Number(item.detail?.return_requested_quantity ?? 0)
  const received = Number(item.detail?.return_received_quantity ?? 0)
  const writtenOff = Number(item.detail?.written_off_quantity ?? 0)
  const used = Math.max(requested, received) + writtenOff
  return Math.max(0, quantity - used)
}

export function hasOpenReturnRequest(order: ReturnGuardOrder) {
  return (order.items || []).some((item) => {
    const requested = Number(item.detail?.return_requested_quantity ?? 0)
    const received = Number(item.detail?.return_received_quantity ?? 0)
    const dismissed = Number(item.detail?.return_dismissed_quantity ?? 0)
    return requested > received + dismissed
  })
}

export function isComboLine(item: ReturnGuardItem) {
  return (
    isComboMetadata(item.product?.metadata) ||
    isComboMetadata(item.variant?.product?.metadata)
  )
}

export function orderReturnBlockReason(
  order: ReturnGuardOrder,
  customerId: string,
  now = Date.now()
): string | null {
  if (!order.customer_id || order.customer_id !== customerId) {
    return "Không tìm thấy đơn hàng."
  }
  if (order.status === "canceled" || order.status === "cancelled") {
    return "Đơn đã hủy, không trả hàng được."
  }
  if (isPendingRefundStatus(order.metadata)) {
    return "Đơn đang chờ hoàn tiền, không gửi thêm yêu cầu trả."
  }
  if (isRefundedStatus(order.metadata)) {
    return "Đơn đã hoàn tiền, không gửi thêm yêu cầu trả."
  }
  if (hasOpenReturnRequest(order)) {
    return "Đã gửi yêu cầu trả hàng. Kho sẽ nhận và kiểm hàng."
  }

  const method = paymentMetadataText(order.metadata, "payment_method")
  if (ONLINE_METHODS.has(method) && !isPaidStatus(order.metadata)) {
    return "Đơn online chưa thanh toán, không trả hàng được."
  }

  const deliveredAt = latestDeliveredAt(order)
  const delivered =
    deliveredAt != null ||
    order.status === "completed" ||
    order.fulfillment_status === "delivered" ||
    order.fulfillment_status === "partially_returned"
  if (!delivered || deliveredAt == null) {
    return "Chỉ trả được đơn đã giao."
  }
  if (now - deliveredAt > RETURN_WINDOW_MS) {
    return "Đã quá 30 ngày kể từ ngày giao, không trả hàng được."
  }
  return null
}

export function returnItemsBlockReason(
  order: ReturnGuardOrder,
  items: ReturnRequestItem[]
): string | null {
  if (!items.length) {
    return "Chọn ít nhất một món để trả."
  }

  const byId = new Map((order.items || []).map((item) => [item.id, item]))
  const seen = new Set<string>()

  for (const requested of items) {
    if (seen.has(requested.id)) {
      return "Mỗi dòng hàng chỉ gửi một lần."
    }
    seen.add(requested.id)

    const line = byId.get(requested.id)
    if (!line) {
      return "Dòng hàng không thuộc đơn này."
    }
    if (!Number.isInteger(requested.quantity) || requested.quantity < 1) {
      return "Số lượng trả không hợp lệ."
    }

    const remaining = remainingReturnQuantity(line)
    if (requested.quantity > remaining) {
      return "Số lượng trả vượt quá phần còn lại của dòng hàng."
    }
    if (isComboLine(line) && requested.quantity !== remaining) {
      return "Combo phải trả cả dòng, không tách thành phần."
    }
  }

  return null
}

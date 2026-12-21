import { isPaidStatus, metadataText } from "./order-payment"

export type FulfillmentGuardOrder = {
  status?: string | null
  metadata?: Record<string, unknown> | null
}

export function fulfillmentBlockReason(order: FulfillmentGuardOrder): string | null {
  if (order.status === "canceled" || order.status === "cancelled") {
    return "Đơn đã hủy, không tạo vận đơn được."
  }

  const method = metadataText(order.metadata, "payment_method")
  if (method === "cod") {
    return null
  }

  if (method === "bank_transfer" && isPaidStatus(order.metadata)) {
    return null
  }

  return "Đơn online chưa thanh toán, không tạo vận đơn được."
}

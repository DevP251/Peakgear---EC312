import { isPendingRefundStatus, paymentStatusOf } from "./order-payment"

export type DeleteOrderGuard = {
  status?: string | null
  metadata?: Record<string, unknown> | null
  fulfillments?: { delivered_at?: string | Date | null; canceled_at?: string | Date | null }[] | null
}

function isCanceled(status?: string | null) {
  return status === "canceled" || status === "cancelled"
}

function wasDelivered(order: DeleteOrderGuard) {
  return (order.fulfillments || []).some(
    (fulfillment) => Boolean(fulfillment.delivered_at) && !fulfillment.canceled_at
  )
}

export function deleteCanceledOrderBlockReason(order: DeleteOrderGuard): string | null {
  if (!isCanceled(order.status)) {
    return "Chỉ xóa được đơn đã hủy."
  }
  if (wasDelivered(order)) {
    return "Đơn đã giao, không xóa được."
  }
  if (isPendingRefundStatus(order.metadata)) {
    return "Đơn đang chờ hoàn tiền, không xóa được."
  }
  if (paymentStatusOf(order.metadata) === "paid") {
    return "Đơn đã thanh toán, cần hoàn tiền trước khi xóa."
  }
  return null
}

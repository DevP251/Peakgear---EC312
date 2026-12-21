import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  cancelRefundBlockReason,
  needsCancelRefund,
  readableAmount,
  type CancelRefundInput,
} from "../../lib/order-payment"

type Input = {
  order_id: string
  customer_id: string
} & CancelRefundInput

type OrderRow = {
  id: string
  status?: string | null
  customer_id?: string | null
  total?: unknown
  metadata?: Record<string, unknown> | null
  fulfillments?: { id: string; canceled_at?: string | null }[] | null
}

export const validateCustomerCancelOrderStep = createStep(
  "validate-customer-cancel-order",
  async (input: Input, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "status",
        "customer_id",
        "total",
        "metadata",
        "fulfillments.id",
        "fulfillments.canceled_at",
      ],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    if (!order || order.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }

    const hasOpenFulfillment = (order.fulfillments || []).some((item) => !item.canceled_at)
    if (order.status !== "pending" || hasOpenFulfillment) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Đơn đã được xác nhận, không hủy được."
      )
    }

    const refundReason = cancelRefundBlockReason(order.metadata, input)
    if (refundReason) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, refundReason)
    }

    const amount = readableAmount(order.total)
    return new StepResponse({
      order_id: order.id,
      customer_id: order.customer_id || input.customer_id,
      needs_refund: needsCancelRefund(order.metadata),
      refund_bank_name: (input.refund_bank_name || "").trim(),
      refund_account_number: (input.refund_account_number || "").trim(),
      refund_account_name: (input.refund_account_name || "").trim(),
      refund_amount: Number.isFinite(amount) ? amount : 0,
      previous_metadata: { ...(order.metadata || {}) },
    })
  }
)

import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  BANK_TRANSFER,
  isPaidStatus,
  isPaymentExpired,
  metadataText,
  readableAmount,
  sepayConfig,
  vietqrUrl,
} from "../../lib/order-payment"

type OrderRow = {
  id: string
  status?: string | null
  display_id?: number | string | null
  customer_id?: string | null
  total?: unknown
  metadata?: Record<string, unknown> | null
  fulfillments?: { id?: string; canceled_at?: string | null }[] | null
}

export type OrderPaymentView = {
  paid: boolean
  expired: boolean
  amount: number
  code: string
  qr_url: string
  bank_code: string
  account_number: string
  account_name: string
  expires_at: string | null
}

async function readOrder(container: { resolve: (key: string) => unknown }, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as {
    graph: (config: {
      entity: string
      fields: string[]
      filters: { id: string }
    }) => Promise<{ data: OrderRow[] }>
  }
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "status",
      "display_id",
      "customer_id",
      "total",
      "metadata",
      "fulfillments.id",
      "fulfillments.canceled_at",
    ],
    filters: { id: orderId },
  })
  return data[0]
}

export const getOrderPaymentStep = createStep(
  "get-order-payment",
  async (input: { order_id: string; customer_id: string }, { container }) => {
    let order = await readOrder(container, input.order_id)
    if (!order || order.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }

    const method = metadataText(order.metadata, "payment_method")
    if (method !== BANK_TRANSFER) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Đơn này thanh toán khi nhận hàng.")
    }

    const metadata = order.metadata || {}
    const paid = isPaidStatus(metadata)
    const canceled = order.status === "canceled" || order.status === "cancelled"
    let expired = !paid && (canceled || isPaymentExpired(metadata))

    if (!paid && !canceled && isPaymentExpired(metadata)) {
      const hasOpenFulfillment = (order.fulfillments || []).some((item) => !item.canceled_at)
      if (!hasOpenFulfillment) {
        await cancelOrderWorkflow(container).run({
          input: { order_id: order.id },
        })
        expired = true
        order = (await readOrder(container, input.order_id)) || order
      }
    }

    const config = sepayConfig()
    const amount = readableAmount(order.total)
    const code = metadataText(order.metadata, "payment_code")
    const expiresAt = metadataText(order.metadata, "payment_expires_at") || null
    const showQr = !paid && !expired && Boolean(config.bankAccount && config.bankCode && code)

    const view: OrderPaymentView = {
      paid,
      expired,
      amount: Number.isFinite(amount) ? amount : 0,
      code,
      qr_url: showQr
        ? vietqrUrl({
            account: config.bankAccount,
            bank: config.bankCode,
            amount: Number.isFinite(amount) ? amount : 0,
            code,
          })
        : "",
      bank_code: config.bankCode,
      account_number: config.bankAccount,
      account_name: config.accountName,
      expires_at: expiresAt,
    }

    return new StepResponse(view)
  }
)

import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  BANK_TRANSFER,
  PAYMENT_HOLD_MS,
  metadataText,
  paymentCodeFromDisplayId,
} from "../../lib/order-payment"

type OrderRow = {
  id: string
  display_id?: number | string | null
  customer_id?: string | null
  metadata?: Record<string, unknown> | null
}

export const prepareOrderPaymentStep = createStep<
  { order_id: string; customer_id?: string },
  { prepared: boolean },
  { id: string; user_id: string; metadata: Record<string, unknown> } | false
>(
  "prepare-order-payment",
  async (input: { order_id: string; customer_id?: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "customer_id", "metadata"],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    if (!order || (input.customer_id && order.customer_id !== input.customer_id)) {
      return new StepResponse({ prepared: false }, false as const)
    }

    const current = order.metadata || {}
    const method = metadataText(current, "payment_method")
    if (method !== BANK_TRANSFER) {
      return new StepResponse({ prepared: false }, false as const)
    }
    if (metadataText(current, "payment_code") && metadataText(current, "payment_status")) {
      return new StepResponse({ prepared: true }, false as const)
    }

    const paymentCode = paymentCodeFromDisplayId(order.display_id)
    if (!paymentCode) {
      return new StepResponse({ prepared: false }, false as const)
    }

    const previous = { ...current }
    const metadata = {
      ...current,
      payment_status: "pending",
      payment_code: paymentCode,
      payment_expires_at: new Date(Date.now() + PAYMENT_HOLD_MS).toISOString(),
    }

    await updateOrderWorkflow(container).run({
      input: {
        id: order.id,
        user_id: order.customer_id || "system",
        metadata,
      },
    })

    return new StepResponse(
      { prepared: true },
      { id: order.id, user_id: order.customer_id || "system", metadata: previous }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    await updateOrderWorkflow(container).run({ input: previous })
  }
)

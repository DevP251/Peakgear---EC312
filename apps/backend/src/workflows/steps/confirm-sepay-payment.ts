import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { displayIdFromPaymentCode } from "../../lib/order-payment"
import {
  sepayMatchBlockReason,
  sepayTransactionId,
  type SepayMatchOrder,
  type SepayWebhookPayload,
} from "../../lib/sepay-webhook"

export const confirmSepayPaymentStep = createStep<
  { payload: SepayWebhookPayload },
  { paid: boolean; ignored: boolean; order_id: string | null },
  { id: string; user_id: string; metadata: Record<string, unknown> } | false
>(
  "confirm-sepay-payment",
  async (input: { payload: SepayWebhookPayload }, { container }) => {
    const displayId = displayIdFromPaymentCode((input.payload.code || "").trim())
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    let order: SepayMatchOrder | undefined

    if (displayId != null) {
      const { data } = await query.graph({
        entity: "order",
        fields: ["id", "status", "display_id", "customer_id", "total", "metadata"],
        filters: { display_id: String(displayId) },
      })
      order = data[0] as SepayMatchOrder | undefined
    }

    const reason = sepayMatchBlockReason(input.payload, order)
    if (reason || !order) {
      return new StepResponse({ paid: false, ignored: true, order_id: order?.id || null }, false as const)
    }

    const current = (order.metadata || {}) as Record<string, unknown>
    const previous = { ...current }
    const metadata = {
      ...current,
      payment_status: "paid",
      sepay_transaction_id: sepayTransactionId(input.payload),
    }

    await updateOrderWorkflow(container).run({
      input: {
        id: order.id,
        user_id: "sepay-webhook",
        metadata,
      },
    })

    return new StepResponse(
      { paid: true, ignored: false, order_id: order.id },
      { id: order.id, user_id: "sepay-webhook", metadata: previous }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    await updateOrderWorkflow(container).run({ input: previous })
  }
)

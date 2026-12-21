import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { prepareOrderPaymentWorkflow } from "../workflows/prepare-order-payment"

type OrderPlacedData = {
  id: string
}

export default async function orderPlacedPaymentHandler({
  event: { data },
  container,
}: SubscriberArgs<OrderPlacedData>) {
  if (!data.id) {
    return
  }

  await prepareOrderPaymentWorkflow(container).run({
    input: { order_id: data.id },
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}

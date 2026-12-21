import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendOrderCanceledMail } from "../lib/order-mail"

type OrderCanceledData = {
  id: string
}

export default async function orderCanceledMailHandler({
  event: { data },
  container,
}: SubscriberArgs<OrderCanceledData>) {
  if (!data.id) {
    return
  }
  await sendOrderCanceledMail(container, data.id)
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}

import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendOrderPlacedMail } from "../lib/order-mail"

type OrderPlacedData = {
  id: string
}

export default async function orderPlacedMailHandler({
  event: { data },
  container,
}: SubscriberArgs<OrderPlacedData>) {
  if (!data.id) {
    return
  }
  await sendOrderPlacedMail(container, data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
}

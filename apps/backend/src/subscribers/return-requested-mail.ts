import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendReturnRequestedMail } from "../lib/order-mail"

type ReturnRequestedData = {
  order_id: string
  return_id: string
}

export default async function returnRequestedMailHandler({
  event: { data },
  container,
}: SubscriberArgs<ReturnRequestedData>) {
  if (!data.order_id) {
    return
  }
  await sendReturnRequestedMail(container, data.order_id)
}

export const config: SubscriberConfig = {
  event: "order.return_requested",
}

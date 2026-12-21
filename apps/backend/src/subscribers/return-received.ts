import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendReturnReceivedMail } from "../lib/order-mail"
import { markReturnRefundedWorkflow } from "../workflows/mark-return-refunded"

type ReturnReceivedData = {
  order_id: string
  return_id: string
}

export default async function returnReceivedHandler({
  event: { data },
  container,
}: SubscriberArgs<ReturnReceivedData>) {
  if (!data.order_id || !data.return_id) {
    return
  }

  const { result } = await markReturnRefundedWorkflow(container).run({
    input: {
      order_id: data.order_id,
      return_id: data.return_id,
    },
  })

  if (result.changed) {
    await sendReturnReceivedMail(container, data.order_id)
  }
}

export const config: SubscriberConfig = {
  event: "order.return_received",
}

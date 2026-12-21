import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendShipmentCreatedMail } from "../lib/order-mail"

type ShipmentCreatedData = {
  id: string
  no_notification?: boolean | null
}

export default async function shipmentCreatedMailHandler({
  event: { data },
  container,
}: SubscriberArgs<ShipmentCreatedData>) {
  if (!data.id || data.no_notification) {
    return
  }
  await sendShipmentCreatedMail(container, data.id)
}

export const config: SubscriberConfig = {
  event: "shipment.created",
}

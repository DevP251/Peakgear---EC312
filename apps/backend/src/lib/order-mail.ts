import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendMail } from "./mail"
import {
  orderCanceledMail,
  orderPlacedMail,
  orderRefundedMail,
  paymentPaidMail,
  returnReceivedMail,
  returnRequestedMail,
  shipmentCreatedMail,
  type MailOrder,
} from "./mail-templates"

type MailContainer = {
  resolve: (key: string) => unknown
}

type QueryGraph = {
  graph: (config: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

type Logger = {
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
}

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "total",
  "item_subtotal",
  "shipping_total",
  "discount_total",
  "metadata",
  "items.title",
  "items.quantity",
  "items.unit_price",
  "items.total",
]

function loggerOf(container: MailContainer) {
  return container.resolve(ContainerRegistrationKeys.LOGGER) as Logger
}

export async function readMailOrder(container: MailContainer, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })
  return (data[0] as MailOrder | undefined) || null
}

async function sendOrderTemplate(
  container: MailContainer,
  orderId: string,
  build: (order: MailOrder) => { subject: string; html: string; text: string }
) {
  const logger = loggerOf(container)
  try {
    const order = await readMailOrder(container, orderId)
    if (!order) {
      logger.warn(`Bỏ qua gửi mail: không tìm thấy đơn ${orderId}.`)
      return false
    }
    const content = build(order)
    return sendMail(
      {
        to: order.email || "",
        ...content,
      },
      logger
    )
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown"
    logger.error(`Không gửi được mail đơn ${orderId}: ${detail}`)
    return false
  }
}

export async function sendOrderPlacedMail(container: MailContainer, orderId: string) {
  return sendOrderTemplate(container, orderId, orderPlacedMail)
}

export async function sendPaymentPaidMail(container: MailContainer, orderId: string) {
  return sendOrderTemplate(container, orderId, paymentPaidMail)
}

export async function sendOrderCanceledMail(container: MailContainer, orderId: string) {
  return sendOrderTemplate(container, orderId, orderCanceledMail)
}

export async function sendReturnRequestedMail(container: MailContainer, orderId: string) {
  return sendOrderTemplate(container, orderId, returnRequestedMail)
}

export async function sendReturnReceivedMail(container: MailContainer, orderId: string) {
  return sendOrderTemplate(container, orderId, returnReceivedMail)
}

export async function sendOrderRefundedMail(container: MailContainer, orderId: string) {
  return sendOrderTemplate(container, orderId, orderRefundedMail)
}

export async function sendShipmentCreatedMail(
  container: MailContainer,
  fulfillmentId: string
) {
  const logger = loggerOf(container)
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
    const { data } = await query.graph({
      entity: "fulfillment",
      fields: [
        "id",
        "order.id",
        "labels.tracking_number",
        "labels.tracking_url",
      ],
      filters: { id: fulfillmentId },
    })
    const fulfillment = data[0] as
      | {
          order?: { id?: string | null } | null
          labels?: { tracking_number?: string | null; tracking_url?: string | null }[] | null
        }
      | undefined
    const orderId = fulfillment?.order?.id
    if (!orderId) {
      logger.warn(`Bỏ qua gửi mail đang giao: không tìm thấy đơn của fulfillment ${fulfillmentId}.`)
      return false
    }
    const label = fulfillment?.labels?.[0]
    return sendOrderTemplate(container, orderId, (order) =>
      shipmentCreatedMail(order, {
        tracking_number: label?.tracking_number,
        tracking_url: label?.tracking_url,
      })
    )
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown"
    logger.error(`Không gửi được mail đang giao: ${detail}`)
    return false
  }
}

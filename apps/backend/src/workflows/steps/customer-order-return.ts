import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createAndCompleteReturnOrderWorkflow } from "@medusajs/medusa/core-flows"
import {
  isComboLine,
  latestDeliveredAt,
  orderReturnBlockReason,
  remainingReturnQuantity,
  returnItemsBlockReason,
  type ReturnGuardOrder,
  type ReturnRequestItem,
} from "../../lib/order-return-guard"
import {
  returnRefundAccountBlockReason,
  type CancelRefundInput,
} from "../../lib/order-payment"

const ORDER_FIELDS = [
  "id",
  "status",
  "customer_id",
  "metadata",
  "fulfillment_status",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "items.id",
  "items.quantity",
  "items.metadata",
  "items.detail.quantity",
  "items.detail.return_requested_quantity",
  "items.detail.return_received_quantity",
  "items.detail.return_dismissed_quantity",
  "items.detail.written_off_quantity",
  "items.variant.product.metadata",
]

type QueryGraph = {
  graph: (config: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

async function readOrder(container: { resolve: (key: string) => unknown }, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })
  return data[0] as ReturnGuardOrder | undefined
}

async function readReturnOptionId(container: { resolve: (key: string) => unknown }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "type.code"],
  })
  const options = data as { id: string; name?: string | null; type?: { code?: string | null } | null }[]
  const option =
    options.find((item) => item.type?.code === "return") ||
    options.find((item) => item.name === "Trả hàng")
  if (!option) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Cửa hàng chưa có cách gửi trả hàng."
    )
  }
  return option.id
}

async function readStockLocationId(container: { resolve: (key: string) => unknown }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const locations = data as { id: string; name?: string | null }[]
  const location =
    locations.find((item) => item.name === "Kho TP. Hồ Chí Minh") || locations[0]
  if (!location) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Cửa hàng chưa có kho để nhận hàng trả."
    )
  }
  return location.id
}

export type CustomerReturnInput = {
  order_id: string
  customer_id: string
  items: ReturnRequestItem[]
  unused_with_tags: boolean
  note?: string
} & CancelRefundInput

export const getCustomerOrderReturnStateStep = createStep(
  "get-customer-order-return-state",
  async (input: { order_id: string; customer_id: string }, { container }) => {
    const order = await readOrder(container, input.order_id)
    if (!order || order.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }

    const reason = orderReturnBlockReason(order, input.customer_id)
    const deliveredAt = latestDeliveredAt(order)
    return new StepResponse({
      order_id: order.id,
      eligible: reason == null,
      reason,
      delivered_at: deliveredAt ? new Date(deliveredAt).toISOString() : null,
      items: (order.items || []).map((item) => ({
        id: item.id,
        remaining_quantity: remainingReturnQuantity(item),
        combo: isComboLine(item),
      })),
    })
  }
)

export const createCustomerOrderReturnStep = createStep(
  "create-customer-order-return",
  async (input: CustomerReturnInput, { container }) => {
    if (input.unused_with_tags !== true) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Chỉ trả hàng còn tem và chưa dùng."
      )
    }

    const refundReason = returnRefundAccountBlockReason(input)
    if (refundReason) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, refundReason)
    }

    const order = await readOrder(container, input.order_id)
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }

    const orderReason = orderReturnBlockReason(order, input.customer_id)
    if (orderReason === "Không tìm thấy đơn hàng.") {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, orderReason)
    }
    if (orderReason) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, orderReason)
    }

    const itemsReason = returnItemsBlockReason(order, input.items)
    if (itemsReason) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, itemsReason)
    }

    const optionId = await readReturnOptionId(container)
    const locationId = await readStockLocationId(container)
    const { result } = await createAndCompleteReturnOrderWorkflow(container as never).run({
      input: {
        order_id: order.id,
        location_id: locationId,
        items: input.items.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          note: input.note,
        })),
        return_shipping: {
          option_id: optionId,
          price: 0,
        },
        note: input.note,
      },
    })

    return new StepResponse({
      id: result.id,
      order_id: order.id,
      status: "requested",
    })
  }
)

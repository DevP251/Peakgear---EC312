import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

const CART_FIELDS = [
  "id",
  "currency_code",
  "item_subtotal",
  "discount_total",
  "items.id",
  "items.title",
  "items.quantity",
  "items.unit_price",
  "items.thumbnail",
  "items.product_id",
  "items.product_title",
  "items.product_handle",
  "items.variant_id",
  "items.variant_sku",
  "items.variant_title",
  "items.metadata",
  "items.discount_total",
  "items.adjustments.id",
  "items.adjustments.code",
  "items.adjustments.amount",
  "items.variant.sku",
  "items.variant.title",
  "items.variant.product.thumbnail",
  "items.variant.product.title",
  "items.variant.options.value",
  "items.variant.options.option.title",
]

type QueryService = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

export const retrieveFinderBundleCartStep = createStep(
  "retrieve-finder-bundle-cart",
  async (input: { cart_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryService
    const { data } = await query.graph({
      entity: "cart",
      fields: CART_FIELDS,
      filters: { id: input.cart_id },
    })
    const cart = data[0]
    if (!cart) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy giỏ hàng")
    }
    return new StepResponse(cart)
  }
)

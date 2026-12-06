import { ProductStatus } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"
import { prepareComboStep, type ComboWriteInput } from "./steps/prepare-combo"

export const createComboWorkflow = createWorkflow(
  "create-combo",
  function (input: ComboWriteInput) {
    const prepared = prepareComboStep(input)

    const products = transform({ prepared }, (data) => {
      const product: {
        title: string
        handle: string
        subtitle?: string
        description: string
        thumbnail?: string
        images?: { url: string }[]
        status: ProductStatus
        shipping_profile_id: string
        sales_channels: { id: string }[]
        options: { title: string; values: string[] }[]
        metadata: Record<string, unknown>
        variants: {
          title: string
          sku: string
          options: Record<string, string>
          manage_inventory: boolean
          prices: { amount: number; currency_code: string }[]
          inventory_items: { inventory_item_id: string; required_quantity: number }[]
        }[]
      } = {
        title: data.prepared.title,
        handle: data.prepared.handle,
        description: data.prepared.description,
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: data.prepared.shipping_profile_id,
        sales_channels: [{ id: data.prepared.sales_channel_id }],
        options: [{ title: "Gói", values: ["Mặc định"] }],
        metadata: data.prepared.metadata,
        variants: [
          {
            title: "Mặc định",
            sku: data.prepared.sku,
            options: { "Gói": "Mặc định" },
            manage_inventory: true,
            prices: [{ amount: data.prepared.price, currency_code: "vnd" }],
            inventory_items: data.prepared.components.map((component) => ({
              inventory_item_id: component.inventory_item_id,
              required_quantity: component.quantity,
            })),
          },
        ],
      }
      if (data.prepared.subtitle) product.subtitle = data.prepared.subtitle
      if (data.prepared.thumbnail) {
        product.thumbnail = data.prepared.thumbnail
        product.images = [{ url: data.prepared.thumbnail }]
      }
      return { products: [product] }
    })

    const created = createProductsWorkflow.runAsStep({
      input: products,
    })

    const combo = transform({ created }, (data) => ({
      id: data.created[0].id,
    }))

    return new WorkflowResponse(combo)
  }
)

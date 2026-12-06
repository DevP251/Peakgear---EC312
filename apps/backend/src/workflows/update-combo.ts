import { Modules } from "@medusajs/framework/utils"
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  createRemoteLinkStep,
  dismissRemoteLinkStep,
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { prepareComboStep, type ComboWriteInput } from "./steps/prepare-combo"

export type UpdateComboInput = ComboWriteInput & { id: string }

export const updateComboWorkflow = createWorkflow(
  "update-combo",
  function (input: UpdateComboInput) {
    const prepared = prepareComboStep(input)

    const productUpdate = transform({ input, prepared }, (data) => ({
      selector: { id: data.input.id },
      update: {
        title: data.prepared.title,
        handle: data.prepared.handle,
        subtitle: data.prepared.subtitle,
        description: data.prepared.description,
        thumbnail: data.prepared.thumbnail,
        metadata: data.prepared.metadata,
      },
    }))

    updateProductsWorkflow.runAsStep({ input: productUpdate })

    const variantUpdate = transform({ prepared }, (data) => ({
      product_variants: [
        {
          id: data.prepared.variant_id,
          sku: data.prepared.sku,
          prices: [{ amount: data.prepared.price, currency_code: "vnd" }],
        },
      ],
    }))

    updateProductVariantsWorkflow.runAsStep({ input: variantUpdate })

    const previousLinks = transform({ prepared }, (data) =>
      data.prepared.previous_links.map((link) => ({
        [Modules.PRODUCT]: { variant_id: data.prepared.variant_id },
        [Modules.INVENTORY]: { inventory_item_id: link.inventory_item_id },
      }))
    )

    dismissRemoteLinkStep(previousLinks)

    const nextLinks = transform({ prepared }, (data) =>
      data.prepared.components.map((component) => ({
        [Modules.PRODUCT]: { variant_id: data.prepared.variant_id },
        [Modules.INVENTORY]: { inventory_item_id: component.inventory_item_id },
        data: { required_quantity: component.quantity },
      }))
    )

    createRemoteLinkStep(nextLinks)

    const combo = transform({ input }, (data) => ({ id: data.input.id }))

    return new WorkflowResponse(combo)
  }
)

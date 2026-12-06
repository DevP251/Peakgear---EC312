import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { generateEntityId } from "@medusajs/framework/utils"
import { validateFinderBundleStep } from "./steps/validate-finder-bundle"
import { syncFinderBundleAdjustmentsStep } from "./steps/finder-bundle-adjustments"
import { retrieveFinderBundleCartStep } from "./steps/retrieve-finder-bundle-cart"

export type AddFinderBundleWorkflowInput = {
  cart_id: string
  items: { variant_id: string; quantity: number }[]
}

export const addFinderBundleWorkflow = createWorkflow(
  "add-finder-bundle",
  function (input: AddFinderBundleWorkflowInput) {
    validateFinderBundleStep({
      cart_id: input.cart_id,
      items: input.items,
    })

    const items = transform({ input }, (data) => {
      const bundleId = generateEntityId(undefined, "bndl")
      return data.input.items.map((item) => ({
        variant_id: item.variant_id,
        quantity: item.quantity,
        metadata: {
          bundle_id: bundleId,
          bundle_source: "finder",
        },
      }))
    })

    addToCartWorkflow.runAsStep({
      input: {
        cart_id: input.cart_id,
        items,
      },
    })

    syncFinderBundleAdjustmentsStep({ cart_id: input.cart_id })

    const cart = retrieveFinderBundleCartStep({ cart_id: input.cart_id })

    return new WorkflowResponse({ cart })
  }
)

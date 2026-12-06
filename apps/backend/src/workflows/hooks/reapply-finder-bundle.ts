import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { refreshCartItemsWorkflow } from "@medusajs/medusa/core-flows"
import {
  revertFinderBundleAdjustments,
  syncFinderBundleAdjustments,
} from "../steps/finder-bundle-adjustments"

refreshCartItemsWorkflow.hooks.beforeRefreshingPaymentCollection(
  async ({ input }, { container }) => {
    const cartId = input?.cart_id
    if (!cartId) return new StepResponse(null, null)
    const change = await syncFinderBundleAdjustments(container, cartId)
    return new StepResponse(change, change)
  },
  async (change, { container }) => {
    await revertFinderBundleAdjustments(container, change)
  }
)

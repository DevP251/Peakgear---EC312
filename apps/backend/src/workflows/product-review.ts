import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  createProductReviewStep,
  getProductReviewEligibilityStep,
  listProductReviewsStep,
  listReviewSummariesStep,
  type CreateProductReviewInput,
} from "./steps/product-review"

export const listProductReviewsWorkflow = createWorkflow(
  "list-product-reviews",
  function (input: { product_id: string }) {
    const result = listProductReviewsStep(input)
    return new WorkflowResponse(result)
  }
)

export const listReviewSummariesWorkflow = createWorkflow(
  "list-review-summaries",
  function () {
    const result = listReviewSummariesStep({})
    return new WorkflowResponse(result)
  }
)

export const getProductReviewEligibilityWorkflow = createWorkflow(
  "get-product-review-eligibility",
  function (input: { product_id: string; customer_id: string }) {
    const result = getProductReviewEligibilityStep(input)
    return new WorkflowResponse(result)
  }
)

export const createProductReviewWorkflow = createWorkflow(
  "create-product-review",
  function (input: CreateProductReviewInput) {
    const created = createProductReviewStep(input)
    return new WorkflowResponse(created)
  }
)

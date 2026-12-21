import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { PRODUCT_REVIEW_MODULE } from "../../modules/product-review"
import type ProductReviewModuleService from "../../modules/product-review/service"
import {
  deliveredOrderIdForProduct,
  normalizeReviewContent,
  reviewWriteBlockReason,
  summarizeReviews,
  type ReviewGuardOrder,
} from "../../lib/product-review-guard"

const ORDER_FIELDS = [
  "id",
  "status",
  "customer_id",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "items.product_id",
  "items.variant.product_id",
  "items.variant.product.id",
]

type QueryGraph = {
  graph: (config: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

type ReviewRow = {
  id: string
  product_id: string
  customer_id: string
  customer_name?: string | null
  order_id: string
  rating: number
  content?: string | null
  created_at?: string | Date | null
}

async function readCustomerOrders(
  container: { resolve: (key: string) => unknown },
  customerId: string
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { customer_id: customerId },
  })
  return data as ReviewGuardOrder[]
}

async function readCustomerName(
  container: { resolve: (key: string) => unknown },
  customerId: string
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "first_name", "email"],
    filters: { id: customerId },
  })
  const customer = data[0] as { first_name?: string | null; email?: string | null } | undefined
  const name = customer?.first_name?.trim()
  if (name) return name
  const email = customer?.email?.trim()
  return email ? email.split("@")[0] : "Khách Peakgear"
}

function publicReview(review: ReviewRow) {
  return {
    id: review.id,
    product_id: review.product_id,
    customer_name: review.customer_name || "Khách Peakgear",
    rating: review.rating,
    content: review.content || null,
    created_at: review.created_at || null,
  }
}

export const listProductReviewsStep = createStep(
  "list-product-reviews",
  async (input: { product_id: string }, { container }) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const reviews = (await service.listProductReviews(
      { product_id: input.product_id },
      { order: { created_at: "DESC" } }
    )) as ReviewRow[]
    const summary = summarizeReviews(reviews)[0] || {
      product_id: input.product_id,
      average: 0,
      count: 0,
    }
    return new StepResponse({
      product_id: input.product_id,
      average: summary.average,
      count: summary.count,
      reviews: reviews.map(publicReview),
    })
  }
)

export const listReviewSummariesStep = createStep(
  "list-review-summaries",
  async (_input: Record<string, never>, { container }) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const reviews = (await service.listProductReviews({}, { take: 10000 })) as ReviewRow[]
    return new StepResponse({ summaries: summarizeReviews(reviews) })
  }
)

export const getProductReviewEligibilityStep = createStep(
  "get-product-review-eligibility",
  async (input: { product_id: string; customer_id: string }, { container }) => {
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const [existing] = (await service.listProductReviews({
      product_id: input.product_id,
      customer_id: input.customer_id,
    })) as ReviewRow[]
    const orders = await readCustomerOrders(container, input.customer_id)
    const deliveredOrderId = deliveredOrderIdForProduct(
      orders,
      input.customer_id,
      input.product_id
    )
    const reason = reviewWriteBlockReason({
      rating: 5,
      alreadyReviewed: Boolean(existing),
      deliveredOrderId,
    })
    return new StepResponse({
      product_id: input.product_id,
      can_review: !reason,
      already_reviewed: Boolean(existing),
      reason,
    })
  }
)

export type CreateProductReviewInput = {
  product_id: string
  customer_id: string
  rating: number
  content?: string | null
}

export const createProductReviewStep = createStep(
  "create-product-review",
  async (input: CreateProductReviewInput, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryGraph
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { id: input.product_id },
    })
    if (!products[0]) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy sản phẩm.")
    }

    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const [existing] = (await service.listProductReviews({
      product_id: input.product_id,
      customer_id: input.customer_id,
    })) as ReviewRow[]
    const orders = await readCustomerOrders(container, input.customer_id)
    const deliveredOrderId = deliveredOrderIdForProduct(
      orders,
      input.customer_id,
      input.product_id
    )
    const reason = reviewWriteBlockReason({
      rating: input.rating,
      content: input.content,
      alreadyReviewed: Boolean(existing),
      deliveredOrderId,
    })
    if (reason || !deliveredOrderId) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, reason || "Chỉ nhận xét sau khi đơn đã giao.")
    }

    const created = (await service.createProductReviews({
      product_id: input.product_id,
      customer_id: input.customer_id,
      customer_name: await readCustomerName(container, input.customer_id),
      order_id: deliveredOrderId,
      rating: input.rating,
      content: normalizeReviewContent(input.content),
    })) as ReviewRow

    return new StepResponse(publicReview(created), created.id)
  },
  async (id, { container }) => {
    if (!id) return
    const service: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    await service.deleteProductReviews(id)
  }
)

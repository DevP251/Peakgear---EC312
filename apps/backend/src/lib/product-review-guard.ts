export const REVIEW_CONTENT_MAX = 1000

export type ReviewGuardOrder = {
  id: string
  status?: string | null
  customer_id?: string | null
  fulfillments?: { delivered_at?: string | Date | null; canceled_at?: string | Date | null }[] | null
  items?: {
    product_id?: string | null
    variant?: { product_id?: string | null; product?: { id?: string | null } | null } | null
  }[] | null
}

export function isValidRating(rating: number) {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5
}

export function normalizeReviewContent(content: string | null | undefined) {
  if (typeof content !== "string") return null
  const trimmed = content.trim()
  return trimmed ? trimmed : null
}

export function reviewContentBlockReason(content: string | null | undefined) {
  if (content == null || content === "") return null
  if (typeof content !== "string") {
    return "Nội dung nhận xét không hợp lệ."
  }
  if (content.trim().length > REVIEW_CONTENT_MAX) {
    return "Nhận xét tối đa 1000 ký tự."
  }
  return null
}

function orderDelivered(order: ReviewGuardOrder) {
  if (order.status === "canceled" || order.status === "cancelled") return false
  return (order.fulfillments || []).some(
    (fulfillment) => Boolean(fulfillment.delivered_at) && !fulfillment.canceled_at
  )
}

function lineProductId(item: NonNullable<ReviewGuardOrder["items"]>[number]) {
  return item.product_id || item.variant?.product_id || item.variant?.product?.id || ""
}

export function deliveredOrderIdForProduct(
  orders: ReviewGuardOrder[],
  customerId: string,
  productId: string
) {
  for (const order of orders) {
    if (order.customer_id !== customerId) continue
    if (!orderDelivered(order)) continue
    if ((order.items || []).some((item) => lineProductId(item) === productId)) {
      return order.id
    }
  }
  return null
}

export function reviewWriteBlockReason(input: {
  rating: number
  content?: string | null
  alreadyReviewed: boolean
  deliveredOrderId: string | null
}) {
  if (!isValidRating(input.rating)) {
    return "Chọn số sao từ 1 đến 5."
  }
  const contentReason = reviewContentBlockReason(input.content)
  if (contentReason) return contentReason
  if (!input.deliveredOrderId) {
    return "Chỉ nhận xét sau khi đơn đã giao."
  }
  if (input.alreadyReviewed) {
    return "Bạn đã nhận xét sản phẩm này."
  }
  return null
}

export function summarizeReviews(reviews: { product_id: string; rating: number }[]) {
  const totals = new Map<string, { sum: number; count: number }>()
  for (const review of reviews) {
    const current = totals.get(review.product_id) || { sum: 0, count: 0 }
    current.sum += review.rating
    current.count += 1
    totals.set(review.product_id, current)
  }
  return [...totals.entries()].map(([product_id, value]) => ({
    product_id,
    average: Math.round((value.sum / value.count) * 10) / 10,
    count: value.count,
  }))
}

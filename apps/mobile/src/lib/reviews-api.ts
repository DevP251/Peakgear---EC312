import { readJson, writeJson } from "@/lib/db"
import { sdk } from "@/lib/medusa"

export type ProductReview = {
  id: string
  product_id: string
  customer_name: string
  rating: number
  content: string | null
  created_at: string | null
}

export type ProductReviewList = {
  product_id: string
  average: number
  count: number
  reviews: ProductReview[]
}

export type ReviewSummary = {
  product_id: string
  average: number
  count: number
}

export type ReviewEligibility = {
  product_id: string
  can_review: boolean
  already_reviewed: boolean
  reason: string | null
}

export function reviewsKey(productId: string) {
  return `reviews:${productId}`
}

export async function listReviewSummaries(): Promise<ReviewSummary[]> {
  const { summaries } = await sdk.client.fetch<{ summaries: ReviewSummary[] }>(
    "/store/reviews/summaries",
    { method: "GET" }
  )
  return summaries || []
}

export async function getProductReviews(productId: string): Promise<ProductReviewList> {
  return sdk.client.fetch(`/store/products/${productId}/reviews`, {
    method: "GET",
  })
}

export async function getProductReviewEligibility(
  productId: string
): Promise<ReviewEligibility> {
  return sdk.client.fetch(`/store/products/${productId}/reviews/me`, {
    method: "GET",
  })
}

export async function createProductReview(
  productId: string,
  input: { rating: number; content?: string }
): Promise<ProductReview> {
  return sdk.client.fetch(`/store/products/${productId}/reviews`, {
    method: "POST",
    body: input,
  })
}

export function applyReviewSummaries<T extends { id: string; rating?: number; reviewCount?: number }>(
  items: T[],
  summaries: ReviewSummary[]
): T[] {
  const byId = new Map(summaries.map((item) => [item.product_id, item]))
  return items.map((item) => {
    const summary = byId.get(item.id)
    if (!summary || summary.count <= 0) {
      return { ...item, rating: undefined, reviewCount: 0 }
    }
    return { ...item, rating: summary.average, reviewCount: summary.count }
  })
}

export async function readCachedSummaries() {
  return (await readJson<ReviewSummary[]>("review_summaries")) || []
}

export async function saveCachedSummaries(summaries: ReviewSummary[]) {
  await writeJson("review_summaries", summaries)
}

export async function readCachedReviews(productId: string) {
  return readJson<ProductReviewList>(reviewsKey(productId))
}

export async function saveCachedReviews(productId: string, list: ProductReviewList) {
  await writeJson(reviewsKey(productId), list)
}

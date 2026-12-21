import { authenticate, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const PostStoreProductReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().max(1000).optional(),
})

export type PostStoreProductReviewSchema = z.infer<typeof PostStoreProductReviewSchema>

export const storeProductReviewMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/products/:id/reviews",
    method: "POST",
    middlewares: [
      authenticate("customer", ["session", "bearer"]),
      validateAndTransformBody(PostStoreProductReviewSchema),
    ],
  },
  {
    matcher: "/store/products/:id/reviews/me",
    method: "GET",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
]

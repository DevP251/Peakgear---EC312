import { authenticate, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const PostStoreOrderCancelSchema = z.object({
  refund_bank_name: z.string().trim().max(80).optional(),
  refund_account_number: z.string().trim().max(40).optional(),
  refund_account_name: z.string().trim().max(80).optional(),
})

export type PostStoreOrderCancelSchema = z.infer<typeof PostStoreOrderCancelSchema>

export const storeOrderCancelMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/orders/:id/cancel",
    method: "POST",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
  {
    matcher: "/store/orders/:id/cancel",
    method: "POST",
    middlewares: [validateAndTransformBody(PostStoreOrderCancelSchema)],
  },
]

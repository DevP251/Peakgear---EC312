import { authenticate, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const PostStoreOrderReturnSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
  unused_with_tags: z.literal(true),
  note: z.string().trim().max(500).optional(),
  refund_bank_name: z.string().trim().min(1).max(80),
  refund_account_number: z.string().trim().min(1).max(40),
  refund_account_name: z.string().trim().min(1).max(80),
})

export type PostStoreOrderReturnSchema = z.infer<typeof PostStoreOrderReturnSchema>

export const storeOrderReturnMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/orders/:id/returns",
    method: ["GET", "POST"],
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
  {
    matcher: "/store/orders/:id/returns",
    method: "POST",
    middlewares: [validateAndTransformBody(PostStoreOrderReturnSchema)],
  },
]

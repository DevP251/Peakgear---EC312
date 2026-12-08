import { authenticate, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const PostStoreMockPaymentSchema = z.object({
  token: z.string().min(1),
})

export type PostStoreMockPaymentSchema = z.infer<typeof PostStoreMockPaymentSchema>

export const storeMockPaymentMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/orders/:id/mock-payment-link",
    method: "POST",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
  {
    matcher: "/store/orders/:id/mock-payment",
    method: "POST",
    middlewares: [validateAndTransformBody(PostStoreMockPaymentSchema)],
  },
]

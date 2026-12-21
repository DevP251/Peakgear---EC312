import { authenticate, MiddlewareRoute } from "@medusajs/framework/http"

export const storeOrderPaymentMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/orders/:id/payment",
    method: ["GET"],
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
]

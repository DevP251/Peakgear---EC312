import { authenticate, MiddlewareRoute } from "@medusajs/framework/http"

export const storeOrderCancelMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/orders/:id/cancel",
    method: "POST",
    middlewares: [authenticate("customer", ["session", "bearer"])],
  },
]

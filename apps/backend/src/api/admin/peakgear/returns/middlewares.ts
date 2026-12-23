import { MiddlewareRoute, validateAndTransformQuery } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { RETURN_QUEUES } from "../../../../lib/admin-returns"

export const AdminReturnQueueQuerySchema = z.object({
  queue: z.enum(RETURN_QUEUES).optional(),
  order_id: z.string().trim().min(1).optional(),
})

export type AdminReturnQueueQuerySchema = z.infer<typeof AdminReturnQueueQuerySchema>

export const adminPeakgearReturnMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/peakgear/returns",
    method: "GET",
    middlewares: [validateAndTransformQuery(AdminReturnQueueQuerySchema, {})],
  },
]

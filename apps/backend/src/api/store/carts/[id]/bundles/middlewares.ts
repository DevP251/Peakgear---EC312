import { authenticate, MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const PostStoreCartBundleSchema = z.object({
  source: z.literal("finder"),
  items: z
    .array(
      z.object({
        variant_id: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(3)
    .refine(
      (items) => new Set(items.map((item) => item.variant_id)).size === items.length,
      "Mỗi biến thể chỉ được xuất hiện một lần"
    ),
})

export type PostStoreCartBundleSchema = z.infer<typeof PostStoreCartBundleSchema>

export const storeCartBundleMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/carts/:id/bundles",
    method: "POST",
    middlewares: [
      authenticate("customer", ["session", "bearer"]),
      validateAndTransformBody(PostStoreCartBundleSchema),
    ],
  },
]

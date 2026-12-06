import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const ComboWriteSchema = z.object({
  title: z.string().trim().min(1),
  handle: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Handle chỉ gồm chữ thường, số và dấu gạch ngang"),
  subtitle: z.string().trim().optional(),
  description: z.string().trim().optional(),
  thumbnail: z.string().trim().optional(),
  use_case: z.string().trim().optional(),
  activity: z.enum(["hiking", "trekking", "camping"]),
  price: z.number().int().positive(),
  components: z
    .array(
      z.object({
        variant_id: z.string().min(1),
        quantity: z.number().int().positive(),
        category_group: z.enum(["pack", "shelter", "sleep", "cook", "safety"]).optional(),
      })
    )
    .min(2)
    .refine(
      (items) => new Set(items.map((item) => item.variant_id)).size === items.length,
      "Mỗi biến thể chỉ được chọn một lần"
    ),
})

export type ComboWriteSchema = z.infer<typeof ComboWriteSchema>

export const adminComboMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/combos",
    method: "POST",
    middlewares: [validateAndTransformBody(ComboWriteSchema)],
  },
  {
    matcher: "/admin/combos/:id",
    method: "POST",
    middlewares: [validateAndTransformBody(ComboWriteSchema)],
  },
]

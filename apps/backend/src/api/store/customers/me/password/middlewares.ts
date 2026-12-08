import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

export const PostStoreChangePasswordSchema = z.object({
  current_password: z.string().min(1),
  password: z
    .string()
    .min(8)
    .regex(/[A-Za-z]/, "Mật khẩu mới cần có chữ cái.")
    .regex(/[0-9]/, "Mật khẩu mới cần có chữ số."),
})

export type PostStoreChangePasswordSchema = z.infer<typeof PostStoreChangePasswordSchema>

export const storeCustomerPasswordMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/customers/me/password",
    method: "POST",
    middlewares: [validateAndTransformBody(PostStoreChangePasswordSchema)],
  },
]

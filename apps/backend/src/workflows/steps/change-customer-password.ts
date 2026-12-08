import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

type AuthResult = { success: boolean; error?: string }

export const changeCustomerPasswordStep = createStep(
  "change-customer-password",
  async (
    input: { customer_id: string; current_password: string; password: string },
    { container }
  ) => {
    if (input.password === input.current_password) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Mật khẩu mới phải khác mật khẩu hiện tại."
      )
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "customer",
      fields: ["id", "email"],
      filters: { id: input.customer_id },
    })
    const customer = data[0] as { email?: string | null } | undefined
    const email = customer?.email?.trim().toLowerCase()
    if (!email) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy tài khoản.")
    }

    const auth = container.resolve(Modules.AUTH)
    const current = await auth.authenticate("emailpass", {
      body: { email, password: input.current_password },
    }) as AuthResult
    if (!current.success) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Mật khẩu hiện tại không chính xác."
      )
    }

    const updated = await auth.updateProvider("emailpass", {
      entity_id: email,
      password: input.password,
    }) as AuthResult
    if (!updated.success) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        updated.error || "Không đổi được mật khẩu."
      )
    }

    return new StepResponse({ changed: true })
  }
)

import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import {
  googleIdentityEmail,
  type GoogleAuthIdentity,
} from "../../lib/google-identity-email"

export const getIdentityEmailStep = createStep(
  "get-identity-email",
  async (input: { authIdentities: GoogleAuthIdentity[] }) => {
    const email = googleIdentityEmail(input.authIdentities[0])
    if (!email) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Không lấy được email từ tài khoản Google."
      )
    }

    return new StepResponse(email)
  }
)

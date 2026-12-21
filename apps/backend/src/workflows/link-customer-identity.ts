import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  setAuthAppMetadataStep,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows"
import { getIdentityEmailStep } from "./steps/get-identity-email"
import { validateCustomerExistsStep } from "./steps/validate-customer-exists"

export type LinkCustomerIdentityInput = {
  auth_identity_id: string
}

export const linkCustomerIdentityWorkflow = createWorkflow(
  "link-customer-identity",
  function (input: LinkCustomerIdentityInput) {
    const { data: authIdentities } = useQueryGraphStep({
      entity: "auth_identity",
      fields: [
        "id",
        "provider_identities.entity_id",
        "provider_identities.user_metadata",
      ],
      filters: {
        id: input.auth_identity_id,
      },
    })

    const email = getIdentityEmailStep({ authIdentities })

    const { data: customers } = useQueryGraphStep({
      entity: "customer",
      fields: ["id", "email", "has_account"],
      filters: {
        email,
        has_account: true,
      },
    }).config({ name: "get-customer-by-email" })

    const customer = validateCustomerExistsStep({
      customers,
      email,
    })

    const stepInput = transform({ input, customer }, ({ input, customer }) => ({
      authIdentityId: input.auth_identity_id,
      actorType: "customer",
      value: customer.id,
    }))

    setAuthAppMetadataStep(stepInput)

    const result = transform({ customer }, ({ customer }) => ({
      customer_id: customer.id,
    }))

    return new WorkflowResponse(result)
  }
)

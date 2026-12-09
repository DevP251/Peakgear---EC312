import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type Input = {
  customer_id: string
}

type CartRow = {
  id?: string | null
  completed_at?: string | Date | null
  updated_at?: string | Date | null
}

type QueryService = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: {
      take?: number
      skip?: number
      order?: Record<string, "ASC" | "DESC">
    }
  }) => Promise<{ data: unknown[] }>
}

function updatedAtTime(value: string | Date | null | undefined): number {
  if (!value) return 0
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

export const getCustomerCartStep = createStep(
  "get-customer-cart",
  async (input: Input, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryService
    const take = 100
    let skip = 0
    let latest: CartRow | undefined

    for (let page = 0; page < 5; page++) {
      const { data } = await query.graph({
        entity: "cart",
        fields: ["id", "completed_at", "updated_at"],
        filters: { customer_id: input.customer_id },
        pagination: {
          skip,
          take,
          order: { updated_at: "DESC" },
        },
      })
      const rows = data as CartRow[]
      for (const cart of rows) {
        if (!cart.id || cart.completed_at) continue
        if (!latest || updatedAtTime(cart.updated_at) > updatedAtTime(latest.updated_at)) {
          latest = cart
        }
      }
      if (rows.length < take) break
      const newestOpenOnPage = rows.some((cart) => cart.id && !cart.completed_at)
      if (newestOpenOnPage) break
      skip += take
    }

    return new StepResponse({ cart_id: latest?.id || null })
  }
)

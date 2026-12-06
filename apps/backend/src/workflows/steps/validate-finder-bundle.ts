import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

export type FinderBundleItemInput = {
  variant_id: string
  quantity: number
}

type QueryService = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

type VariantRow = {
  id: string
  product?: { metadata?: Record<string, unknown> | null } | null
}

export const validateFinderBundleStep = createStep(
  "validate-finder-bundle",
  async (
    input: { cart_id: string; items: FinderBundleItemInput[] },
    { container }
  ) => {
    const variantIds = input.items.map((item) => item.variant_id)
    if (new Set(variantIds).size !== variantIds.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Mỗi biến thể chỉ được xuất hiện một lần"
      )
    }
    if (input.items.length < 3) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Bộ Gear-Finder cần ít nhất 3 sản phẩm"
      )
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryService
    const { data: carts } = await query.graph({
      entity: "cart",
      fields: ["id", "items.variant_id"],
      filters: { id: input.cart_id },
    })
    const cart = carts[0] as { id?: string; items?: { variant_id?: string | null }[] | null } | undefined
    if (!cart?.id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy giỏ hàng")
    }

    const existing = new Set(
      (cart.items || []).map((item) => item.variant_id).filter((id): id is string => Boolean(id))
    )
    if (variantIds.some((id) => existing.has(id))) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Một món trong bộ đã có trong giỏ. Hãy bỏ món đó khỏi giỏ rồi thêm bộ."
      )
    }

    const { data: variants } = await query.graph({
      entity: "variants",
      fields: ["id", "product.metadata"],
      filters: { id: variantIds },
    })
    const rows = variants as VariantRow[]
    if (rows.length !== variantIds.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Không tìm thấy đủ biến thể để tạo bộ"
      )
    }

    const groups = new Set<string>()
    for (const row of rows) {
      const gearGroup = row.product?.metadata?.gear_group
      if (typeof gearGroup !== "string" || gearGroup.trim() === "") {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Sản phẩm không thuộc nhóm trang bị nên không thể vào bộ Gear-Finder"
        )
      }
      groups.add(gearGroup)
    }
    if (groups.size < 3) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Bộ Gear-Finder cần ít nhất 3 nhóm trang bị khác nhau"
      )
    }

    return new StepResponse({ cart_id: input.cart_id })
  }
)

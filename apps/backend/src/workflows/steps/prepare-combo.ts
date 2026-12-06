import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  COMBO_KIND,
  isComboActivity,
  isComboCategoryGroup,
  isComboMetadata,
  type ComboActivity,
  type ComboCategoryGroup,
} from "../../lib/combo"

export type ComboComponentInput = {
  variant_id: string
  quantity: number
  category_group?: ComboCategoryGroup
}

export type ComboWriteInput = {
  id?: string
  title: string
  handle: string
  subtitle?: string | null
  description?: string | null
  thumbnail?: string | null
  use_case?: string | null
  activity: ComboActivity
  price: number
  components: ComboComponentInput[]
}

export type PreparedComboComponent = {
  product_id: string
  variant_id: string
  quantity: number
  inventory_item_id: string
  catalog_id?: string
  category_group?: ComboCategoryGroup
}

export type PreparedCombo = {
  id: string | null
  variant_id: string
  title: string
  handle: string
  subtitle: string | null
  description: string
  thumbnail: string | null
  price: number
  sku: string
  sales_channel_id: string
  shipping_profile_id: string
  metadata: Record<string, unknown>
  components: PreparedComboComponent[]
  previous_links: { inventory_item_id: string }[]
}

type GraphQuery = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { take: number; skip: number }
  }) => Promise<{ data: Record<string, unknown>[] }>
}

type InventoryLink = {
  inventory_item_id?: string
  required_quantity?: unknown
}

type VariantRow = {
  id?: string
  product?: {
    id?: string
    title?: string | null
    metadata?: Record<string, unknown> | null
  } | null
  inventory_items?: InventoryLink[] | null
}

function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim() || ""
  return trimmed || null
}

function inventoryItemId(link: InventoryLink): string | null {
  return link.inventory_item_id || null
}

export const prepareComboStep = createStep(
  "prepare-combo",
  async (input: ComboWriteInput, { container }) => {
    const title = input.title.trim()
    const handle = input.handle.trim()
    if (!title) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Combo cần có tên")
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Handle chỉ gồm chữ thường, số và dấu gạch ngang"
      )
    }
    if (!isComboActivity(input.activity)) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Hoạt động không hợp lệ")
    }
    if (!Number.isInteger(input.price) || input.price <= 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Giá combo phải là số nguyên dương, đơn vị vnd")
    }
    if (input.components.length < 2) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Combo cần ít nhất hai món")
    }

    const variantIds = input.components.map((component) => component.variant_id)
    if (new Set(variantIds).size !== variantIds.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Mỗi biến thể chỉ được chọn một lần")
    }
    for (const component of input.components) {
      if (!Number.isInteger(component.quantity) || component.quantity <= 0) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Số lượng mỗi món phải là số nguyên dương")
      }
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY) as GraphQuery
    const { data: variants } = await query.graph({
      entity: "variants",
      fields: [
        "id",
        "product.id",
        "product.title",
        "product.metadata",
        "inventory_items.inventory_item_id",
        "inventory_items.required_quantity",
      ],
      filters: { id: variantIds },
    })
    const rows = variants as VariantRow[]
    if (rows.length !== variantIds.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Không tìm thấy đủ sản phẩm đã chọn")
    }

    const byVariant = new Map(rows.filter((row) => row.id).map((row) => [row.id as string, row]))
    const usedItems = new Set<string>()
    const components: PreparedComboComponent[] = input.components.map((component) => {
      const row = byVariant.get(component.variant_id)
      const product = row?.product
      if (!row?.id || !product?.id) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Không tìm thấy sản phẩm đã chọn")
      }
      if (input.id && product.id === input.id) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Combo không thể chứa chính nó")
      }
      if (isComboMetadata(product.metadata)) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Không thể dùng một combo khác làm thành phần")
      }
      const links = row.inventory_items || []
      if (links.length !== 1) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `${product.title || "Sản phẩm"} chưa có tồn kho riêng để đưa vào combo`
        )
      }
      const itemId = inventoryItemId(links[0])
      if (!itemId) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `${product.title || "Sản phẩm"} chưa có tồn kho riêng để đưa vào combo`
        )
      }
      if (usedItems.has(itemId)) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Hai món đang dùng chung một tồn kho, không gắn được vào cùng một combo"
        )
      }
      usedItems.add(itemId)
      const catalogId = product.metadata?.catalog_id
      const prepared: PreparedComboComponent = {
        product_id: product.id,
        variant_id: row.id,
        quantity: component.quantity,
        inventory_item_id: itemId,
      }
      if (typeof catalogId === "string" && catalogId.trim()) prepared.catalog_id = catalogId
      if (isComboCategoryGroup(component.category_group)) {
        prepared.category_group = component.category_group
      }
      return prepared
    })

    const { data: handles } = await query.graph({
      entity: "product",
      fields: ["id", "handle"],
      filters: { handle },
    })
    const clash = handles.find((product) => product.id !== input.id)
    if (clash) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Handle đã được dùng")
    }

    const { data: salesChannels } = await query.graph({
      entity: "sales_channel",
      fields: ["id", "name"],
      pagination: { take: 20, skip: 0 },
    })
    const { data: shippingProfiles } = await query.graph({
      entity: "shipping_profile",
      fields: ["id"],
      pagination: { take: 5, skip: 0 },
    })
    const salesChannel = salesChannels.find((row) => row.name === "Peakgear Storefront") || salesChannels[0]
    const shippingProfile = shippingProfiles[0]
    if (typeof salesChannel?.id !== "string" || typeof shippingProfile?.id !== "string") {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Chưa có kênh bán hoặc hồ sơ vận chuyển"
      )
    }

    let variantId = ""
    let previousLinks: { inventory_item_id: string }[] = []
    if (input.id) {
      const { data: products } = await query.graph({
        entity: "product",
        fields: ["id", "metadata", "variants.id", "variants.inventory_items.inventory_item_id"],
        filters: { id: input.id },
      })
      const current = products[0] as {
        id?: string
        metadata?: Record<string, unknown> | null
        variants?: { id?: string; inventory_items?: InventoryLink[] | null }[] | null
      } | undefined
      if (!current?.id || !isComboMetadata(current.metadata)) {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy combo")
      }
      const currentVariant = current.variants?.[0]
      if (!currentVariant?.id) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Combo chưa có biến thể")
      }
      variantId = currentVariant.id
      previousLinks = (currentVariant.inventory_items || []).flatMap((link) => {
        const itemId = inventoryItemId(link)
        return itemId ? [{ inventory_item_id: itemId }] : []
      })
    }

    const metadata: Record<string, unknown> = {
      kind: COMBO_KIND,
      activity: input.activity,
      components: components.map((component) => {
        const stored: Record<string, unknown> = {
          product_id: component.product_id,
          variant_id: component.variant_id,
          quantity: component.quantity,
        }
        if (component.catalog_id) stored.catalog_id = component.catalog_id
        if (component.category_group) stored.category_group = component.category_group
        return stored
      }),
    }
    const useCase = text(input.use_case)
    if (useCase) metadata.use_case = useCase

    const prepared: PreparedCombo = {
      id: input.id || null,
      variant_id: variantId,
      title,
      handle,
      subtitle: text(input.subtitle),
      description: text(input.description) || title,
      thumbnail: text(input.thumbnail),
      price: input.price,
      sku: `combo-${handle}`.slice(0, 80),
      sales_channel_id: salesChannel.id,
      shipping_profile_id: shippingProfile.id,
      metadata,
      components,
      previous_links: previousLinks,
    }
    return new StepResponse(prepared)
  }
)

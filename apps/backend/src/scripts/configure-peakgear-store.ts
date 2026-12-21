/**
 * Idempotent Peakgear store frame.
 *
 *   npx medusa exec ./src/scripts/configure-peakgear-store.ts
 *
 * Sets the store name, vnd, the Vietnam region, the Ho Chi Minh City
 * warehouse, two outbound shipping options, and one return option.
 * Does not create products.
 */
import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
  deletePricePreferencesWorkflow,
  deleteTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateApiKeysWorkflow,
  updateRegionsWorkflow,
  updateSalesChannelsWorkflow,
  updateShippingOptionsWorkflow,
  updateShippingOptionTypesWorkflow,
  updateStockLocationsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"

const STANDARD_FEE = 35000
const BULKY_FEE = 55000
const FREE_STANDARD_THRESHOLD = 500000

type RegionRecord = {
  id: string
  name?: string
  currency_code?: string
  countries?: { iso_2?: string }[]
  metadata?: Record<string, unknown> | null
}

type ShippingOptionRecord = {
  id: string
  name?: string
  service_zone_id?: string
  shipping_profile_id?: string
  provider_id?: string
  type?: { id?: string; code?: string; label?: string; description?: string } | null
}

export default async function configurePeakgearStore({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const salesChannel = await ensureSalesChannel(container, query, logger)
  await ensurePublishableKey(container, query, logger, salesChannel.id)
  const store = await ensureStore(container, query, logger, salesChannel.id)
  const region = await ensureVietnamRegion(container, query, logger)
  await ensureVietnamTaxRegion(container, query, logger)
  await removeForeignTaxRegions(container, query, logger)
  await removeUnusedCurrencyPreferences(container, query, logger)
  const stockLocation = await ensureWarehouse(container, query, logger)
  await ensureFulfillmentLink(link, logger, stockLocation.id)
  await ensureSalesChannelLink(container, query, logger, stockLocation.id, salesChannel.id)
  const serviceZoneId = await ensureVietnamServiceZone(
    fulfillment,
    query,
    logger,
    stockLocation.id,
    link
  )
  const shippingProfileId = await ensureShippingProfile(fulfillment, query, logger)
  await ensureShippingOptions(container, query, logger, {
    regionId: region.id,
    serviceZoneId,
    shippingProfileId,
  })

  logger.info(
    `Peakgear store ready: store=${store.name} currency=vnd region=${region.name} location=${stockLocation.name}`
  )
}

async function ensureSalesChannel(
  container: ExecArgs["container"],
  query: ExecArgs["container"] extends never ? never : any,
  logger: { info: (message: string) => void }
) {
  const { data } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const existing = data[0]
  if (!existing) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: {
        salesChannelsData: [
          {
            name: "Peakgear Storefront",
            description: "Kênh bán hàng web và ứng dụng Peakgear",
          },
        ],
      },
    })
    logger.info("Created sales channel Peakgear Storefront")
    return result[0]
  }

  if (existing.name !== "Peakgear Storefront") {
    await updateSalesChannelsWorkflow(container).run({
      input: {
        selector: { id: existing.id },
        update: {
          name: "Peakgear Storefront",
          description: "Kênh bán hàng web và ứng dụng Peakgear",
        },
      },
    })
    logger.info(`Renamed sales channel ${existing.name} to Peakgear Storefront`)
  }
  return existing
}

async function ensurePublishableKey(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void },
  salesChannelId: string
) {
  const { data } = await query.graph({
    entity: "api_key",
    fields: ["id", "title", "type", "sales_channels.id"],
    filters: { type: "publishable" },
  })
  let apiKey = data[0]
  if (!apiKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "Peakgear Storefront",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    })
    apiKey = result[0]
    logger.info("Created publishable API key Peakgear Storefront")
  }

  const linked = (apiKey.sales_channels || []).some(
    (channel: { id: string }) => channel.id === salesChannelId
  )
  if (!linked) {
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: { id: apiKey.id, add: [salesChannelId] },
    })
    logger.info("Linked publishable API key to Peakgear Storefront")
  }

  if (apiKey.title !== "Peakgear Storefront") {
    await updateApiKeysWorkflow(container).run({
      input: {
        selector: { id: apiKey.id },
        update: { title: "Peakgear Storefront" },
      },
    })
    logger.info("Renamed publishable API key to Peakgear Storefront")
  }
}

async function ensureStore(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void },
  salesChannelId: string
) {
  const { data } = await query.graph({
    entity: "store",
    fields: ["id", "name", "supported_currencies.currency_code", "default_sales_channel_id"],
  })
  const existing = data[0]
  const currencies = [
    {
      currency_code: "vnd",
      is_default: true,
      is_tax_inclusive: true,
    },
  ]

  if (!existing) {
    const { result } = await createStoresWorkflow(container).run({
      input: {
        stores: [
          {
            name: "Peakgear",
            supported_currencies: currencies,
            default_sales_channel_id: salesChannelId,
          },
        ],
      },
    })
    logger.info("Created store Peakgear")
    return result[0]
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: existing.id },
      update: {
        name: "Peakgear",
        supported_currencies: currencies,
        default_sales_channel_id: existing.default_sales_channel_id || salesChannelId,
      },
    },
  })
  logger.info("Updated store to Peakgear / vnd")
  return { ...existing, name: "Peakgear" }
}

async function ensureVietnamRegion(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void }
): Promise<RegionRecord> {
  const { data } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2", "metadata"],
  })
  const regions = data as RegionRecord[]
  const current =
    regions.find((region) =>
      (region.countries || []).some((country) => country.iso_2 === "vn")
    ) || regions[0]

  const update = {
    name: "Việt Nam",
    currency_code: "vnd",
    countries: ["vn"],
    payment_providers: ["pp_system_default"],
    is_tax_inclusive: true,
    metadata: DEFAULT_REGION_STORE_POLICIES,
  }

  if (!current) {
    const { result } = await createRegionsWorkflow(container).run({
      input: { regions: [update] },
    })
    logger.info("Created region Việt Nam")
    return result[0]
  }

  await updateRegionsWorkflow(container).run({
    input: {
      selector: { id: current.id },
      update,
    },
  })
  logger.info(`Updated region ${current.name || current.id} to Việt Nam / vnd`)
  return { ...current, name: "Việt Nam", currency_code: "vnd" }
}

async function ensureVietnamTaxRegion(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void }
) {
  const { data } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
    filters: { country_code: "vn" },
  })
  if (data.length) {
    return
  }
  await createTaxRegionsWorkflow(container).run({
    input: [{ country_code: "vn", provider_id: "tp_system" }],
  })
  logger.info("Created tax region vn")
}

async function removeForeignTaxRegions(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void }
) {
  const { data } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
  })
  const foreignIds = data
    .filter((region: { country_code?: string }) => region.country_code !== "vn")
    .map((region: { id: string }) => region.id)
  if (!foreignIds.length) {
    return
  }
  await deleteTaxRegionsWorkflow(container).run({
    input: { ids: foreignIds },
  })
  logger.info(`Removed ${foreignIds.length} tax regions outside Vietnam`)
}

async function removeUnusedCurrencyPreferences(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void }
) {
  const { data } = await query.graph({
    entity: "price_preference",
    fields: ["id", "attribute", "value"],
  })
  const staleIds = data
    .filter(
      (preference: { attribute?: string; value?: string }) =>
        preference.attribute === "currency_code" && preference.value !== "vnd"
    )
    .map((preference: { id: string }) => preference.id)
  if (!staleIds.length) {
    return
  }
  await deletePricePreferencesWorkflow(container).run({
    input: staleIds,
  })
  logger.info("Removed price preferences for currencies other than vnd")
}

async function ensureWarehouse(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void }
) {
  const { data } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const address = {
    city: "Thủ Đức",
    country_code: "vn",
    province: "Hồ Chí Minh",
    address_1: "Khu Công nghệ Phần mềm ĐHQG-HCM, Phường Linh Trung",
  }
  const existing = data[0]
  if (!existing) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: "Kho TP. Hồ Chí Minh", address }] },
    })
    logger.info("Created stock location Kho TP. Hồ Chí Minh")
    return result[0]
  }

  await updateStockLocationsWorkflow(container).run({
    input: {
      selector: { id: existing.id },
      update: { name: "Kho TP. Hồ Chí Minh", address },
    },
  })
  logger.info(`Updated stock location ${existing.name} to Kho TP. Hồ Chí Minh`)
  return { ...existing, name: "Kho TP. Hồ Chí Minh" }
}

async function ensureFulfillmentLink(
  link: { create: (data: Record<string, unknown>) => Promise<unknown> },
  logger: { info: (message: string) => void },
  stockLocationId: string
) {
  try {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    })
    logger.info("Linked manual fulfillment provider to the warehouse")
  } catch {
    logger.info("Manual fulfillment provider is already linked")
  }
}

async function ensureSalesChannelLink(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void },
  stockLocationId: string,
  salesChannelId: string
) {
  const { data } = await query.graph({
    entity: "stock_location",
    fields: ["id", "sales_channels.id"],
    filters: { id: stockLocationId },
  })
  const linked = (data[0]?.sales_channels || []).some(
    (channel: { id: string }) => channel.id === salesChannelId
  )
  if (linked) {
    return
  }
  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: stockLocationId, add: [salesChannelId] },
  })
  logger.info("Linked the warehouse to Peakgear Storefront")
}

async function ensureVietnamServiceZone(
  fulfillment: {
    createFulfillmentSets: (data: unknown) => Promise<{ id: string; service_zones: { id: string }[] }>
    updateFulfillmentSets: (data: unknown) => Promise<unknown>
    updateServiceZones: (id: string, data: unknown) => Promise<unknown>
    listFulfillmentSets: (filters: unknown, config: unknown) => Promise<
      { id: string; name?: string; service_zones?: { id: string; name?: string; geo_zones?: { id: string; country_code?: string }[] }[] }[]
    >
  },
  query: any,
  logger: { info: (message: string) => void },
  stockLocationId: string,
  link: { create: (data: Record<string, unknown>) => Promise<unknown> }
) {
  const sets = await fulfillment.listFulfillmentSets(
    {},
    { relations: ["service_zones", "service_zones.geo_zones"] }
  )
  const existing = sets[0]
  if (!existing) {
    const created = await fulfillment.createFulfillmentSets({
      name: "Giao hàng Việt Nam",
      type: "shipping",
      service_zones: [
        {
          name: "Việt Nam",
          geo_zones: [{ type: "country", country_code: "vn" }],
        },
      ],
    })
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_set_id: created.id },
    })
    logger.info("Created Vietnam fulfillment set")
    return created.service_zones[0].id
  }

  await fulfillment.updateFulfillmentSets({
    id: existing.id,
    name: "Giao hàng Việt Nam",
  })
  const zone = existing.service_zones?.[0]
  if (!zone) {
    throw new Error("Fulfillment set has no service zone")
  }
  const keptZone = (zone.geo_zones || []).find((geo) => geo.country_code === "vn")
  await fulfillment.updateServiceZones(zone.id, {
    name: "Việt Nam",
    geo_zones: keptZone
      ? [{ id: keptZone.id }]
      : [{ type: "country", country_code: "vn" }],
  })
  logger.info("Updated fulfillment zone to Việt Nam")

  const { data: locationLinks } = await query.graph({
    entity: "stock_location",
    fields: ["id", "fulfillment_sets.id"],
    filters: { id: stockLocationId },
  })
  const linked = (locationLinks[0]?.fulfillment_sets || []).some(
    (set: { id: string }) => set.id === existing.id
  )
  if (!linked) {
    try {
      await link.create({
        [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
        [Modules.FULFILLMENT]: { fulfillment_set_id: existing.id },
      })
    } catch {
      logger.info("Fulfillment set is already linked to the warehouse")
    }
  }
  return zone.id
}

async function ensureShippingProfile(
  fulfillment: { listShippingProfiles: (filters: unknown) => Promise<{ id: string }[]> },
  query: any,
  logger: { info: (message: string) => void }
) {
  const profiles = await fulfillment.listShippingProfiles({})
  if (profiles[0]) {
    return profiles[0].id
  }
  const { data } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  if (!data[0]) {
    throw new Error("No shipping profile exists. Run medusa db:migrate first.")
  }
  logger.info("Using the default shipping profile")
  return data[0].id as string
}

async function ensureShippingOptions(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void },
  ids: { regionId: string; serviceZoneId: string; shippingProfileId: string }
) {
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "service_zone_id", "shipping_profile_id", "provider_id", "type.id", "type.code", "type.label", "type.description"],
  })
  const options = (data as ShippingOptionRecord[]).filter(
    (option) => option.type?.code !== "return" && option.name !== "Trả hàng"
  )
  const standard =
    options.find((option) => option.type?.code === "standard" || option.name === "Giao tiêu chuẩn") ||
    options[0]
  const bulky =
    options.find((option) => option.type?.code === "bulky" || option.name === "Giao hàng cồng kềnh") ||
    options.find((option) => option.id !== standard?.id)

  if (standard) {
    await updateShippingOptionsWorkflow(container).run({
      input: [
        {
          id: standard.id,
          name: "Giao tiêu chuẩn",
          prices: standardShippingPrices(ids.regionId),
        },
      ],
    })
    logger.info("Updated Giao tiêu chuẩn to 35000 vnd, or 0 when item_total >= 500000")
  } else {
    await createShippingOptionsWorkflow(container).run({
      input: [
        shippingOptionInput(
          "Giao tiêu chuẩn",
          "standard",
          "Tiêu chuẩn",
          "35.000 đ. Miễn phí khi tổng hàng từ 500.000 đ.",
          standardShippingPrices(ids.regionId),
          ids
        ),
      ],
    })
    logger.info("Created shipping option Giao tiêu chuẩn")
  }

  if (bulky) {
    await updateShippingOptionsWorkflow(container).run({
      input: [
        {
          id: bulky.id,
          name: "Giao hàng cồng kềnh",
          prices: shippingPrices(ids.regionId, BULKY_FEE),
        },
      ],
    })
    logger.info("Updated shipping option Giao hàng cồng kềnh to 55000 vnd")
  } else {
    await createShippingOptionsWorkflow(container).run({
      input: [
        shippingOptionInput(
          "Giao hàng cồng kềnh",
          "bulky",
          "Cồng kềnh",
          "Dùng cho lều, gậy và kiện lớn. Phí cố định 55.000 đ.",
          shippingPrices(ids.regionId, BULKY_FEE),
          ids
        ),
      ],
    })
    logger.info("Created shipping option Giao hàng cồng kềnh")
  }

  await ensureShippingType(container, logger, standard?.type, {
    code: "standard",
    label: "Tiêu chuẩn",
    description: "35.000 đ. Miễn phí khi tổng hàng từ 500.000 đ.",
  })
  await ensureShippingType(container, logger, bulky?.type, {
    code: "bulky",
    label: "Cồng kềnh",
    description: "Dùng cho lều, gậy và kiện lớn. Phí cố định 55.000 đ.",
  })

  await ensureReturnShippingOption(container, query, logger, ids)
}

async function ensureReturnShippingOption(
  container: ExecArgs["container"],
  query: any,
  logger: { info: (message: string) => void },
  ids: { regionId: string; serviceZoneId: string; shippingProfileId: string }
) {
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "type.code"],
  })
  const existing = (data as ShippingOptionRecord[]).find(
    (option) => option.type?.code === "return" || option.name === "Trả hàng"
  )

  if (existing) {
    await updateShippingOptionsWorkflow(container).run({
      input: [
        {
          id: existing.id,
          name: "Trả hàng",
          prices: shippingPrices(ids.regionId, 0),
        },
      ],
    })
    logger.info("Updated shipping option Trả hàng to 0 vnd")
    return
  }

  await createShippingOptionsWorkflow(container).run({
    input: [
      shippingOptionInput(
        "Trả hàng",
        "return",
        "Trả hàng",
        "Khách gửi hàng hoàn về kho. Phí 0 đ.",
        shippingPrices(ids.regionId, 0),
        ids,
        true
      ),
    ],
  })
  logger.info("Created shipping option Trả hàng")
}

async function ensureShippingType(
  container: ExecArgs["container"],
  logger: { info: (message: string) => void },
  type: { id?: string; code?: string; label?: string; description?: string } | null | undefined,
  next: { code: string; label: string; description: string }
) {
  if (
    !type?.id ||
    (type.code === next.code && type.label === next.label && type.description === next.description)
  ) {
    return
  }
  await updateShippingOptionTypesWorkflow(container).run({
    input: {
      selector: { id: type.id },
      update: next,
    },
  })
  logger.info(`Updated shipping type ${type.code || type.id} to ${next.code}`)
}

type ShippingPriceRule = {
  attribute: string
  operator: "gte"
  value: number
}

type ShippingPrice = {
  currency_code?: string
  region_id?: string
  amount: number
  rules?: ShippingPriceRule[]
}

function pricedPair(regionId: string, amount: number, rules: ShippingPriceRule[] = []): ShippingPrice[] {
  return [
    { currency_code: "vnd", amount, rules },
    { region_id: regionId, amount, rules },
  ]
}

function shippingPrices(regionId: string, amount: number) {
  return pricedPair(regionId, amount)
}

function standardShippingPrices(regionId: string) {
  return [
    ...pricedPair(regionId, STANDARD_FEE),
    ...pricedPair(regionId, 0, [
      { attribute: "item_total", operator: "gte", value: FREE_STANDARD_THRESHOLD },
    ]),
  ]
}

function shippingOptionInput(
  name: string,
  code: string,
  label: string,
  description: string,
  prices: ShippingPrice[],
  ids: { regionId: string; serviceZoneId: string; shippingProfileId: string },
  isReturn = false
) {
  return {
    name,
    price_type: "flat" as const,
    provider_id: "manual_manual",
    service_zone_id: ids.serviceZoneId,
    shipping_profile_id: ids.shippingProfileId,
    type: { label, description, code },
    prices,
    rules: [
      { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
      { attribute: "is_return", value: isReturn ? "true" : "false", operator: "eq" as const },
    ],
  }
}

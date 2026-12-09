const androidEmulatorBackendUrl = "http://10.0.2.2:9000"
const androidEmulatorStorefrontUrl = "http://10.0.2.2:3000"

export const medusaBackendUrl =
  process.env.EXPO_PUBLIC_MEDUSA_BACKEND_URL || androidEmulatorBackendUrl

export const medusaPublishableKey =
  process.env.EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? ""

export const storefrontUrl =
  process.env.EXPO_PUBLIC_STOREFRONT_URL || androidEmulatorStorefrontUrl

const androidEmulatorBackendUrl = "http://10.0.2.2:9000"

export const medusaBackendUrl =
  process.env.EXPO_PUBLIC_MEDUSA_BACKEND_URL || androidEmulatorBackendUrl

export const medusaPublishableKey =
  process.env.EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? ""

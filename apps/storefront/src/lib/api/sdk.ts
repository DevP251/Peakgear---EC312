import Medusa from "@medusajs/js-sdk"

const publicBaseUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const baseUrl = typeof window === "undefined"
  ? process.env.MEDUSA_BACKEND_URL || publicBaseUrl
  : publicBaseUrl
const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY

export const sdk = new Medusa({
  baseUrl,
  publishableKey,
  auth: { type: "jwt" },
})

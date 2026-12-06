import Medusa from "@medusajs/js-sdk"

import { medusaBackendUrl, medusaPublishableKey } from "@/lib/env"

export const sdk = new Medusa({
  baseUrl: medusaBackendUrl,
  publishableKey: medusaPublishableKey,
})

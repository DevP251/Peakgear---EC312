import Medusa from "@medusajs/js-sdk"

import { medusaBackendUrl, medusaPublishableKey } from "@/lib/env"
import { TOKEN_KEY, tokenStorage } from "@/lib/token-storage"

export const sdk = new Medusa({
  baseUrl: medusaBackendUrl,
  publishableKey: medusaPublishableKey,
  auth: {
    type: "jwt",
    jwtTokenStorageMethod: "custom",
    jwtTokenStorageKey: TOKEN_KEY,
    storage: tokenStorage,
  },
})

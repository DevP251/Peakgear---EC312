import * as SecureStore from "expo-secure-store"

export const TOKEN_KEY = "peakgear.customer.jwt"
export const CUSTOMER_ID_KEY = "peakgear.customer.id"

let memoryToken: string | null = null
let memoryCustomerId: string | null = null
let hydrated = false

export async function hydrateToken() {
  try {
    memoryToken = await SecureStore.getItemAsync(TOKEN_KEY)
  } catch {
    memoryToken = null
  }
  try {
    memoryCustomerId = await SecureStore.getItemAsync(CUSTOMER_ID_KEY)
  } catch {
    memoryCustomerId = null
  }
  hydrated = true
}

export async function readCustomerId(): Promise<string | null> {
  if (hydrated) return memoryCustomerId
  try {
    memoryCustomerId = await SecureStore.getItemAsync(CUSTOMER_ID_KEY)
  } catch {
    memoryCustomerId = null
  }
  return memoryCustomerId
}

export async function writeCustomerId(id: string) {
  memoryCustomerId = id
  hydrated = true
  await SecureStore.setItemAsync(CUSTOMER_ID_KEY, id)
}

export async function clearCustomerId() {
  memoryCustomerId = null
  hydrated = true
  try {
    await SecureStore.deleteItemAsync(CUSTOMER_ID_KEY)
  } catch {
    memoryCustomerId = null
  }
}

export const tokenStorage = {
  getItem(key: string): string | null | Promise<string | null> {
    if (key !== TOKEN_KEY) return null
    if (hydrated) return memoryToken
    return SecureStore.getItemAsync(TOKEN_KEY).then((value) => {
      memoryToken = value
      hydrated = true
      return value
    })
  },

  async setItem(key: string, value: string) {
    if (key !== TOKEN_KEY) return
    memoryToken = value
    hydrated = true
    await SecureStore.setItemAsync(TOKEN_KEY, value)
  },

  async removeItem(key: string) {
    if (key !== TOKEN_KEY) return
    memoryToken = null
    hydrated = true
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY)
    } catch {
      memoryToken = null
    }
  },
}

import { Stack } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { useEffect, useState } from "react"
import { StatusBar } from "expo-status-bar"

import { palette } from "@/constants/palette"
import { loadCustomerSession, type CustomerSession } from "@/lib/auth-api"
import { AuthProvider } from "@/lib/auth-context"
import { CartProvider } from "@/lib/cart-context"
import { CatalogProvider } from "@/lib/catalog-context"
import { prepareDatabase } from "@/lib/db"
import { NetworkProvider } from "@/lib/network-context"
import { hydrateToken } from "@/lib/token-storage"

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [session, setSession] = useState<CustomerSession | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    async function start() {
      await Promise.all([prepareDatabase(), hydrateToken()])
      const next = await loadCustomerSession()
      if (cancelled) return
      setSession(next)
      void SplashScreen.hideAsync()
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [])

  if (session === undefined) return null

  return (
    <AuthProvider initialSession={session}>
      <NetworkProvider>
        <CatalogProvider>
          <CartProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: palette.background },
              }}
            >
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="product/[id]" />
              <Stack.Screen name="combo/[handle]" />
              <Stack.Screen name="cart" />
              <Stack.Screen name="checkout" />
              <Stack.Screen name="order/[id]" />
              <Stack.Screen name="register" />
              <Stack.Screen name="forgot-password" />
              <Stack.Screen name="profile" />
              <Stack.Screen name="change-password" />
            </Stack>
          </CartProvider>
        </CatalogProvider>
      </NetworkProvider>
    </AuthProvider>
  )
}

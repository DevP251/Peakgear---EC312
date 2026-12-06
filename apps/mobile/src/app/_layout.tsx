import { Stack } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { useEffect, useState } from "react"
import { StatusBar } from "expo-status-bar"

import { palette } from "@/constants/palette"
import { CartProvider } from "@/lib/cart-context"
import { CatalogProvider } from "@/lib/catalog-context"
import { prepareDatabase } from "@/lib/db"

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    prepareDatabase().finally(() => {
      setReady(true)
      void SplashScreen.hideAsync()
    })
  }, [])

  if (!ready) return null

  return (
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
        </Stack>
      </CartProvider>
    </CatalogProvider>
  )
}

import { Tabs, usePathname } from "expo-router"
import { StyleSheet, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { PeakHeader } from "@/components/peak-header"
import { PeakTabBar } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"
import { SearchProvider } from "@/lib/search-context"

function showsCatalogHeader(pathname: string) {
  return !["/account", "/(tabs)/account", "/catalog", "/(tabs)/catalog"].includes(pathname)
}

export default function TabLayout() {
  const insets = useSafeAreaInsets()
  const pathname = usePathname()
  const height = 52 + Math.max(insets.bottom, 12)
  const showHeader = showsCatalogHeader(pathname)

  return (
    <SearchProvider>
      <View style={styles.screen}>
        {showHeader ? <PeakHeader /> : null}
        <Tabs
          tabBar={(props) => <PeakTabBar state={props.state} navigateToTab={props.navigateToTab} />}
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height,
              backgroundColor: "transparent",
              borderTopWidth: 0,
              elevation: 0,
            },
          }}
        >
          <Tabs.Screen name="index" options={{ title: "Trang chủ" }} />
          <Tabs.Screen name="catalog" options={{ title: "Sản phẩm" }} />
          <Tabs.Screen name="finder" options={{ title: "Gear-Finder" }} />
          <Tabs.Screen name="orders" options={{ title: "Đơn hàng" }} />
          <Tabs.Screen name="account" options={{ title: "Tài khoản" }} />
        </Tabs>
      </View>
    </SearchProvider>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
})

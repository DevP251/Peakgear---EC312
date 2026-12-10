import { Pressable, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { SymbolIcon } from "@/components/symbol-icon"
import { palette } from "@/constants/palette"

type TabBarProps = {
  state: {
    index: number
    routes: { key: string; name: string }[]
  }
  navigateToTab: (routeKey: string) => void
}

const TABS = [
  { name: "index", label: "Trang chủ", icon: "home" },
  { name: "catalog", label: "Sản phẩm", icon: "catalog" },
  { name: "finder", label: "Gear-Finder", icon: "bolt" },
  { name: "orders", label: "Đơn hàng", icon: "orders" },
  { name: "account", label: "Tài khoản", icon: "person" },
] as const

export function useTabClearance() {
  const insets = useSafeAreaInsets()
  return 64 + Math.max(insets.bottom, 12)
}

export function PeakTabBar({ state, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets()
  const bottom = Math.max(insets.bottom, 12)

  return (
    <View style={[styles.bar, { paddingBottom: bottom, height: 52 + bottom }]}>
      {TABS.map((tab) => {
        const routeIndex = state.routes.findIndex((route) => route.name === tab.name)
        const route = state.routes[routeIndex]
        const focused = state.index === routeIndex
        if (!route) return null
        if (tab.name === "finder") {
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel="Gear-Finder"
              onPress={() => navigateToTab(route.key)}
              style={styles.finder}
            >
              <View style={[styles.finderButton, focused ? styles.finderOn : null]}>
                <SymbolIcon name="bolt" color={palette.white} size={24} />
              </View>
              <Text style={[styles.label, styles.finderLabel, focused ? styles.labelOn : null]} numberOfLines={1}>
                Gear-Finder
              </Text>
            </Pressable>
          )
        }
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            onPress={() => navigateToTab(route.key)}
            style={styles.tab}
          >
            <SymbolIcon name={tab.icon} color={focused ? palette.accentPressed : palette.muted} size={22} />
            <Text style={[styles.label, focused ? styles.labelOn : null]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: palette.card,
    borderTopWidth: 1,
    borderTopColor: palette.line,
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 10,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    minHeight: 48,
  },
  finder: {
    flex: 1,
    alignItems: "center",
    marginTop: -18,
    gap: 4,
  },
  finderButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: palette.accent,
    borderWidth: 3,
    borderColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  finderOn: {
    backgroundColor: palette.accentPressed,
  },
  finderLabel: {
    fontSize: 9,
    letterSpacing: -0.3,
  },
  label: {
    fontSize: 10,
    color: palette.muted,
    fontWeight: "600",
  },
  labelOn: {
    color: palette.accentPressed,
  },
})

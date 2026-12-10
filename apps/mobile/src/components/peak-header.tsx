import { router, usePathname } from "expo-router"
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { SymbolIcon } from "@/components/symbol-icon"
import { palette } from "@/constants/palette"
import { useCart } from "@/lib/cart-context"
import { useSearch } from "@/lib/search-context"

export function PeakHeader({
  onFilter,
  filterCount = 0,
  filterOpen = false,
}: {
  onFilter?: () => void
  filterCount?: number
  filterOpen?: boolean
}) {
  const insets = useSafeAreaInsets()
  const pathname = usePathname()
  const { count } = useCart()
  const { query, setQuery } = useSearch()
  const title = onFilter ? "Sản phẩm" : pathname === "/finder" ? "Gear-Finder" : pathname === "/orders" ? "Đơn hàng" : null
  const showSearch = pathname === "/" || Boolean(onFilter)

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        {title ? (
          <Text accessibilityRole="header" style={styles.word}>{title}</Text>
        ) : (
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Text style={styles.markText}>▲</Text>
            </View>
            <Text style={styles.word}>
              Peak<Text style={styles.gear}>gear</Text>
            </Text>
          </View>
        )}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count > 0 ? `Giỏ hàng, ${count} sản phẩm` : "Giỏ hàng"}
            onPress={() => router.push("/cart")}
            style={styles.iconButton}
          >
            <SymbolIcon name="cart" color={palette.text} size={22} />
            {count > 0 ? (
              <View style={styles.badge} accessibilityLiveRegion="polite">
                <Text style={styles.badgeText}>{count > 99 ? "99+" : String(count)}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
      {showSearch ? (
        <View style={styles.searchRow}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={({ nativeEvent }) => {
              setQuery(nativeEvent.text.trim())
              Keyboard.dismiss()
              if (pathname !== "/catalog") router.navigate("/catalog")
            }}
            placeholder="Tìm balo, lều, túi ngủ..."
            placeholderTextColor={palette.muted}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={styles.search}
          />
          {onFilter ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={filterCount ? `Bộ lọc, ${filterCount} đang áp dụng` : "Bộ lọc"}
              accessibilityState={{ expanded: filterOpen }}
              onPress={onFilter}
              style={styles.filter}
            >
              <SymbolIcon name="filter" color={filterCount ? palette.accentPressed : palette.text} size={20} />
              {filterCount ? <View style={styles.badge}><Text style={styles.badgeText}>{filterCount}</Text></View> : null}
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: palette.card,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  row: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderCurve: "continuous",
    backgroundColor: palette.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: {
    color: palette.white,
    fontSize: 14,
    fontWeight: "700",
  },
  word: {
    color: palette.text,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  gear: {
    color: palette.accent,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: palette.white,
    fontSize: 10,
    fontWeight: "700",
  },
  search: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.background,
    paddingHorizontal: 14,
    color: palette.text,
    fontSize: 15,
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
  },
  filter: {
    width: 48,
    borderRadius: 10,
    backgroundColor: palette.background,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: "center",
    justifyContent: "center",
  },
})

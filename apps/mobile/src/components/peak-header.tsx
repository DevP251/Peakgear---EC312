import { router, usePathname } from "expo-router"
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { SymbolIcon } from "@/components/symbol-icon"
import { palette } from "@/constants/palette"
import { useCart } from "@/lib/cart-context"
import { useSearch } from "@/lib/search-context"

export function PeakHeader() {
  const insets = useSafeAreaInsets()
  const pathname = usePathname()
  const { count } = useCart()
  const { query, setQuery } = useSearch()
  const showSearch = pathname === "/" || pathname === "/catalog"

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <View style={styles.brand}>
          <View style={styles.mark}>
            <Text style={styles.markText}>▲</Text>
          </View>
          <Text style={styles.word}>
            Peak<Text style={styles.gear}>gear</Text>
          </Text>
        </View>
        <View style={styles.actions}>
          <View accessibilityLabel="Thông báo" style={styles.iconButton}>
            <SymbolIcon name="bell" color={palette.text} size={22} />
            <View style={styles.dot} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Giỏ hàng"
            onPress={() => router.push("/cart")}
            style={styles.iconButton}
          >
            <SymbolIcon name="cart" color={palette.text} size={22} />
            {count > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{count > 99 ? "99+" : String(count)}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
      {showSearch ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Tìm balo, lều, túi ngủ..."
          placeholderTextColor={palette.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          style={styles.search}
        />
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
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.accent,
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
    height: 42,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.background,
    paddingHorizontal: 14,
    color: palette.text,
    fontSize: 15,
  },
})

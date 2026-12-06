import { useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from "react-native"

import { ProductCard } from "@/components/product-card"
import { useTabClearance } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"
import { useCatalog } from "@/lib/catalog-context"
import { sellableVariantId } from "@/lib/map-product"
import { matchesQuery, useSearch } from "@/lib/search-context"
import type { CatalogProduct } from "@/lib/types"

const ACTIVITIES = [
  { id: "all", label: "Tất cả" },
  { id: "trekking", label: "Trekking" },
  { id: "hiking", label: "Hiking" },
  { id: "camping", label: "Camping" },
]

const SORTS = [
  { id: "newest", label: "Mới nhất" },
  { id: "price_asc", label: "Giá tăng" },
  { id: "price_desc", label: "Giá giảm" },
] as const

type SortId = (typeof SORTS)[number]["id"]

function sortProducts(products: CatalogProduct[], sort: SortId) {
  if (sort === "newest") return products
  return [...products].sort((left, right) =>
    sort === "price_asc" ? left.price - right.price : right.price - left.price
  )
}

export function CatalogScreen() {
  const params = useLocalSearchParams<{ activity?: string }>()
  const activityParam = typeof params.activity === "string" ? params.activity : "all"
  const [activity, setActivity] = useState(activityParam)
  const [sort, setSort] = useState<SortId>("newest")
  const catalog = useCatalog()
  const { query } = useSearch()
  const { width } = useWindowDimensions()
  const bottom = useTabClearance()
  const cardWidth = (width - 44) / 2

  useEffect(() => {
    setActivity(activityParam || "all")
  }, [activityParam])

  const filtered = sortProducts(
    catalog.products.filter((product) => {
      const activityOk =
        activity === "all" || product.activities.some((item) => item.toLowerCase() === activity)
      if (!activityOk) return false
      return matchesQuery(`${product.name} ${product.brand} ${product.categoryName} ${product.handle}`, query)
    }),
    sort
  )

  return (
    <FlatList
      style={styles.screen}
      data={filtered}
      keyExtractor={(item) => item.id}
      numColumns={2}
      columnWrapperStyle={styles.row}
      contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
      refreshControl={
        <RefreshControl refreshing={catalog.refreshing} onRefresh={() => void catalog.refresh()} tintColor={palette.accent} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>Tất cả sản phẩm</Text>
          <Text style={styles.subtitle}>Trang bị trekking, hiking và cắm trại. Combo không nằm trong danh mục này.</Text>
          {catalog.offline && catalog.products.length > 0 ? (
            <Text style={styles.note}>Đang xem dữ liệu đã lưu trên máy.</Text>
          ) : null}
          <View style={styles.chips}>
            {ACTIVITIES.map((item) => {
              const selected = activity === item.id
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setActivity(item.id)}
                  style={[styles.chip, selected ? styles.chipOn : null]}
                >
                  <Text style={[styles.chipText, selected ? styles.chipTextOn : null]}>{item.label}</Text>
                </Pressable>
              )
            })}
          </View>
          <View style={styles.chips}>
            {SORTS.map((item) => {
              const selected = sort === item.id
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSort(item.id)}
                  style={[styles.chip, selected ? styles.chipOn : null]}
                >
                  <Text style={[styles.chipText, selected ? styles.chipTextOn : null]}>{item.label}</Text>
                </Pressable>
              )
            })}
          </View>
          <Text style={styles.count}>{filtered.length} sản phẩm</Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.note}>
          {catalog.ready ? catalog.error || "Không có sản phẩm khớp bộ lọc." : "Đang tải sản phẩm..."}
        </Text>
      }
      renderItem={({ item }) => (
        <ProductCard
          id={item.id}
          name={item.name}
          brand={item.brand}
          price={item.price}
          thumbnail={item.thumbnail}
          stock={item.stock}
          variantId={sellableVariantId(item)}
          width={cardWidth}
        />
      )}
    />
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  row: {
    gap: 12,
  },
  header: {
    gap: 10,
    marginBottom: 4,
  },
  title: {
    color: palette.text,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
  },
  subtitle: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: palette.ink,
    borderColor: palette.ink,
  },
  chipText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  chipTextOn: {
    color: palette.white,
  },
  count: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  note: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
})

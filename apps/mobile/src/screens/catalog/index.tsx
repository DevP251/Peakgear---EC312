import { useFocusEffect, useLocalSearchParams } from "expo-router"
import { useCallback, useEffect, useMemo, useState } from "react"
import { BackHandler, FlatList, Keyboard, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { PeakHeader } from "@/components/peak-header"
import { ProductCard } from "@/components/product-card"
import { palette } from "@/constants/palette"
import { useCatalog } from "@/lib/catalog-context"
import { sellableVariantId } from "@/lib/map-product"
import { matchesQuery, useSearch } from "@/lib/search-context"

import { COLLECTIONS, EMPTY_FILTERS, FilterPanel, PRICE_RANGES, type CatalogFilters } from "./filter-panel"

const SORTS = [
  { id: "newest", label: "Mới nhất" },
  { id: "price_asc", label: "Giá thấp" },
  { id: "price_desc", label: "Giá cao" },
  { id: "rating", label: "Đánh giá" },
] as const

type SortId = (typeof SORTS)[number]["id"]

export function CatalogScreen() {
  const { activity } = useLocalSearchParams<{ activity?: string }>()
  const collection = COLLECTIONS.find((option) => option.id === activity)?.id ?? ""
  const [filters, setFilters] = useState<CatalogFilters>({ ...EMPTY_FILTERS, collection })
  const [filterOpen, setFilterOpen] = useState(false)
  const [sort, setSort] = useState<SortId>("newest")
  const { products, ready, error, refreshing, refresh } = useCatalog()
  const { query } = useSearch()
  const { width } = useWindowDimensions()
  const cardWidth = (width - 44) / 2

  useEffect(() => {
    setFilters((current) => ({ ...current, collection }))
  }, [collection])

  useFocusEffect(useCallback(() => {
    return () => setFilterOpen(false)
  }, []))

  useFocusEffect(useCallback(() => {
    if (!filterOpen) return
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setFilterOpen(false)
      return true
    })
    return () => subscription.remove()
  }, [filterOpen]))

  const brands = useMemo(
    () => [...new Set(products.map((product) => product.brand).filter(Boolean))].sort((left, right) => left.localeCompare(right, "vi")),
    [products]
  )
  const priceRange = PRICE_RANGES.find((option) => option.id === filters.price)
  const filtered = useMemo(() => {
    const matches = products.filter((product) => {
      if (filters.collection && !product.activities.some((item) => item.toLowerCase() === filters.collection)) return false
      if (filters.brand && product.brand !== filters.brand) return false
      if (filters.inStock && product.stock <= 0) return false
      if (priceRange && (product.price < priceRange.min || product.price > priceRange.max)) return false
      return matchesQuery(`${product.name} ${product.brand} ${product.categoryName} ${product.handle}`, query)
    })
    if (sort === "newest") return matches
    if (sort === "rating") {
      return matches.toSorted((left, right) => (right.rating ?? 0) - (left.rating ?? 0))
    }
    return matches.toSorted((left, right) => sort === "price_asc" ? left.price - right.price : right.price - left.price)
  }, [filters, priceRange, products, query, sort])

  const selectedLabels = [
    filters.collection ? COLLECTIONS.find((item) => item.id === filters.collection)?.label : null,
    filters.price ? priceRange?.label : null,
    filters.brand,
    filters.inStock ? "Còn hàng" : null,
  ].filter(Boolean)

  function toggleFilters() {
    Keyboard.dismiss()
    setFilterOpen((open) => !open)
  }

  return (
    <View style={styles.screen}>
      <PeakHeader onFilter={toggleFilters} filterCount={selectedLabels.length} filterOpen={filterOpen} />
      <View style={styles.stage}>
        <FlatList
          style={styles.screen}
          importantForAccessibility={filterOpen ? "no-hide-descendants" : "auto"}
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={palette.accent} />}
          ListHeaderComponent={
            <View style={styles.header}>
              <OfflineBanner />
              <View style={styles.sorts}>
                {SORTS.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sort === item.id }}
                    onPress={() => setSort(item.id)}
                    style={[styles.sort, sort === item.id && styles.sortOn]}
                  >
                    <Text style={[styles.sortText, sort === item.id && styles.selected]}>{item.label}</Text>
                  </Pressable>
                ))}
              </View>
              {selectedLabels.length ? <Text style={styles.selected}>{selectedLabels.join(" · ")}</Text> : null}
              {ready ? <Text accessibilityLiveRegion="polite" style={styles.meta}>{filtered.length} sản phẩm</Text> : null}
            </View>
          }
          ListEmptyComponent={<Text style={styles.meta}>{ready ? error || "Không có sản phẩm khớp bộ lọc." : "Đang tải sản phẩm…"}</Text>}
          renderItem={({ item }) => (
            <ProductCard
              id={item.id}
              name={item.name}
              brand={item.brand}
              price={item.price}
              thumbnail={item.thumbnail}
              stock={item.stock}
              variantId={sellableVariantId(item)}
              requiresVariant={item.variants.length > 1}
              width={cardWidth}
              rating={item.rating}
              reviewCount={item.reviewCount}
            />
          )}
        />
        {filterOpen ? (
          <FilterPanel
            filters={filters}
            brands={brands}
            onClose={() => setFilterOpen(false)}
            onApply={(next) => {
              setFilters(next)
              setFilterOpen(false)
            }}
          />
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  stage: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  row: { gap: 12 },
  header: { gap: 8 },
  sorts: { flexDirection: "row", backgroundColor: palette.card, borderRadius: 8 },
  sort: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    padding: 6,
    borderBottomWidth: 2,
    borderColor: "transparent",
  },
  sortOn: { borderColor: palette.accent },
  sortText: { color: palette.muted, textAlign: "center", fontSize: 13, fontWeight: "700" },
  selected: { color: palette.accentPressed, fontSize: 13, fontWeight: "700" },
  meta: { color: palette.muted, fontSize: 13 },
})

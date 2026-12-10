import { useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import Animated, { ReduceMotion, SlideInRight } from "react-native-reanimated"

import { palette } from "@/constants/palette"

export const COLLECTIONS = [
  { id: "", label: "Tất cả sản phẩm" },
  { id: "trekking", label: "Trekking khắc nghiệt" },
  { id: "hiking", label: "Hiking cơ động" },
  { id: "camping", label: "Camping & dã ngoại" },
]

export const PRICE_RANGES = [
  { id: "", label: "Tất cả mức giá", min: 0, max: Infinity },
  { id: "under-500k", label: "Dưới 500.000 đ", min: 0, max: 500000 },
  { id: "500k-1m", label: "500.000 đ – 1.000.000 đ", min: 500000, max: 1000000 },
  { id: "1m-2m", label: "1.000.000 đ – 2.000.000 đ", min: 1000000, max: 2000000 },
  { id: "above-2m", label: "Trên 2.000.000 đ", min: 2000000, max: Infinity },
]

export type CatalogFilters = {
  collection: string
  brand: string
  price: string
  inStock: boolean
}

export const EMPTY_FILTERS: CatalogFilters = { collection: "", brand: "", price: "", inStock: false }

export function FilterPanel({ filters, brands, onApply, onClose }: {
  filters: CatalogFilters
  brands: string[]
  onApply: (filters: CatalogFilters) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(filters)

  return (
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no" onPress={onClose} />
      <Animated.View entering={SlideInRight.duration(180).reduceMotion(ReduceMotion.System)} style={styles.panel} accessibilityViewIsModal>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.heading}>Bộ lọc sản phẩm</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Đóng bộ lọc" onPress={onClose} style={styles.close}>
            <Text style={styles.heading}>×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <FilterOptions label="Bộ sưu tập" options={COLLECTIONS} selected={draft.collection} onSelect={(collection) => setDraft({ ...draft, collection })} />
          <FilterOptions label="Khoảng giá" options={PRICE_RANGES} selected={draft.price} onSelect={(price) => setDraft({ ...draft, price })} />
          {brands.length > 0 ? (
            <FilterOptions
              label="Thương hiệu"
              options={[{ id: "", label: "Tất cả thương hiệu" }, ...brands.map((brand) => ({ id: brand, label: brand }))]}
              selected={draft.brand}
              onSelect={(brand) => setDraft({ ...draft, brand })}
            />
          ) : null}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: draft.inStock }}
            onPress={() => setDraft({ ...draft, inStock: !draft.inStock })}
            style={styles.check}
          >
            <Text style={[styles.box, draft.inStock && styles.boxOn]}>{draft.inStock ? "✓" : ""}</Text>
            <Text style={styles.label}>Chỉ hiển thị còn hàng</Text>
          </Pressable>
        </ScrollView>
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" onPress={() => setDraft(EMPTY_FILTERS)} style={styles.clear}>
            <Text style={styles.label}>Xóa tất cả</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => onApply(draft)} style={styles.apply}>
            <Text style={styles.applyLabel}>Áp dụng</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  )
}

function FilterOptions({ label, options, selected, onSelect }: {
  label: string
  options: { id: string; label: string }[]
  selected: string
  onSelect: (id: string) => void
}) {
  return (
    <View style={styles.options}>
      <Text accessibilityRole="header" style={styles.heading}>{label}</Text>
      {options.map((option) => (
        <Pressable
          key={option.id}
          accessibilityRole="radio"
          accessibilityState={{ checked: option.id === selected }}
          onPress={() => onSelect(option.id)}
          style={[styles.option, option.id === selected && styles.selected]}
        >
          <Text style={styles.label}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute", top: 0, bottom: 0, left: 0, right: 0,
    alignItems: "flex-end", backgroundColor: "rgba(17, 24, 39, 0.42)",
  },
  panel: { width: "82%", maxWidth: 400, flex: 1, backgroundColor: palette.card },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingLeft: 16, paddingRight: 4, borderBottomWidth: 1, borderColor: palette.line,
  },
  heading: { color: palette.text, fontSize: 15, fontWeight: "800" },
  close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  body: { padding: 16, gap: 16 },
  options: { gap: 4 },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: 10, borderRadius: 8 },
  selected: { backgroundColor: palette.soft },
  label: { color: palette.text, fontSize: 14, fontWeight: "600", flexShrink: 1 },
  check: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  box: {
    width: 22, height: 22, borderWidth: 1, borderColor: palette.line,
    borderRadius: 4, textAlign: "center", color: palette.white,
  },
  boxOn: { backgroundColor: palette.accentPressed, borderColor: palette.accentPressed },
  footer: {
    flexDirection: "row", padding: 12, gap: 8, backgroundColor: palette.background,
    borderTopWidth: 1, borderColor: palette.line,
  },
  clear: {
    flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center",
    borderRadius: 8, backgroundColor: palette.card,
  },
  apply: {
    flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center",
    borderRadius: 8, backgroundColor: palette.accentPressed,
  },
  applyLabel: { color: palette.white, fontWeight: "800" },
})

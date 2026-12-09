import { Image } from "expo-image"
import { useState } from "react"
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { useTabClearance } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"
import { useCart } from "@/lib/cart-context"
import { buildFinderGroups, filterFinderProducts, quoteFinderBundle } from "@/lib/finder"
import { finderVariantId, sellableVariantId } from "@/lib/map-product"
import { formatVnd } from "@/lib/money"
import { useNetwork } from "@/lib/network-context"
import type { CatalogProduct, FinderAnswers } from "@/lib/types"

export function FinderResults({
  products,
  answers,
  onEdit,
}: {
  products: CatalogProduct[]
  answers: FinderAnswers
  onEdit: () => void
}) {
  const [tab, setTab] = useState<"products" | "bundle">("products")
  const matched = filterFinderProducts(products, answers)
  const groups = buildFinderGroups(matched)
  const bottom = useTabClearance()

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <Text style={styles.title}>Kết quả lọc</Text>
        <Text style={styles.copy}>{matched.length} sản phẩm khớp thông số. Combo cố định không nằm trong kết quả này.</Text>
        <Pressable accessibilityRole="button" onPress={onEdit}>
          <Text style={styles.link}>Sửa câu trả lời</Text>
        </Pressable>
        <View style={styles.tabs}>
          <TabButton label="Sản phẩm lẻ" selected={tab === "products"} onPress={() => setTab("products")} />
          <TabButton label="Bộ trang bị" selected={tab === "bundle"} onPress={() => setTab("bundle")} />
        </View>
      </View>
      {tab === "products" ? (
        <FlatList
          style={styles.listFill}
          data={matched}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottom }]}
          ListEmptyComponent={<Text style={styles.copy}>Chưa có sản phẩm thỏa các điều kiện đã chọn.</Text>}
          renderItem={({ item }) => <ProductRow product={item} />}
        />
      ) : (
        <BundlePane groups={groups} bottom={bottom} />
      )}
    </View>
  )
}

function TabButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.tab, selected ? styles.tabOn : null]}
    >
      <Text style={[styles.tabText, selected ? styles.tabTextOn : null]}>{label}</Text>
    </Pressable>
  )
}

function ProductRow({ product }: { product: CatalogProduct }) {
  const cart = useCart()
  const { offline } = useNetwork()
  const [note, setNote] = useState<string | null>(null)
  const variantId = sellableVariantId(product)
  const canAdd = Boolean(variantId) && product.stock > 0 && !cart.busy && !offline

  return (
    <View style={styles.row}>
      {product.thumbnail ? (
        <Image source={{ uri: product.thumbnail }} style={styles.thumb} contentFit="cover" recyclingKey={product.id} />
      ) : (
        <View style={styles.thumb} />
      )}
      <View style={styles.rowBody}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.meta}>{product.categoryName}</Text>
        <Text style={styles.price}>{formatVnd(product.price)}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={!canAdd}
          onPress={() => {
            if (!variantId) return
            void cart.addVariant(variantId).then((result) => setNote(result.ok ? "Đã thêm vào giỏ" : result.message))
          }}
          style={[styles.add, !canAdd ? styles.addOff : null]}
        >
          <Text style={[styles.addText, !canAdd ? styles.addTextOff : null]}>
            {product.stock > 0 ? "Thêm món này" : "Hết hàng"}
          </Text>
        </Pressable>
        {note ? <Text style={styles.meta}>{note}</Text> : null}
      </View>
    </View>
  )
}

function BundlePane({
  groups,
  bottom,
}: {
  groups: ReturnType<typeof buildFinderGroups>
  bottom: number
}) {
  const cart = useCart()
  const { offline } = useNetwork()
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [note, setNote] = useState<string | null>(null)

  if (groups.length === 0) {
    return (
      <ScrollView style={styles.listFill} contentContainerStyle={[styles.list, { paddingBottom: bottom }]}>
        <Text style={styles.copy}>
          Bộ giảm 10% chỉ ghép khi kết quả có từ 3 nhóm trang bị. Dưới 3 nhóm, phần bộ để trống. Bạn vẫn thêm được từng món ở tab sản phẩm lẻ.
        </Text>
      </ScrollView>
    )
  }

  const selected = groups.flatMap((group) => {
    const stored = picks[group.group]
    const picked = stored && group.options.some((option) => option.id === stored) ? stored : group.defaultProductId
    const product = group.options.find((option) => option.id === picked) || group.options[0]
    return product ? [product] : []
  })
  const quote = quoteFinderBundle(selected.map((product) => product.price))

  return (
    <ScrollView style={styles.listFill} contentContainerStyle={[styles.list, { paddingBottom: bottom }]}>
      {groups.map((group) => {
        const stored = picks[group.group]
        const picked =
          stored && group.options.some((option) => option.id === stored) ? stored : group.defaultProductId
        return (
          <View key={group.group} style={styles.group}>
            <Text style={styles.groupTitle}>{group.groupName}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.altRow}>
              {group.options.map((option) => {
                const selectedOption = option.id === picked
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedOption }}
                    onPress={() => setPicks((prev) => ({ ...prev, [group.group]: option.id }))}
                    style={[styles.alt, selectedOption ? styles.altOn : null]}
                  >
                    <Text style={styles.altName} numberOfLines={2}>
                      {option.name}
                    </Text>
                    <Text style={styles.meta}>{formatVnd(option.price)}</Text>
                    <Text style={styles.meta}>{option.stock > 0 ? "Còn hàng" : "Hết hàng"}</Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>
        )
      })}
      <Text style={styles.price}>Tạm tính {formatVnd(quote.subtotal)}</Text>
      <Text style={styles.save}>Giảm {quote.rate}% khi thêm cả bộ: -{formatVnd(quote.discount)}</Text>
      <Text style={styles.price}>Còn {formatVnd(quote.total)}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={cart.busy || offline}
        onPress={() => {
          const items = selected.flatMap((product) => {
            const variantId = finderVariantId(product)
            return variantId ? [{ variant_id: variantId, quantity: 1 }] : []
          })
          if (items.length !== selected.length) {
            setNote("Mỗi món trong bộ cần một phân loại còn hàng đúng giá đang hiện.")
            return
          }
          void cart.addFinder(items).then((result) => {
            setNote(result.ok ? "Đã thêm bộ vào giỏ" : result.message)
          })
        }}
        style={[styles.add, cart.busy || offline ? styles.addOff : null]}
      >
        <Text style={styles.addText}>Thêm cả bộ vào giỏ</Text>
      </Pressable>
      {note ? <Text style={styles.meta}>{note}</Text> : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  top: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  title: {
    color: palette.text,
    fontSize: 28,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  link: {
    color: palette.accent,
    fontSize: 14,
    fontWeight: "800",
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: {
    backgroundColor: palette.ink,
    borderColor: palette.ink,
  },
  tabText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  tabTextOn: {
    color: palette.white,
  },
  list: {
    padding: 16,
    gap: 12,
  },
  listFill: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 10,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.background,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  name: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  meta: {
    color: palette.muted,
    fontSize: 12,
  },
  price: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  add: {
    minHeight: 36,
    borderRadius: 10,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  addOff: {
    backgroundColor: palette.line,
  },
  addText: {
    color: palette.white,
    fontSize: 13,
    fontWeight: "800",
  },
  addTextOff: {
    color: palette.muted,
  },
  group: {
    gap: 8,
  },
  groupTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  altRow: {
    gap: 8,
  },
  alt: {
    width: 160,
    minHeight: 96,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    padding: 10,
    gap: 4,
  },
  altOn: {
    borderColor: palette.accent,
    backgroundColor: palette.soft,
  },
  altName: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  save: {
    color: palette.success,
    fontSize: 14,
    fontWeight: "700",
  },
})

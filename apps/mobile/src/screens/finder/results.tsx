import { Image } from "expo-image"
import { router } from "expo-router"
import { useMemo, useState } from "react"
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
  const [picks, setPicks] = useState<Record<string, string>>({})
  const matched = useMemo(() => filterFinderProducts(products, answers), [products, answers])
  const groups = useMemo(() => buildFinderGroups(matched), [matched])
  const bottom = useTabClearance()

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.tabs}>
          <TabButton label="Sản phẩm lẻ" selected={tab === "products"} onPress={() => setTab("products")} />
          <TabButton label="Bộ trang bị" selected={tab === "bundle"} onPress={() => setTab("bundle")} />
        </View>
        <Text style={styles.copy}>{matched.length} sản phẩm khớp thông số</Text>
        <Pressable accessibilityRole="button" onPress={onEdit} style={styles.linkButton}>
          <Text style={styles.link}>Sửa câu trả lời</Text>
        </Pressable>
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
        <BundlePane groups={groups} bottom={bottom} picks={picks} onPick={(group, id) => setPicks((current) => ({ ...current, [group]: id }))} />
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
  const requiresVariant = product.variants.length > 1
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
            if (requiresVariant) {
              router.push({ pathname: "/product/[id]", params: { id: product.id } })
              return
            }
            if (!variantId) return
            void cart.addVariant(variantId).then((result) => setNote(result.ok ? "Đã thêm vào giỏ" : result.message))
          }}
          style={[styles.add, !canAdd ? styles.addOff : null]}
        >
          <Text style={[styles.addText, !canAdd ? styles.addTextOff : null]}>
            {product.stock <= 0 ? "Hết hàng" : requiresVariant ? "Chọn phân loại" : "Thêm vào giỏ"}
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
  picks,
  onPick,
}: {
  groups: ReturnType<typeof buildFinderGroups>
  bottom: number
  picks: Record<string, string>
  onPick: (group: string, id: string) => void
}) {
  const cart = useCart()
  const { offline } = useNetwork()
  const [openGroup, setOpenGroup] = useState<string | null>(null)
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

  const selections = groups.map((group) => ({
    group,
    product: group.options.find((option) => option.id === picks[group.group]) ??
      group.options.find((option) => option.id === group.defaultProductId) ?? group.options[0],
  }))
  const selected = selections.map(({ product }) => product)
  const quote = quoteFinderBundle(selected.map((product) => product.price))

  return (
    <ScrollView style={styles.listFill} contentContainerStyle={[styles.list, { paddingBottom: bottom }]}>
      <Text style={styles.groupTitle}>Bộ trang bị Gear-Finder</Text>
      <Text style={styles.copy}>Mỗi nhóm một món. Đổi món trong cùng nhóm nếu muốn.</Text>
      {selections.map(({ group, product }) => (
        <View key={group.group} style={styles.group}>
          <View style={styles.row}>
            {product.thumbnail ? <Image source={{ uri: product.thumbnail }} style={styles.thumb} contentFit="cover" recyclingKey={product.id} /> : <View style={styles.thumb} />}
            <View style={styles.rowBody}>
              <Text style={styles.meta}>{group.groupName} · {product.stock > 0 ? "Còn hàng" : "Hết hàng"}</Text>
              <Text style={styles.name}>{product.name}</Text>
              <Text style={styles.price}>{formatVnd(product.price)}</Text>
              {group.options.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: openGroup === group.group }}
                  onPress={() => setOpenGroup(openGroup === group.group ? null : group.group)}
                  style={styles.linkButton}
                >
                  <Text style={styles.link}>{openGroup === group.group ? "Đóng danh sách" : "Đổi món"}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          {openGroup === group.group ? group.options.map((option) => (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: option.id === product.id, disabled: !finderVariantId(option) }}
              disabled={!finderVariantId(option)}
              onPress={() => {
                onPick(group.group, option.id)
                setOpenGroup(null)
                setNote(null)
              }}
              style={[styles.row, styles.alternative, option.id === product.id && styles.altOn]}
            >
              {option.thumbnail ? <Image source={{ uri: option.thumbnail }} style={styles.miniThumb} contentFit="cover" recyclingKey={option.id} /> : <View style={styles.miniThumb} />}
              <View style={styles.rowBody}>
                <Text style={styles.name}>{option.name}</Text>
                <Text style={styles.meta}>{formatVnd(option.price)} · {option.stock > 0 ? "Còn hàng" : "Hết hàng"}</Text>
              </View>
            </Pressable>
          )) : null}
        </View>
      ))}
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
  copy: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  linkButton: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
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
    backgroundColor: palette.soft,
    borderColor: palette.accent,
  },
  tabText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  tabTextOn: {
    color: palette.accentPressed,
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
    color: palette.accentPressed,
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
  alternative: { marginLeft: 12, alignItems: "center" },
  miniThumb: { width: 42, height: 42, borderRadius: 6, backgroundColor: palette.background },
  altOn: {
    borderColor: palette.accent,
    backgroundColor: palette.soft,
  },

  save: {
    color: palette.success,
    fontSize: 14,
    fontWeight: "700",
  },
})

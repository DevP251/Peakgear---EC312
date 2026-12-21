import { Image } from "expo-image"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"

import { RatingStars } from "@/components/rating-stars"
import { SymbolIcon } from "@/components/symbol-icon"
import { palette } from "@/constants/palette"
import { useCart } from "@/lib/cart-context"
import { formatVnd } from "@/lib/money"
import { useNetwork } from "@/lib/network-context"

export function ProductCard({ id, name, brand, price, thumbnail, stock, variantId, requiresVariant, width, rating, reviewCount }: {
  id: string
  name: string
  brand: string
  price: number
  thumbnail: string
  stock: number
  variantId: string | null
  requiresVariant: boolean
  width: number
  rating?: number
  reviewCount?: number
}) {
  const { addVariant, busy } = useCart()
  const { offline } = useNetwork()
  const [note, setNote] = useState<string | null>(null)
  const canAdd = stock > 0 && !busy && !offline && (requiresVariant || Boolean(variantId))
  const openProduct = () => router.push({ pathname: "/product/[id]", params: { id } })

  return (
    <View style={[styles.card, { width }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={openProduct}>
        <View style={styles.frame}>
          {thumbnail ? <Image source={{ uri: thumbnail }} style={styles.image} contentFit="contain" recyclingKey={id} /> : null}
        </View>
        <View style={styles.body}>
          <Text style={styles.meta} numberOfLines={1}>{brand}</Text>
          <Text style={styles.name} numberOfLines={2}>{name}</Text>
          <RatingStars rating={rating} count={reviewCount} />
          <Text style={styles.price}>{formatVnd(price)}</Text>
          <Text style={styles.meta}>{stock > 0 ? "Còn hàng" : "Hết hàng"}</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={requiresVariant ? `Chọn phân loại ${name}` : `Thêm ${name} vào giỏ`}
        accessibilityState={{ disabled: !canAdd }}
        disabled={!canAdd}
        onPress={() => {
          if (requiresVariant) openProduct()
          else if (variantId) void addVariant(variantId).then((result) => setNote(result.ok ? "Đã thêm vào giỏ" : result.message))
        }}
        style={[styles.button, { top: width - 54 }, !canAdd && styles.disabled]}
      >
        <SymbolIcon name="plus" color={canAdd ? palette.white : palette.muted} size={22} />
      </Pressable>
      {note ? <Text accessibilityLiveRegion="polite" style={styles.note}>{note}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card, borderRadius: 12, borderWidth: 1, borderColor: palette.line, overflow: "hidden",
  },
  frame: { width: "100%", aspectRatio: 1, backgroundColor: palette.card },
  image: { flex: 1 },
  body: { padding: 10, gap: 4 },
  meta: { color: palette.muted, fontSize: 12, fontWeight: "600" },
  name: { color: palette.text, fontSize: 14, lineHeight: 18, fontWeight: "700", minHeight: 36 },
  price: { color: palette.accentPressed, fontSize: 15, fontWeight: "800", fontVariant: ["tabular-nums"] },
  button: {
    position: "absolute", right: 8, width: 44, height: 44, borderRadius: 22,
    backgroundColor: palette.accentPressed, alignItems: "center", justifyContent: "center",
  },
  disabled: { backgroundColor: palette.line },
  note: { color: palette.muted, fontSize: 12, paddingHorizontal: 10, paddingBottom: 8 },
})

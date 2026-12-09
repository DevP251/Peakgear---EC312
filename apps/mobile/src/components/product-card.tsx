import { Image } from "expo-image"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"

import { palette } from "@/constants/palette"
import { useCart } from "@/lib/cart-context"
import { formatVnd } from "@/lib/money"
import { useNetwork } from "@/lib/network-context"

export function ProductCard({
  id,
  name,
  brand,
  price,
  thumbnail,
  stock,
  variantId,
  width,
}: {
  id: string
  name: string
  brand: string
  price: number
  thumbnail: string
  stock: number
  variantId: string | null
  width: number
}) {
  const cart = useCart()
  const { offline } = useNetwork()
  const [note, setNote] = useState<string | null>(null)
  const canAdd = Boolean(variantId) && stock > 0 && !cart.busy && !offline

  return (
    <View style={[styles.card, { width }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        onPress={() => router.push({ pathname: "/product/[id]", params: { id } })}
      >
        {thumbnail ? (
          <Image source={{ uri: thumbnail }} style={styles.image} contentFit="cover" recyclingKey={id} />
        ) : (
          <View style={styles.image} />
        )}
        <Text style={styles.brand} numberOfLines={1}>
          {brand}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        <Text style={styles.price}>{formatVnd(price)}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Thêm ${name} vào giỏ`}
        disabled={!canAdd}
        onPress={() => {
          if (!variantId) return
          void cart.addVariant(variantId).then((result) => {
            setNote(result.ok ? "Đã thêm vào giỏ" : result.message)
          })
        }}
        style={[styles.button, !canAdd ? styles.buttonOff : null]}
      >
        <Text style={[styles.buttonText, !canAdd ? styles.buttonTextOff : null]}>
          {stock > 0 ? "Thêm vào giỏ" : "Hết hàng"}
        </Text>
      </Pressable>
      {note ? (
        <Text style={styles.note} numberOfLines={2}>
          {note}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 10,
    gap: 8,
  },
  image: {
    width: "100%",
    height: 132,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.background,
  },
  brand: {
    color: palette.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  name: {
    color: palette.text,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
    minHeight: 36,
  },
  price: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  button: {
    minHeight: 36,
    borderRadius: 10,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonOff: {
    backgroundColor: palette.line,
  },
  buttonText: {
    color: palette.white,
    fontSize: 13,
    fontWeight: "700",
  },
  buttonTextOff: {
    color: palette.muted,
  },
  note: {
    color: palette.muted,
    fontSize: 12,
  },
})

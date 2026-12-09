import { Image } from "expo-image"
import { useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { StackHeader } from "@/components/stack-header"
import { palette } from "@/constants/palette"
import { useCart } from "@/lib/cart-context"
import { useCatalog } from "@/lib/catalog-context"
import { formatVnd } from "@/lib/money"
import { useNetwork } from "@/lib/network-context"

function plainCopy(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&#10;|&#13;/g, "\n")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function ProductScreen() {
  const params = useLocalSearchParams<{ id?: string }>()
  const productId = typeof params.id === "string" ? params.id : ""
  const catalog = useCatalog()
  const cart = useCart()
  const { offline } = useNetwork()
  const product = catalog.products.find((item) => item.id === productId || item.handle === productId)
  const [chosenId, setChosenId] = useState<string | undefined>(undefined)
  const [note, setNote] = useState<string | null>(null)
  const selected =
    product?.variants.find((variant) => variant.id === chosenId) ||
    product?.variants.find((variant) => variant.stock > 0) ||
    product?.variants[0]
  const canAdd = Boolean(selected && selected.stock > 0 && !cart.busy && !offline)

  return (
    <View style={styles.screen}>
      <StackHeader title="Sản phẩm" />
      {!product ? (
        <View style={styles.empty}>
          {catalog.ready ? (
            <Text style={styles.copy}>Không tìm thấy sản phẩm này trong danh mục.</Text>
          ) : (
            <ActivityIndicator color={palette.accent} />
          )}
        </View>
      ) : (
        <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
          <OfflineBanner />
          {product.thumbnail ? (
            <Image source={{ uri: product.thumbnail }} style={styles.image} contentFit="cover" />
          ) : (
            <View style={styles.image} />
          )}
          <Text style={styles.brand}>{product.brand}</Text>
          <Text style={styles.title}>{product.name}</Text>
          <Text style={styles.price}>{formatVnd(selected?.price ?? product.price)}</Text>
          <Text style={styles.copy}>{product.stock > 0 ? `Còn ${product.stock} sản phẩm` : "Hết hàng"}</Text>
          {product.description ? <Text style={styles.copy}>{plainCopy(product.description)}</Text> : null}
          {product.variants.length > 1 ? (
            <View style={styles.variants}>
              {product.variants.map((variant) => {
                const on = variant.id === selected?.id
                return (
                  <Pressable
                    key={variant.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setChosenId(variant.id)}
                    style={[styles.variant, on ? styles.variantOn : null]}
                  >
                    <Text style={styles.variantText}>
                      {variant.title} · {formatVnd(variant.price)}
                    </Text>
                    <Text style={styles.meta}>{variant.stock > 0 ? "Còn hàng" : "Hết hàng"}</Text>
                  </Pressable>
                )
              })}
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={!canAdd}
            onPress={() => {
              if (!selected) return
              void cart.addVariant(selected.id).then((result) => {
                setNote(result.ok ? "Đã thêm vào giỏ" : result.message)
              })
            }}
            style={[styles.button, !canAdd ? styles.buttonOff : null]}
          >
            <Text style={[styles.buttonText, !canAdd ? styles.buttonTextOff : null]}>
              {selected && selected.stock > 0 ? "Thêm vào giỏ" : "Hết hàng"}
            </Text>
          </Pressable>
          {note ? <Text style={styles.copy}>{note}</Text> : null}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 10,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  image: {
    width: "100%",
    height: 280,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: palette.card,
  },
  brand: {
    color: palette.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  title: {
    color: palette.text,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "800",
  },
  price: {
    color: palette.text,
    fontSize: 20,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  variants: {
    gap: 8,
  },
  variant: {
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    borderRadius: 12,
    borderCurve: "continuous",
    padding: 12,
    gap: 2,
  },
  variantOn: {
    borderColor: palette.accent,
    backgroundColor: palette.soft,
  },
  variantText: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
  meta: {
    color: palette.muted,
    fontSize: 12,
  },
  button: {
    minHeight: 48,
    borderRadius: 12,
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
    fontSize: 15,
    fontWeight: "800",
  },
  buttonTextOff: {
    color: palette.muted,
  },
})

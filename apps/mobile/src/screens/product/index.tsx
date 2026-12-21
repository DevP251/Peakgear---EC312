import { Image } from "expo-image"
import { useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { ProductReviews } from "@/components/product-reviews"
import { PurchaseBar } from "@/components/purchase-bar"
import { RatingStars } from "@/components/rating-stars"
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
    .trim()
}

export function ProductScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const { products, ready } = useCatalog()
  const product = products.find((item) => item.id === id || item.handle === id)
  const { addVariant, busy } = useCart()
  const { offline } = useNetwork()
  const { width } = useWindowDimensions()
  const [chosenId, setChosenId] = useState<string>()
  const [note, setNote] = useState<string | null>(null)
  const [photo, setPhoto] = useState(0)

  if (!product) {
    return (
      <View style={styles.screen}>
        <StackHeader title="Sản phẩm" />
        <View style={styles.empty}>
          {ready ? <Text style={styles.copy}>Không tìm thấy sản phẩm này trong danh mục.</Text> : <ActivityIndicator color={palette.accent} />}
        </View>
      </View>
    )
  }

  const hasOptions = product.variants.length > 1
  const selected = hasOptions ? product.variants.find((variant) => variant.id === chosenId) : product.variants[0]
  const images = [...new Set([product.thumbnail, ...(product.images ?? [])].filter(Boolean))]
  const spec = product.specFilters
  const specs = [
    spec?.capacity_l != null ? `Dung tích: ${spec.capacity_l} L` : null,
    spec?.weight_max_g != null ? `Trọng lượng tối đa: ${spec.weight_max_g} g` : null,
    spec?.tent_capacity_people != null ? `Sức chứa: ${spec.tent_capacity_people} người` : null,
    spec?.sleep_comfort_c != null ? `Nhiệt độ thoải mái: ${spec.sleep_comfort_c} °C` : null,
    spec?.ip_rating ? `Chuẩn chống nước: ${spec.ip_rating}` : null,
  ].filter((value): value is string => value !== null)

  return (
    <View style={styles.screen}>
      <StackHeader title="Sản phẩm" overImage />
      <ScrollView style={styles.fill}>
        {images.length ? (
          <View style={styles.gallery}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => setPhoto(Math.round(event.nativeEvent.contentOffset.x / width))}
            >
              {images.map((uri, index) => (
                <Image key={uri} source={{ uri }} style={[styles.photo, { width }]} contentFit="contain" accessibilityLabel={`Ảnh ${index + 1} của ${product.name}`} />
              ))}
            </ScrollView>
            {images.length > 1 ? <Text style={styles.counter}>{Math.min(photo + 1, images.length)}/{images.length}</Text> : null}
          </View>
        ) : <View style={styles.gallery} />}
        <View style={styles.content}>
          <OfflineBanner />
          <Text style={styles.price}>{formatVnd(selected?.price ?? product.price)}</Text>
          <Text accessibilityRole="header" style={styles.title}>{product.name}</Text>
          <RatingStars rating={product.rating} count={product.reviewCount} />
          <Text style={styles.copy}>{product.brand} · {product.stock > 0 ? "Còn hàng" : "Hết hàng"}</Text>
          {hasOptions ? (
            <>
              <Text accessibilityRole="header" style={styles.section}>Phân loại</Text>
              <View style={styles.variants}>
                {product.variants.map((variant) => (
                  <Pressable
                    key={variant.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: variant.id === selected?.id, disabled: variant.stock <= 0 }}
                    disabled={variant.stock <= 0}
                    onPress={() => {
                      setChosenId(variant.id)
                      setNote(null)
                    }}
                    style={[styles.variant, variant.id === selected?.id && styles.variantOn]}
                  >
                    <Text style={variant.stock > 0 ? styles.variantText : styles.copy}>
                      {variant.title}{variant.stock <= 0 ? " · Hết hàng" : ""}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          {product.description ? (
            <>
              <Text accessibilityRole="header" style={styles.section}>Mô tả sản phẩm</Text>
              <Text style={styles.copy}>{plainCopy(product.description)}</Text>
            </>
          ) : null}
          {specs.length ? (
            <>
              <Text accessibilityRole="header" style={styles.section}>Thông số kỹ thuật</Text>
              {specs.map((value) => <Text key={value} style={styles.copy}>{value}</Text>)}
            </>
          ) : null}
          <ProductReviews productId={product.medusaId || product.id} returnTo={`/product/${product.id}`} />
        </View>
      </ScrollView>
      <PurchaseBar
        label={product.stock <= 0 ? "Hết hàng" : hasOptions && !selected ? "Chọn phân loại" : "Thêm vào giỏ"}
        disabled={!selected || selected.stock <= 0 || busy || offline}
        note={note}
        onPress={() => {
          if (!selected) return
          void addVariant(selected.id).then((result) => setNote(result.ok ? "Đã thêm vào giỏ" : result.message))
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  fill: { flex: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  gallery: { height: 280, backgroundColor: palette.card },
  photo: { height: 280 },
  counter: {
    position: "absolute", bottom: 20, right: 16, overflow: "hidden",
    backgroundColor: palette.ink, color: palette.white, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12,
  },
  content: {
    marginTop: -10, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: palette.card, padding: 16, gap: 8,
  },
  price: { color: palette.accentPressed, fontSize: 25, fontWeight: "800", fontVariant: ["tabular-nums"] },
  title: { color: palette.text, fontSize: 22, fontWeight: "800" },
  copy: { color: palette.muted, fontSize: 14, lineHeight: 21 },
  section: { color: palette.text, fontSize: 16, fontWeight: "800", marginTop: 8 },
  variants: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  variant: {
    minHeight: 44, justifyContent: "center", borderRadius: 8, borderWidth: 1,
    borderColor: palette.line, paddingHorizontal: 12, paddingVertical: 6,
  },
  variantOn: { borderColor: palette.accent, backgroundColor: palette.soft },
  variantText: { color: palette.text, fontWeight: "700" },
})

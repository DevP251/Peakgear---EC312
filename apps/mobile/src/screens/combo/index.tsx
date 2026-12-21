import { Image } from "expo-image"
import { useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native"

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

const ACTIVITY_LABEL: Record<string, string> = {
  hiking: "Hiking",
  trekking: "Trekking",
  camping: "Cắm trại",
}

export function ComboScreen() {
  const params = useLocalSearchParams<{ handle?: string }>()
  const handle = typeof params.handle === "string" ? params.handle : ""
  const catalog = useCatalog()
  const cart = useCart()
  const { offline } = useNetwork()
  const combo = catalog.combos.find((item) => item.handle === handle)
  const [note, setNote] = useState<string | null>(null)
  const canAdd = Boolean(combo?.isAvailable && combo.variantId && !cart.busy && !offline)

  return (
    <View style={styles.screen}>
      <StackHeader title="Combo" overImage={Boolean(combo)} />
      {!combo ? (
        <View style={styles.empty}>
          {catalog.ready ? (
            <Text style={styles.copy}>Không tìm thấy combo này.</Text>
          ) : (
            <ActivityIndicator color={palette.accent} />
          )}
        </View>
      ) : (
        <>
          <ScrollView style={styles.fill}>
            {combo.image ? (
              <Image source={{ uri: combo.image }} style={styles.image} contentFit="cover" />
            ) : (
              <View style={styles.image} />
            )}
            <View style={styles.content}>
              <OfflineBanner />
              <Text style={styles.kicker}>Combo giá cố định · {ACTIVITY_LABEL[combo.activity] || combo.activity}</Text>
              <Text style={styles.price}>{formatVnd(combo.price)}</Text>
              <Text style={styles.title}>{combo.title}</Text>
              <RatingStars rating={combo.rating} count={combo.reviewCount} />
              {combo.subtitle ? <Text style={styles.copy}>{combo.subtitle}</Text> : null}
              {combo.discountPercentage > 0 ? (
                <Text style={styles.save}>
                  Tiết kiệm {combo.discountPercentage}% so với mua lẻ ({formatVnd(combo.originalPrice)})
                </Text>
              ) : null}
              <Text style={styles.copy}>{combo.description}</Text>
              <Text style={styles.section}>Thành phần</Text>
              {combo.components.map((component) => (
                <View key={`${component.productId}-${component.name}`} style={styles.component}>
                  {component.image ? (
                    <Image source={{ uri: component.image }} style={styles.thumb} contentFit="cover" />
                  ) : (
                    <View style={styles.thumb} />
                  )}
                  <View style={styles.componentBody}>
                    <Text style={styles.componentName}>{component.name}</Text>
                    <Text style={styles.copy}>
                      Số lượng {component.quantity} · {formatVnd(component.price)}
                    </Text>
                  </View>
                </View>
              ))}
              <ProductReviews productId={combo.id} returnTo={`/combo/${combo.handle}`} />
            </View>
          </ScrollView>
          <PurchaseBar
            label={combo.isAvailable ? "Thêm vào giỏ" : "Hết bộ để bán"}
            disabled={!canAdd}
            note={note}
            onPress={() => {
              void cart.addVariant(combo.variantId).then((result) => {
                setNote(result.ok ? "Đã thêm combo vào giỏ" : result.message)
              })
            }}
          />
        </>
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
    backgroundColor: palette.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    marginTop: -10,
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
    backgroundColor: palette.card,
  },
  kicker: {
    color: palette.accent,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  title: {
    color: palette.text,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "800",
  },
  price: {
    color: palette.accentPressed,
    fontSize: 22,
    fontWeight: "800",
  },
  save: {
    color: palette.success,
    fontSize: 14,
    fontWeight: "700",
  },
  copy: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 8,
  },
  component: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: palette.card,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 10,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderCurve: "continuous",
    backgroundColor: palette.background,
  },
  componentBody: {
    flex: 1,
    gap: 4,
    justifyContent: "center",
  },
  componentName: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
})

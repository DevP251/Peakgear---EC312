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
      <StackHeader title="Combo" />
      {!combo ? (
        <View style={styles.empty}>
          {catalog.ready ? (
            <Text style={styles.copy}>Không tìm thấy combo này.</Text>
          ) : (
            <ActivityIndicator color={palette.accent} />
          )}
        </View>
      ) : (
        <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
          <OfflineBanner />
          {combo.image ? (
            <Image source={{ uri: combo.image }} style={styles.image} contentFit="cover" />
          ) : (
            <View style={styles.image} />
          )}
          <Text style={styles.kicker}>{ACTIVITY_LABEL[combo.activity] || combo.activity}</Text>
          <Text style={styles.title}>{combo.title}</Text>
          {combo.subtitle ? <Text style={styles.copy}>{combo.subtitle}</Text> : null}
          <Text style={styles.price}>{formatVnd(combo.price)}</Text>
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
          <Pressable
            accessibilityRole="button"
            disabled={!canAdd}
            onPress={() => {
              void cart.addVariant(combo.variantId).then((result) => {
                setNote(result.ok ? "Đã thêm combo vào giỏ" : result.message)
              })
            }}
            style={[styles.button, !canAdd ? styles.buttonOff : null]}
          >
            <Text style={[styles.buttonText, !canAdd ? styles.buttonTextOff : null]}>
              {combo.isAvailable ? "Thêm combo vào giỏ" : "Hết bộ để bán"}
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
    height: 240,
    borderRadius: 18,
    borderCurve: "continuous",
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
    color: palette.text,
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
  button: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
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

import { Image } from "expo-image"
import { router } from "expo-router"
import { Pressable, StyleSheet, Text, View } from "react-native"

import { RatingStars } from "@/components/rating-stars"
import { palette } from "@/constants/palette"
import { formatVnd } from "@/lib/money"
import type { Combo } from "@/lib/types"

export function ComboCard({ combo, width }: { combo: Combo; width: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={combo.title}
      onPress={() => router.push({ pathname: "/combo/[handle]", params: { handle: combo.handle } })}
      style={[styles.card, { width }]}
    >
      {combo.image ? (
        <Image source={{ uri: combo.image }} style={styles.image} contentFit="cover" recyclingKey={combo.id} />
      ) : (
        <View style={styles.image} />
      )}
      <Text style={styles.kicker}>COMBO</Text>
      <Text style={styles.title} numberOfLines={2}>
        {combo.title}
      </Text>
      <RatingStars rating={combo.rating} count={combo.reviewCount} />
      <Text style={styles.price}>{formatVnd(combo.price)}</Text>
      {combo.discountPercentage > 0 ? (
        <Text style={styles.save}>Tiết kiệm {combo.discountPercentage}%</Text>
      ) : null}
      <Text style={styles.meta}>
        {combo.components.length} món · {combo.isAvailable ? "Còn bộ" : "Hết bộ"}
      </Text>
    </Pressable>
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
    gap: 6,
  },
  image: {
    width: "100%",
    height: 120,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.background,
  },
  kicker: {
    color: palette.accent,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  title: {
    color: palette.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    minHeight: 40,
  },
  price: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  save: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    color: palette.muted,
    fontSize: 12,
  },
})

import { StyleSheet, Text } from "react-native"

import { palette } from "@/constants/palette"

export function RatingStars({
  rating,
  count,
}: {
  rating?: number
  count?: number
}) {
  if (!rating) return null
  if (count !== undefined && count <= 0) return null
  const rounded = Math.round(rating)
  return (
    <Text style={styles.line}>
      <Text style={styles.stars}>
        {"★".repeat(rounded)}
        {"☆".repeat(Math.max(0, 5 - rounded))}
      </Text>
      {" "}
      {rating.toFixed(1)}
      {count ? ` · ${count} nhận xét` : ""}
    </Text>
  )
}

const styles = StyleSheet.create({
  line: { color: palette.muted, fontSize: 12, fontVariant: ["tabular-nums"] },
  stars: { color: palette.accent, fontWeight: "700" },
})

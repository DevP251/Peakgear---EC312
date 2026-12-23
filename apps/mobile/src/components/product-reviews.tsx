import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"

import { RatingStars } from "@/components/rating-stars"
import { palette } from "@/constants/palette"
import { isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import { getProductReviews, readCachedReviews, saveCachedReviews, type ProductReviewList } from "@/lib/reviews-api"

const PREVIEW_COUNT = 2

export function ProductReviews({ productId }: { productId: string }) {
  const { offline } = useNetwork()
  const [list, setList] = useState<ProductReviewList | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)

  useFocusEffect(useCallback(() => {
    let active = true
    setLoading(true)
    setError(null)
    setList(null)
    setExpanded(false)
    async function load() {
      try {
        const next = offline ? await readCachedReviews(productId) : await getProductReviews(productId)
        if (!offline && next) await saveCachedReviews(productId, next)
        if (active) setList(next)
      } catch (err) {
        if (isNetworkError(err)) markOffline()
        const cached = await readCachedReviews(productId)
        if (!active) return
        setList(cached)
        if (!cached) setError(err instanceof Error ? err.message : "Không tải được nhận xét.")
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [offline, productId]))

  const reviews = list?.reviews || []
  const visible = expanded ? reviews : reviews.slice(0, PREVIEW_COUNT)
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.section}>Nhận xét</Text>
      {loading ? <Text style={styles.copy}>Đang tải nhận xét…</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && !error ? (
        list && list.count > 0 ? <RatingStars rating={list.average} count={list.count} />
          : <Text style={styles.copy}>{offline && !list ? "Chưa có nhận xét đã tải." : "Chưa có nhận xét."}</Text>
      ) : null}
      {visible.map((review) => (
        <View key={review.id} style={styles.review}>
          <Text style={styles.name}>{review.customer_name}</Text>
          <RatingStars rating={review.rating} />
          {review.content ? <Text style={styles.copy}>{review.content}</Text> : null}
        </View>
      ))}
      {reviews.length > PREVIEW_COUNT ? (
        <Pressable accessibilityRole="button" onPress={() => setExpanded((current) => !current)}>
          <Text style={styles.link}>{expanded ? "Thu gọn nhận xét" : `Xem thêm ${reviews.length - PREVIEW_COUNT} nhận xét`}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: 8, marginTop: 8 },
  section: { color: palette.text, fontSize: 16, fontWeight: "800" },
  copy: { color: palette.muted, fontSize: 14, lineHeight: 21 },
  error: { color: palette.danger, fontSize: 14, fontWeight: "700" },
  link: { color: palette.accentPressed, fontWeight: "800" },
  review: { borderTopWidth: 1, borderColor: palette.line, paddingTop: 10, gap: 4 },
  name: { color: palette.text, fontWeight: "700" },
})

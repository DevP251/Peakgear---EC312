import { router } from "expo-router"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"

import { RatingStars } from "@/components/rating-stars"
import { palette } from "@/constants/palette"
import { useAuth } from "@/lib/auth-context"
import { useCatalog } from "@/lib/catalog-context"
import { isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import {
  createProductReview,
  getProductReviewEligibility,
  getProductReviews,
  readCachedReviews,
  saveCachedReviews,
  type ProductReviewList,
} from "@/lib/reviews-api"

export function ProductReviews({
  productId,
  returnTo,
}: {
  productId: string
  returnTo: string
}) {
  const { session } = useAuth()
  const { offline } = useNetwork()
  const { refresh } = useCatalog()
  const [list, setList] = useState<ProductReviewList | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [canReview, setCanReview] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        if (offline) {
          const cached = await readCachedReviews(productId)
          if (!cancelled) {
            setList(cached)
            setCanReview(false)
            setReason(cached ? null : "Mất mạng, chưa có nhận xét đã tải.")
          }
          return
        }
        const next = await getProductReviews(productId)
        await saveCachedReviews(productId, next)
        if (cancelled) return
        setList(next)
        if (session) {
          const eligibility = await getProductReviewEligibility(productId)
          if (cancelled) return
          setCanReview(eligibility.can_review)
          setReason(eligibility.reason)
        } else {
          setCanReview(false)
          setReason(null)
        }
      } catch (err) {
        if (isNetworkError(err)) markOffline()
        const cached = await readCachedReviews(productId)
        if (cancelled) return
        if (cached) {
          setList(cached)
          setCanReview(false)
          setReason("Mất mạng, đang xem nhận xét đã tải.")
        } else {
          setError(err instanceof Error ? err.message : "Không tải được nhận xét.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [offline, productId, session])

  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.section}>Nhận xét</Text>
      {loading ? <Text style={styles.copy}>Đang tải nhận xét…</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && !error ? (
        list && list.count > 0 ? (
          <RatingStars rating={list.average} count={list.count} />
        ) : (
          <Text style={styles.copy}>Chưa có nhận xét.</Text>
        )
      ) : null}

      {canReview && !offline ? (
        <View style={styles.form}>
          <Text style={styles.label}>Số sao</Text>
          <View style={styles.ratings}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: rating === value }}
                onPress={() => setRating(value)}
                style={[styles.starButton, rating === value && styles.starOn]}
              >
                <Text style={styles.starText}>{value}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Nhận xét thêm</Text>
          <TextInput
            value={content}
            onChangeText={setContent}
            maxLength={1000}
            multiline
            placeholder="Không bắt buộc, tối đa 1000 ký tự"
            placeholderTextColor={palette.muted}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            disabled={submitting}
            onPress={() => {
              setSubmitting(true)
              setError(null)
              void createProductReview(productId, {
                rating,
                content: content.trim() || undefined,
              })
                .then(async () => {
                  const next = await getProductReviews(productId)
                  await saveCachedReviews(productId, next)
                  setList(next)
                  setCanReview(false)
                  setReason("Bạn đã nhận xét sản phẩm này.")
                  setContent("")
                  await refresh()
                })
                .catch((err) => {
                  if (isNetworkError(err)) markOffline()
                  setError(err instanceof Error ? err.message : "Không gửi được nhận xét.")
                })
                .finally(() => setSubmitting(false))
            }}
            style={[styles.submit, submitting && styles.disabled]}
          >
            <Text style={styles.submitText}>{submitting ? "Đang gửi…" : "Gửi nhận xét"}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.copy}>
          {offline
            ? "Mất mạng thì chỉ xem nhận xét đã tải. Gửi nhận xét cần server."
            : session
              ? reason || "Chỉ nhận xét sau khi đơn đã giao."
              : "Đăng nhập và nhận hàng rồi mới viết nhận xét."}
        </Text>
      )}

      {!session && !offline ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate({ pathname: "/account", params: { returnTo } })}
        >
          <Text style={styles.link}>Đăng nhập</Text>
        </Pressable>
      ) : null}

      {(list?.reviews || []).map((review) => (
        <View key={review.id} style={styles.review}>
          <Text style={styles.name}>{review.customer_name}</Text>
          <RatingStars rating={review.rating} />
          {review.content ? <Text style={styles.copy}>{review.content}</Text> : null}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: 8, marginTop: 8 },
  section: { color: palette.text, fontSize: 16, fontWeight: "800" },
  copy: { color: palette.muted, fontSize: 14, lineHeight: 21 },
  error: { color: palette.danger, fontSize: 14, fontWeight: "700" },
  form: { gap: 8 },
  label: { color: palette.text, fontSize: 13, fontWeight: "700" },
  ratings: { flexDirection: "row", gap: 8 },
  starButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: "center",
    justifyContent: "center",
  },
  starOn: { borderColor: palette.accent, backgroundColor: palette.soft },
  starText: { color: palette.text, fontWeight: "800" },
  input: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 8,
    padding: 10,
    color: palette.text,
    textAlignVertical: "top",
  },
  submit: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: palette.accentPressed,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.5 },
  submitText: { color: palette.white, fontWeight: "800" },
  link: { color: palette.accentPressed, fontWeight: "800" },
  review: { borderTopWidth: 1, borderColor: palette.line, paddingTop: 10, gap: 4 },
  name: { color: palette.text, fontWeight: "700" },
})

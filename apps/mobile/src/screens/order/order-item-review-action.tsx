import { useFocusEffect } from "expo-router"
import { createContext, use, useCallback, useState, type ReactNode } from "react"
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"

import { palette } from "@/constants/palette"
import { useCatalog } from "@/lib/catalog-context"
import { getOffline, isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import { createProductReview, getProductReviewEligibility, getProductReviews, saveCachedReviews } from "@/lib/reviews-api"

const ReviewedContext = createContext<{
  ids: ReadonlySet<string>
  markReviewed: (id: string) => void
} | null>(null)

export function OrderReviewProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set())
  const markReviewed = useCallback((id: string) => setIds((current) => {
    if (current.has(id)) return current
    return new Set([...current, id])
  }), [])
  return <ReviewedContext value={{ ids, markReviewed }}>{children}</ReviewedContext>
}

export function OrderItemReviewAction({ productId }: { productId?: string }) {
  const { offline } = useNetwork()
  const { refresh } = useCatalog()
  const reviewed = use(ReviewedContext)
  const [canReview, setCanReview] = useState(false)
  const [alreadyReviewed, setAlreadyReviewed] = useState(false)
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useFocusEffect(useCallback(() => {
    let active = true
    if (productId && !offline) {
      void getProductReviewEligibility(productId)
        .then((result) => {
          if (!active) return
          setCanReview(result.can_review)
          setAlreadyReviewed(result.already_reviewed)
        })
        .catch((err) => {
          if (active) setCanReview(false)
          if (isNetworkError(err)) markOffline()
        })
    }
    return () => { active = false }
  }, [offline, productId]))

  if (!productId) return null
  if (alreadyReviewed || reviewed?.ids.has(productId)) return <Text style={styles.name}>Đã nhận xét</Text>
  if (offline || !canReview) return null

  async function submit() {
    if (!productId || busy || getOffline()) return
    setBusy(true)
    setError("")
    try {
      await createProductReview(productId, { rating, content: content.trim() || undefined })
      setAlreadyReviewed(true)
      reviewed?.markReviewed(productId)
      setCanReview(false)
      setOpen(false)
      setContent("")
      await Promise.allSettled([
        getProductReviews(productId).then((list) => saveCachedReviews(productId, list)),
        refresh(),
      ])
    } catch (err) {
      if (isNetworkError(err)) markOffline()
      setError(err instanceof Error ? err.message : "Không gửi được nhận xét.")
      // Another line can represent the same product.
      const eligibility = await getProductReviewEligibility(productId).catch(() => null)
      if (eligibility?.already_reviewed) setAlreadyReviewed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.block}>
      <Pressable accessibilityRole="button" onPress={() => setOpen((value) => !value)}>
        <Text style={styles.link}>{open ? "Đóng" : "Nhận xét"}</Text>
      </Pressable>
      {open ? (
        <View style={styles.form}>
          <Text style={styles.label}>Số sao</Text>
          <View style={styles.ratings}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value} sao`}
                accessibilityState={{ selected: rating === value }} onPress={() => setRating(value)}
                style={[styles.starButton, rating === value && styles.starOn]}>
                <Text style={styles.starText}>{value}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput accessibilityLabel="Nhận xét thêm" multiline maxLength={1000} value={content}
            onChangeText={setContent} placeholder="Không bắt buộc, tối đa 1000 ký tự"
            placeholderTextColor={palette.muted} style={styles.input} />
          {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()}
            style={[styles.submit, busy && styles.disabled]}>
            <Text style={styles.submitText}>{busy ? "Đang gửi…" : "Gửi nhận xét"}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: 8, marginTop: 8 },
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

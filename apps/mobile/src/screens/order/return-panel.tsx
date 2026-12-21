import { useEffect, useMemo, useState } from "react"
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"

import { palette } from "@/constants/palette"
import { getOffline, isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import {
  getOrderReturnState,
  requestOrderReturn,
  type OrderBadge,
  type OrderReturnItemState,
} from "@/lib/order-api"
import type { CartLine } from "@/lib/types"

const OFFLINE_RETURN = "Cần có mạng để gửi yêu cầu trả hàng."
const RETURN_COPY =
  "Chỉ trả trong 30 ngày từ ngày giao. Combo trả cả dòng. Bộ Gear-Finder trả từng món. Phí giao không hoàn."

function hideWhenEarly(badge: OrderBadge) {
  return badge === "pending" || badge === "confirmed" || badge === "shipping"
}

export function ReturnPanel({
  orderId,
  badge,
  lines,
  onRequested,
}: {
  orderId: string
  badge: OrderBadge
  lines: CartLine[]
  onRequested: () => void
}) {
  const { offline } = useNetwork()
  const [loading, setLoading] = useState(true)
  const [eligible, setEligible] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [items, setItems] = useState<OrderReturnItemState[]>([])
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [unusedWithTags, setUnusedWithTags] = useState(false)
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const titleByLine = useMemo(() => {
    const map = new Map<string, string>()
    for (const line of lines) map.set(line.id, line.name)
    return map
  }, [lines])

  useEffect(() => {
    setDone(false)
    setUnusedWithTags(false)
    setNote("")
    setError(null)
  }, [orderId])

  useEffect(() => {
    if (offline) {
      setLoading(false)
      setEligible(false)
      setItems([])
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    getOrderReturnState(orderId)
      .then((state) => {
        if (cancelled) return
        const remaining = state.items.filter((item) => item.remaining_quantity > 0)
        const initial: Record<string, number> = {}
        for (const item of remaining) {
          initial[item.id] = item.combo ? item.remaining_quantity : 0
        }
        setEligible(state.eligible)
        setReason(state.reason)
        setItems(remaining)
        setSelected(initial)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (isNetworkError(err)) {
          markOffline()
          setEligible(false)
          setReason(null)
          setItems([])
          return
        }
        setEligible(false)
        setReason(err instanceof Error && err.message ? err.message : "Không tải được điều kiện trả hàng.")
        setItems([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [offline, orderId])

  const chosen = items
    .map((item) => ({ id: item.id, quantity: selected[item.id] || 0 }))
    .filter((item) => item.quantity > 0)

  if (done) {
    return (
      <View style={styles.card}>
        <Text style={styles.done}>Đã gửi yêu cầu trả hàng. Kho sẽ nhận và kiểm hàng trên hệ thống quản trị.</Text>
      </View>
    )
  }

  if (offline) {
    if (hideWhenEarly(badge)) return null
    return (
      <View style={styles.card}>
        <Text style={styles.copy}>{OFFLINE_RETURN}</Text>
      </View>
    )
  }

  if (loading) {
    return (
      <View style={styles.card}>
        <Text style={styles.copy}>Đang kiểm tra điều kiện trả hàng...</Text>
      </View>
    )
  }

  if (!eligible) {
    if (!reason || hideWhenEarly(badge)) return null
    return (
      <View style={styles.card}>
        <Text style={styles.copy}>{reason}</Text>
      </View>
    )
  }

  async function submit() {
    if (offline || getOffline()) {
      setError(OFFLINE_RETURN)
      return
    }
    if (!unusedWithTags) {
      setError("Cần xác nhận hàng còn tem và chưa dùng.")
      return
    }
    if (!chosen.length) {
      setError("Chọn ít nhất một món để trả.")
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await requestOrderReturn(orderId, {
        items: chosen,
        unused_with_tags: true,
        note: note.trim() || undefined,
      })
      setDone(true)
      onRequested()
    } catch (err: unknown) {
      if (isNetworkError(err)) {
        markOffline()
        setError(OFFLINE_RETURN)
      } else {
        setError(err instanceof Error && err.message ? err.message : "Không gửi được yêu cầu trả hàng.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Yêu cầu trả hàng</Text>
      <Text style={styles.copy}>{RETURN_COPY}</Text>
      {items.map((item) => {
        const title = titleByLine.get(item.id) || item.id
        const quantity = selected[item.id] || 0
        if (item.combo) {
          const checked = quantity === item.remaining_quantity
          return (
            <Pressable
              key={item.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              onPress={() =>
                setSelected((current) => ({
                  ...current,
                  [item.id]: checked ? 0 : item.remaining_quantity,
                }))
              }
              style={styles.comboRow}
            >
              <View style={[styles.box, checked ? styles.boxOn : null]}>
                {checked ? <Text style={styles.boxMark}>✓</Text> : null}
              </View>
              <Text style={styles.lineTitle}>
                {title} · combo, trả cả dòng ({item.remaining_quantity})
              </Text>
            </Pressable>
          )
        }
        return (
          <View key={item.id} style={styles.qtyRow}>
            <Text style={styles.lineTitle}>{title}</Text>
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Giảm số lượng trả"
                disabled={quantity <= 0}
                onPress={() =>
                  setSelected((current) => ({
                    ...current,
                    [item.id]: Math.max(0, (current[item.id] || 0) - 1),
                  }))
                }
                style={[styles.qty, quantity <= 0 ? styles.qtyOff : null]}
              >
                <Text style={styles.qtyText}>−</Text>
              </Pressable>
              <Text style={styles.qtyValue}>{quantity}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tăng số lượng trả"
                disabled={quantity >= item.remaining_quantity}
                onPress={() =>
                  setSelected((current) => ({
                    ...current,
                    [item.id]: Math.min(item.remaining_quantity, (current[item.id] || 0) + 1),
                  }))
                }
                style={[styles.qty, quantity >= item.remaining_quantity ? styles.qtyOff : null]}
              >
                <Text style={styles.qtyText}>+</Text>
              </Pressable>
            </View>
          </View>
        )
      })}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: unusedWithTags }}
        onPress={() => setUnusedWithTags((current) => !current)}
        style={styles.comboRow}
      >
        <View style={[styles.box, unusedWithTags ? styles.boxOn : null]}>
          {unusedWithTags ? <Text style={styles.boxMark}>✓</Text> : null}
        </View>
        <Text style={styles.lineTitle}>Hàng còn tem, chưa dùng ngoài trời.</Text>
      </Pressable>
      <TextInput
        accessibilityLabel="Ghi chú trả hàng"
        value={note}
        onChangeText={setNote}
        maxLength={500}
        placeholder="Ghi chú thêm nếu cần"
        placeholderTextColor={palette.muted}
        multiline
        style={styles.note}
      />
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={submitting}
        onPress={() => void submit()}
        style={[styles.submit, submitting ? styles.submitOff : null]}
      >
        <Text style={styles.submitText}>{submitting ? "Đang gửi..." : "Gửi yêu cầu trả hàng"}</Text>
      </Pressable>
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
    padding: 14,
    gap: 10,
  },
  title: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  done: {
    color: palette.text,
    fontSize: 13,
    lineHeight: 18,
  },
  comboRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  box: {
    width: 22,
    height: 22,
    marginTop: 2,
    borderRadius: 6,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.card,
  },
  boxOn: {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  },
  boxMark: {
    color: palette.white,
    fontSize: 14,
    fontWeight: "800",
  },
  lineTitle: {
    flex: 1,
    color: palette.text,
    fontSize: 14,
    lineHeight: 20,
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  qty: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.background,
  },
  qtyOff: {
    opacity: 0.45,
  },
  qtyText: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "700",
  },
  qtyValue: {
    minWidth: 20,
    textAlign: "center",
    color: palette.text,
    fontWeight: "800",
  },
  note: {
    minHeight: 64,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: palette.text,
    fontSize: 14,
    textAlignVertical: "top",
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  submit: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  submitOff: {
    opacity: 0.45,
  },
  submitText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
})

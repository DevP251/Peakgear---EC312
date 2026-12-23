import { Image } from "expo-image"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useRef, useState, type ComponentRef } from "react"
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { OrderStatusBadge } from "@/components/order-status-badge"
import { OfflineBanner } from "@/components/offline-banner"
import { SymbolIcon } from "@/components/symbol-icon"
import { StackHeader } from "@/components/stack-header"
import { palette } from "@/constants/palette"
import { formatVnd } from "@/lib/money"
import { getOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import { cancelCustomerOrder, formatOrderDate, getCustomerOrder, type CustomerOrder, type OrderTracking, type RefundAccount } from "@/lib/order-api"
import type { CartLine } from "@/lib/types"

import { CancelOrderDialog } from "./cancel-dialog"
import { PaymentPanel } from "./payment-panel"
import { OrderItemReviewAction, OrderReviewProvider } from "./order-item-review-action"
import { ReturnPanel } from "./return-panel"

type OrderBlock =
  | { kind: "line"; key: string; line: CartLine }
  | { kind: "finder"; key: string; lines: CartLine[] }

function orderBlocks(lines: CartLine[]): OrderBlock[] {
  const seen = new Set<string>()
  const blocks: OrderBlock[] = []
  for (const line of lines) {
    if (line.bundleSource === "finder" && line.bundleId) {
      if (seen.has(line.bundleId)) continue
      seen.add(line.bundleId)
      blocks.push({
        kind: "finder",
        key: line.bundleId,
        lines: lines.filter((item) => item.bundleSource === "finder" && item.bundleId === line.bundleId),
      })
    } else {
      blocks.push({ kind: "line", key: line.id, line })
    }
  }
  return blocks
}

export function OrderScreen({ id, placed, focusPayment }: { id: string; placed: boolean; focusPayment: boolean }) {
  const insets = useSafeAreaInsets()
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const didFocusPayment = useRef(false)
  const { offline } = useNetwork()
  const [order, setOrder] = useState<CustomerOrder | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      let active = true
      let latest = 0

      async function reload() {
        const request = ++latest
        try {
          const next = await getCustomerOrder(id)
          if (!active || request !== latest) return
          setOrder(next)
          setError(null)
        } catch (err) {
          if (!active || request !== latest) return
          setError(err instanceof Error && err.message ? err.message : "Không tải được đơn hàng.")
        } finally {
          if (active && request === latest) setLoading(false)
        }
      }

      void reload()
      let previousState = AppState.currentState
      const subscription = AppState.addEventListener("change", (nextState) => {
        if (nextState === "active" && previousState !== "active") void reload()
        previousState = nextState
      })
      return () => {
        active = false
        subscription.remove()
      }
    }, [id])
  )

  const showReview = !!order && ["completed", "return_requested", "returned", "partially_returned"].includes(order.badge)
  const blocks = order ? orderBlocks(order.lines) : []
  const shippingLabel = order ? (order.shippingTotal === 0 ? "Miễn phí" : formatVnd(order.shippingTotal)) : ""
  const addressLine = [order?.address?.name, order?.address?.phone].filter(Boolean).join(" · ")

  const refreshOrder = useCallback(() => {
    void getCustomerOrder(id).then(setOrder).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Không tải được đơn hàng.")
    })
  }, [id])

  async function confirmCancel(refund?: RefundAccount) {
    if (!order || canceling) return
    if (offline || getOffline()) {
      setCancelError("Cần có mạng để hủy đơn.")
      return
    }
    setCanceling(true)
    setCancelError(null)
    try {
      await cancelCustomerOrder(order.id, refund)
    } catch (err: unknown) {
      setCancelError(err instanceof Error && err.message ? err.message : "Không hủy được đơn hàng.")
      setCanceling(false)
      return
    }
    setCancelOpen(false)
    setOrder({ ...order, badge: "cancelled", badgeLabel: "Đã hủy" })
    setCanceling(false)
    try {
      const next = await getCustomerOrder(order.id)
      setOrder(next)
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : "Không tải được đơn hàng.")
    }
  }

  return (
    <View style={styles.screen}>
      <StackHeader title={placed ? "Xác nhận đơn" : "Chi tiết đơn"} />
      <ScrollView
        ref={scroll}
        style={styles.fill}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <OfflineBanner />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading && !order ? <Text style={styles.copy}>Đang tải đơn hàng.</Text> : null}
        {order ? (
          <>
            <View style={[styles.hero, placed && styles.successHero]}>
              {placed ? (
                <>
                  <View style={styles.successIcon}><SymbolIcon name="check" size={28} color={palette.success} /></View>
                  <Text accessibilityRole="header" style={styles.successTitle}>Đặt hàng thành công</Text>
                </>
              ) : null}
              <Text style={styles.code}>Đơn {order.code}</Text>
              <View style={styles.pills}>
                <OrderStatusBadge state={order.badge} label={order.badgeLabel} />
                {order.paymentLabel ? <OrderStatusBadge state={order.paymentState} label={order.paymentLabel} /> : null}
              </View>
            </View>
            {order.address ? (
              <View style={[styles.summary, styles.addressCard]}>
                <SymbolIcon name="pin" color={palette.accentPressed} />
                <View style={styles.addressBody}>
                  {addressLine ? <Text style={styles.name}>{addressLine}</Text> : null}
                  {order.address.line ? <Text style={styles.copy}>{order.address.line}</Text> : null}
                </View>
              </View>
            ) : null}
            <OrderReviewProvider key={order.id}>
            {blocks.map((block) =>
              block.kind === "finder" ? (
                <FinderLines key={block.key} lines={block.lines} showReview={showReview} />
              ) : (
                <OrderLine key={block.key} line={block.line} showReview={showReview} />
              )
            )}
            </OrderReviewProvider>
            {order.tracking.length > 0 ? <TrackingBlock rows={order.tracking} /> : null}
            <View style={styles.summary}>
              <Row label="Tạm tính" value={formatVnd(order.subtotal)} />
              {order.finderDiscount > 0 ? (
                <Row label="Giảm bộ Gear-Finder" value={`-${formatVnd(order.finderDiscount)}`} />
              ) : null}
              <Row label={order.shippingName} value={shippingLabel} />
              <Row label="Tổng thanh toán" value={formatVnd(order.total)} strong />
              <Text style={styles.vat}>Đã bao gồm thuế VAT (8%). VAT không cộng thêm.</Text>
            </View>
            {order.badge !== "cancelled" && order.paymentState !== "refunded" && order.paymentState !== "pending_refund" ? (
              <View
                onLayout={({ nativeEvent }) => {
                  if (!focusPayment || didFocusPayment.current) return
                  didFocusPayment.current = true
                  scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: false })
                }}
              >
                <PaymentPanel
                  orderId={order.id}
                  method={order.paymentMethod}
                  paid={order.paymentState === "paid"}
                  onChanged={refreshOrder}
                />
              </View>
            ) : null}
            {order.badge !== "cancelled" ? (
              <ReturnPanel
                orderId={order.id}
                badge={order.badge}
                lines={order.lines}
                onRequested={() => {
                  void getCustomerOrder(order.id)
                    .then((next) => {
                      setOrder(next)
                      setError(null)
                    })
                    .catch((err: unknown) => {
                      setError(err instanceof Error && err.message ? err.message : "Không tải được đơn hàng.")
                    })
                }}
              />
            ) : null}
            {placed ? (
              <Pressable
                accessibilityRole="button"
                style={styles.ordersButton}
                onPress={() => router.dismissTo({ pathname: "/orders", params: { status: "all" } })}
              >
                <Text style={styles.ordersButtonLabel}>Xem đơn hàng</Text>
              </Pressable>
            ) : null}
            {order.badge === "pending" ? (
              <Pressable
                accessibilityRole="button"
                disabled={offline}
                onPress={() => {
                  if (offline) return
                  setCancelError(null)
                  setCancelOpen(true)
                }}
                style={[styles.cancel, offline ? styles.cancelOff : null]}
              >
                <Text style={styles.cancelText}>Hủy đơn</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}
      </ScrollView>
      <CancelOrderDialog
        visible={cancelOpen}
        busy={canceling}
        error={cancelError}
        onKeep={() => {
          if (canceling) return
          setCancelOpen(false)
          setCancelError(null)
        }}
        requiresRefund={order?.paymentMethod === "bank_transfer" && order.paymentState === "paid"}
        onConfirm={(refund) => void confirmCancel(refund)}
      />
    </View>
  )
}

function OrderLine({ line, showReview }: { line: CartLine; showReview: boolean }) {
  const variant = [line.variantSize, line.variantColor].filter(Boolean).join(" / ")
  return (
    <View style={styles.card}>
      {line.image ? (
        <Image source={{ uri: line.image }} style={styles.thumb} contentFit="cover" recyclingKey={line.id} />
      ) : (
        <View style={styles.thumb} />
      )}
      <View style={styles.cardBody}>
        {line.bundleSource === "preset" ? <Text style={styles.kicker}>COMBO</Text> : null}
        <Text style={styles.name}>{line.name}</Text>
        {variant ? <Text style={styles.copy}>{variant}</Text> : null}
        <Text style={styles.copy}>
          {line.quantity} × {formatVnd(line.price)}
        </Text>
      </View>
      <Text style={styles.price}>{formatVnd(line.price * line.quantity)}</Text>
      {showReview ? <View style={styles.reviewRow}><OrderItemReviewAction productId={line.productId} /></View> : null}
    </View>
  )
}

function FinderLines({ lines, showReview }: { lines: CartLine[]; showReview: boolean }) {
  const discount = lines.reduce((sum, line) => sum + (line.discountAmount || 0), 0)
  return (
    <View style={styles.finder}>
      <Text style={styles.kicker}>BỘ GEAR-FINDER</Text>
      {lines.map((line) => (
        <View key={line.id} style={styles.finderLine}>
          {line.image ? (
            <Image source={{ uri: line.image }} style={styles.thumb} contentFit="cover" recyclingKey={line.id} />
          ) : (
            <View style={styles.thumb} />
          )}
          <View style={styles.cardBody}>
            <Text style={styles.name}>{line.name}</Text>
            <Text style={styles.copy}>
              {line.quantity} × {formatVnd(line.price)}
            </Text>
          </View>
          <Text style={styles.price}>{formatVnd(line.price * line.quantity)}</Text>
          {showReview ? <View style={styles.reviewRow}><OrderItemReviewAction productId={line.productId} /></View> : null}
        </View>
      ))}
      {discount > 0 ? <Text style={styles.save}>Đã giảm {formatVnd(discount)}</Text> : null}
    </View>
  )
}

function TrackingBlock({ rows }: { rows: OrderTracking[] }) {
  return (
    <View style={styles.summary}>
      <Text style={styles.strong}>Vận đơn</Text>
      {rows.map((row, index) => {
        const shippedLabel = formatOrderDate(row.shippedAt)
        const deliveredLabel = formatOrderDate(row.deliveredAt)
        return (
          <View key={`${row.trackingNumber}-${index}`} style={styles.trackingRow}>
            {row.trackingNumber ? <Text style={styles.name}>{row.trackingNumber}</Text> : null}
            {shippedLabel ? <Text style={styles.copy}>Gửi ngày {shippedLabel}</Text> : null}
            {deliveredLabel ? <Text style={styles.copy}>Giao ngày {deliveredLabel}</Text> : null}
            {row.trackingUrl ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => {
                  if (!row.trackingUrl) return
                  void Linking.openURL(row.trackingUrl)
                }}
              >
                <Text style={styles.trackLink}>Theo dõi vận đơn</Text>
              </Pressable>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={strong ? styles.strong : styles.copy}>{label}</Text>
      <Text style={strong ? styles.strong : styles.copy}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  successHero: { alignItems: "center" },
  successIcon: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: palette.successSoft,
    alignItems: "center", justifyContent: "center",
  },
  successTitle: { color: palette.text, fontSize: 21, fontWeight: "800", textAlign: "center" },
  addressCard: { flexDirection: "row", alignItems: "center", gap: 8 },
  addressBody: { flex: 1, gap: 4 },
  ordersButton: {
    minHeight: 48, padding: 8, borderRadius: 10,
    justifyContent: "center", alignItems: "center", backgroundColor: palette.accentPressed,
  },
  ordersButtonLabel: { color: palette.white, fontWeight: "800", fontSize: 15 },
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  hero: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 16,
    gap: 6,
  },
  kicker: {
    color: palette.accent,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  code: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "800",
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  reviewRow: { flexBasis: "100%" },
  card: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 12,
  },
  finder: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.ink,
    padding: 12,
    gap: 10,
  },
  finderLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.background,
  },
  cardBody: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  price: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  save: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "700",
  },
  summary: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 14,
    gap: 8,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  strong: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  vat: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "600",
  },
  trackingRow: {
    gap: 4,
  },
  trackLink: {
    color: palette.accentPressed,
    fontSize: 13,
    fontWeight: "800",
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  cancel: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.danger,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelOff: {
    opacity: 0.45,
  },
  cancelText: {
    color: palette.danger,
    fontSize: 15,
    fontWeight: "800",
  },
})

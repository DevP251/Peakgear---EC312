import { Image } from "expo-image"
import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { OfflineBanner } from "@/components/offline-banner"
import { StackHeader } from "@/components/stack-header"
import { palette } from "@/constants/palette"
import { formatVnd } from "@/lib/money"
import { getOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import { cancelCustomerOrder, getCustomerOrder, type CustomerOrder } from "@/lib/order-api"
import type { CartLine } from "@/lib/types"

import { CancelOrderDialog } from "./cancel-dialog"
import { PaymentPanel } from "./payment-panel"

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

export function OrderScreen({ id, placed }: { id: string; placed: boolean }) {
  const insets = useSafeAreaInsets()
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
      getCustomerOrder(id)
        .then((next) => {
          if (!active) return
          setOrder(next)
          setError(null)
        })
        .catch((err: unknown) => {
          if (!active) return
          setError(err instanceof Error && err.message ? err.message : "Không tải được đơn hàng.")
        })
        .finally(() => {
          if (active) setLoading(false)
        })
      return () => {
        active = false
      }
    }, [id])
  )

  const blocks = order ? orderBlocks(order.lines) : []
  const shippingLabel = order ? (order.shippingTotal === 0 ? "Miễn phí" : formatVnd(order.shippingTotal)) : ""
  const addressLine = [order?.address?.name, order?.address?.phone].filter(Boolean).join(" · ")

  async function confirmCancel() {
    if (!order || canceling) return
    if (offline || getOffline()) {
      setCancelError("Cần có mạng để hủy đơn.")
      return
    }
    setCanceling(true)
    setCancelError(null)
    try {
      await cancelCustomerOrder(order.id)
    } catch (err: unknown) {
      setCancelError(err instanceof Error && err.message ? err.message : "Không hủy được đơn hàng.")
      setCanceling(false)
      return
    }
    setCancelOpen(false)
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
      <StackHeader title={placed ? "Đơn hàng" : "Chi tiết đơn"} />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        <OfflineBanner />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading && !order ? <Text style={styles.copy}>Đang tải đơn hàng.</Text> : null}
        {order ? (
          <>
            <View style={styles.hero}>
              {placed ? <Text style={styles.kicker}>Đặt hàng thành công</Text> : null}
              <Text style={styles.code}>{order.code}</Text>
              {order.code !== order.id ? <Text style={styles.copy}>{order.id}</Text> : null}
              <View style={styles.pills}>
                <Text style={styles.pill}>{order.badgeLabel}</Text>
                {order.paymentLabel ? <Text style={styles.pill}>{order.paymentLabel}</Text> : null}
              </View>
            </View>
            {order.address ? (
              <View style={styles.summary}>
                {addressLine ? <Text style={styles.name}>{addressLine}</Text> : null}
                {order.address.line ? <Text style={styles.copy}>{order.address.line}</Text> : null}
              </View>
            ) : null}
            {blocks.map((block) =>
              block.kind === "finder" ? (
                <FinderLines key={block.key} lines={block.lines} />
              ) : (
                <OrderLine key={block.key} line={block.line} />
              )
            )}
            <View style={styles.summary}>
              <Row label="Tạm tính" value={formatVnd(order.subtotal)} />
              {order.finderDiscount > 0 ? (
                <Row label="Giảm bộ Gear-Finder" value={`-${formatVnd(order.finderDiscount)}`} />
              ) : null}
              <Row label={order.shippingName} value={shippingLabel} />
              <Row label="Tổng thanh toán" value={formatVnd(order.total)} strong />
              <Text style={styles.vat}>Đã bao gồm thuế VAT (8%). VAT không cộng thêm.</Text>
            </View>
            <PaymentPanel
              orderId={order.id}
              method={order.paymentMethod}
              paid={order.paymentState === "paid"}
              savedUrl={order.paymentUrl || ""}
            />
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
        onConfirm={() => void confirmCancel()}
      />
    </View>
  )
}

function OrderLine({ line }: { line: CartLine }) {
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
    </View>
  )
}

function FinderLines({ lines }: { lines: CartLine[] }) {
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
        </View>
      ))}
      {discount > 0 ? <Text style={styles.save}>Đã giảm {formatVnd(discount)}</Text> : null}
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
  pill: {
    overflow: "hidden",
    color: palette.text,
    backgroundColor: palette.yellow,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 13,
    fontWeight: "700",
  },
  card: {
    flexDirection: "row",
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

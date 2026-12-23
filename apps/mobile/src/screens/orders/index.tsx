import { Image } from "expo-image"
import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { memo, useCallback, useState } from "react"
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { OrderStatusBadge } from "@/components/order-status-badge"
import { OfflineBanner } from "@/components/offline-banner"
import { useTabClearance } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"
import { useAuth } from "@/lib/auth-context"
import { formatVnd } from "@/lib/money"
import { getOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import {
  cancelCustomerOrder,
  formatOrderDate,
  listCustomerOrders,
  type OrderBadge,
  type OrderSummary,
  type RefundAccount,
} from "@/lib/order-api"

import { CancelOrderDialog } from "@/screens/order/cancel-dialog"

const FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "pending", label: "Chờ xác nhận" },
  { id: "shipping", label: "Đang giao" },
  { id: "completed", label: "Hoàn tất" },
  { id: "cancelled", label: "Đã hủy" },
] as const

type FilterId = (typeof FILTERS)[number]["id"]

function matchesFilter(badge: OrderBadge, filter: FilterId) {
  if (filter === "all") return true
  return badge === filter
}

export function OrdersScreen() {
  const { session } = useAuth()
  const bottom = useTabClearance()
  if (session) return <OrderHistory key={session.id} />
  return (
    <View style={[styles.guest, { paddingBottom: bottom }]}>
      <Text style={styles.copy}>Đăng nhập để xem đơn của tài khoản này.</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate({ pathname: "/account", params: { returnTo: "/orders" } })}
        style={styles.login}
      >
        <Text style={styles.loginText}>Đăng nhập</Text>
      </Pressable>
    </View>
  )
}

function OrderHistory() {
  const { offline } = useNetwork()
  const bottom = useTabClearance()
  const [orders, setOrders] = useState<OrderSummary[]>([])
  const { status } = useLocalSearchParams<{ status?: FilterId }>()
  const filter = FILTERS.find((item) => item.id === status)?.id ?? "all"
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [canceling, setCanceling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const next = await listCustomerOrders()
      setOrders(next)
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : "Không tải được đơn hàng.")
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load])
  )

  const openOrder = useCallback((id: string, payment = false) => {
    router.push({ pathname: "/order/[id]", params: payment ? { id, payment: "1" } : { id } })
  }, [])

  const askCancel = useCallback((id: string) => {
    if (getOffline()) return
    setCancelError(null)
    setCancelId(id)
  }, [])

  const keepOrder = useCallback(() => {
    if (canceling) return
    setCancelId(null)
    setCancelError(null)
  }, [canceling])

  const confirmCancel = useCallback(async (refund?: RefundAccount) => {
    if (!cancelId || canceling) return
    if (getOffline()) {
      setCancelError("Cần có mạng để hủy đơn.")
      return
    }
    setCanceling(true)
    setCancelError(null)
    try {
      await cancelCustomerOrder(cancelId, refund)
      setOrders((current) => current.map((order) => order.id === cancelId ? { ...order, badge: "cancelled", badgeLabel: "Đã hủy" } : order))
      setCancelId(null)
      await load()
    } catch (err: unknown) {
      setCancelError(err instanceof Error && err.message ? err.message : "Không hủy được đơn hàng.")
    } finally {
      setCanceling(false)
    }
  }, [cancelId, canceling, load])

  const visible = orders.filter((order) => matchesFilter(order.badge, filter))
  const emptyLabel = loading
    ? "Đang tải đơn hàng."
    : error
      ? error
      : filter === "all"
        ? "Chưa có đơn hàng."
        : "Không có đơn trong mục này."

  return (
    <View style={styles.screen}>
      <FlatList
        data={visible}
        refreshing={loading}
        onRefresh={() => void load()}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: bottom }}
        ListHeaderComponent={
          <View style={styles.header}>
            <OfflineBanner />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              {FILTERS.map((item) => {
                const selected = filter === item.id
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => router.setParams({ status: item.id })}
                    style={[styles.chip, selected ? styles.chipOn : null]}
                  >
                    <Text style={[styles.chipText, selected ? styles.chipTextOn : null]}>{item.label}</Text>
                  </Pressable>
                )
              })}
            </ScrollView>
            {error && orders.length > 0 ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        }
        ListEmptyComponent={<Text style={error ? styles.error : styles.copy}>{emptyLabel}</Text>}
        renderItem={({ item }) => (
          <OrderCard order={item} canCancel={!offline} onOpen={openOrder} onCancel={askCancel} />
        )}
        ItemSeparatorComponent={Separator}
      />
      <CancelOrderDialog
        visible={cancelId !== null}
        busy={canceling}
        error={cancelError}
        onKeep={keepOrder}
        requiresRefund={orders.some((order) => order.id === cancelId && order.paymentMethod === "bank_transfer" && order.paymentState === "paid")}
        onConfirm={(refund) => void confirmCancel(refund)}
      />
    </View>
  )
}

function Separator() {
  return <View style={styles.separator} />
}

const OrderCard = memo(function OrderCard({
  order,
  canCancel,
  onOpen,
  onCancel,
}: {
  order: OrderSummary
  canCancel: boolean
  onOpen: (id: string, payment?: boolean) => void
  onCancel: (id: string) => void
}) {
  const dateLabel = formatOrderDate(order.createdAt)
  const showCancel = order.badge === "pending"
  const onlineUnpaid =
    order.paymentMethod === "bank_transfer" &&
    order.paymentState === "unpaid"
  const showPayment = order.badge !== "cancelled" && onlineUnpaid
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" onPress={() => onOpen(order.id)} style={styles.cardBody}>
        <View style={styles.cardTop}>
          <View><Text style={styles.code}>PeakGear</Text><Text style={styles.copy}>{order.code}</Text></View>
          <OrderStatusBadge state={order.badge} label={order.badgeLabel} />
        </View>
        {order.paymentLabel ? <OrderStatusBadge state={order.paymentState} label={order.paymentLabel} /> : null}
        {dateLabel ? <Text style={styles.copy}>{dateLabel}</Text> : null}
        <View style={styles.preview}>
          {order.previewImage ? (
            <Image
              source={{ uri: order.previewImage }}
              style={styles.thumb}
              contentFit="cover"
              recyclingKey={order.id}
            />
          ) : (
            <View style={styles.thumb} />
          )}
          <View style={styles.previewText}>
            <Text style={styles.name}>{order.previewTitle}</Text>
            {order.previewQuantity > 0 ? <Text style={styles.copy}>x{order.previewQuantity}</Text> : null}
          </View>
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.copy}>Tổng cộng</Text>
          <Text style={styles.total}>{formatVnd(order.total)}</Text>
        </View>
      </Pressable>
      {showCancel || showPayment ? (
        <View style={styles.actions}>
          {showCancel ? (
            <Pressable accessibilityRole="button" disabled={!canCancel} onPress={() => onCancel(order.id)} style={[styles.cancel, !canCancel && styles.cancelOff]}>
              <Text style={styles.cancelText}>Hủy đơn</Text>
            </Pressable>
          ) : null}
          {showPayment ? (
            <Pressable accessibilityRole="button" disabled={!canCancel} onPress={() => onOpen(order.id, true)} style={[styles.pay, !canCancel && styles.cancelOff]}>
              <Text style={styles.payText}>Thanh toán</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  )
})

const styles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", paddingHorizontal: 12, paddingBottom: 10 },
  pay: {
    minHeight: 44, borderRadius: 8, paddingHorizontal: 12,
    justifyContent: "center", alignItems: "center", backgroundColor: palette.accentPressed,
  },
  payText: { fontWeight: "800", color: palette.white },
  filters: { flexDirection: "row", gap: 4, backgroundColor: palette.card, borderRadius: 8 },
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  guest: {
    flex: 1,
    backgroundColor: palette.background,
    padding: 20,
    gap: 12,
    justifyContent: "flex-start",
  },
  header: {
    gap: 12,
    marginBottom: 12,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderColor: "transparent",
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    borderColor: palette.accent,
  },
  chipText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  chipTextOn: {
    color: palette.accentPressed,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 14,
    gap: 10,
  },
  cardBody: {
    gap: 8,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  code: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  preview: {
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
  previewText: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  total: {
    color: palette.accent,
    fontSize: 16,
    fontWeight: "800",
  },
  cancel: {
    alignSelf: "flex-start",
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelOff: {
    opacity: 0.45,
  },
  cancelText: {
    color: palette.danger,
    fontSize: 14,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  error: {
    color: palette.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  login: {
    alignSelf: "flex-start",
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  loginText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
  separator: {
    height: 12,
  },
})

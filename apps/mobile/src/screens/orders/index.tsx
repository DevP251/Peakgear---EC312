import { Image } from "expo-image"
import { router, useFocusEffect } from "expo-router"
import { memo, useCallback, useState } from "react"
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native"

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
} from "@/lib/order-api"

import { CancelOrderDialog } from "@/screens/order/cancel-dialog"

const FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "pending", label: "Chờ xác nhận" },
  { id: "shipping", label: "Đang giao" },
  { id: "completed", label: "Hoàn tất" },
] as const

type FilterId = (typeof FILTERS)[number]["id"]

function matchesFilter(badge: OrderBadge, filter: FilterId) {
  if (filter === "all") return true
  return badge === filter
}

export function OrdersScreen() {
  const { session } = useAuth()
  const { offline } = useNetwork()
  const bottom = useTabClearance()
  const [orders, setOrders] = useState<OrderSummary[]>([])
  const [filter, setFilter] = useState<FilterId>("all")
  const [loading, setLoading] = useState(false)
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
      if (!session) return
      void load()
    }, [session, load])
  )

  const openOrder = useCallback((id: string) => {
    router.push({ pathname: "/order/[id]", params: { id } })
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

  const confirmCancel = useCallback(async () => {
    if (!cancelId || canceling) return
    if (getOffline()) {
      setCancelError("Cần có mạng để hủy đơn.")
      return
    }
    setCanceling(true)
    setCancelError(null)
    try {
      await cancelCustomerOrder(cancelId)
      setCancelId(null)
      await load()
    } catch (err: unknown) {
      setCancelError(err instanceof Error && err.message ? err.message : "Không hủy được đơn hàng.")
    } finally {
      setCanceling(false)
    }
  }, [cancelId, canceling, load])

  if (!session) {
    return (
      <View style={[styles.guest, { paddingBottom: bottom }]}>
        <Text style={styles.title}>Đơn hàng</Text>
        <Text style={styles.copy}>Đăng nhập để xem đơn của tài khoản này.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.navigate("/account")} style={styles.login}>
          <Text style={styles.loginText}>Đăng nhập</Text>
        </Pressable>
      </View>
    )
  }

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
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: bottom }}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Đơn hàng</Text>
            <OfflineBanner />
            <View style={styles.chips}>
              {FILTERS.map((item) => {
                const selected = filter === item.id
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setFilter(item.id)}
                    style={[styles.chip, selected ? styles.chipOn : null]}
                  >
                    <Text style={[styles.chipText, selected ? styles.chipTextOn : null]}>{item.label}</Text>
                  </Pressable>
                )
              })}
            </View>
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
        onConfirm={() => void confirmCancel()}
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
  onOpen: (id: string) => void
  onCancel: (id: string) => void
}) {
  const dateLabel = formatOrderDate(order.createdAt)
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" onPress={() => onOpen(order.id)} style={styles.cardBody}>
        <View style={styles.cardTop}>
          <Text style={styles.code}>{order.code}</Text>
          <Text style={styles.pill}>{order.badgeLabel}</Text>
        </View>
        {order.paymentLabel ? <Text style={styles.pill}>{order.paymentLabel}</Text> : null}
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
      {order.badge === "pending" ? (
        <Pressable
          accessibilityRole="button"
          disabled={!canCancel}
          onPress={() => {
            if (!canCancel) return
            onCancel(order.id)
          }}
          style={[styles.cancel, canCancel ? null : styles.cancelOff]}
        >
          <Text style={styles.cancelText}>Hủy đơn</Text>
        </Pressable>
      ) : null}
    </View>
  )
})

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  guest: {
    flex: 1,
    backgroundColor: palette.background,
    padding: 20,
    gap: 12,
    justifyContent: "center",
  },
  header: {
    gap: 12,
    marginBottom: 12,
  },
  title: {
    color: palette.text,
    fontSize: 28,
    fontWeight: "800",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: palette.ink,
    borderColor: palette.ink,
  },
  chipText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  chipTextOn: {
    color: palette.white,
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
  pill: {
    overflow: "hidden",
    alignSelf: "flex-start",
    color: palette.text,
    backgroundColor: palette.yellow,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 13,
    fontWeight: "700",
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

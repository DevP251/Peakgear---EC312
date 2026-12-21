import {
  BANK_TRANSFER,
  isPaidStatus,
  isPendingRefundStatus,
  isRefundedStatus,
  metadataText,
  paymentStatusOf,
  readableAmount,
} from "./order-payment"

export type DashboardFulfillment = {
  packed_at?: string | Date | null
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
}

export type DashboardOrderItem = {
  title?: string | null
  quantity?: number | null
  total?: unknown
  detail?: { quantity?: number | null } | null
}

export type DashboardOrder = {
  id: string
  display_id?: number | string | null
  created_at?: string | Date | null
  status?: string | null
  fulfillment_status?: string | null
  fulfillments?: DashboardFulfillment[] | null
  total?: unknown
  metadata?: Record<string, unknown> | null
  items?: DashboardOrderItem[] | null
}

export type DashboardReturn = {
  id: string
  status?: string | null
}

export type DashboardDay = {
  date: string
  orders: number
  revenue: number
}

export type DashboardSummary = {
  days: DashboardDay[]
  payments: {
    pending: number
    paid: number
    cod: number
  }
  fulfillment: {
    pending: number
    confirmed: number
    shipping: number
    completed: number
  }
  aftercare: {
    return_requested: number
    pending_refund: number
    refunded: number
  }
}

export type DashboardKpis = {
  orders: number
  revenue: number
  avg_order: number
  completed: number
  orders_delta: number
  revenue_delta: number
}

export type DashboardProduct = {
  title: string
  quantity: number
  revenue: number
}

export type DashboardRecentOrder = {
  id: string
  display_id: string
  created_at: string
  status: string
  total: number
  payment_method: string
}

export type DashboardOverview = DashboardSummary & {
  kpis: DashboardKpis
  top_products: DashboardProduct[]
  recent_orders: DashboardRecentOrder[]
}

const VN_TZ = "Asia/Ho_Chi_Minh"

export function vietnamDateKey(value: string | Date | null | undefined) {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function isCanceled(status?: string | null) {
  return status === "canceled" || status === "cancelled"
}

function activeFulfillments(order: DashboardOrder) {
  return (order.fulfillments || []).filter((fulfillment) => !fulfillment.canceled_at)
}

export function fulfillmentBucket(order: DashboardOrder) {
  if (isCanceled(order.status)) return null
  const fulfillment = order.fulfillment_status
  if (
    fulfillment === "returned" ||
    fulfillment === "partially_returned" ||
    order.status === "completed" ||
    fulfillment === "delivered"
  ) {
    return "completed" as const
  }
  if (
    fulfillment === "shipped" ||
    fulfillment === "partially_shipped" ||
    fulfillment === "partially_delivered"
  ) {
    return "shipping" as const
  }
  if (fulfillment === "fulfilled" || fulfillment === "partially_fulfilled") {
    return "confirmed" as const
  }

  const active = activeFulfillments(order)
  if (active.some((item) => Boolean(item.delivered_at))) {
    return "completed" as const
  }
  if (active.some((item) => Boolean(item.shipped_at))) {
    return "shipping" as const
  }
  if (active.length > 0) {
    return "confirmed" as const
  }
  return "pending" as const
}

function countsTowardRevenue(order: DashboardOrder) {
  if (isCanceled(order.status)) return false
  const method = metadataText(order.metadata, "payment_method")
  if (method === BANK_TRANSFER && !isPaidStatus(order.metadata)) return false
  return true
}

export function buildDashboardSummary(
  orders: DashboardOrder[],
  returns: DashboardReturn[],
  days = 14,
  now = new Date()
): DashboardSummary {
  const dayKeys: string[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const point = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000)
    dayKeys.push(vietnamDateKey(point))
  }
  const dayMap = new Map(dayKeys.map((date) => [date, { date, orders: 0, revenue: 0 }]))

  const payments = { pending: 0, paid: 0, cod: 0 }
  const fulfillment = { pending: 0, confirmed: 0, shipping: 0, completed: 0 }
  const aftercare = {
    return_requested: returns.filter((item) => item.status === "requested").length,
    pending_refund: 0,
    refunded: 0,
  }

  for (const order of orders) {
    const date = vietnamDateKey(order.created_at)
    const day = dayMap.get(date)
    if (day) {
      day.orders += 1
      if (countsTowardRevenue(order)) {
        const total = readableAmount(order.total)
        day.revenue += Number.isFinite(total) ? total : 0
      }
    }

    if (isPendingRefundStatus(order.metadata)) aftercare.pending_refund += 1
    if (isRefundedStatus(order.metadata)) aftercare.refunded += 1

    if (isCanceled(order.status)) continue

    const method = metadataText(order.metadata, "payment_method")
    if (method === "cod") payments.cod += 1
    else if (method === BANK_TRANSFER && paymentStatusOf(order.metadata) === "paid") {
      payments.paid += 1
    } else if (method === BANK_TRANSFER) {
      payments.pending += 1
    }

    const bucket = fulfillmentBucket(order)
    if (bucket) fulfillment[bucket] += 1
  }

  return {
    days: dayKeys.map((date) => dayMap.get(date)!),
    payments,
    fulfillment,
    aftercare,
  }
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0
  return Math.round(((current - previous) / previous) * 100)
}

function dateKeysEnding(days: number, now: Date) {
  const keys: string[] = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    keys.push(vietnamDateKey(new Date(now.getTime() - offset * 24 * 60 * 60 * 1000)))
  }
  return keys
}

function periodTotals(orders: DashboardOrder[], keys: Set<string>) {
  let count = 0
  let revenue = 0
  let completed = 0
  for (const order of orders) {
    if (!keys.has(vietnamDateKey(order.created_at))) continue
    count += 1
    if (countsTowardRevenue(order)) {
      const total = readableAmount(order.total)
      revenue += Number.isFinite(total) ? total : 0
    }
    if (fulfillmentBucket(order) === "completed") completed += 1
  }
  return { orders: count, revenue, completed }
}

export function topProducts(orders: DashboardOrder[], keys: Set<string>, limit = 6): DashboardProduct[] {
  const map = new Map<string, DashboardProduct>()
  for (const order of orders) {
    if (isCanceled(order.status)) continue
    if (!keys.has(vietnamDateKey(order.created_at))) continue
    for (const item of order.items || []) {
      const title = (item.title || "").trim() || "Sản phẩm"
      const rawQuantity = item.detail?.quantity ?? item.quantity
      const parsedQuantity = readableAmount(rawQuantity)
      const safeQuantity = Number.isFinite(parsedQuantity)
        ? parsedQuantity
        : rawQuantity && typeof rawQuantity === "object" && "value" in rawQuantity
          ? readableAmount((rawQuantity as { value?: unknown }).value)
          : 0
      const quantity = Number.isFinite(safeQuantity) ? safeQuantity : 0
      const revenue = readableAmount(item.total)
      const current = map.get(title) || { title, quantity: 0, revenue: 0 }
      current.quantity += quantity
      current.revenue += Number.isFinite(revenue) ? revenue : 0
      map.set(title, current)
    }
  }
  return [...map.values()]
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, limit)
}

export function recentOrders(orders: DashboardOrder[], limit = 6): DashboardRecentOrder[] {
  return [...orders]
    .sort((a, b) => {
      const left = new Date(a.created_at || 0).getTime()
      const right = new Date(b.created_at || 0).getTime()
      return right - left
    })
    .slice(0, limit)
    .map((order) => {
      const total = readableAmount(order.total)
      return {
        id: order.id,
        display_id: String(order.display_id || ""),
        created_at: order.created_at ? new Date(order.created_at).toISOString() : "",
        status: order.status || "",
        total: Number.isFinite(total) ? total : 0,
        payment_method: metadataText(order.metadata, "payment_method"),
      }
    })
}

export function buildDashboardOverview(
  orders: DashboardOrder[],
  returns: DashboardReturn[],
  days = 14,
  now = new Date()
): DashboardOverview {
  const summary = buildDashboardSummary(orders, returns, days, now)
  const currentKeys = new Set(dateKeysEnding(days, now))
  const previousNow = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
  const previousKeys = new Set(dateKeysEnding(days, previousNow))
  const current = periodTotals(orders, currentKeys)
  const previous = periodTotals(orders, previousKeys)
  const paidOrders = orders.filter(
    (order) => currentKeys.has(vietnamDateKey(order.created_at)) && countsTowardRevenue(order)
  ).length

  return {
    ...summary,
    days: summary.days,
    kpis: {
      orders: current.orders,
      revenue: current.revenue,
      avg_order: paidOrders ? Math.round(current.revenue / paidOrders) : 0,
      completed: current.completed,
      orders_delta: percentChange(current.orders, previous.orders),
      revenue_delta: percentChange(current.revenue, previous.revenue),
    },
    top_products: topProducts(orders, currentKeys),
    recent_orders: recentOrders(orders),
  }
}

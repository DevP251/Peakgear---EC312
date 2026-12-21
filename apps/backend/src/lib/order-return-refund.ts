import { readableAmount } from "./order-payment"

export type ReturnRefundLine = {
  id: string
  quantity?: number | null
  unit_price?: unknown
  discount_total?: unknown
  total?: unknown
}

export type ReceivedReturnItem = {
  item_id?: string | null
  id?: string | null
  received_quantity?: number | null
  item?: { id?: string | null } | null
}

function lineMerchandise(line: ReturnRefundLine, lineQty: number) {
  const total = readableAmount(line.total)
  if (Number.isFinite(total)) return total

  const unit = readableAmount(line.unit_price)
  if (!Number.isFinite(unit)) return Number.NaN
  const discount = readableAmount(line.discount_total)
  return unit * lineQty - (Number.isFinite(discount) ? discount : 0)
}

export function returnRefundAmount(
  orderItems: ReturnRefundLine[],
  receivedItems: ReceivedReturnItem[]
) {
  const byId = new Map(orderItems.map((item) => [item.id, item]))
  let amount = 0

  for (const received of receivedItems) {
    const qty = Number(received.received_quantity ?? 0)
    if (!Number.isFinite(qty) || qty <= 0) continue

    const lineId = received.item_id || received.item?.id || received.id
    const line = lineId ? byId.get(lineId) : undefined
    if (!line) continue

    const lineQty = Number(line.quantity ?? 0)
    if (!Number.isFinite(lineQty) || lineQty <= 0) continue

    const merchandise = lineMerchandise(line, lineQty)
    if (!Number.isFinite(merchandise)) continue

    amount += Math.round((merchandise * qty) / lineQty)
  }

  return Math.max(0, amount)
}

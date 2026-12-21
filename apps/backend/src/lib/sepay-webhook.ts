import { timingSafeEqual } from "crypto"
import {
  displayIdFromPaymentCode,
  isPaidStatus,
  isPaymentExpired,
  metadataText,
  readableAmount,
  type PaymentMetadata,
} from "./order-payment"

export type SepayWebhookPayload = {
  id?: number | string | null
  code?: string | null
  transferType?: string | null
  transferAmount?: number | string | null
}

export type SepayMatchOrder = {
  id: string
  status?: string | null
  display_id?: number | string | null
  total?: unknown
  metadata?: PaymentMetadata
}

export function apiKeyMatches(header: string | undefined, expected: string) {
  if (!expected) return false
  const provided = (header || "").trim()
  const wanted = `Apikey ${expected}`
  const left = Buffer.from(provided)
  const right = Buffer.from(wanted)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function sepayTransactionId(payload: SepayWebhookPayload) {
  if (typeof payload.id === "number" && Number.isFinite(payload.id)) return String(payload.id)
  if (typeof payload.id === "string" && payload.id.trim()) return payload.id.trim()
  return ""
}

export function sepayMatchBlockReason(
  payload: SepayWebhookPayload,
  order: SepayMatchOrder | undefined,
  now = Date.now()
): string | null {
  if ((payload.transferType || "").toLowerCase() !== "in") {
    return "ignore"
  }
  const code = (payload.code || "").trim()
  if (!code || displayIdFromPaymentCode(code) == null) {
    return "ignore"
  }
  if (!order) {
    return "ignore"
  }
  if (order.status === "canceled" || order.status === "cancelled") {
    return "ignore"
  }
  const metadata = order.metadata || {}
  if (metadataText(metadata, "payment_method") !== "bank_transfer") {
    return "ignore"
  }
  const storedCode = metadataText(metadata, "payment_code").toUpperCase()
  if (storedCode && storedCode !== code.toUpperCase()) {
    return "ignore"
  }
  const transactionId = sepayTransactionId(payload)
  if (transactionId && metadataText(metadata, "sepay_transaction_id") === transactionId) {
    return "duplicate"
  }
  if (isPaidStatus(metadata)) {
    return "duplicate"
  }
  if (isPaymentExpired(metadata, now)) {
    return "ignore"
  }
  const amount = readableAmount(payload.transferAmount)
  const total = readableAmount(order.total)
  if (!Number.isFinite(amount) || !Number.isFinite(total) || amount !== total) {
    return "ignore"
  }
  return null
}

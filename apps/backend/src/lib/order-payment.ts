export const PAYMENT_HOLD_MS = 10 * 60 * 1000
export const BANK_TRANSFER = "bank_transfer"

export type PaymentMetadata = Record<string, unknown> | null | undefined

export function metadataText(metadata: PaymentMetadata, key: string) {
  const value = metadata?.[key]
  if (typeof value === "string") return value
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return ""
}

export function readableAmount(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : Number.NaN
  }
  if (value && typeof value === "object" && "numeric" in value) {
    return readableAmount((value as { numeric?: unknown }).numeric)
  }
  return Number.NaN
}

export function paymentPrefix() {
  const prefix = (process.env.SEPAY_PAYMENT_PREFIX || "PG").trim().toUpperCase()
  return prefix || "PG"
}

export function paymentCodeFromDisplayId(displayId: number | string | null | undefined) {
  const numeric = typeof displayId === "number" ? displayId : Number(displayId)
  if (!Number.isInteger(numeric) || numeric <= 0) return ""
  return `${paymentPrefix()}${String(numeric).padStart(8, "0")}`
}

export function displayIdFromPaymentCode(code: string) {
  const prefix = paymentPrefix()
  const normalized = code.trim().toUpperCase()
  if (!normalized.startsWith(prefix)) return null
  const suffix = normalized.slice(prefix.length)
  if (!/^\d{8,}$/.test(suffix)) return null
  const displayId = Number(suffix)
  return Number.isInteger(displayId) && displayId > 0 ? displayId : null
}

export function paymentStatusOf(metadata: PaymentMetadata) {
  return metadataText(metadata, "payment_status") || metadataText(metadata, "mock_payment_status")
}

export function isPaidStatus(metadata: PaymentMetadata) {
  const status = paymentStatusOf(metadata)
  return status === "paid" || status === "pending_refund" || status === "refunded"
}

export function isRefundedStatus(metadata: PaymentMetadata) {
  return paymentStatusOf(metadata) === "refunded"
}

export function isPendingRefundStatus(metadata: PaymentMetadata) {
  return paymentStatusOf(metadata) === "pending_refund"
}

export function markRefundedBlockReason(metadata: PaymentMetadata) {
  if (isRefundedStatus(metadata)) return null
  if (!isPendingRefundStatus(metadata)) {
    return "Đơn này không chờ hoàn tiền."
  }
  return null
}

export function needsCancelRefund(metadata: PaymentMetadata) {
  return (
    metadataText(metadata, "payment_method") === BANK_TRANSFER &&
    paymentStatusOf(metadata) === "paid"
  )
}

export type CancelRefundInput = {
  refund_bank_name?: string
  refund_account_number?: string
  refund_account_name?: string
}

export function refundAccountBlockReason(refund: CancelRefundInput, message: string) {
  const bank = (refund.refund_bank_name || "").trim()
  const account = (refund.refund_account_number || "").trim()
  const name = (refund.refund_account_name || "").trim()
  if (!bank || !account || !name) {
    return message
  }
  return null
}

export function cancelRefundBlockReason(
  metadata: PaymentMetadata,
  refund: CancelRefundInput
) {
  if (!needsCancelRefund(metadata)) return null
  return refundAccountBlockReason(
    refund,
    "Đơn đã thanh toán, cần ngân hàng, số tài khoản và tên chủ tài khoản để hoàn tiền."
  )
}

export function returnRefundAccountBlockReason(refund: CancelRefundInput) {
  return refundAccountBlockReason(
    refund,
    "Cần ngân hàng, số tài khoản và tên chủ tài khoản để hoàn tiền hàng."
  )
}

export function expiresAtMs(metadata: PaymentMetadata) {
  const raw = metadataText(metadata, "payment_expires_at")
  if (!raw) return Number.NaN
  return Date.parse(raw)
}

export function isPaymentExpired(metadata: PaymentMetadata, now = Date.now()) {
  const expires = expiresAtMs(metadata)
  return Number.isFinite(expires) && now >= expires
}

export function vietqrUrl(input: {
  account: string
  bank: string
  amount: number
  code: string
}) {
  const params = new URLSearchParams({
    acc: input.account,
    bank: input.bank,
    amount: String(input.amount),
    des: input.code,
  })
  return `https://vietqr.app/img?${params.toString()}`
}

export function sepayConfig() {
  return {
    bankCode: (process.env.SEPAY_BANK_CODE || "").trim(),
    bankAccount: (process.env.SEPAY_BANK_ACCOUNT || "").trim(),
    accountName: (process.env.SEPAY_ACCOUNT_NAME || "").trim(),
    apiKey: (process.env.SEPAY_API_KEY || "").trim(),
  }
}

"use client"

import React, { useEffect, useRef, useState } from "react"
import { getMedusaOrderPayment, type OrderPaymentView } from "@/lib/medusa-customer"
import { formatVnd } from "@/components/account/OrderBreakdownView"

function remainingLabel(expiresAt: string | null, now: number) {
  if (!expiresAt) return ""
  const left = Date.parse(expiresAt) - now
  if (!Number.isFinite(left) || left <= 0) return "00:00"
  const total = Math.floor(left / 1000)
  const minutes = String(Math.floor(total / 60)).padStart(2, "0")
  const seconds = String(total % 60).padStart(2, "0")
  return `${minutes}:${seconds}`
}

export function SepayPaymentPanel({
  orderId,
  method,
  onPaid,
  onExpired,
}: {
  orderId: string
  method: string
  onPaid?: () => void
  onExpired?: () => void
}) {
  const [payment, setPayment] = useState<OrderPaymentView | null>(null)
  const [error, setError] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const onPaidRef = useRef(onPaid)
  const onExpiredRef = useRef(onExpired)
  onPaidRef.current = onPaid
  onExpiredRef.current = onExpired

  useEffect(() => {
    if (method !== "bank_transfer") return
    let active = true

    async function load() {
      try {
        const next = await getMedusaOrderPayment(orderId)
        if (!active) return
        setPayment(next)
        setError("")
        if (next.paid) onPaidRef.current?.()
        if (next.expired) onExpiredRef.current?.()
      } catch {
        if (active) setError("Không tải được mã thanh toán. Vui lòng tải lại trang khi đang đăng nhập.")
      }
    }

    void load()
    const poll = window.setInterval(() => {
      void load()
    }, 3000)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)

    return () => {
      active = false
      window.clearInterval(poll)
      window.clearInterval(tick)
    }
  }, [orderId, method])

  if (method !== "bank_transfer") return null

  return (
    <div className="mt-6 mx-auto max-w-md rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-left">
      <p className="text-xs font-bold text-[#111827]">Chuyển khoản SePay / VietQR</p>
      <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
        Quét mã bằng app ngân hàng. Đơn được giữ 10 phút. Hệ thống tự xác nhận khi nhận được tiền.
      </p>
      {payment?.paid ? (
        <p className="mt-3 text-xs font-semibold text-[#16A34A]">Đơn này đã được thanh toán.</p>
      ) : null}
      {payment?.expired ? (
        <p className="mt-3 text-xs font-semibold text-[#DC2626]">Hết hạn thanh toán. Đơn đã được hủy.</p>
      ) : null}
      {error ? <p className="mt-3 text-xs font-semibold text-[#DC2626]">{error}</p> : null}
      {payment && !payment.paid && !payment.expired ? (
        <>
          <p className="mt-3 text-xs font-bold text-[#111827] tabular-nums">
            Còn {remainingLabel(payment.expires_at, now)}
          </p>
          {payment.qr_url ? (
            <img
              src={payment.qr_url}
              alt="Mã QR chuyển khoản"
              width={220}
              height={220}
              className="mx-auto mt-3 rounded-xl border border-[#CBD5E1] bg-white"
            />
          ) : null}
          <dl className="mt-3 space-y-1 text-xs text-[#64748B]">
            <div className="flex justify-between gap-3">
              <dt>Số tiền</dt>
              <dd className="font-bold text-[#111827] tabular-nums">{formatVnd(payment.amount)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Ngân hàng</dt>
              <dd className="font-semibold text-[#111827]">{payment.bank_code}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Số tài khoản</dt>
              <dd className="font-mono font-semibold text-[#111827]">{payment.account_number}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Chủ tài khoản</dt>
              <dd className="font-semibold text-[#111827]">{payment.account_name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Nội dung</dt>
              <dd className="font-mono font-semibold text-[#111827]">{payment.code}</dd>
            </div>
          </dl>
        </>
      ) : null}
    </div>
  )
}

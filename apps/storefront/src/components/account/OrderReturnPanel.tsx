'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { storeApi } from '@/lib/api'
import type { Order } from '@/types/storefront'

type ReturnItemState = {
  id: string
  remaining_quantity: number
  combo: boolean
}

function hideReturnAction(status: Order['status']) {
  return status === 'pending' || status === 'confirmed' || status === 'shipping'
}

export function OrderReturnPanel({
  order,
  onRequested,
}: {
  order: Order
  onRequested: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [eligible, setEligible] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [lines, setLines] = useState<ReturnItemState[]>([])
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [unusedWithTags, setUnusedWithTags] = useState(false)
  const [note, setNote] = useState('')
  const [refundBankName, setRefundBankName] = useState('')
  const [refundAccountNumber, setRefundAccountNumber] = useState('')
  const [refundAccountName, setRefundAccountName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setOpen(false)
    storeApi
      .getOrderReturnState(order.id)
      .then((state) => {
        if (cancelled) return
        setEligible(state.eligible)
        setReason(state.reason)
        setLines(state.items.filter((item) => item.remaining_quantity > 0))
        const initial: Record<string, number> = {}
        for (const item of state.items) {
          if (item.remaining_quantity > 0) {
            initial[item.id] = item.combo ? item.remaining_quantity : 0
          }
        }
        setSelected(initial)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setEligible(false)
        setReason(err instanceof Error ? err.message : 'Không tải được điều kiện trả hàng.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [order.id])

  const titleByLine = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of order.items) {
      if (item.lineId) map.set(item.lineId, item.title)
    }
    return map
  }, [order.items])

  const chosen = lines
    .map((line) => ({ id: line.id, quantity: selected[line.id] || 0 }))
    .filter((item) => item.quantity > 0)

  if (hideReturnAction(order.status) && !done) {
    return null
  }

  const requested = done || order.status === 'return_requested'
  const canOpen = eligible && lines.length > 0 && !requested
  const disabledReason = requested
    ? 'Đã gửi yêu cầu trả hàng.'
    : reason || 'Đơn này không trả hàng được.'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {requested ? (
          <p className="text-xs text-[#64748B] mr-auto">
            Đã gửi yêu cầu trả hàng. Kho sẽ nhận và kiểm hàng trên hệ thống quản trị.
          </p>
        ) : null}
        <button
          type="button"
          disabled={loading || !canOpen}
          title={!canOpen && !loading ? disabledReason : undefined}
          onClick={() => setOpen((current) => !current)}
          className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#111827] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Đang kiểm tra...' : open ? 'Đóng form trả hàng' : 'Trả hàng'}
        </button>
      </div>

      {!canOpen && !loading && !requested && reason ? (
        <p className="text-xs text-[#64748B] text-right">{reason}</p>
      ) : null}

      {open && canOpen ? (
        <form
          className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3 text-xs"
          onSubmit={async (event) => {
            event.preventDefault()
            if (!unusedWithTags) {
              setError('Cần xác nhận hàng còn tem và chưa dùng.')
              return
            }
            if (!chosen.length) {
              setError('Chọn ít nhất một món để trả.')
              return
            }
            if (!refundBankName.trim() || !refundAccountNumber.trim() || !refundAccountName.trim()) {
              setError('Cần ngân hàng, số tài khoản và tên chủ tài khoản để hoàn tiền hàng.')
              return
            }
            setSubmitting(true)
            setError(null)
            try {
              await storeApi.requestOrderReturn(order.id, {
                items: chosen,
                unused_with_tags: true,
                note: note.trim() || undefined,
                refund_bank_name: refundBankName.trim(),
                refund_account_number: refundAccountNumber.trim(),
                refund_account_name: refundAccountName.trim(),
              })
              setDone(true)
              setOpen(false)
              onRequested()
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Không gửi được yêu cầu trả hàng.')
            } finally {
              setSubmitting(false)
            }
          }}
        >
          <p className="font-bold text-[#111827]">Yêu cầu trả hàng</p>
          <p className="text-[#64748B]">
            Chỉ trả trong 30 ngày từ ngày giao. Combo trả cả dòng. Bộ Gear-Finder trả từng món. Chỉ hoàn tiền hàng, phí giao không hoàn.
          </p>
          <div className="space-y-2">
            {lines.map((line) => {
              const title = titleByLine.get(line.id) || line.id
              if (line.combo) {
                return (
                  <label key={line.id} className="flex items-center gap-2 text-[#111827]">
                    <input
                      type="checkbox"
                      checked={(selected[line.id] || 0) === line.remaining_quantity}
                      onChange={(event) =>
                        setSelected((current) => ({
                          ...current,
                          [line.id]: event.target.checked ? line.remaining_quantity : 0,
                        }))
                      }
                    />
                    <span>
                      {title} · combo, trả cả dòng ({line.remaining_quantity})
                    </span>
                  </label>
                )
              }
              return (
                <label key={line.id} className="flex items-center justify-between gap-3 text-[#111827]">
                  <span className="min-w-0 truncate">{title}</span>
                  <input
                    type="number"
                    min={0}
                    max={line.remaining_quantity}
                    value={selected[line.id] || 0}
                    onChange={(event) =>
                      setSelected((current) => ({
                        ...current,
                        [line.id]: Math.max(
                          0,
                          Math.min(line.remaining_quantity, Number(event.target.value) || 0)
                        ),
                      }))
                    }
                    className="w-16 rounded-lg border border-[#CBD5E1] px-2 py-1 tabular-nums"
                  />
                </label>
              )
            })}
          </div>
          <label className="flex items-start gap-2 text-[#111827]">
            <input
              type="checkbox"
              checked={unusedWithTags}
              onChange={(event) => setUnusedWithTags(event.target.checked)}
              className="mt-0.5"
            />
            <span>Hàng còn tem, chưa dùng ngoài trời.</span>
          </label>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            placeholder="Ghi chú thêm nếu cần"
            className="w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs"
            rows={2}
          />
          <p className="text-[#64748B]">Nhập tài khoản nhận hoàn tiền hàng.</p>
          <label className="block font-bold text-[#111827]">
            Ngân hàng
            <input
              value={refundBankName}
              onChange={(event) => setRefundBankName(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-medium"
            />
          </label>
          <label className="block font-bold text-[#111827]">
            Số tài khoản
            <input
              value={refundAccountNumber}
              onChange={(event) => setRefundAccountNumber(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-medium"
            />
          </label>
          <label className="block font-bold text-[#111827]">
            Tên chủ tài khoản
            <input
              value={refundAccountName}
              onChange={(event) => setRefundAccountName(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-medium"
            />
          </label>
          {error ? <p className="font-semibold text-[#DC2626]">{error}</p> : null}
          <button
            type="submit"
            disabled={submitting}
            className="px-3.5 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-[#ea580c] disabled:opacity-50"
          >
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu trả hàng'}
          </button>
        </form>
      ) : null}
    </div>
  )
}

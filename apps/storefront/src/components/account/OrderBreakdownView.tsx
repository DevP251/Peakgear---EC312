'use client'

import React from 'react'
import Image from 'next/image'
import type { Order, OrderItem, OrderStatus } from '@/types/storefront'

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  pending: {
    label: 'Chờ xác nhận',
    badgeClass: 'bg-[#FACC15]/20 text-[#111827] border-[#FACC15]',
    dotClass: 'bg-[#F97316]',
  },
  confirmed: {
    label: 'Đã xác nhận',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-600',
  },
  shipping: {
    label: 'Đang giao hàng',
    badgeClass: 'bg-[#F97316]/10 text-[#F97316] border-[#F97316]/30',
    dotClass: 'bg-[#F97316]',
  },
  completed: {
    label: 'Hoàn tất',
    badgeClass: 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30',
    dotClass: 'bg-[#16A34A]',
  },
  cancelled: {
    label: 'Đã hủy',
    badgeClass: 'bg-red-50 text-[#DC2626] border-red-200',
    dotClass: 'bg-[#DC2626]',
  },
  returned: {
    label: 'Đã trả hàng',
    badgeClass: 'bg-slate-100 text-[#111827] border-[#CBD5E1]',
    dotClass: 'bg-[#64748B]',
  },
  partially_returned: {
    label: 'Trả một phần',
    badgeClass: 'bg-[#FACC15]/20 text-[#111827] border-[#FACC15]',
    dotClass: 'bg-[#F97316]',
  },
}

export function formatPaymentMethodLabel(method: string): string {
  switch (method) {
    case 'cod':
      return 'Thanh toán khi nhận hàng (COD)'
    case 'bank_transfer':
      return 'Chuyển khoản SePay / VietQR'
    case 'ewallet':
    case 'vnpay':
    case 'card':
      return 'Chuyển khoản SePay / VietQR'
    default:
      return method.toUpperCase()
  }
}

export function formatPaymentStateLabel(method: string, paymentStatus?: string): string | null {
  if (paymentStatus === 'refunded') return 'Đã hoàn tiền'
  if (paymentStatus === 'pending_refund') return 'Chờ hoàn tiền'
  if (method === 'cod' || paymentStatus === 'cod') return 'Thanh toán khi nhận hàng'
  if (paymentStatus === 'paid') return 'Đã thanh toán'
  if (method === 'bank_transfer' || method === 'ewallet' || paymentStatus === 'unpaid') {
    return 'Chưa thanh toán'
  }
  return null
}

export function PaymentStateBadge({
  method,
  paymentStatus,
}: {
  method: string
  paymentStatus?: string
}) {
  const label = formatPaymentStateLabel(method, paymentStatus)
  if (!label) return null
  const paid = label === 'Đã thanh toán'
  const refunded = label === 'Đã hoàn tiền'
  const pendingRefund = label === 'Chờ hoàn tiền'
  const cod = label === 'Thanh toán khi nhận hàng'
  const badgeClass = paid
    ? 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30'
    : refunded || pendingRefund || cod
      ? 'bg-slate-100 text-[#111827] border-[#CBD5E1]'
      : 'bg-[#FACC15]/20 text-[#111827] border-[#FACC15]'
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-bold ${badgeClass}`}>
      {label}
    </span>
  )
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status] || ORDER_STATUS_META.pending
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  )
}

export function OrderItemsBreakdown({ order }: { order: Order }) {
  const bundleMap = new Map<string, { title: string; rate?: number; items: OrderItem[] }>()
  const standalone: OrderItem[] = []

  for (const it of order.items || []) {
    if (it.bundleId) {
      const existing = bundleMap.get(it.bundleId) || {
        title: it.bundleTitle || 'Gói Smart Bundle',
        rate: it.bundleDiscountRate,
        items: [],
      }
      existing.items.push(it)
      bundleMap.set(it.bundleId, existing)
    } else {
      standalone.push(it)
    }
  }

  return (
    <div className="space-y-4">
      {Array.from(bundleMap.entries()).map(([bId, grp]) => {
        const grpSub = grp.items.reduce((acc, i) => acc + i.unit_price * i.quantity, 0)
        const disc = grp.rate ? Math.round((grpSub * grp.rate) / 100) : order.discount_total
        return (
          <div key={bId} className="rounded-2xl border-2 border-[#111827] overflow-hidden bg-[#F8FAFC]">
            <div className="bg-[#111827] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[#FACC15]" />
                <span className="font-bold text-[#FACC15] uppercase tracking-wide">
                  Cụm Smart Bundle: {grp.title}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] tabular-nums">
                  {grp.items.length} món
                </span>
              </div>
              {disc > 0 && (
                <span className="text-[11px] font-bold text-[#16A34A] bg-white/10 px-2 py-0.5 rounded tabular-nums">
                  Đã giảm {grp.rate ? `${grp.rate}%` : ''} (-{formatVnd(disc)})
                </span>
              )}
            </div>

            <div className="divide-y divide-[#CBD5E1]/60">
              {grp.items.map((item, idx) => (
                <div key={idx} className="p-3.5 flex items-center gap-3 text-xs">
                  <div className="relative size-12 rounded-lg bg-white border border-[#CBD5E1] overflow-hidden shrink-0">
                    <Image
                      src={item.thumbnail || '/images/placeholder.svg'}
                      alt={item.title}
                      fill
                      sizes="48px"
                      className="object-contain p-1"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[#111827] truncate">{item.title}</p>
                    <p className="text-[11px] text-[#64748B] tabular-nums">
                      SL: {item.quantity} × {formatVnd(item.unit_price)}
                    </p>
                  </div>
                  <span className="font-bold text-[#111827] tabular-nums shrink-0">
                    {formatVnd(item.unit_price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )
      })}

      {standalone.length > 0 && (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white divide-y divide-[#CBD5E1]/60">
          {standalone.map((item, idx) => (
            <div key={idx} className="p-3.5 flex items-center gap-3 text-xs">
              <div className="relative size-12 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] overflow-hidden shrink-0">
                <Image
                  src={item.thumbnail || '/images/placeholder.svg'}
                  alt={item.title}
                  fill
                  sizes="48px"
                  className="object-contain p-1"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-[#111827] truncate">{item.title}</p>
                <p className="text-[11px] text-[#64748B] tabular-nums">
                  {item.sku ? `SKU: ${item.sku} • ` : ''}SL: {item.quantity} × {formatVnd(item.unit_price)}
                </p>
              </div>
              <span className="font-bold text-[#111827] tabular-nums shrink-0">
                {formatVnd(item.unit_price * item.quantity)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

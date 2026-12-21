"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { Order } from "@/types/storefront";
import { SepayPaymentPanel } from "@/components/checkout/SepayPaymentPanel";
import {
  OrderStatusBadge,
  PaymentStateBadge,
  OrderItemsBreakdown,
  formatPaymentMethodLabel,
  formatVnd,
} from "@/components/account/OrderBreakdownView";

interface OrderConfirmedViewProps {
  initialOrder: Order | null;
  orderIdParam?: string;
}

const CHECKOUT_STEPS = [
  "1. Giao nhận",
  "2. Vận chuyển",
  "3. Thanh toán & VAT",
  "4. Xác nhận & Pháp lý",
  "5. Đặt hàng thành công",
];

export function OrderConfirmedView({ initialOrder, orderIdParam }: OrderConfirmedViewProps) {
  const [order, setOrder] = useState<Order | null>(initialOrder);

  useEffect(() => {
    if (order) return;
    try {
      const specificKey = orderIdParam ? `pg_order_${orderIdParam}` : null;
      const stored =
        (specificKey && sessionStorage.getItem(specificKey)) ||
        sessionStorage.getItem("pg_last_order");
      if (stored) {
        const parsed = JSON.parse(stored) as Order;
        if (!orderIdParam || parsed.id === orderIdParam) {
          setOrder(parsed);
        }
      }
    } catch {
      // ignore storage read errors
    }
  }, [order, orderIdParam]);

  const orderId = order?.id || orderIdParam || "PG-2026-NEW";

  return (
    <div className="bg-[#F8FAFC] py-10 lg:py-14 min-h-screen">
      <div className="pg-container">
        {/* 5-STEP STEPPER AT STEP 5 COMPLETE */}
        <div className="max-w-4xl mx-auto mb-8">
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-4 shadow-xs">
            <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              {CHECKOUT_STEPS.map((label, idx) => {
                const isFinal = idx === 4;
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl font-bold ${
                      isFinal
                        ? "bg-[#16A34A] text-white"
                        : "bg-[#16A34A]/10 text-[#16A34A]"
                    }`}
                  >
                    <span className="size-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                      ✓
                    </span>
                    <span className="truncate">{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        <div className="max-w-4xl mx-auto">
          {/* Success Header Card */}
          <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-10 shadow-xs text-center mb-8">
            <div className="w-16 h-16 bg-[#16A34A]/10 border border-[#16A34A]/20 rounded-full flex items-center justify-center mx-auto mb-4 text-[#16A34A]">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <span className="inline-block px-3 py-1 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-xs font-bold mb-3">
              Bước 5/5 — Hoàn tất đặt hàng
            </span>

            <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mb-2">
              Cảm Ơn Quý Khách Đã Đặt Hàng Tại PeakGear!
            </h1>
            <p className="text-sm text-[#64748B] max-w-lg mx-auto mb-6">
              Đơn hàng đã được ghi nhận vào hệ thống điều phối kho vận và sẵn sàng xác nhận giao hàng.
            </p>

            <div className="inline-flex flex-wrap items-center justify-center gap-3 p-3.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded-2xl text-xs">
              <span className="text-[#64748B]">Mã đơn hàng:</span>
              <span className="font-mono font-black text-[#111827] text-sm">{orderId}</span>
              {order && <OrderStatusBadge status={order.status} />}
              {order ? (
                <PaymentStateBadge method={order.payment_method} paymentStatus={order.payment_status} />
              ) : null}
            </div>

            {/* Primary Navigation CTAs */}
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                href="/account/orders"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl text-xs font-bold bg-[#111827] text-white hover:bg-[#F97316] transition-colors"
              >
                Theo dõi đơn hàng trong Tài khoản
              </Link>
              <Link
                href="/collections/all"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl text-xs font-bold bg-[#F97316] text-white hover:bg-[#ea580c] transition-colors"
              >
                Tiếp tục mua sắm
              </Link>
            </div>

            {order ? (
              <SepayPaymentPanel
                orderId={order.id}
                method={order.payment_method}
                onPaid={() =>
                  setOrder((current) =>
                    current ? { ...current, payment_status: "paid" } : current
                  )
                }
                onExpired={() =>
                  setOrder((current) =>
                    current ? { ...current, status: "cancelled" } : current
                  )
                }
              />
            ) : null}
          </div>

          {/* Detailed Invoice Summary */}
          {order && (
            <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs mb-8 space-y-6">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#111827] pb-3 border-b border-[#CBD5E1]">
                Hóa Đơn Tóm Tắt Đơn Hàng
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                <div className="space-y-1">
                  <span className="text-[#64748B] block">Người nhận hàng:</span>
                  <div className="font-bold text-sm text-[#111827]">{order.customer.first_name}</div>
                  <div className="font-semibold text-[#111827] tabular-nums">{order.customer.phone}</div>
                  <div className="text-[#64748B]">{order.customer.email}</div>
                </div>

                <div className="space-y-1">
                  <span className="text-[#64748B] block">Địa chỉ giao nhận &amp; Vận chuyển:</span>
                  <div className="font-semibold text-[#111827]">{order.shipping_address.address_1}</div>
                  <div className="text-[#64748B]">
                    {order.shipping_address.province}, {order.shipping_address.city}
                  </div>
                  <div className="text-[#16A34A] font-semibold">
                    {order.shipping_method.name} • {formatPaymentMethodLabel(order.payment_method)}
                  </div>
                </div>
              </div>

              {order.vatInvoice && (
                <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs space-y-1">
                  <p className="font-bold text-[#111827]">Thông tin xuất Hóa đơn điện tử (VAT):</p>
                  <p>
                    Đơn vị: <strong>{order.vatInvoice.companyName}</strong> • MST:{" "}
                    <span className="font-mono font-bold">{order.vatInvoice.taxId}</span> • Email nhận:{" "}
                    {order.vatInvoice.email}
                  </p>
                </div>
              )}

              <div>
                <span className="text-xs font-bold text-[#111827] block mb-3">
                  Chi tiết sản phẩm &amp; Cụm Smart Bundle:
                </span>
                <OrderItemsBreakdown order={order} />
              </div>

              <div className="pt-4 border-t border-[#CBD5E1] space-y-2 text-xs">
                <div className="flex justify-between text-[#64748B]">
                  <span>Tạm tính hàng hóa</span>
                  <span className="tabular-nums font-semibold text-[#111827]">{formatVnd(order.subtotal)}</span>
                </div>
                {order.discount_total > 0 && (
                  <div className="flex justify-between text-[#16A34A] font-semibold">
                    <span>Chiết khấu gói Smart Bundle</span>
                    <span className="tabular-nums">-{formatVnd(order.discount_total)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#64748B]">
                  <span>Phí vận chuyển</span>
                  <span className="tabular-nums font-semibold text-[#111827]">
                    {order.shipping_total === 0 ? "Miễn phí (0 đ)" : formatVnd(order.shipping_total)}
                  </span>
                </div>
                <div className="pt-3 border-t border-[#CBD5E1] flex justify-between items-baseline">
                  <div>
                    <span className="text-sm font-bold text-[#111827]">Tổng thanh toán cuối cùng:</span>
                    <div className="text-[11px] text-[#16A34A]">Đã bao gồm thuế GTGT (VAT 8%)</div>
                  </div>
                  <span className="text-2xl font-black text-[#F97316] tabular-nums">
                    {formatVnd(order.total)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

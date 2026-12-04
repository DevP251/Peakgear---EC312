"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { Order } from "@/types/storefront";
import { SITE_LEGAL } from "@/config/site-legal";

interface OrderConfirmedViewProps {
  initialOrder: Order | null;
  orderIdParam?: string;
}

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

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
  };

  const orderId = order?.id || orderIdParam || "PG-DON-HANG-MOI";

  return (
    <div className="bg-[#F8FAFC] py-12 lg:py-16 min-h-screen">
      <div className="pg-container">
        <div className="max-w-4xl mx-auto">
          {/* Success Card */}
          <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-10 shadow-xs text-center mb-8">
            <div className="w-16 h-16 bg-[#16A34A]/10 border border-[#16A34A]/20 rounded-full flex items-center justify-center mx-auto mb-4 text-[#16A34A]">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <span className="inline-block px-3 py-1 rounded-full bg-slate-100 text-[#111827] text-xs font-semibold mb-3">
              Giao dịch thành công
            </span>

            <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mb-2">
              Cảm Ơn Quý Khách Đã Đặt Hàng!
            </h1>
            <p className="text-sm text-[#64748B] max-w-lg mx-auto mb-6">
              Đơn hàng của quý khách đã được tiếp nhận vào hệ thống kho vận PeakGear và đang được nhân viên chuẩn bị đóng gói.
            </p>

            <div className="inline-flex items-center gap-2 p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl text-xs font-mono">
              <span className="text-[#64748B]">Mã đơn hàng:</span>
              <span className="font-bold text-[#111827] text-sm">{orderId}</span>
            </div>
          </div>

          {/* Order Details Card */}
          {order ? (
            <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs mb-8">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#111827] pb-3 border-b border-[#CBD5E1] mb-5">
                Thông Tin Chi Tiết Đơn Hàng
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs mb-6">
                <div>
                  <span className="text-[#64748B] block mb-1">Người nhận hàng:</span>
                  <div className="font-bold text-[#111827]">{order.customer.first_name}</div>
                  <div className="text-[#64748B]">{order.customer.phone}</div>
                  <div className="text-[#64748B]">{order.customer.email}</div>
                </div>

                <div>
                  <span className="text-[#64748B] block mb-1">Địa chỉ nhận hàng:</span>
                  <div className="font-semibold text-[#111827]">{order.shipping_address.address_1}</div>
                  <div className="text-[#64748B]">
                    {order.shipping_address.province}, {order.shipping_address.city}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs pt-4 border-t border-[#CBD5E1]/60 mb-6">
                <div>
                  <span className="text-[#64748B] block mb-1">Phương thức vận chuyển:</span>
                  <div className="font-semibold text-[#111827]">{order.shipping_method.name}</div>
                  <div className="text-[#16A34A] font-medium mt-0.5">
                    {order.shipping_total === 0 ? "Miễn phí vận chuyển" : `Phí vận chuyển: ${formatPrice(order.shipping_total)}`}
                  </div>
                </div>

                <div>
                  <span className="text-[#64748B] block mb-1">Phương thức thanh toán:</span>
                  <div className="font-semibold text-[#111827] uppercase">
                    {order.payment_method === "cod"
                      ? "Thanh toán khi nhận hàng (COD)"
                      : order.payment_method === "bank_transfer"
                      ? "Chuyển khoản VietQR"
                      : "Thẻ ngân hàng"}
                  </div>
                  <div className="text-[#64748B] mt-0.5">
                    {order.payment_status === "captured" ? "Đã thanh toán" : "Chờ thanh toán khi nhận hàng"}
                  </div>
                </div>
              </div>

              {order.items && order.items.length > 0 && (
                <div className="pt-4 border-t border-[#CBD5E1]/60 mb-6">
                  <span className="text-xs font-bold text-[#111827] block mb-3">Sản phẩm trong đơn:</span>
                  <div className="space-y-2 text-xs">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center py-1">
                        <span className="text-[#111827]">
                          {item.title} <span className="text-[#64748B]">x{item.quantity}</span>
                        </span>
                        <span className="font-semibold text-[#111827] tabular-nums">
                          {formatPrice(item.unit_price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#CBD5E1] space-y-2 text-xs">
                <div className="flex justify-between text-[#64748B]">
                  <span>Tạm tính hàng hóa</span>
                  <span className="tabular-nums font-semibold text-[#111827]">{formatPrice(order.subtotal)}</span>
                </div>
                {order.discount_total > 0 && (
                  <div className="flex justify-between text-[#16A34A] font-semibold">
                    <span>Ưu đãi gói Bundle</span>
                    <span className="tabular-nums">-{formatPrice(order.discount_total)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#64748B]">
                  <span>Phí vận chuyển</span>
                  <span className="tabular-nums font-semibold text-[#111827]">
                    {order.shipping_total === 0 ? "Miễn phí" : formatPrice(order.shipping_total)}
                  </span>
                </div>
                <div className="pt-3 border-t border-[#CBD5E1] flex justify-between items-baseline">
                  <div>
                    <span className="text-sm font-bold text-[#111827]">Tổng số tiền thanh toán:</span>
                    <div className="text-[11px] text-[#16A34A]">Đã bao gồm thuế GTGT (VAT 8%)</div>
                  </div>
                  <span className="text-2xl font-black text-[#111827] tabular-nums">
                    {formatPrice(order.total)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs mb-8 text-center">
              <p className="text-sm font-semibold text-[#111827] mb-1">
                Đơn hàng đang được xử lý tại hệ thống kho vận PeakGear
              </p>
              <p className="text-xs text-[#64748B]">
                Vui lòng kiểm tra email xác nhận đơn hàng hoặc liên hệ bộ phận hỗ trợ nếu bạn cần tra cứu thêm thông tin.
              </p>
            </div>
          )}

          {/* Customer Support Notice & Navigation */}
          <div className="bg-[#111827] text-white rounded-2xl p-6 text-center mb-8">
            <h3 className="text-sm font-bold uppercase tracking-wider mb-2 text-[#FACC15]">
              Hỗ Trợ Khách Hàng 24/7
            </h3>
            <p className="text-xs text-slate-300 mb-3">
              Nếu cần thay đổi địa chỉ hoặc thời gian nhận hàng, quý khách vui lòng liên hệ tổng đài:
            </p>
            <div className="text-base font-bold tracking-wider text-[#F97316]">
              HOTLINE: {SITE_LEGAL.hotline}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/collections/all"
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl text-xs font-bold bg-[#F97316] text-white hover:bg-[#ea580c] transition-colors"
            >
              Tiếp tục mua sắm trang bị
            </Link>
            <Link
              href="/policies/doi-tra-hoan-tien"
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-xl text-xs font-semibold bg-white border border-[#CBD5E1] text-[#111827] hover:bg-slate-50 transition-colors"
            >
              Chính sách đổi trả &amp; Bảo hành
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

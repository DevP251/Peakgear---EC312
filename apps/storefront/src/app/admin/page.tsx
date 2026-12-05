'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import type { AdminDashboardMetrics } from '@/types/storefront'
import { OrderStatusBadge, formatVnd } from '@/components/account/OrderBreakdownView'

export default function AdminOverviewPage() {
  const { session } = useAuth()
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [approvingId, setApprovingId] = useState<string | null>(null)

  const loadMetrics = useCallback(async () => {
    if (!session || session.role !== 'admin') return
    setLoading(true)
    try {
      const data = await storeApi.getAdminDashboardMetrics(session)
      setMetrics(data)
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => {
    loadMetrics()
  }, [loadMetrics])

  const handleQuickApprove = async (orderId: string) => {
    if (!session) return
    setApprovingId(orderId)
    try {
      await storeApi.updateOrderStatus(orderId, 'confirmed', session)
      await loadMetrics()
    } finally {
      setApprovingId(null)
    }
  }

  if (loading || !metrics) {
    return (
      <div className="py-16 text-center text-xs text-[#64748B]">
        Đang tổng hợp số liệu vận hành thực tế...
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
            TRUNG TÂM ĐIỀU HÀNH THƯƠNG MẠI ĐIỆN TỬ
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mt-0.5">
            Tổng Quan Vận Hành PeakGear
          </h1>
        </div>
        <div className="flex items-center gap-2.5 text-xs">
          <Link
            href="/admin/orders"
            className="px-4 py-2.5 rounded-xl bg-[#111827] text-white font-bold hover:bg-[#F97316] transition-colors"
          >
            Điều phối đơn hàng ({metrics.pendingOrdersCount} chờ duyệt)
          </Link>
        </div>
      </div>

      {/* 4 KPI CARDS (tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-semibold text-[#64748B]">Doanh thu thuần (VNĐ)</span>
          <p className="text-2xl font-black text-[#111827] tabular-nums mt-2">
            {formatVnd(metrics.netRevenue)}
          </p>
          <p className="text-[11px] text-[#16A34A] font-semibold mt-1.5">
            Đã trừ chiết khấu Bundle &amp; đơn hủy
          </p>
        </div>

        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-semibold text-[#64748B]">Tổng số đơn hàng</span>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="text-2xl font-black text-[#111827] tabular-nums">{metrics.totalOrders}</span>
            <span className="px-2 py-0.5 rounded-full bg-[#FACC15]/25 text-[#111827] text-[11px] font-bold tabular-nums">
              {metrics.pendingOrdersCount} chờ xác nhận
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1.5 tabular-nums">
            Đang giao: {metrics.shippingOrdersCount} • Hoàn tất: {metrics.completedOrdersCount}
          </p>
        </div>

        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-semibold text-[#64748B]">Giá trị đơn trung bình (AOV)</span>
          <p className="text-2xl font-black text-[#F97316] tabular-nums mt-2">{formatVnd(metrics.aov)}</p>
          <p className="text-[11px] text-[#64748B] mt-1.5">Tối ưu nhờ bán kèm gói Smart Bundle</p>
        </div>

        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-5 shadow-xs">
          <span className="text-xs font-semibold text-[#64748B]">Hoàn thành Smart Gear-Finder</span>
          <p className="text-2xl font-black text-[#16A34A] tabular-nums mt-2">
            {metrics.finderCompletionRate}%
          </p>
          <p className="text-[11px] text-[#64748B] mt-1.5">Tỷ lệ khách hoàn tất 10 câu lọc thuộc tính</p>
        </div>
      </div>

      {/* MIDDLE ROW: ACTIVITY PROGRESS BARS + LOW STOCK ALERTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Activity Breakdown */}
        <section className="lg:col-span-6 bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs">
          <div className="pb-4 mb-5 border-b border-[#CBD5E1] flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#111827]">
                Phân Bổ Doanh Thu &amp; Danh Mục Theo Hoạt Động
              </h2>
              <p className="text-xs text-[#64748B]">Tính trực tiếp từ dữ liệu đơn hàng &amp; 400 SKU thực tế</p>
            </div>
          </div>

          <div className="space-y-5">
            {metrics.activityBreakdown.map((item) => (
              <div key={item.activity} className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#111827] uppercase">{item.label}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[#64748B] font-mono text-[11px] tabular-nums">
                      {item.productCount} SKU
                    </span>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-bold text-[#111827]">{formatVnd(item.revenue)}</span>
                    <span className="text-[#64748B] ml-1.5">({item.sharePercent}%)</span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#F97316]"
                    style={{ width: `${Math.max(6, item.sharePercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Low Stock Alerts */}
        <section className="lg:col-span-6 bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs">
          <div className="pb-4 mb-4 border-b border-[#CBD5E1] flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#111827]">Cảnh Báo Tồn Kho Thấp (Low Stock)</h2>
              <p className="text-xs text-[#64748B]">Sản phẩm có tồn kho ≤ 10 hoặc hết hàng cần nhập bổ sung</p>
            </div>
            <Link href="/admin/products" className="text-xs font-bold text-[#F97316] hover:underline">
              Quản lý kho →
            </Link>
          </div>

          {metrics.lowStockProducts.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#16A34A] font-semibold">
              Toàn bộ 400 SKU đều đảm bảo định mức tồn kho an toàn (&gt; 10 sản phẩm).
            </p>
          ) : (
            <div className="divide-y divide-[#CBD5E1]/60 max-h-64 overflow-y-auto text-xs">
              {metrics.lowStockProducts.map((prod) => (
                <div key={prod.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-[#111827] truncate">{prod.name}</p>
                    <p className="text-[11px] font-mono text-[#64748B]">SKU: {prod.sku} • {prod.brand}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold tabular-nums shrink-0 ${
                      prod.stock <= 0
                        ? 'bg-red-50 text-[#DC2626] border border-red-200'
                        : 'bg-[#FACC15]/25 text-[#111827]'
                    }`}
                  >
                    {prod.stock <= 0 ? 'Hết hàng (0)' : `Còn ${prod.stock}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* RECENT ORDERS TABLE WITH 1-TAP APPROVE */}
      <section className="bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-xs">
        <div className="p-6 border-b border-[#CBD5E1] flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#111827]">Đơn Hàng Mới Nhất Cần Xử Lý</h2>
            <p className="text-xs text-[#64748B]">5 đơn hàng gần nhất — hỗ trợ duyệt nhanh 1 chạm</p>
          </div>
          <Link href="/admin/orders" className="text-xs font-bold text-[#F97316] hover:underline">
            Xem tất cả đơn →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] uppercase text-[#64748B]">
              <tr>
                <th className="py-3.5 px-5">Mã đơn</th>
                <th className="py-3.5 px-5">Khách hàng</th>
                <th className="py-3.5 px-5">Ngày đặt</th>
                <th className="py-3.5 px-5">Tổng tiền</th>
                <th className="py-3.5 px-5">Trạng thái</th>
                <th className="py-3.5 px-5 text-right">Thao tác nhanh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]/60">
              {metrics.recentOrders.map((order) => (
                <tr key={order.id} className="hover:bg-[#F8FAFC]/60">
                  <td className="py-3.5 px-5 font-mono font-bold text-[#111827]">{order.id}</td>
                  <td className="py-3.5 px-5">
                    <div className="font-bold text-[#111827]">{order.customer.first_name}</div>
                    <div className="text-[11px] text-[#64748B] tabular-nums">{order.customer.phone}</div>
                  </td>
                  <td className="py-3.5 px-5 text-[#64748B] tabular-nums">
                    {new Date(order.createdAt).toLocaleDateString('vi-VN')}
                  </td>
                  <td className="py-3.5 px-5 font-bold text-[#111827] tabular-nums">
                    {formatVnd(order.total)}
                  </td>
                  <td className="py-3.5 px-5">
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    {order.status === 'pending' ? (
                      <button
                        type="button"
                        disabled={approvingId === order.id}
                        onClick={() => handleQuickApprove(order.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white font-bold text-[11px] hover:brightness-105 disabled:opacity-50"
                      >
                        {approvingId === order.id ? 'Đang duyệt...' : 'Duyệt đơn ngay'}
                      </button>
                    ) : (
                      <Link
                        href="/admin/orders"
                        className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white font-semibold text-[#111827] hover:bg-slate-50 inline-block"
                      >
                        Chi tiết
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

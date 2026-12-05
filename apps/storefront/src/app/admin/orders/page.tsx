'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import type { Order, OrderStatus } from '@/types/storefront'
import {
  OrderStatusBadge,
  OrderItemsBreakdown,
  ORDER_STATUS_META,
  formatPaymentMethodLabel,
  formatVnd,
} from '@/components/account/OrderBreakdownView'

const STATUS_TABS: Array<{ key: OrderStatus | 'all'; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending', label: 'Chờ xác nhận' },
  { key: 'confirmed', label: 'Đã xác nhận' },
  { key: 'shipping', label: 'Đang giao hàng' },
  { key: 'completed', label: 'Hoàn tất' },
  { key: 'cancelled', label: 'Đã hủy' },
]

export default function AdminOrdersPage() {
  const { session } = useAuth()
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const loadOrders = useCallback(async () => {
    if (!session || session.role !== 'admin') return
    setLoading(true)
    try {
      const list = await storeApi.getAdminOrders({ status: statusFilter, search }, session)
      setOrders(list)
    } finally {
      setLoading(false)
    }
  }, [session, statusFilter, search])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (!session) return
    setUpdatingStatus(true)
    try {
      const updated = await storeApi.updateOrderStatus(orderId, nextStatus, session)
      setSelectedOrder((prev) => (prev?.id === orderId ? updated : prev))
      await loadOrders()
    } finally {
      setUpdatingStatus(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
          ĐIỀU PHỐI ĐƠN HÀNG &amp; VẬN ĐƠN
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mt-0.5">
          Quản Lý Đơn Hàng
        </h1>
      </div>

      {/* FILTER BAR */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#111827] text-white'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="w-full lg:w-72">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn PG-... hoặc SĐT khách"
            className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
          />
        </div>
      </div>

      {/* ORDERS TABLE */}
      <div className="bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#64748B]">Đang tải danh sách đơn hàng...</div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-xs text-[#64748B]">
            Không có đơn hàng nào khớp với điều kiện lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] uppercase text-[#64748B]">
                <tr>
                  <th className="py-3.5 px-5">Mã đơn</th>
                  <th className="py-3.5 px-5">Người nhận &amp; SĐT</th>
                  <th className="py-3.5 px-5">Thanh toán</th>
                  <th className="py-3.5 px-5">Số món</th>
                  <th className="py-3.5 px-5">Tổng thanh toán</th>
                  <th className="py-3.5 px-5">Trạng thái</th>
                  <th className="py-3.5 px-5 text-right">Cập nhật &amp; Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]/60">
                {orders.map((order) => {
                  const hasBundle = order.items.some((i) => Boolean(i.bundleId))
                  const hasVat = Boolean(order.vatInvoice)
                  return (
                    <tr key={order.id} className="hover:bg-[#F8FAFC]/70">
                      <td className="py-3.5 px-5">
                        <div className="font-mono font-black text-[#111827]">{order.id}</div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">
                          {new Date(order.createdAt).toLocaleString('vi-VN')}
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          {hasBundle && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F97316]/10 text-[#F97316] text-[10px] font-bold">
                              Có Bundle
                            </span>
                          )}
                          {hasVat && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#111827] text-[10px] font-bold">
                              Xuất VAT
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-[#111827]">{order.customer.first_name}</div>
                        <div className="text-[11px] text-[#64748B] tabular-nums">{order.customer.phone}</div>
                        <div className="text-[11px] text-[#64748B] truncate max-w-[200px]">{order.customer.email}</div>
                      </td>
                      <td className="py-3.5 px-5 text-[#111827]">
                        {formatPaymentMethodLabel(order.payment_method)}
                      </td>
                      <td className="py-3.5 px-5 tabular-nums font-semibold">
                        {order.items.reduce((a, b) => a + b.quantity, 0)} món
                      </td>
                      <td className="py-3.5 px-5 font-black text-[#111827] tabular-nums">
                        {formatVnd(order.total)}
                      </td>
                      <td className="py-3.5 px-5">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <select
                            aria-label={`Đổi trạng thái đơn ${order.id}`}
                            value={order.status}
                            disabled={updatingStatus}
                            onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#111827] focus:outline-hidden focus:border-[#111827]"
                          >
                            {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {ORDER_STATUS_META[st].label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="px-3 py-1.5 rounded-lg bg-[#111827] text-white font-bold text-xs hover:bg-[#F97316] transition-colors"
                          >
                            Xem đơn
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ORDER DETAIL DRAWER / MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#111827]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Chi tiết đơn hàng ${selectedOrder.id}`}
        >
          <div className="fixed inset-0" onClick={() => setSelectedOrder(null)} />
          <div className="relative w-full max-w-2xl bg-white h-full shadow-2xl z-10 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#CBD5E1] flex items-center justify-between bg-[#F8FAFC]">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-mono text-lg font-black text-[#111827]">{selectedOrder.id}</h2>
                  <OrderStatusBadge status={selectedOrder.status} />
                </div>
                <p className="text-[11px] text-[#64748B] tabular-nums mt-0.5">
                  Tạo lúc: {new Date(selectedOrder.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="size-8 rounded-full bg-white border border-[#CBD5E1] text-sm font-bold text-[#64748B] hover:text-[#111827]"
                aria-label="Đóng chi tiết đơn"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
              {/* Status Switcher */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#111827]">Điều phối trạng thái đơn hàng</p>
                  <p className="text-[11px] text-[#64748B]">
                    Thay đổi tại đây sẽ đồng bộ tức thì sang mục Lịch sử đơn hàng của khách.
                  </p>
                </div>
                <select
                  value={selectedOrder.status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange(selectedOrder.id, e.target.value as OrderStatus)}
                  className="px-3.5 py-2 rounded-xl border border-[#111827] bg-white font-bold text-xs text-[#111827]"
                >
                  {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Customer, Shipping & VAT Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-[#CBD5E1] space-y-1.5">
                  <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#64748B]">
                    Người nhận &amp; Địa chỉ
                  </h3>
                  <p className="font-bold text-sm text-[#111827]">{selectedOrder.customer.first_name}</p>
                  <p className="tabular-nums font-semibold text-[#111827]">{selectedOrder.customer.phone}</p>
                  <p className="text-[#64748B]">{selectedOrder.customer.email}</p>
                  <p className="text-[#111827] pt-1 border-t border-[#CBD5E1]/60">
                    {selectedOrder.shipping_address.address_1}, {selectedOrder.shipping_address.province},{' '}
                    {selectedOrder.shipping_address.city}
                  </p>
                  {selectedOrder.note && (
                    <p className="text-[#F97316] font-medium">Ghi chú: {selectedOrder.note}</p>
                  )}
                </div>

                <div className="p-4 rounded-2xl border border-[#CBD5E1] space-y-1.5">
                  <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#64748B]">
                    Vận chuyển, Thanh toán &amp; Hóa đơn
                  </h3>
                  <p>
                    <strong>Vận chuyển:</strong> {selectedOrder.shipping_method.name}
                  </p>
                  <p>
                    <strong>Thanh toán:</strong> {formatPaymentMethodLabel(selectedOrder.payment_method)}
                  </p>
                  {selectedOrder.vatInvoice ? (
                    <div className="mt-2 pt-2 border-t border-[#CBD5E1]/60 space-y-1 bg-[#F8FAFC] p-2.5 rounded-xl">
                      <p className="font-bold text-[#111827]">Yêu cầu xuất Hóa đơn VAT:</p>
                      <p>Đơn vị: {selectedOrder.vatInvoice.companyName}</p>
                      <p className="font-mono">MST: {selectedOrder.vatInvoice.taxId}</p>
                      <p>Email HĐ: {selectedOrder.vatInvoice.email}</p>
                    </div>
                  ) : (
                    <p className="text-[#64748B] italic pt-1">Không yêu cầu xuất hóa đơn VAT công ty</p>
                  )}
                </div>
              </div>

              {/* Standalone + BundleCartGroup Breakdown */}
              <div>
                <h3 className="font-bold text-sm text-[#111827] mb-3">
                  Danh Sách Sản Phẩm &amp; Cụm Smart Bundle
                </h3>
                <OrderItemsBreakdown order={selectedOrder} />
              </div>

              {/* Financial Summary */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <div className="flex justify-between text-[#64748B]">
                  <span>Tạm tính hàng hóa</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {formatVnd(selectedOrder.subtotal)}
                  </span>
                </div>
                {selectedOrder.discount_total > 0 && (
                  <div className="flex justify-between text-[#16A34A] font-semibold">
                    <span>Chiết khấu Smart Bundle đã áp dụng</span>
                    <span className="tabular-nums">-{formatVnd(selectedOrder.discount_total)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#64748B]">
                  <span>Phí vận chuyển</span>
                  <span className="font-semibold text-[#111827] tabular-nums">
                    {selectedOrder.shipping_total === 0 ? 'Miễn phí (0 đ)' : formatVnd(selectedOrder.shipping_total)}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-[#CBD5E1] flex justify-between items-baseline">
                  <span className="text-sm font-bold text-[#111827]">Tổng thanh toán (đã gồm VAT 8%)</span>
                  <span className="text-xl font-black text-[#F97316] tabular-nums">
                    {formatVnd(selectedOrder.total)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

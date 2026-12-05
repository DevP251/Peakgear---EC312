'use client'

import React, { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import type { AdminCustomerRecord } from '@/types/storefront'
import { formatVnd } from '@/components/account/OrderBreakdownView'

export default function AdminCustomersPage() {
  const { session } = useAuth()
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session || session.role !== 'admin') return
    storeApi
      .getAdminCustomers(session)
      .then(setCustomers)
      .finally(() => setLoading(false))
  }, [session])

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
          HỒ SƠ KHÁCH HÀNG &amp; LỊCH SỬ CHI TIÊU
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mt-0.5">
          Quản Lý Khách Hàng ({customers.length})
        </h1>
      </div>

      <div className="bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#64748B]">Đang tải danh sách khách hàng...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] uppercase text-[#64748B]">
                <tr>
                  <th className="py-3.5 px-5">Khách hàng</th>
                  <th className="py-3.5 px-5">Email</th>
                  <th className="py-3.5 px-5">Số điện thoại</th>
                  <th className="py-3.5 px-5">Địa chỉ mặc định</th>
                  <th className="py-3.5 px-5">Số đơn đặt</th>
                  <th className="py-3.5 px-5">Tổng chi tiêu</th>
                  <th className="py-3.5 px-5">Ngày tham gia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]/60">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]/60">
                    <td className="py-3.5 px-5 font-bold text-[#111827]">{c.fullName}</td>
                    <td className="py-3.5 px-5 text-[#64748B]">{c.email}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums text-[#111827]">{c.phone || '—'}</td>
                    <td className="py-3.5 px-5 text-[#64748B] max-w-xs truncate">
                      {c.defaultAddress
                        ? `${c.defaultAddress.address}, ${c.defaultAddress.district}, ${c.defaultAddress.province}`
                        : 'Chưa lưu sổ địa chỉ'}
                    </td>
                    <td className="py-3.5 px-5 font-bold tabular-nums">{c.orderCount} đơn</td>
                    <td className="py-3.5 px-5 font-black text-[#F97316] tabular-nums">
                      {formatVnd(c.totalSpent)}
                    </td>
                    <td className="py-3.5 px-5 text-[#64748B] tabular-nums">
                      {new Date(c.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

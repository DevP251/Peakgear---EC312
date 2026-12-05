'use client'

import React, { useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import type { SiteOperationalSettings } from '@/types/storefront'

export default function AdminSettingsPage() {
  const { session } = useAuth()
  const [settings, setSettings] = useState<SiteOperationalSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  useEffect(() => {
    storeApi.getSiteSettings().then(setSettings)
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session || !settings) return
    setSaving(true)
    setSavedNotice(null)
    try {
      const updated = await storeApi.updateSiteSettings(settings, session)
      setSettings(updated)
      setSavedNotice('Đã lưu cấu hình vận hành & pháp lý trong phiên làm việc — áp dụng ngay cho Giỏ hàng & Checkout!')
    } finally {
      setSaving(false)
    }
  }

  if (!settings) {
    return <div className="py-16 text-center text-xs text-[#64748B]">Đang tải cấu hình hệ thống...</div>
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
          THÔNG TIN PHÁP NHÂN &amp; BIỂU PHÍ VẬN CHUYỂN
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mt-0.5">
          Cài Đặt Vận Hành &amp; Pháp Lý TMĐT
        </h1>
        <p className="text-xs text-[#64748B] mt-1">
          Đồng bộ gốc từ `src/config/site-legal.ts` (Nghị định 52/2013/NĐ-CP &amp; 85/2021/NĐ-CP).
        </p>
      </div>

      {savedNotice && (
        <div className="p-4 rounded-2xl bg-[#16A34A]/10 border border-[#16A34A]/30 text-xs font-bold text-[#16A34A]">
          {savedNotice}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6 text-xs">
        <div>
          <h2 className="text-sm font-extrabold text-[#111827] uppercase tracking-wider pb-3 mb-4 border-b border-[#CBD5E1]">
            1. Định Danh Pháp Lý Đơn Vị Vận Hành
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#111827] mb-1.5">Tên doanh nghiệp / Hộ kinh doanh</label>
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Mã số thuế (MST)</label>
              <input
                type="text"
                value={settings.taxId}
                onChange={(e) => setSettings({ ...settings, taxId: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-mono text-[#111827]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Hotline hỗ trợ</label>
              <input
                type="text"
                value={settings.hotline}
                onChange={(e) => setSettings({ ...settings, hotline: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-mono text-[#111827]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Email tiếp nhận hỗ trợ</label>
              <input
                type="text"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Khung giờ hoạt động</label>
              <input
                type="text"
                value={settings.operatingHours}
                onChange={(e) => setSettings({ ...settings, operatingHours: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#111827] mb-1.5">Địa chỉ trụ sở chính</label>
              <input
                type="text"
                value={settings.headquartersAddress}
                onChange={(e) => setSettings({ ...settings, headquartersAddress: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]"
              />
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-extrabold text-[#111827] uppercase tracking-wider pb-3 mb-4 border-b border-[#CBD5E1]">
            2. Ngưỡng Vận Chuyển &amp; Thuế GTGT (VNĐ)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Ngưỡng Freeship (đ)</label>
              <input
                type="number"
                min={0}
                step={50000}
                value={settings.freeShippingThreshold}
                onChange={(e) =>
                  setSettings({ ...settings, freeShippingThreshold: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-bold tabular-nums text-[#111827]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Phí giao tiêu chuẩn (đ)</label>
              <input
                type="number"
                min={0}
                step={5000}
                value={settings.flatShippingFee}
                onChange={(e) =>
                  setSettings({ ...settings, flatShippingFee: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-bold tabular-nums text-[#111827]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111827] mb-1.5">Phí giao nhanh 24h (đ)</label>
              <input
                type="number"
                min={0}
                step={5000}
                value={settings.expressShippingFee}
                onChange={(e) =>
                  setSettings({ ...settings, expressShippingFee: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-bold tabular-nums text-[#111827]"
              />
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-xl bg-[#F97316] text-white font-bold text-xs hover:bg-[#ea580c] transition-colors disabled:opacity-50"
          >
            {saving ? 'Đang lưu cấu hình...' : 'Lưu áp dụng cấu hình vận hành'}
          </button>
        </div>
      </form>
    </div>
  )
}

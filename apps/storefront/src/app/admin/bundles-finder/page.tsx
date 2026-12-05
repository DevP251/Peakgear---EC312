'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import type { Bundle, FinderQuestion, FinderPreviewResult } from '@/types/storefront'
import { formatVnd } from '@/components/account/OrderBreakdownView'

export default function AdminBundlesFinderPage() {
  const { session } = useAuth()
  const [activeTab, setActiveTab] = useState<'bundles' | 'finder'>('bundles')
  const [bundles, setBundles] = useState<Bundle[]>([])
  const [questions, setQuestions] = useState<FinderQuestion[]>([])
  const [previewOverview, setPreviewOverview] = useState<FinderPreviewResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingBundleId, setSavingBundleId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!session || session.role !== 'admin') return
    setLoading(true)
    try {
      const [bList, qList, pRes] = await Promise.all([
        storeApi.getAdminBundles(session),
        storeApi.getFinderConfig('outdoor'),
        storeApi.previewFinderMatch({ gear_groups: ['any'] }),
      ])
      setBundles(bList)
      setQuestions(qList)
      setPreviewOverview(pRes)
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleToggleBundle = async (bundleId: string) => {
    if (!session) return
    setSavingBundleId(bundleId)
    try {
      await storeApi.toggleBundleStatus(bundleId, session)
      await loadData()
    } finally {
      setSavingBundleId(null)
    }
  }

  const handleChangeDiscount = async (bundleId: string, discountPercent: number) => {
    if (!session) return
    setSavingBundleId(bundleId)
    try {
      await storeApi.updateBundleConfig(bundleId, { discountPercent }, session)
      await loadData()
    } finally {
      setSavingBundleId(null)
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-[#64748B]">
        Đang tải cấu hình Smart Bundle &amp; Gear-Finder...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
          BÁN HÀNG TƯ VẤN &amp; CẤU HÌNH COMBO
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mt-0.5">
          Quản Lý Smart Bundle &amp; Smart Gear-Finder
        </h1>
      </div>

      {/* TABS */}
      <div className="inline-flex p-1.5 rounded-2xl bg-white border border-[#CBD5E1] gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('bundles')}
          className={`px-4 py-2 rounded-xl font-bold transition-colors ${
            activeTab === 'bundles' ? 'bg-[#111827] text-white' : 'text-[#64748B] hover:text-[#111827]'
          }`}
        >
          Tab 1 — Quản lý Smart Bundle ({bundles.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('finder')}
          className={`px-4 py-2 rounded-xl font-bold transition-colors ${
            activeTab === 'finder' ? 'bg-[#111827] text-white' : 'text-[#64748B] hover:text-[#111827]'
          }`}
        >
          Tab 2 — Ma trận Smart Gear-Finder (Q01–Q10)
        </button>
      </div>

      {/* TAB 1: SMART BUNDLES */}
      {activeTab === 'bundles' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {bundles.map((bundle) => {
            const rate = bundle.discountPercent ?? bundle.discountPercentage
            return (
              <div
                key={bundle.id}
                className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        bundle.isCustomizable
                          ? 'bg-[#F97316]/10 text-[#F97316]'
                          : 'bg-[#111827] text-[#FACC15]'
                      }`}
                    >
                      {bundle.isCustomizable ? 'Customizable (Tùy chỉnh)' : 'Ready-made (Gói cố định)'}
                    </span>

                    <button
                      type="button"
                      disabled={savingBundleId === bundle.id}
                      onClick={() => handleToggleBundle(bundle.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        bundle.isAvailable
                          ? 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30'
                          : 'bg-slate-200 text-slate-600 border-slate-300'
                      }`}
                    >
                      {bundle.isAvailable ? '● Đang kích hoạt' : '○ Đang tạm ngưng'}
                    </button>
                  </div>

                  <h2 className="text-lg font-extrabold text-[#111827]">{bundle.title}</h2>
                  <p className="text-xs text-[#64748B] mt-1">{bundle.description}</p>

                  <div className="mt-4 p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[#64748B] block text-[11px]">Giá gốc lẻ</span>
                      <span className="font-bold text-[#111827] tabular-nums">
                        {formatVnd(bundle.originalPrice)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#64748B] block text-[11px]">Giá gói sau giảm</span>
                      <span className="font-black text-[#F97316] tabular-nums">
                        {formatVnd(bundle.price)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#64748B] block text-[11px]">Tiết kiệm</span>
                      <span className="font-bold text-[#16A34A] tabular-nums">
                        -{formatVnd(bundle.savings)} ({rate}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#CBD5E1] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[#64748B] mr-1">Mức chiết khấu:</span>
                    {[10, 15, 20].map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        disabled={savingBundleId === bundle.id}
                        onClick={() => handleChangeDiscount(bundle.id, tier)}
                        className={`px-3 py-1.5 rounded-lg font-bold tabular-nums border ${
                          rate === tier
                            ? 'bg-[#111827] text-white border-[#111827]'
                            : 'bg-white text-[#111827] border-[#CBD5E1] hover:bg-slate-50'
                        }`}
                      >
                        {tier}%
                      </button>
                    ))}
                  </div>

                  <Link
                    href={`/bundles/${bundle.handle}`}
                    target="_blank"
                    className="font-bold text-[#F97316] hover:underline"
                  >
                    Xem trên Storefront ↗
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* TAB 2: SMART GEAR-FINDER MATRIX */}
      {activeTab === 'finder' && (
        <div className="space-y-6">
          {/* Group Distribution Overview */}
          {previewOverview && (
            <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#111827]">
                    Phân Bổ 200 SKU Đã Chuẩn Hóa `spec_filters` Theo 10 Nhóm Trang Bị
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Đối chiếu trực tiếp từ tập dữ liệu chuẩn hóa Decathlon (`totalSpecCatalogCount = 200`)
                  </p>
                </div>
                <Link
                  href="/gear-finder"
                  target="_blank"
                  className="px-3.5 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold"
                >
                  Mở Smart Gear-Finder ↗
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                {Object.entries(previewOverview.groupCounts).map(([grp, count]) => (
                  <div key={grp} className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
                    <span className="font-mono text-[11px] text-[#64748B] block">{grp}</span>
                    <span className="text-lg font-black text-[#111827] tabular-nums">{count} SKU</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Q01-Q10 Rules Table */}
          <div className="bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-xs">
            <div className="p-6 border-b border-[#CBD5E1]">
              <h2 className="text-base font-extrabold text-[#111827]">
                Ma Trận 10 Câu Hỏi Thuộc Tính &amp; Điều Kiện Rẽ Nhánh Hiện Hành
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] uppercase text-[#64748B]">
                  <tr>
                    <th className="py-3.5 px-5">Bước</th>
                    <th className="py-3.5 px-5">Mã trường (`id`)</th>
                    <th className="py-3.5 px-5">Câu hỏi hiển thị</th>
                    <th className="py-3.5 px-5">Luật rẽ nhánh (`dependsOn`)</th>
                    <th className="py-3.5 px-5">Số lựa chọn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD5E1]/60">
                  {questions.map((q) => {
                    const optCount = q.groups
                      ? q.groups.reduce((acc, g) => acc + g.options.length, 0)
                      : q.options?.length || 0
                    const branchText = q.dependsOn
                      ? `Khi ${q.dependsOn.questionId} khớp [${
                          Array.isArray(q.dependsOn.value) ? q.dependsOn.value.join(', ') : q.dependsOn.value
                        }]`
                      : 'Luôn hiển thị (Câu hỏi chung)'
                    return (
                      <tr key={q.id} className="hover:bg-[#F8FAFC]/60">
                        <td className="py-3.5 px-5 font-bold tabular-nums">Bước {q.step}</td>
                        <td className="py-3.5 px-5 font-mono font-semibold text-[#111827]">{q.id}</td>
                        <td className="py-3.5 px-5 font-semibold text-[#111827]">{q.title}</td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                              q.dependsOn
                                ? 'bg-[#F97316]/10 text-[#F97316]'
                                : 'bg-slate-100 text-[#64748B]'
                            }`}
                          >
                            {branchText}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 tabular-nums font-bold">{optCount} lựa chọn</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Image from 'next/image'
import { useAuth } from '@/lib/auth-context'
import { storeApi } from '@/lib/api'
import type { Product } from '@/types/storefront'
import { formatVnd } from '@/components/account/OrderBreakdownView'

const SPEC_GROUPS = [
  { value: 'all', label: 'Mọi nhóm spec_filters' },
  { value: 'backpack', label: 'Balo (backpack)' },
  { value: 'footwear', label: 'Giày dép (footwear)' },
  { value: 'clothing', label: 'Quần áo (clothing)' },
  { value: 'wearable_accessory', label: 'Phụ kiện mặc (wearable_accessory)' },
  { value: 'tent', label: 'Lều (tent)' },
  { value: 'sleeping_bag', label: 'Túi ngủ (sleeping_bag)' },
  { value: 'pole', label: 'Gậy leo núi (pole)' },
  { value: 'lighting', label: 'Đèn pin (lighting)' },
  { value: 'hydration', label: 'Bình nước (hydration)' },
  { value: 'accessory', label: 'Phụ kiện khác (accessory)' },
  { value: 'untagged', label: 'Chưa gắn spec_filters (FanFan)' },
]

export default function AdminProductsPage() {
  const { session } = useAuth()
  const [search, setSearch] = useState('')
  const [source, setSource] = useState<'all' | 'decathlon' | 'fanfan'>('all')
  const [specGroup, setSpecGroup] = useState('all')
  const [stockFilter, setStockFilter] = useState<'all' | 'instock' | 'lowstock' | 'outofstock' | 'hidden'>('all')
  const [page, setPage] = useState(1)

  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const [draftEdits, setDraftEdits] = useState<Record<string, { price: string; stock: string }>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [savedToast, setSavedToast] = useState<string | null>(null)

  const loadProducts = useCallback(async () => {
    if (!session || session.role !== 'admin') return
    setLoading(true)
    try {
      const res = await storeApi.getAdminProducts(
        { search, source, specGroup, stockFilter, page, limit: 15 },
        session
      )
      setProducts(res.products)
      setTotal(res.count)
      setTotalPages(res.totalPages)
      const nextDrafts: Record<string, { price: string; stock: string }> = {}
      for (const p of res.products) {
        nextDrafts[p.id] = { price: String(p.price), stock: String(p.stock) }
      }
      setDraftEdits(nextDrafts)
    } finally {
      setLoading(false)
    }
  }, [session, search, source, specGroup, stockFilter, page])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const handleSaveRow = async (prod: Product) => {
    if (!session) return
    const draft = draftEdits[prod.id]
    if (!draft) return
    setSavingId(prod.id)
    try {
      const nextPrice = Math.max(1000, parseInt(draft.price || String(prod.price), 10) || prod.price)
      const nextStock = Math.max(0, parseInt(draft.stock || '0', 10) || 0)
      await storeApi.updateProductInventory(prod.id, { price: nextPrice, stock: nextStock }, session)
      setSavedToast(`Đã cập nhật tồn kho & giá cho SKU ${prod.sku} — đồng bộ Storefront!`)
      setTimeout(() => setSavedToast(null), 3000)
      await loadProducts()
    } finally {
      setSavingId(null)
    }
  }

  const handleToggleVisibility = async (prod: Product) => {
    if (!session) return
    setSavingId(prod.id)
    try {
      await storeApi.updateProductInventory(prod.id, { isHidden: !prod.isHidden }, session)
      await loadProducts()
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
            DANH MỤC SẢN PHẨM &amp; TỒN KHO THỜI GIAN THỰC
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mt-0.5">
            Quản Lý Sản Phẩm &amp; Tồn Kho ({total} SKU)
          </h1>
        </div>
        {savedToast && (
          <span className="px-3.5 py-2 rounded-xl bg-[#16A34A]/15 border border-[#16A34A]/30 text-xs font-bold text-[#16A34A]">
            {savedToast}
          </span>
        )}
      </div>

      {/* FILTERS */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs shadow-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          placeholder="Tìm theo SKU, tên sản phẩm, thương hiệu..."
          className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
        />

        <select
          value={source}
          onChange={(e) => {
            setSource(e.target.value as 'all' | 'decathlon' | 'fanfan')
            setPage(1)
          }}
          className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] font-semibold"
        >
          <option value="all">Nguồn hàng: Decathlon &amp; FanFan (400)</option>
          <option value="decathlon">Decathlon (200 SKU chuẩn hóa)</option>
          <option value="fanfan">FanFan (200 SKU dã ngoại)</option>
        </select>

        <select
          value={specGroup}
          onChange={(e) => {
            setSpecGroup(e.target.value)
            setPage(1)
          }}
          className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] font-semibold"
        >
          {SPEC_GROUPS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>

        <select
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value as typeof stockFilter)
            setPage(1)
          }}
          className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] font-semibold"
        >
          <option value="all">Trạng thái kho: Tất cả</option>
          <option value="instock">Còn nhiều hàng (≥ 10)</option>
          <option value="lowstock">Sắp hết hàng (1 – 9)</option>
          <option value="outofstock">Hết hàng (0)</option>
          <option value="hidden">Đang tạm ẩn khỏi Storefront</option>
        </select>
      </div>

      {/* PRODUCTS TABLE */}
      <div className="bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#64748B]">Đang tải danh mục sản phẩm...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] uppercase text-[#64748B]">
                <tr>
                  <th className="py-3.5 px-4">Sản phẩm &amp; SKU</th>
                  <th className="py-3.5 px-4">Chuẩn Gear-Finder</th>
                  <th className="py-3.5 px-4">Giá bán (VNĐ)</th>
                  <th className="py-3.5 px-4">Tồn kho</th>
                  <th className="py-3.5 px-4">Hiển thị</th>
                  <th className="py-3.5 px-4 text-right">Cập nhật</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]/60">
                {products.map((prod) => {
                  const draft = draftEdits[prod.id] || { price: String(prod.price), stock: String(prod.stock) }
                  return (
                    <tr key={prod.id} className={prod.isHidden ? 'bg-slate-50 opacity-65' : 'hover:bg-[#F8FAFC]/60'}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative size-11 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden shrink-0">
                            <Image
                              src={prod.thumbnail || prod.images?.[0] || '/images/placeholder.svg'}
                              alt={prod.name}
                              fill
                              sizes="44px"
                              className="object-contain p-1"
                            />
                          </div>
                          <div className="min-w-0 max-w-xs">
                            <p className="font-bold text-[#111827] truncate">{prod.name}</p>
                            <p className="text-[11px] text-[#64748B] font-mono">
                              {prod.sku} • <span className="font-sans font-semibold">{prod.brand}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {prod.hasSpecFilters && prod.spec_filters ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-[11px] font-bold">
                            ✓ {prod.spec_filters.group}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-[#64748B] text-[11px] font-medium">
                            Catalog thường
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          aria-label={`Giá bán ${prod.sku}`}
                          value={draft.price}
                          onChange={(e) =>
                            setDraftEdits((prev) => ({
                              ...prev,
                              [prod.id]: { ...draft, price: e.target.value },
                            }))
                          }
                          className="w-28 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold tabular-nums text-[#111827] focus:bg-white"
                        />
                        <div className="text-[10px] text-[#64748B] tabular-nums mt-0.5">
                          Hiện hành: {formatVnd(prod.price)}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Tồn kho ${prod.sku}`}
                          value={draft.stock}
                          onChange={(e) =>
                            setDraftEdits((prev) => ({
                              ...prev,
                              [prod.id]: { ...draft, stock: e.target.value },
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-bold tabular-nums text-[#111827] focus:bg-white"
                        />
                        <div className="text-[10px] mt-0.5 font-semibold tabular-nums">
                          {prod.stock <= 0 ? (
                            <span className="text-[#DC2626]">Hết hàng</span>
                          ) : prod.stock < 10 ? (
                            <span className="text-[#F97316]">Sắp hết ({prod.stock})</span>
                          ) : (
                            <span className="text-[#16A34A]">Sẵn kho ({prod.stock})</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={savingId === prod.id}
                          onClick={() => handleToggleVisibility(prod)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                            prod.isHidden
                              ? 'border-slate-300 bg-slate-200 text-slate-700'
                              : 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A]'
                          }`}
                        >
                          {prod.isHidden ? 'Đang ẩn' : 'Đang bán'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={savingId === prod.id}
                          onClick={() => handleSaveRow(prod)}
                          className="px-3 py-1.5 rounded-lg bg-[#111827] text-white font-bold text-xs hover:bg-[#F97316] transition-colors disabled:opacity-50"
                        >
                          {savingId === prod.id ? 'Lưu...' : 'Lưu'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-[#CBD5E1] flex items-center justify-between text-xs bg-[#F8FAFC]">
            <span className="text-[#64748B] tabular-nums">
              Trang <strong>{page}</strong> / {totalPages} ({total} sản phẩm)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white font-semibold disabled:opacity-40"
              >
                ← Trước
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white font-semibold disabled:opacity-40"
              >
                Sau →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

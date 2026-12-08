'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { PasswordInput } from './PasswordInput'

export function CustomerLoginView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { session, isLoading, loginCustomer } = useAuth()

  const returnTo = searchParams.get('returnTo') || '/account'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isLoading && session?.role === 'customer') {
      router.replace(returnTo.startsWith('/') ? returnTo : '/account')
    }
  }, [isLoading, session, router, returnTo])

  // Demo autofill ONLY populates ephemeral form inputs (zero storage write)
  const handleQuickFillDemo = () => {
    setEmail('khachhang@peakgear.vn')
    setPassword('PeakGear@2026')
    setErrors({})
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
      nextErrors.email = 'Vui lòng nhập địa chỉ email hợp lệ.'
    }
    if (!password) {
      nextErrors.password = 'Vui lòng nhập mật khẩu.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    setErrors({})
    try {
      await loginCustomer(email, password)
      // Wipe password from local component state immediately after login
      setPassword('')
      router.push(returnTo.startsWith('/') ? returnTo : '/account')
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Đăng nhập không thành công. Vui lòng thử lại.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-[#F8FAFC] py-10 lg:py-16 min-h-[82vh] flex items-center">
      <div className="pg-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-sm">
          {/* LEFT BRAND VALUE PANEL */}
          <div className="lg:col-span-6 bg-[#111827] text-white p-8 sm:p-10 lg:p-12 flex flex-col justify-between relative overflow-hidden">
            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#FACC15] text-[11px] font-bold uppercase tracking-wider mb-6">
                <span className="size-1.5 rounded-full bg-[#FACC15]" />
                PeakGear Member Club
              </span>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight mb-4">
                Quản Lý Hành Trình &amp; Trang Bị Dã Ngoại Của Bạn
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-lg mb-8">
                Đăng nhập tài khoản khách hàng PeakGear để đồng bộ địa chỉ giao nhận nhanh tại bước thanh toán, tra cứu trạng thái vận đơn thời gian thực và quản lý các bộ trang bị đã đặt.
              </p>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <span className="size-8 rounded-xl bg-[#F97316]/20 text-[#F97316] flex items-center justify-center shrink-0 mt-0.5">
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="font-bold text-white text-sm">Thanh toán nhanh 1 chạm</h3>
                    <p className="text-slate-300 mt-0.5">Tự động điền sổ địa chỉ mặc định và thông tin liên hệ khi đặt hàng tại Checkout.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <span className="size-8 rounded-xl bg-[#FACC15]/20 text-[#FACC15] flex items-center justify-center shrink-0 mt-0.5">
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="font-bold text-white text-sm">Theo dõi đơn &amp; Gói Smart Bundle</h3>
                    <p className="text-slate-300 mt-0.5">Xem chi tiết từng món lẻ, cụm Combo chiết khấu và chủ động hủy đơn khi chờ xác nhận.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <span className="size-8 rounded-xl bg-[#16A34A]/20 text-[#16A34A] flex items-center justify-center shrink-0 mt-0.5">
                    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </span>
                  <div>
                    <h3 className="font-bold text-white text-sm">Bảo mật dữ liệu chuẩn NĐ 13/2023</h3>
                    <p className="text-slate-300 mt-0.5">Mật khẩu tuyệt đối không lưu trữ trên trình duyệt; phiên đăng nhập tách biệt an toàn.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 pt-8 mt-8 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>Chính hãng Decathlon &amp; FanFan</span>
              <span>Đổi trả 30 ngày miễn phí</span>
            </div>
          </div>

          {/* RIGHT FORM PANEL */}
          <div className="lg:col-span-6 p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-2xl font-black text-[#111827] tracking-tight">Đăng Nhập Tài Khoản</h2>
                  <p className="text-xs text-[#64748B] mt-1">
                    Chưa có tài khoản?{' '}
                    <Link
                      href={`/account/register${returnTo !== '/account' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}
                      className="font-bold text-[#F97316] hover:underline"
                    >
                      Đăng ký thành viên mới
                    </Link>
                  </p>
                </div>
              </div>

              {/* 1-Tap Demo Fill Helper (populates input state only) */}
              <div className="mb-6 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-[#111827]">Tài khoản Khách hàng mẫu</p>
                  <p className="text-[11px] text-[#64748B]">Có sẵn lịch sử đơn, Bundle &amp; sổ địa chỉ</p>
                </div>
                <button
                  type="button"
                  onClick={handleQuickFillDemo}
                  className="px-3.5 py-2 rounded-xl bg-[#111827] text-white text-xs font-bold hover:bg-[#F97316] transition-colors shrink-0"
                >
                  Điền nhanh tài khoản Khách demo
                </button>
              </div>

              {errors.form && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-[#DC2626]/30 text-xs font-semibold text-[#DC2626]">
                  {errors.form}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="customerLoginEmail" className="block text-xs font-semibold text-[#111827] mb-1.5">
                    Địa chỉ Email <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="customerLoginEmail"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="khachhang@peakgear.vn"
                    className={`w-full px-3.5 py-2.5 rounded-xl border bg-[#F8FAFC] text-xs text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827] ${
                      errors.email ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                    }`}
                  />
                  {errors.email && <p className="text-[11px] font-medium text-[#DC2626] mt-1">{errors.email}</p>}
                </div>

                <PasswordInput
                  id="customerLoginPassword"
                  label="Mật khẩu"
                  value={password}
                  onChange={setPassword}
                  autoComplete="current-password"
                  error={errors.password}
                />

                <div className="flex justify-end">
                  <Link href="/account/forgot-password" className="text-xs font-semibold text-[#64748B] hover:text-[#111827]">
                    Quên mật khẩu?
                  </Link>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] py-3 px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#ea580c] active:bg-[#c2410c] transition-colors shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[#CBD5E1] flex items-center justify-between text-xs text-[#64748B]">
                <Link href="/collections/all" className="hover:text-[#111827] font-medium">
                  ← Tiếp tục mua sắm không cần đăng nhập
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

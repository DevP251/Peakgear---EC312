'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { PasswordInput, evaluatePasswordStrength } from './PasswordInput'
import { GoogleAuthButton } from './GoogleAuthButton'

const VN_PHONE_REGEX = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/

export function CustomerRegisterView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { registerCustomer } = useAuth()

  const returnTo = searchParams.get('returnTo') || '/account'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  // STRICT LEGAL COMPLIANCE: Unchecked by default per Decree 52/2013 & Decree 13/2023
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    const normalizedPhone = phone.replace(/[\s.-]/g, '')
    const strength = evaluatePasswordStrength(password)

    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Vui lòng nhập họ và tên đầy đủ (tối thiểu 2 ký tự).'
    }
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
      nextErrors.email = 'Vui lòng nhập địa chỉ email hợp lệ.'
    }
    if (!VN_PHONE_REGEX.test(normalizedPhone)) {
      nextErrors.phone = 'Số điện thoại Việt Nam phải gồm 10 số bắt đầu bằng 03, 05, 07, 08, 09.'
    }
    if (!strength.isValid) {
      nextErrors.password = 'Mật khẩu phải có từ 8 ký tự trở lên, bao gồm cả chữ cái và chữ số.'
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Mật khẩu xác nhận không khớp.'
    }
    if (!agreeTerms) {
      nextErrors.agreeTerms =
        'Quý khách bắt buộc đồng ý Điều kiện giao dịch chung & Chính sách bảo vệ dữ liệu cá nhân (NĐ 13/2023) để tạo tài khoản.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    setErrors({})
    try {
      await registerCustomer({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: normalizedPhone,
        password,
        agreeTerms,
      })
      // Immediately clear passwords from component state
      setPassword('')
      setConfirmPassword('')
      router.push(returnTo.startsWith('/') ? returnTo : '/account')
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Đăng ký không thành công. Vui lòng thử lại.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-[#F8FAFC] py-10 lg:py-16 min-h-[82vh] flex items-center">
      <div className="pg-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#CBD5E1] rounded-3xl overflow-hidden shadow-sm">
          {/* LEFT BRAND PANEL */}
          <div className="lg:col-span-5 bg-[#111827] text-white p-8 sm:p-10 lg:p-12 flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#FACC15] text-[11px] font-bold uppercase tracking-wider mb-6">
                <span className="size-1.5 rounded-full bg-[#FACC15]" />
                Đăng ký Thành viên PeakGear
              </span>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight mb-4">
                Sẵn Sàng Cho Mọi Cung Đường Trekking &amp; Cắm Trại
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-8">
                Tạo tài khoản miễn phí trong 30 giây để lưu sổ địa chỉ giao nhận, quản lý các gói Smart Bundle và theo dõi tiến trình xử lý đơn hàng minh bạch.
              </p>

              <ul className="space-y-3 text-xs text-slate-200">
                <li className="flex items-center gap-2.5">
                  <span className="size-5 rounded-full bg-[#16A34A]/20 text-[#16A34A] flex items-center justify-center font-bold">✓</span>
                  <span>Tự động điền thông tin giao hàng tại bước Checkout</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="size-5 rounded-full bg-[#16A34A]/20 text-[#16A34A] flex items-center justify-center font-bold">✓</span>
                  <span>Tra cứu trạng thái đơn hàng &amp; hóa đơn VAT thời gian thực</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="size-5 rounded-full bg-[#16A34A]/20 text-[#16A34A] flex items-center justify-center font-bold">✓</span>
                  <span>Chủ động hủy đơn ngay trên web khi đang chờ xác nhận</span>
                </li>
              </ul>
            </div>

            <div className="pt-8 mt-8 border-t border-white/10 text-[11px] text-slate-400 leading-relaxed">
              PeakGear tuân thủ nghiêm ngặt Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân người tiêu dùng tại Việt Nam.
            </div>
          </div>

          {/* RIGHT REGISTER FORM */}
          <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12">
            <div className="max-w-lg w-full mx-auto">
              <h2 className="text-2xl font-black text-[#111827] tracking-tight">Tạo Tài Khoản Khách Hàng</h2>
              <p className="text-xs text-[#64748B] mt-1 mb-6">
                Đã có tài khoản?{' '}
                <Link
                  href={`/account/login${returnTo !== '/account' ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}
                  className="font-bold text-[#F97316] hover:underline"
                >
                  Đăng nhập ngay
                </Link>
              </p>

              {errors.form && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-[#DC2626]/30 text-xs font-semibold text-[#DC2626]">
                  {errors.form}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="regFullName" className="block text-xs font-semibold text-[#111827] mb-1.5">
                      Họ và tên <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="regFullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-[#F8FAFC] text-xs text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827] ${
                        errors.fullName ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {errors.fullName && <p className="text-[11px] font-medium text-[#DC2626] mt-1">{errors.fullName}</p>}
                  </div>

                  <div>
                    <label htmlFor="regPhone" className="block text-xs font-semibold text-[#111827] mb-1.5">
                      Số điện thoại (VN) <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="regPhone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0912 345 678"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-[#F8FAFC] text-xs text-[#111827] tabular-nums focus:bg-white focus:outline-hidden focus:border-[#111827] ${
                        errors.phone ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                      }`}
                    />
                    {errors.phone && <p className="text-[11px] font-medium text-[#DC2626] mt-1">{errors.phone}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="regEmail" className="block text-xs font-semibold text-[#111827] mb-1.5">
                    Địa chỉ Email <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="regEmail"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nguyenvana@gmail.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl border bg-[#F8FAFC] text-xs text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827] ${
                      errors.email ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                    }`}
                  />
                  {errors.email && <p className="text-[11px] font-medium text-[#DC2626] mt-1">{errors.email}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <PasswordInput
                    id="regPassword"
                    label="Mật khẩu mới"
                    value={password}
                    onChange={setPassword}
                    autoComplete="new-password"
                    placeholder="Ít nhất 8 ký tự chữ & số"
                    showStrength
                    error={errors.password}
                  />

                  <PasswordInput
                    id="regConfirmPassword"
                    label="Xác nhận mật khẩu"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    error={errors.confirmPassword}
                  />
                </div>

                <div
                  className={`p-3.5 rounded-xl border ${
                    errors.agreeTerms ? 'border-[#DC2626] bg-red-50/30' : 'border-[#CBD5E1] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      id="regAgreeTerms"
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="mt-0.5 size-4 rounded border-[#CBD5E1] text-[#F97316] focus:ring-[#F97316] cursor-pointer"
                    />
                    <label htmlFor="regAgreeTerms" className="text-xs text-[#111827] leading-relaxed cursor-pointer">
                      Tôi đã đọc, hiểu rõ và đồng ý với{' '}
                      <Link href="/policies/dieu-kien-giao-dich-chung" target="_blank" className="font-bold text-[#F97316] underline">
                        Điều kiện giao dịch chung
                      </Link>{' '}
                      và cho phép xử lý dữ liệu cá nhân theo{' '}
                      <Link href="/policies/bao-ve-thong-tin-ca-nhan" target="_blank" className="font-bold text-[#F97316] underline">
                        Chính sách bảo vệ thông tin cá nhân (NĐ 13/2023/NĐ-CP)
                      </Link>
                      .
                    </label>
                  </div>
                  {errors.agreeTerms && (
                    <p className="text-[11px] font-semibold text-[#DC2626] mt-1.5 pl-6">{errors.agreeTerms}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] py-3 px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#ea580c] active:bg-[#c2410c] transition-colors shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Đang khởi tạo tài khoản...' : 'Hoàn tất đăng ký'}
                </button>
              </form>

              <GoogleAuthButton returnTo={returnTo.startsWith('/') ? returnTo : '/account'} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

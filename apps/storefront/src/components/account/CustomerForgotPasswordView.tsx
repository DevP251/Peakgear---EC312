'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { requestMedusaPasswordReset } from '@/lib/medusa-customer'

export function CustomerForgotPasswordView() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await requestMedusaPasswordReset(email)
      setSent(true)
    } catch {
      setError('Không tạo được link đặt lại mật khẩu. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-[#F8FAFC] py-10 lg:py-16 min-h-[70vh]">
      <div className="pg-container max-w-lg">
        <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-sm">
          <h1 className="text-2xl font-black text-[#111827] mb-2">Quên mật khẩu</h1>
          <p className="text-xs text-[#64748B] leading-relaxed mb-6">
            Nếu email có tài khoản, link đặt lại mật khẩu được in trong log của backend. Trang này không cho biết email có tồn tại hay không.
          </p>

          {sent ? (
            <div className="p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/30 text-xs font-semibold text-[#16A34A]">
              Nếu email có tài khoản, link đặt lại mật khẩu nằm trong log backend.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error ? (
                <div className="p-3.5 rounded-xl bg-red-50 border border-[#DC2626]/30 text-xs font-semibold text-[#DC2626]">
                  {error}
                </div>
              ) : null}
              <div>
                <label htmlFor="forgotEmail" className="block text-xs font-semibold text-[#111827] mb-1.5">
                  Địa chỉ Email <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="forgotEmail"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="khachhang@peakgear.vn"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#111827] focus:bg-white focus:outline-hidden focus:border-[#111827]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] py-3 px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#ea580c] disabled:opacity-50"
              >
                {submitting ? 'Đang tạo link...' : 'Lấy link đặt lại'}
              </button>
            </form>
          )}

          <Link href="/account/login" className="inline-block mt-6 text-xs font-medium text-[#64748B] hover:text-[#111827]">
            ← Về đăng nhập
          </Link>
        </div>
      </div>
    </div>
  )
}

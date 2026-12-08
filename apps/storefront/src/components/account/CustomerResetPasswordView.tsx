'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { PasswordInput, evaluatePasswordStrength } from './PasswordInput'
import { resetMedusaPassword } from '@/lib/medusa-customer'

export function CustomerResetPasswordView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') || ''
  const email = searchParams.get('email') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!token) {
      setError('Link đặt lại mật khẩu không hợp lệ.')
      return
    }
    if (!evaluatePasswordStrength(password).isValid) {
      setError('Mật khẩu mới cần ít nhất 8 ký tự, có chữ và số.')
      return
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu nhập lại chưa khớp.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await resetMedusaPassword(token, password)
      setPassword('')
      setConfirmPassword('')
      router.push('/account/login')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đặt lại được mật khẩu.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="bg-[#F8FAFC] py-10 lg:py-16 min-h-[70vh]">
      <div className="pg-container max-w-lg">
        <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-sm">
          <h1 className="text-2xl font-black text-[#111827] mb-2">Đặt mật khẩu mới</h1>
          <p className="text-xs text-[#64748B] leading-relaxed mb-6">
            {email ? `Tài khoản ${email}. ` : ''}
            Mật khẩu mới cần ít nhất 8 ký tự, có chữ và số.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error ? (
              <div className="p-3.5 rounded-xl bg-red-50 border border-[#DC2626]/30 text-xs font-semibold text-[#DC2626]">
                {error}
              </div>
            ) : null}
            <PasswordInput
              id="resetPassword"
              label="Mật khẩu mới"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              showStrength
            />
            <PasswordInput
              id="resetPasswordConfirm"
              label="Nhập lại mật khẩu"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />
            <button
              type="submit"
              disabled={submitting || !token}
              className="w-full min-h-[46px] py-3 px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#ea580c] disabled:opacity-50"
            >
              {submitting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
            </button>
          </form>

          <Link href="/account/login" className="inline-block mt-6 text-xs font-medium text-[#64748B] hover:text-[#111827]">
            ← Về đăng nhập
          </Link>
        </div>
      </div>
    </div>
  )
}

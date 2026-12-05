'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { PasswordInput } from '@/components/account/PasswordInput'

export default function AdminLoginPage() {
  const router = useRouter()
  const { session, isLoading, loginAdmin } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isLoading && session?.role === 'admin') {
      router.replace('/admin')
    }
  }, [isLoading, session, router])

  // Ephemeral input fill ONLY (never writes password to storage)
  const handleQuickFillAdmin = () => {
    setEmail('admin@peakgear.vn')
    setPassword('Admin@2026')
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Email nhân sự và Mật khẩu quản trị.')
      return
    }

    setSubmitting(true)
    try {
      await loginAdmin(email.trim(), password)
      setPassword('')
      router.push('/admin')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xác thực quản trị thất bại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#111827] text-white flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center size-12 rounded-2xl bg-[#F97316] text-white font-black text-xl mb-4 shadow-lg">
            ▲
          </div>
          <span className="block text-[11px] font-bold uppercase tracking-widest text-[#FACC15] mb-1.5">
            PEAKGEAR INTERNAL OPERATIONS
          </span>
          <h1 className="text-2xl font-black tracking-tight text-white">Cổng Quản Trị Vận Hành</h1>
          <p className="text-xs text-slate-400 mt-1.5">
            Khu vực giới hạn quyền truy cập dành riêng cho Quản trị viên hệ thống (`role: admin`).
          </p>
        </div>

        <div className="bg-[#1E293B] border border-[#374151] rounded-3xl p-6 sm:p-8 shadow-2xl">
          {/* Quick Demo Helper */}
          <div className="mb-6 p-3.5 rounded-2xl bg-[#111827]/70 border border-[#374151] flex items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-bold text-slate-100">Tài khoản Admin mẫu</p>
              <p className="text-[11px] text-slate-400 font-mono">admin@peakgear.vn</p>
            </div>
            <button
              type="button"
              onClick={handleQuickFillAdmin}
              className="px-3 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-[#ea580c] transition-colors shrink-0"
            >
              Điền nhanh Admin demo
            </button>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#DC2626]/15 border border-[#DC2626] text-xs font-semibold text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="adminEmail" className="block text-xs font-semibold text-slate-200 mb-1.5">
                Email quản trị <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="adminEmail"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@peakgear.vn"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#374151] bg-[#111827] text-xs text-white placeholder:text-slate-500 focus:outline-hidden focus:border-[#F97316]"
              />
            </div>

            <PasswordInput
              id="adminPassword"
              label="Mật khẩu nội bộ"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              darkTheme
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] py-3 px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#ea580c] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Đang kiểm tra phân quyền...' : 'Đăng nhập Hệ thống Quản trị'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#374151] flex items-center justify-between text-xs text-slate-400">
            <Link href="/" className="hover:text-white transition-colors">
              ← Quay về trang mua sắm Storefront
            </Link>
            <span className="font-mono text-[11px] text-slate-500">RBAC Protected</span>
          </div>
        </div>
      </div>
    </div>
  )
}

'use client'

import React, { useState } from 'react'
import { useAuth } from '@/lib/auth-context'

export function GoogleAuthButton({ returnTo }: { returnTo: string }) {
  const { startGoogleLogin } = useAuth()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleClick = async () => {
    setSubmitting(true)
    setError('')
    try {
      await startGoogleLogin(returnTo)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không mở được đăng nhập Google.')
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 mb-4">
        <span className="h-px flex-1 bg-[#CBD5E1]" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Hoặc</span>
        <span className="h-px flex-1 bg-[#CBD5E1]" />
      </div>
      {error ? (
        <div className="mb-3 p-3.5 rounded-xl bg-red-50 border border-[#DC2626]/30 text-xs font-semibold text-[#DC2626]">
          {error}
        </div>
      ) : null}
      <button
        type="button"
        onClick={handleClick}
        disabled={submitting}
        className="w-full min-h-[46px] py-3 px-6 rounded-xl border border-[#CBD5E1] bg-white text-[#111827] font-bold text-sm hover:bg-[#F8FAFC] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2.5"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z"
          />
          <path
            fill="#34A853"
            d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"
          />
          <path
            fill="#FBBC05"
            d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332Z"
          />
          <path
            fill="#EA4335"
            d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58Z"
          />
        </svg>
        <span>{submitting ? 'Đang chuyển tới Google...' : 'Đăng nhập bằng Google'}</span>
      </button>
    </div>
  )
}

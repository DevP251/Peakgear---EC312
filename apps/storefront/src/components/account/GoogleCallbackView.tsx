'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'

export function GoogleCallbackView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { completeGoogleLogin } = useAuth()
  const [error, setError] = useState('')
  const [mobileRedirect, setMobileRedirect] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const query = Object.fromEntries(searchParams.entries())
    let active = true

    async function finish() {
      if (query.state) {
        const response = await fetch('/api/mobile-google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'complete', state: query.state, code: query.code, error: query.error }),
        }).catch(() => null)
        if (response?.ok) {
          const mobile = await response.json() as { handled?: boolean; redirect?: string }
          if (mobile.handled && mobile.redirect) {
            setMobileRedirect(mobile.redirect)
            window.location.assign(mobile.redirect)
            return
          }
        }
      }
      const result = await completeGoogleLogin(query)
      if (active) router.replace(result.returnTo)
    }

    void finish().catch((err) => {
      if (active) setError(err instanceof Error ? err.message : 'Đăng nhập Google không thành công.')
    })

    return () => {
      active = false
    }
  }, [completeGoogleLogin, router, searchParams])

  return (
    <div className="bg-[#F8FAFC] py-20 min-h-[60vh] flex items-center">
      <div className="pg-container">
        <div className="max-w-md mx-auto bg-white border border-[#CBD5E1] rounded-3xl p-8 text-center shadow-sm">
          {mobileRedirect ? (
            <>
              <h1 className="text-xl font-black text-[#111827] mb-3">Quay lại Peakgear</h1>
              <a href={mobileRedirect} className="inline-flex min-h-[46px] items-center justify-center px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm">
                Mở ứng dụng
              </a>
            </>
          ) : error ? (
            <>
              <h1 className="text-xl font-black text-[#111827] mb-3">Không đăng nhập được bằng Google</h1>
              <p className="text-xs text-[#DC2626] font-semibold mb-6">{error}</p>
              <Link
                href="/account/login"
                className="inline-flex min-h-[46px] items-center justify-center px-6 rounded-xl bg-[#F97316] text-white font-bold text-sm hover:bg-[#ea580c]"
              >
                Quay lại đăng nhập
              </Link>
            </>
          ) : (
            <>
              <h1 className="text-xl font-black text-[#111827] mb-3">Đang xác thực Google</h1>
              <p className="text-xs text-[#64748B]">Vui lòng đợi trong giây lát.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

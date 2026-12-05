'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { USE_MOCK } from '@/lib/api'

const ADMIN_NAV_ITEMS = [
  { href: '/admin', label: 'Tổng quan Vận hành', exact: true },
  { href: '/admin/orders', label: 'Quản lý Đơn hàng' },
  { href: '/admin/products', label: 'Sản phẩm & Tồn kho' },
  { href: '/admin/bundles-finder', label: 'Smart Bundle & Gear-Finder' },
  { href: '/admin/customers', label: 'Quản lý Khách hàng' },
  { href: '/admin/settings', label: 'Cài đặt Vận hành & Pháp lý' },
]

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { session, isLoading, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const isLoginRoute = pathname === '/admin/login'

  useEffect(() => {
    if (isLoginRoute) return
    if (!isLoading && !session) {
      router.replace('/admin/login')
    }
  }, [isLoginRoute, isLoading, session, router])

  if (isLoginRoute) {
    return <>{children}</>
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs font-semibold text-[#64748B]">
        Đang kiểm tra phiên Quản trị viên...
      </div>
    )
  }

  if (!session) {
    return null
  }

  // STRICT 403 RBAC SCREEN WHEN LOGGED IN AS CUSTOMER
  if (session.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#1E293B] border border-[#374151] rounded-3xl p-8 text-center shadow-2xl">
          <div className="inline-flex items-center justify-center size-14 rounded-2xl bg-[#DC2626]/20 border border-[#DC2626]/40 text-[#DC2626] font-black text-xl mb-4 tabular-nums">
            403
          </div>
          <h1 className="text-2xl font-black tracking-tight mb-2">403 — Không Có Quyền Truy Cập</h1>
          <p className="text-xs text-slate-300 leading-relaxed mb-6">
            Tài khoản <strong className="text-white">{session.email}</strong> thuộc nhóm{' '}
            <strong className="text-[#FACC15]">Khách hàng (customer)</strong> nên không được phép truy cập Cổng quản trị vận hành nội bộ của PeakGear.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-[#ea580c] transition-colors"
            >
              Quay về Cửa hàng Storefront
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout()
                router.push('/admin/login')
              }}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#374151] bg-[#111827] text-slate-200 text-xs font-semibold hover:text-white"
            >
              Đổi sang tài khoản Admin
            </button>
          </div>
        </div>
      </div>
    )
  }

  const handleAdminLogout = async () => {
    await logout()
    router.push('/admin/login')
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-[#111827]">
      {/* FIXED 260PX LEFT SIDEBAR (DESKTOP) */}
      <aside className="hidden lg:flex lg:w-[260px] lg:fixed lg:inset-y-0 lg:left-0 bg-[#111827] text-white flex-col justify-between z-30 border-r border-[#374151]">
        <div>
          <div className="h-16 px-6 flex items-center gap-2.5 border-b border-[#374151]">
            <span className="size-8 rounded-lg bg-[#F97316] text-white font-black flex items-center justify-center">
              ▲
            </span>
            <div>
              <span className="text-base font-extrabold tracking-tight block leading-none">
                Peak<span className="text-[#F97316]">Gear</span> Ops
              </span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">Admin Console</span>
            </div>
          </div>

          <nav className="p-4 space-y-1.5 text-xs" aria-label="Điều hướng quản trị">
            {ADMIN_NAV_ITEMS.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname?.startsWith(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold transition-colors ${
                    active
                      ? 'bg-[#F97316] text-white shadow-xs'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && <span className="size-1.5 rounded-full bg-white" />}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#374151] text-[11px] text-slate-400 space-y-2">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <p className="text-white font-bold truncate">{session.fullName}</p>
            <p className="truncate font-mono text-[10px] text-slate-400">{session.email}</p>
          </div>
          <p className="text-center text-[10px] text-slate-500">Adapter Boundary • RBAC Active</p>
        </div>
      </aside>

      {/* MOBILE DRAWER SIDEBAR */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#111827]/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-[260px] bg-[#111827] text-white h-full z-10 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#374151] mb-4">
                <span className="font-extrabold text-base">
                  Peak<span className="text-[#F97316]">Gear</span> Ops
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-slate-400 hover:text-white text-sm font-bold"
                >
                  ✕
                </button>
              </div>
              <nav className="space-y-1.5 text-xs">
                {ADMIN_NAV_ITEMS.map((item) => {
                  const active = item.exact ? pathname === item.href : pathname?.startsWith(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`block px-3.5 py-2.5 rounded-xl font-semibold ${
                        active ? 'bg-[#F97316] text-white' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        {/* TOPBAR */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-[#CBD5E1] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#CBD5E1] text-[#111827]"
              aria-label="Mở menu quản trị"
            >
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" d="M3 5h12M3 9h12M3 13h12" />
              </svg>
            </button>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111827] text-[#FACC15] text-[11px] font-bold">
              <span className="size-1.5 rounded-full bg-[#16A34A]" />
              {USE_MOCK ? 'Mock / Medusa-Ready' : 'MedusaJS v2 Live'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 text-xs">
            <span className="hidden md:inline font-semibold text-[#64748B]">
              Quản trị viên: <strong className="text-[#111827]">{session.fullName}</strong>
            </span>
            <Link
              href="/"
              className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] font-bold text-[#111827] hover:border-[#111827] transition-colors"
            >
              Xem Storefront ↗
            </Link>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="px-3.5 py-2 rounded-xl bg-[#111827] text-white font-bold hover:bg-[#DC2626] transition-colors"
            >
              Đăng xuất
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}

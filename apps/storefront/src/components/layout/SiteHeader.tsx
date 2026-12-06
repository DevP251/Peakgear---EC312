'use client'

// ─────────────────────────────────────────────────────────────────────────────
// SiteHeader Component
// STRICT PROHIBITIONS ENFORCED:
// - NO Smart Finder in Header
// - NO Finder in Search overlay
// - NO Bundle in Global Nav for MVP
// - NO Admin link in Global Nav
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCart } from '@/lib/cart-context'
import { useAuth } from '@/lib/auth-context'
import { SearchOverlay } from './SearchOverlay'
import { MobileNav } from './MobileNav'

const NAV_CATEGORIES = [
  { title: 'Trekking', href: '/collections/trekking', desc: 'Leo núi & Băng rừng' },
  { title: 'Hiking', href: '/collections/hiking', desc: 'Đi bộ dã ngoại trong ngày' },
  { title: 'Camping', href: '/collections/camping', desc: 'Cắm trại & Dã ngoại bờ hồ' },
]

export function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { cart, openDrawer } = useCart()
  const { session, logout } = useAuth()

  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement>(null)

  const totalItemCount = cart.items.reduce((acc, it) => acc + it.quantity, 0)

  const shortDisplayName = session?.fullName
    ? session.fullName.trim().split(/\s+/).slice(-2).join(' ')
    : ''

  // Global Ctrl+K / Cmd+K shortcut to open Search Overlay
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen(true)
      }
      if (e.key === 'Escape') {
        setIsAccountDropdownOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountDropdownOpen(false)
      }
    }
    if (isAccountDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isAccountDropdownOpen])

  const loginHref =
    pathname && pathname !== '/account/login' && pathname !== '/account/register' && pathname !== '/'
      ? `/account/login?returnTo=${encodeURIComponent(pathname)}`
      : '/account/login'

  return (
    <>
      {/* Top Announcement Bar (40px height, single centered message) */}
      <div className="bg-[#111827] text-white min-h-[40px] flex items-center border-b border-[#374151]">
        <div className="pg-container flex items-center justify-center py-2">
          <p className="text-xs sm:text-[13px] font-medium tracking-wide text-center leading-snug">
            Miễn phí vận chuyển toàn quốc cho đơn từ <strong className="tabular-nums">500.000 ₫</strong> • Đổi trả 30 ngày • Chính hãng Decathlon &amp; FanFan
          </p>
        </div>
      </div>

      {/* Main Global Header (64px mobile / 80px desktop) */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#CBD5E1]/80 shadow-xs">
        <div className="pg-container h-16 lg:h-20 flex items-center justify-between gap-6">
          {/* Left: Mobile Trigger & Brand Logo */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              className="lg:hidden h-11 w-11 -ml-2 inline-flex items-center justify-center rounded-xl text-[#111827] hover:text-[#F97316] hover:bg-[#F8FAFC] transition-colors"
              aria-label="Mở menu di động"
            >
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <Link href="/" className="flex items-center gap-2.5 group" aria-label="PeakGear Trang chủ">
              <span className="flex items-center justify-center size-10 rounded-lg bg-[#111827] text-white font-extrabold text-xl group-hover:bg-[#F97316] transition-colors">
                ▲
              </span>
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#111827]">
                Peak<span className="text-[#F97316]">Gear</span>
              </span>
            </Link>
          </div>

          {/* Middle: Only High-level Activity Categories (Trekking, Hiking, Camping) */}
          <nav className="hidden lg:flex items-center gap-8 lg:gap-10" aria-label="Danh mục hoạt động">
            {NAV_CATEGORIES.map((cat) => {
              const isActive = pathname?.startsWith(cat.href)
              return (
                <Link
                  key={cat.href}
                  href={cat.href}
                  className={`relative py-2 text-[15px] font-semibold transition-colors after:content-[''] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:transition-transform after:duration-200 ${
                    isActive
                      ? 'text-[#F97316] after:bg-[#F97316] after:scale-x-100'
                      : 'text-[#111827] hover:text-[#F97316] after:bg-[#F97316] after:scale-x-0 hover:after:scale-x-100'
                  }`}
                >
                  {cat.title}
                </Link>
              )
            })}
          </nav>

          {/* Right: Search, Account & Cart Icon with Badge */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search Trigger Button */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex items-center justify-between gap-3 h-11 px-3 sm:px-4 sm:w-56 xl:w-72 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#64748B] hover:border-[#111827] hover:text-[#111827] transition-all"
              aria-label="Tìm kiếm sản phẩm"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                  <circle cx="8" cy="8" r="6" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="m13 13 4 4" />
                </svg>
                <span className="hidden sm:inline truncate">Tìm balo, lều, túi ngủ...</span>
              </span>
              <kbd className="hidden md:inline-block px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-white text-[11px] font-mono text-[#64748B] shrink-0">
                Ctrl K
              </kbd>
            </button>

            {/* Account Action (Login Link or Authenticated Dropdown) */}
            {!session ? (
              <Link
                href={loginHref}
                className="h-11 px-3 inline-flex items-center gap-2 rounded-xl text-[#111827] hover:bg-[#F8FAFC] hover:text-[#F97316] transition-colors"
                aria-label="Đăng nhập tài khoản"
                title="Đăng nhập / Đăng ký"
              >
                <svg width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span className="hidden xl:inline text-xs font-bold">Đăng nhập</span>
              </Link>
            ) : (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsAccountDropdownOpen((v) => !v)}
                  className="h-11 px-3 inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] hover:border-[#111827] transition-colors"
                  aria-expanded={isAccountDropdownOpen}
                  aria-label="Menu tài khoản"
                >
                  <span className="size-6 rounded-full bg-[#111827] text-[#FACC15] text-[11px] font-black flex items-center justify-center shrink-0">
                    {session.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline text-xs font-bold max-w-[110px] truncate">
                    {shortDisplayName}
                  </span>
                  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isAccountDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-[#CBD5E1] py-2 z-50 text-xs">
                    <div className="px-4 py-2.5 border-b border-[#CBD5E1]">
                      <p className="font-bold text-[#111827] truncate">{session.fullName}</p>
                      <p className="text-[11px] text-[#64748B] truncate">{session.email}</p>
                    </div>

                    {session.role === 'admin' ? (
                      <div className="py-1">
                        <Link
                          href="/admin"
                          onClick={() => setIsAccountDropdownOpen(false)}
                          className="block px-4 py-2 font-semibold text-[#111827] hover:bg-[#F8FAFC] hover:text-[#F97316]"
                        >
                          Trung tâm Quản trị (/admin)
                        </Link>
                        <Link
                          href="/admin/orders"
                          onClick={() => setIsAccountDropdownOpen(false)}
                          className="block px-4 py-2 font-semibold text-[#111827] hover:bg-[#F8FAFC]"
                        >
                          Điều phối Đơn hàng
                        </Link>
                      </div>
                    ) : (
                      <div className="py-1">
                        <Link
                          href="/account"
                          onClick={() => setIsAccountDropdownOpen(false)}
                          className="block px-4 py-2 font-semibold text-[#111827] hover:bg-[#F8FAFC] hover:text-[#F97316]"
                        >
                          Tài khoản của tôi
                        </Link>
                        <Link
                          href="/account/orders"
                          onClick={() => setIsAccountDropdownOpen(false)}
                          className="block px-4 py-2 font-semibold text-[#111827] hover:bg-[#F8FAFC]"
                        >
                          Đơn hàng của tôi
                        </Link>
                      </div>
                    )}

                    <div className="pt-1 border-t border-[#CBD5E1]">
                      <button
                        type="button"
                        onClick={async () => {
                          setIsAccountDropdownOpen(false)
                          await logout()
                          router.push('/')
                        }}
                        className="w-full text-left px-4 py-2 font-bold text-[#DC2626] hover:bg-red-50"
                      >
                        Đăng xuất
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Cart Icon & Drawer Trigger */}
            <button
              type="button"
              onClick={openDrawer}
              className="relative h-11 w-11 inline-flex items-center justify-center rounded-xl text-[#111827] hover:bg-[#F8FAFC] hover:text-[#F97316] transition-colors"
              aria-label={`Giỏ hàng có ${totalItemCount} sản phẩm`}
            >
              <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="8" cy="21" r="1" />
                <circle cx="19" cy="21" r="1" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
              </svg>
              {totalItemCount > 0 && (
                <span
                  aria-live="polite"
                  className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-[#F97316] text-[11px] font-bold text-white tabular-nums shadow-xs"
                >
                  {totalItemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Search Overlay */}
      {isSearchOpen && <SearchOverlay onClose={() => setIsSearchOpen(false)} />}

      {/* Mobile Navigation Drawer */}
      {isMobileNavOpen && (
        <MobileNav
          categories={NAV_CATEGORIES}
          onClose={() => setIsMobileNavOpen(false)}
        />
      )}
    </>
  )
}

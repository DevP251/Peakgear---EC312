// ─────────────────────────────────────────────────────────────────────────────
// Footer. Course site notice, standard-shipping copy, no placeholder company details.
// Full Vietnam E-Commerce Legal Compliance (NĐ 52/2013, 85/2021 & NĐ 13/2023)
// ─────────────────────────────────────────────────────────────────────────────

import Link from 'next/link'
import { POLICIES } from '@/config/site-legal'

export function Footer() {
  return (
    <footer className="bg-[#111827] text-[#94A3B8] border-t border-[#374151]">
      {/* 3 Core Trust Signals Bar */}
      <div className="border-b border-[#374151] bg-[#1E293B]">
        <div className="pg-container py-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex items-start gap-3.5">
              <span className="flex items-center justify-center size-9 rounded-lg bg-white/10 text-[#16A34A] shrink-0 mt-0.5">
                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.038 8.038 0 01-15.357-2m15.357 2H15" />
                </svg>
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">Đổi trả 30 ngày miễn phí</h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">Đổi size hoặc hoàn tiền nếu không vừa ý, hỗ trợ nhận hàng tận nơi.</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex items-center justify-center size-9 rounded-lg bg-white/10 text-[#F97316] shrink-0 mt-0.5">
                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">Bảo hành chính hãng 12–24 tháng</h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">Đảm bảo khung lều, đường may chịu lực và van khóa dã ngoại.</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex items-center justify-center size-9 rounded-lg bg-white/10 text-[#FACC15] shrink-0 mt-0.5">
                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">Giao nhanh 2h nội thành</h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">Giao tiêu chuẩn miễn phí từ 500.000 đ. Giao cồng kềnh vẫn 55.000 đ.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links & Company Details */}
      <div className="pg-container py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-10">
          {/* Col 1: Brand & Verified Company Identity */}
          <div>
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center size-8 rounded bg-white text-[#111827] font-extrabold text-base">
                ▲
              </span>
              <span className="text-xl font-extrabold text-white tracking-tight">
                Peak<span className="text-[#F97316]">Gear</span>
              </span>
            </div>
            <p className="mt-3 text-xs leading-relaxed max-w-sm text-[#CBD5E1]">
              Hệ thống bán lẻ trang bị thể thao và dã ngoại chuyên nghiệp. Khung sản phẩm tối ưu hiệu năng và trọng lượng cho mọi cung đường tại Việt Nam.
            </p>

            <div className="mt-6 pt-4 border-t border-[#374151] space-y-1.5 text-xs">
              <p className="text-white font-bold">Website đồ án môn học</p>
              <p>PeakGear là website làm cho môn học, không phải cửa hàng thương mại.</p>
            </div>
          </div>

          {/* Col 2: High-level Collections */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Khám phá hoạt động</h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li>
                <Link href="/collections/trekking" className="hover:text-white transition-colors">
                  Trang bị Trekking &amp; Leo núi
                </Link>
              </li>
              <li>
                <Link href="/collections/hiking" className="hover:text-white transition-colors">
                  Trang bị Hiking trong ngày
                </Link>
              </li>
              <li>
                <Link href="/collections/camping" className="hover:text-white transition-colors">
                  Lều trại &amp; Dã ngoại Basecamp
                </Link>
              </li>
              <li>
                <Link href="/collections/all" className="hover:text-white transition-colors">
                  Tất cả sản phẩm dã ngoại (400+)
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: 5 Vietnam E-Commerce Legal Policies */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Chính sách pháp lý TMĐT</h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              {POLICIES.map((p) => (
                <li key={p.slug}>
                  <Link href={`/policies/${p.slug}`} className="hover:text-white transition-colors">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Bo Cong Thuong Official Badge & Customer Care */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Đồ án môn học</h3>
            <p className="mt-4 text-[11px] leading-relaxed text-[#94A3B8]">
              Website này phục vụ đồ án, không nhận đơn thương mại và không thay cho cửa hàng thật.
            </p>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="mt-12 pt-8 border-t border-[#374151] flex flex-wrap items-center justify-between gap-4 text-xs">
          <p>© 2026 PeakGear — Website đồ án môn học, không phải cửa hàng thương mại.</p>
          <div className="flex items-center gap-4 text-[11px] text-[#64748B]">
            <span>Dữ liệu sản phẩm chuẩn hóa từ danh mục Decathlon VN &amp; Fanfan.vn</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

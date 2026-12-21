import Image from "next/image"
import Link from "next/link"
import { COURSE_INFO, POLICIES } from "@/config/site-legal"

export function Footer() {
  return (
    <footer className="bg-[#111827] text-[#94A3B8] border-t border-[#374151]">
      <div className="border-b border-[#374151] bg-[#1E293B]">
        <div className="pg-container py-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <h4 className="text-sm font-bold text-white">Đồ án môn học</h4>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                {COURSE_INFO.course}. Website không phải cửa hàng thương mại.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">Trả hàng 30 ngày</h4>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Đơn đã giao, hàng còn tem và chưa dùng. Không đổi size. Chỉ hoàn tiền hàng.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">COD và chuyển khoản SePay</h4>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Giao tiêu chuẩn 35.000 đ, miễn phí từ 500.000 đ. Giao cồng kềnh 55.000 đ.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="pg-container py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-10">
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
              Website đồ án nhóm {COURSE_INFO.groupName}, {COURSE_INFO.className}. Không nhận đơn thương mại.
            </p>

            <div className="mt-6 pt-4 border-t border-[#374151] space-y-2 text-xs">
              <div className="flex items-center gap-3">
                <Image
                  src={COURSE_INFO.logoSrc}
                  alt="Logo Trường Đại học Công nghệ Thông tin"
                  width={40}
                  height={40}
                  className="size-10 object-contain"
                />
                <div>
                  <p className="text-white font-bold">{COURSE_INFO.school}</p>
                  <p>{COURSE_INFO.faculty}</p>
                </div>
              </div>
              <p>{COURSE_INFO.address}</p>
              <p>Giảng viên: {COURSE_INFO.instructor}</p>
            </div>
          </div>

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

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Chính sách đồ án</h3>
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

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Nhóm thực hiện</h3>
            <ul className="mt-4 space-y-1.5 text-xs">
              {COURSE_INFO.members.map((member) => (
                <li key={member.studentId}>
                  {member.name} · {member.studentId}
                </li>
              ))}
            </ul>
          </div>
        </div>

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

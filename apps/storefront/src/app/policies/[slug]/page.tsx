// ─────────────────────────────────────────────────────────────────────────────
// Policy Detail Page (/policies/[slug])
// Renders the 5 verified Vietnamese E-Commerce legal policies
// ─────────────────────────────────────────────────────────────────────────────

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { COURSE_INFO, POLICIES } from '@/config/site-legal'

interface PolicyPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PolicyPageProps): Promise<Metadata> {
  const { slug } = await params
  const policy = POLICIES.find((p) => p.slug === slug)
  if (!policy) {
    return { title: 'Không tìm thấy chính sách | PeakGear' }
  }
  return {
    title: `${policy.title} | PeakGear`,
    description: policy.summary,
    alternates: {
      canonical: `/policies/${policy.slug}`,
    },
    openGraph: {
      title: `${policy.title} | PeakGear`,
      description: policy.summary,
      url: `/policies/${policy.slug}`,
      type: 'article',
      locale: 'vi_VN',
    },
  }
}

export function generateStaticParams() {
  return POLICIES.map((p) => ({ slug: p.slug }))
}

export default async function PolicyPage({ params }: PolicyPageProps) {
  const { slug } = await params
  const policy = POLICIES.find((p) => p.slug === slug)

  if (!policy) {
    notFound()
  }

  return (
    <div className="bg-[#FFFFFF] min-h-screen py-10 lg:py-16">
      <div className="pg-container">
        <div className="max-w-4xl mx-auto">
        {/* Breadcrumb */}
        <nav aria-label="Đường dẫn" className="text-xs text-[#64748B] mb-6">
          <ol className="flex items-center gap-1.5 flex-wrap">
            <li>
              <Link href="/" className="hover:text-[#111827]">Trang chủ</Link>
            </li>
            <li>/</li>
            <li>
              <span>Chính sách TMĐT</span>
            </li>
            <li>/</li>
            <li className="text-[#111827] font-semibold">
              {policy.title}
            </li>
          </ol>
        </nav>

        {/* Header */}
        <header className="pb-6 border-b border-[#CBD5E1]">
          <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
            Chính sách đồ án môn học
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-[#111827] mt-2 tracking-tight">
            {policy.title}
          </h1>
          <p className="mt-2 text-xs text-[#64748B]">
            {policy.legalBasis} · Cập nhật ngày: <span className="font-mono">{policy.lastUpdated}</span>
          </p>
        </header>

        {/* Summary Card */}
        <div className="my-8 p-4 sm:p-5 rounded-lg border-l-4 border-[#111827] bg-[#F8FAFC]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">Tóm lược nội dung</h2>
          <p className="mt-1 text-sm text-[#475569] leading-relaxed">
            {policy.summary}
          </p>
        </div>

        {/* Detailed Sections */}
        <div className="space-y-8 text-sm text-[#334155] leading-relaxed">
          {policy.sections.map((section, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="text-base sm:text-lg font-bold text-[#111827] pt-2">
                {section.heading}
              </h2>
              {section.content.map((p, pIdx) => (
                <p key={pIdx}>
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        {/* Contact Hotline & Support */}
        <div className="mt-12 pt-6 border-t border-[#CBD5E1] bg-[#F8FAFC] p-5 rounded-lg text-xs text-[#64748B] space-y-3">
          <div className="flex items-center gap-3">
            <Image
              src={COURSE_INFO.logoSrc}
              alt="Logo Trường Đại học Công nghệ Thông tin"
              width={40}
              height={40}
              className="size-10 object-contain"
            />
            <div>
              <p className="font-bold text-[#111827]">{COURSE_INFO.school}</p>
              <p>
                {COURSE_INFO.faculty} · {COURSE_INFO.course} · {COURSE_INFO.className}
              </p>
            </div>
          </div>
          <p>Website này là đồ án môn học, không phải cửa hàng thương mại.</p>
          <p>{COURSE_INFO.address}</p>
          <p>Giảng viên: {COURSE_INFO.instructor}</p>
          <p>
            Nhóm {COURSE_INFO.groupName}:{" "}
            {COURSE_INFO.members.map((member) => `${member.name} (${member.studentId})`).join(", ")}
          </p>
        </div>
        </div>
      </div>
    </div>
  )
}

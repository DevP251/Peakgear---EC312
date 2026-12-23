import React, { Suspense } from "react";
import type { Metadata } from "next";
import { storeApi } from "@/lib/api";
import { loadLiveCatalog } from "@/lib/api/live-catalog";
import { GearFinderWizard } from "@/components/finder/GearFinderWizard";

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Smart Gear-Finder — Định vị Trang bị Dã ngoại Theo Thông số | PeakGear",
  description:
    "Trả lời 5–10 câu hỏi thuộc tính kỹ thuật rẽ nhánh thông minh để lọc đúng balo, giày leo núi, lều và túi ngủ phù hợp với chuyến đi.",
  alternates: {
    canonical: "/gear-finder",
  },
  openGraph: {
    title: "Smart Gear-Finder | PeakGear Equipment Advisor",
    description:
      "Hệ thống đối chiếu thông số kỹ thuật chuẩn hóa cho 200+ trang bị leo núi, trekking và cắm trại.",
    url: "/gear-finder",
    type: "website",
    locale: "vi_VN",
  },
};

export default async function GearFinderPage() {
  const [questions, catalog] = await Promise.all([
    storeApi.getFinderConfig("outdoor"),
    loadLiveCatalog(),
  ]);

  const webAppJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "PeakGear Smart Gear-Finder",
    applicationCategory: "ShoppingApplication",
    operatingSystem: "Web",
    description:
      "Công cụ định vị trang bị leo núi, trekking và cắm trại theo thuộc tính kỹ thuật chuẩn hóa.",
    url: "https://peakgear.vn/gear-finder",
  };

  return (
    <div className="bg-[#F8FAFC] min-h-screen py-8 lg:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppJsonLd) }}
      />
      <div className="pg-container">
        {/* Top Editorial Header */}
        <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#F97316] mb-1.5">
              SMART GEAR-FINDER • ĐỐI CHIẾU THÔNG SỐ KỸ THUẬT
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-[#111827] tracking-tight">
              Hệ Thống Định Vị Trang Bị Dã Ngoại
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-xl leading-relaxed">
            Trả lời nhanh 5–10 câu hỏi thuộc tính kỹ thuật (rẽ nhánh thông minh theo nhóm trang bị). Hệ thống đối chiếu trực tiếp thông số thực tế để lọc đúng sản phẩm phù hợp nhất.
          </p>
        </div>

        {/* Split-Screen Wizard Engine */}
        <Suspense
          fallback={
            <div className="p-12 text-center text-xs text-[#64748B]">
              Đang tải hệ thống câu hỏi định vị trang bị...
            </div>
          }
        >
          <GearFinderWizard questions={questions} catalog={catalog} />
        </Suspense>
      </div>
    </div>
  );
}

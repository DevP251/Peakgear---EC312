import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { storeApi } from "@/lib/api";
import { ProductCard } from "@/components/product/ProductCard";
import { BundleCard } from "@/components/bundle/BundleCard";

export const metadata: Metadata = {
  title: "PeakGear — Trang bị Leo núi, Trekking & Cắm trại Chuyên nghiệp",
  description:
    "Tuyển chọn 400+ trang bị trekking, hiking, camping chính hãng Decathlon & FanFan. Định vị đúng đồ theo thông số kỹ thuật thực tế.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "PeakGear — Trang bị Leo núi, Trekking & Cắm trại Chuyên nghiệp",
    description:
      "Tuyển chọn 400+ trang bị trekking, hiking, camping chính hãng Decathlon & FanFan. Tối ưu trọng lượng, bền bỉ trong mọi điều kiện thời tiết.",
    url: "/",
    type: "website",
    locale: "vi_VN",
  },
};

export default async function HomePage() {
  const [productsRes, bundles] = await Promise.all([
    storeApi.getProducts({ limit: 8, sort: "rating" }),
    storeApi.getBundles(),
  ]);

  const featuredProducts = productsRes.products || [];

  const activityCategories = [
    {
      handle: "trekking",
      title: "Trekking Khắc Nghiệt",
      desc: "Trang bị chuyên sâu cho hành trình dài ngày, địa hình dốc đá hiểm trở và tải trọng lớn.",
      badge: "Kỹ Thuật Cao",
      image: "https://images.unsplash.com/photo-1551632811-561732d1e306?q=80&w=800&auto=format&fit=crop",
    },
    {
      handle: "hiking",
      title: "Hiking Cuối Tuần",
      desc: "Gọn nhẹ, thoáng khí và cơ động cho những cung đường dốc ngắn và dạo bộ địa hình.",
      badge: "Siêu Nhẹ & Thoáng Khí",
      image: "https://images.unsplash.com/photo-1501555088652-021faa106b9b?q=80&w=800&auto=format&fit=crop",
    },
    {
      handle: "camping",
      title: "Cắm Trại & Sinh Tồn",
      desc: "Lều trại, túi ngủ ấm áp, bếp nấu dã ngoại và phụ kiện tiện nghi ngoài trời.",
      badge: "Tiện Nghi & Bền Bỉ",
      image: "https://images.unsplash.com/photo-1510312305653-8ed496efae75?q=80&w=800&auto=format&fit=crop",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen">
      {/* SECTION 2: HERO CHÍNH SPORT / PERFORMANCE */}
      <section className="relative bg-[#111827] text-white overflow-hidden min-h-[560px] lg:min-h-[620px] flex items-center py-16 lg:py-24 border-b border-[#CBD5E1]/20">
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=1600&auto=format&fit=crop"
            alt="Dãy núi hùng vĩ và cung đường trekking ngoài trời PeakGear"
            fill
            priority
            quality={95}
            sizes="100vw"
            className="object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#111827]/95 via-[#111827]/75 to-[#111827]/30" />
        </div>

        <div className="relative z-10 pg-container">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#FACC15] text-xs font-semibold tracking-wider uppercase mb-6 backdrop-blur-xs">
              <span className="w-2 h-2 rounded-full bg-[#FACC15]" />
              Tiêu Chuẩn Outdoor &amp; Sports Toàn Cầu
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-[-0.02em] text-white leading-[1.16] mb-6">
              CHINH PHỤC MỌI ĐỊA HÌNH VỚI TRANG BỊ CHUẨN KỸ THUẬT
            </h1>

            <p className="text-base sm:text-lg text-slate-200 mb-9 leading-relaxed max-w-2xl">
              Tuyển chọn hơn 400 trang bị chuyên dụng từ Decathlon &amp; FanFan. Tối ưu trọng lượng, bền bỉ trong mọi điều kiện thời tiết khắc nghiệt tại Việt Nam.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <Link
                href="/collections/all"
                className="inline-flex items-center justify-center h-12 px-7 rounded-xl text-[15px] font-semibold text-white bg-[#F97316] hover:bg-[#ea580c] active:bg-[#c2410c] transition-colors shadow-lg shadow-[#F97316]/25"
              >
                Khám phá sản phẩm
                <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
              <a
                href="#activities"
                className="inline-flex items-center justify-center h-12 px-7 rounded-xl text-[15px] font-semibold text-slate-100 bg-white/10 border border-white/25 hover:bg-white/15 transition-colors backdrop-blur-xs"
              >
                Chọn theo hoạt động
              </a>
            </div>

            {/* Quick Trust Metrics */}
            <div className="grid grid-cols-3 pt-10 mt-10 border-t border-white/15 max-w-2xl divide-x divide-white/15">
              <div className="pr-4 sm:pr-6">
                <div className="text-2xl lg:text-3xl font-bold text-white tabular-nums">400+</div>
                <div className="text-xs sm:text-sm text-slate-300 mt-1">Sản phẩm sẵn kho</div>
              </div>
              <div className="px-4 sm:px-6">
                <div className="text-2xl lg:text-3xl font-bold text-white tabular-nums">30 Ngày</div>
                <div className="text-xs sm:text-sm text-slate-300 mt-1">Đổi trả miễn phí</div>
              </div>
              <div className="pl-4 sm:pl-6">
                <div className="text-2xl lg:text-3xl font-bold text-white tabular-nums">100%</div>
                <div className="text-xs sm:text-sm text-slate-300 mt-1">Chính hãng kiểm định</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: FEATURE BANNER "PEAKGEAR GEAR FINDER" (Single Homepage Entry Point) */}
      <section className="bg-white border-b border-[#CBD5E1] py-12 lg:py-16">
        <div className="pg-container">
          <div className="relative bg-[#111827] rounded-3xl overflow-hidden shadow-xl p-8 sm:p-10 lg:p-14">
            <div className="absolute -right-20 -bottom-20 w-96 h-96 rounded-full border border-white/5 pointer-events-none" />
            <div className="absolute -right-10 -bottom-10 w-64 h-64 rounded-full border border-white/5 pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8">
                <span className="inline-block text-xs font-bold uppercase tracking-widest text-[#FACC15] mb-3">
                  PEAKGEAR SMART GEAR-FINDER
                </span>
                <h2 className="text-2xl lg:text-3xl font-bold text-white tracking-tight leading-snug mb-3">
                  Chưa biết chọn trang bị nào cho chuyến đi sắp tới?
                </h2>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-3xl mb-5">
                  Trả lời nhanh 5–10 câu hỏi thuộc tính kỹ thuật (rẽ nhánh thông minh theo nhóm trang bị). Hệ thống đối chiếu trực tiếp thông số thực tế để lọc đúng sản phẩm và bộ trang bị phù hợp nhất.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-200">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15">
                    <svg className="w-3.5 h-3.5 text-[#FACC15]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Lọc theo thông số thật
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15">
                    <svg className="w-3.5 h-3.5 text-[#FACC15]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Rẽ nhánh theo từng nhóm đồ
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15">
                    <svg className="w-3.5 h-3.5 text-[#FACC15]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Gợi ý sản phẩm &amp; combo chuẩn
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col lg:items-end justify-center gap-2.5">
                <Link
                  href="/gear-finder"
                  className="w-full sm:w-auto inline-flex items-center justify-center h-[52px] px-8 rounded-xl text-base font-bold text-white bg-[#F97316] hover:bg-[#ea580c] active:bg-[#c2410c] transition-all shadow-lg hover:shadow-orange-500/25"
                >
                  Bắt đầu chọn trang bị
                  <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
                <span className="text-xs text-slate-400 text-center lg:text-right">
                  Hoàn thành trong ~60 giây
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: DANH MỤC HOẠT ĐỘNG */}
      <section id="activities" className="py-16 lg:py-20 bg-[#F8FAFC]">
        <div className="pg-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Định Hướng Theo Chuyên Ngành
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight mt-1">
                Danh Mục Hoạt Động Ngoài Trời
              </h2>
            </div>
            <p className="text-sm text-[#64748B] max-w-md mt-2 md:mt-0">
              Trang bị được phân loại chính xác theo cấp độ va chạm cơ học và điều kiện môi trường thực tế.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {activityCategories.map((cat) => (
              <Link
                key={cat.handle}
                href={`/collections/${cat.handle}`}
                className="group relative flex flex-col h-96 rounded-2xl overflow-hidden bg-white border border-[#CBD5E1] hover:border-[#111827] hover:shadow-xl transition-all duration-300"
              >
                <div className="relative flex-1 w-full bg-slate-900 overflow-hidden">
                  <Image
                    src={cat.image}
                    alt={`${cat.title} - Danh mục trang bị PeakGear`}
                    fill
                    quality={95}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-85 group-hover:opacity-95"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111827] via-transparent to-transparent" />
                  <div className="absolute top-4 left-4">
                    <span className="px-2.5 py-1 text-xs font-semibold rounded-md bg-[#111827]/85 text-white backdrop-blur-xs border border-white/10">
                      {cat.badge}
                    </span>
                  </div>
                </div>

                <div className="p-6 bg-white border-t border-[#CBD5E1]">
                  <h3 className="text-xl font-bold text-[#111827] group-hover:text-[#F97316] transition-colors mb-2">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-[#64748B] leading-relaxed line-clamp-2 mb-4">
                    {cat.desc}
                  </p>
                  <div className="flex items-center text-xs font-bold text-[#F97316] group-hover:translate-x-1 transition-transform">
                    Khám phá bộ sưu tập
                    <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: SẢN PHẨM NỔI BẬT (4 cột cân đối trên desktop) */}
      <section className="py-16 lg:py-20 bg-white border-y border-[#CBD5E1]">
        <div className="pg-container">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Thiết Bị Tiêu Biểu
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight mt-1">
                Sản Phẩm Đang Được Ưa Chuộng Nhất
              </h2>
            </div>
            <Link
              href="/collections/all"
              className="inline-flex items-center text-sm font-bold text-[#111827] hover:text-[#F97316] transition-colors"
            >
              Xem toàn bộ 400+ sản phẩm
              <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 6: BUNDLE NỔI BẬT (Cấu trúc đối chiếu Near Zero - tự ẩn sạch nếu rỗng) */}
      {bundles && bundles.length > 0 && (
        <section className="py-16 lg:py-20 bg-[#F8FAFC]">
          <div className="pg-container">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                  Tiết Kiệm Lên Đến 20%
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight mt-1">
                  Gói Trang Bị Đồng Bộ (Smart Bundles)
                </h2>
              </div>
              <p className="text-sm text-[#64748B] max-w-lg">
                Chọn gói tiêu chuẩn sẵn có để tối đa mức giảm, hoặc tùy chỉnh từng phân hệ theo đúng món bạn cần.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
              {bundles.map((bundle) => (
                <BundleCard key={bundle.id} bundle={bundle} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bundle, BundleComponent, Product } from "@/types/storefront";
import { useCart } from "@/lib/cart-context";
import { storeApi } from "@/lib/api";

interface BundleDetailViewProps {
  bundle: Bundle;
}

function SubsystemIcon({ groupKey }: { groupKey: "pack" | "shelter" | "sleep" | "cook" | "safety" }) {
  const cls = "w-5 h-5 text-[#F97316] shrink-0";
  switch (groupKey) {
    case "pack":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5a3 3 0 016 0v1h2a2 2 0 012 2v11a2 2 0 01-2 2H7a2 2 0 01-2-2V8a2 2 0 012-2h2V5z" />
        </svg>
      );
    case "shelter":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 19l9-14 9 14H3zm9-14v14" />
        </svg>
      );
    case "sleep":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <rect x="4" y="6" width="16" height="12" rx="3" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8" />
        </svg>
      );
    case "cook":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3m0 12v3M4.93 4.93l2.12 2.12m9.9 9.9l2.12 2.12M3 12h3m12 0h3" />
        </svg>
      );
    default:
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      );
  }
}

export function BundleDetailView({ bundle: initialBundle }: BundleDetailViewProps) {
  const { addBundle, openDrawer } = useCart();
  const [bundle, setBundle] = useState<Bundle>(initialBundle);
  const [bundleSlots, setBundleSlots] = useState<BundleComponent[]>(initialBundle.components);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialBundle.components.map((c) => c.productId)
  );
  const [isPending, startTransition] = useTransition();
  const [swappingTarget, setSwappingTarget] = useState<BundleComponent | null>(null);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
  };

  // Trigger server/adapter preview whenever component selection changes
  const updateSelection = (newSelectedIds: string[]) => {
    setSelectedIds(newSelectedIds);
    startTransition(async () => {
      try {
        const preview = await storeApi.previewBundleCustomization(initialBundle.id, newSelectedIds);
        setBundle(preview);
      } catch (err) {
        console.error("Bundle preview error:", err);
      }
    });
  };

  const handleToggleComponent = (comp: BundleComponent) => {
    if (!bundle.isCustomizable || comp.required) return;
    const isCurrentlySelected = selectedIds.includes(comp.productId);
    const next = isCurrentlySelected
      ? selectedIds.filter((id) => id !== comp.productId)
      : [...selectedIds, comp.productId];
    updateSelection(next);
  };

  const handleSwapProduct = (oldProdId: string, newProduct: Product) => {
    if (!bundle.isCustomizable) return;
    const next = selectedIds.includes(oldProdId)
      ? selectedIds.map((id) => (id === oldProdId ? newProduct.id : id))
      : [...selectedIds, newProduct.id];

    // Keep slot visible in UI with updated product + ability to swap back to previous options
    setBundleSlots((prev) =>
      prev.map((slot) => {
        if (slot.productId !== oldProdId) return slot;
        const nextAlts = (slot.alternativeProducts || []).filter((p) => p.id !== newProduct.id);
        return {
          ...slot,
          productId: newProduct.id,
          name: newProduct.name,
          title: newProduct.title || newProduct.name,
          image: newProduct.thumbnail || newProduct.images[0] || "/images/placeholder.svg",
          thumbnail: newProduct.thumbnail || newProduct.images[0] || "/images/placeholder.svg",
          price: newProduct.price,
          originalPrice: newProduct.price,
          weightGrams: newProduct.weightGrams,
          weightFormatted: newProduct.weightFormatted || `${newProduct.weightGrams}g`,
          alternativeProductIds: nextAlts.map((a) => a.id),
          alternativeProducts: nextAlts,
        };
      })
    );
    setSwappingTarget(null);
    updateSelection(next);
  };

  const handleAddBundleToCart = () => {
    if (!bundle.isAvailable) return;
    addBundle(bundle);
    openDrawer();
  };

  const categories: Array<{
    groupKey: "pack" | "shelter" | "sleep" | "cook" | "safety";
    title: string;
  }> = [
    { groupKey: "pack", title: "1. Balo & Mang Vác (The Pack)" },
    { groupKey: "shelter", title: "2. Nơi Trú Ẩn & Lều Trại (The Shelter)" },
    { groupKey: "sleep", title: "3. Giấc Ngủ & Đệm (The Sleep System)" },
    { groupKey: "cook", title: "4. Bếp & Ẩm Thực (The Cook System)" },
    { groupKey: "safety", title: "5. An Toàn & Phụ Kiện (The Safety & Essentials)" },
  ];

  const discountRate = bundle.tierDiscountRate ?? bundle.discountPercent ?? bundle.discountPercentage;
  const currentItemCount = bundle.components.length;
  const savingsAmount = bundle.savingsAmount ?? bundle.savings;
  const totalWeightFormatted = bundle.totalWeightFormatted || `${(bundle.totalWeightGrams / 1000).toFixed(1)}kg`;

  const tierIncentive =
    currentItemCount < 3
      ? "Chọn thêm món để nhận chiết khấu gói từ 10%"
      : currentItemCount === 3
      ? "Chọn thêm 1 món để nâng mức giảm giá lên 15%"
      : currentItemCount === 4
      ? "Chọn thêm 1 món nữa để nhận chiết khấu tối đa 20%"
      : "Bạn đang nhận mức chiết khấu trọn bộ tối đa 20%";

  return (
    <div className="bg-[#F8FAFC] py-8 lg:py-12 min-h-screen pb-28 lg:pb-16">
      <div className="pg-container">
        {/* Breadcrumb */}
        <nav aria-label="Đường dẫn" className="flex items-center gap-2 text-xs text-[#64748B] mb-6">
          <Link href="/" className="hover:text-[#111827] transition-colors">
            Trang chủ
          </Link>
          <span>/</span>
          <Link href="/collections/all" className="hover:text-[#111827] transition-colors">
            Gói trang bị
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#111827]">{bundle.title}</span>
        </nav>

        {/* TOP HERO OVERVIEW */}
        <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-xs mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* HERO LEFT: COLLAGE */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="relative aspect-4/3 w-full bg-[#111827] rounded-2xl overflow-hidden border border-[#CBD5E1] flex items-center justify-center">
                <Image
                  src={bundle.image || "/images/placeholder.svg"}
                  alt={bundle.title}
                  fill
                  priority
                  quality={95}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-contain p-6"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#FACC15]">
                    {bundle.activity} • {bundle.tier || "Standard"}
                  </span>
                  <span className="bg-white/20 backdrop-blur-xs px-2.5 py-1 rounded-md text-[11px] font-semibold tabular-nums">
                    {currentItemCount} trang bị đồng bộ
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {bundle.components.slice(0, 5).map((comp, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] overflow-hidden"
                    title={comp.title || comp.name}
                  >
                    <Image
                      src={comp.thumbnail || comp.image || "/images/placeholder.svg"}
                      alt={comp.title || comp.name}
                      fill
                      quality={95}
                      sizes="(max-width: 768px) 20vw, 100px"
                      className="object-contain p-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* HERO RIGHT: TITLE, BADGES & METRICS */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="px-3 py-1 rounded-full bg-[#111827] text-[#FACC15] text-[11px] font-bold uppercase tracking-wider">
                    {bundle.isCustomizable ? "Tùy chỉnh linh hoạt — Chọn đúng món cần" : "Gói tiêu chuẩn — Tiết kiệm tối đa"}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[#111827] text-[11px] font-semibold capitalize">
                    {bundle.activity}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#111827] tracking-tight mb-3 leading-snug">
                  {bundle.title}
                </h1>
                <p className="text-sm sm:text-base text-[#64748B] leading-relaxed mb-6 max-w-2xl">
                  {bundle.description}
                </p>

                {/* 3 Core Metrics Grid */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
                    <span className="text-[11px] text-[#64748B] uppercase font-bold block">1. Quy mô gói</span>
                    <span className="text-xl font-extrabold text-[#111827] tabular-nums mt-0.5 block">
                      {currentItemCount} món
                    </span>
                    <span className="text-[11px] text-[#64748B] block mt-0.5">Đồng bộ phân hệ</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
                    <span className="text-[11px] text-[#64748B] uppercase font-bold block">2. Tổng trọng lượng</span>
                    <span className="text-xl font-extrabold text-[#111827] font-mono tabular-nums mt-0.5 block">
                      {totalWeightFormatted}
                    </span>
                    <span className="text-[11px] text-[#16A34A] font-medium block mt-0.5">Cân bằng tải</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
                    <span className="text-[11px] text-[#64748B] uppercase font-bold block">3. Chiết khấu gói</span>
                    <span className="text-xl font-extrabold text-[#F97316] font-mono tabular-nums mt-0.5 block">
                      -{discountRate}%
                    </span>
                    <span className="text-[11px] text-[#16A34A] font-medium block mt-0.5 tabular-nums">
                      Giảm {formatPrice(savingsAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 12-COLUMN SPLIT LAYOUT: 8 COLS SUBSYSTEMS + 4 COLS STICKY SUMMARY */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN (8 cols): 5 NEAR ZERO GEAR SUBSYSTEMS + TECHNICAL RATIONALE */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-[#111827]">
                Cấu Hình 5 Nhóm Trang Bị Trong Gói
              </h2>
              <div className="text-xs text-[#64748B]">
                {isPending
                  ? "Đang tính toán lại chiết khấu..."
                  : bundle.isCustomizable
                  ? "Chọn hoặc đổi sản phẩm tương đương theo từng phân hệ"
                  : "Gói tiêu chuẩn chọn sẵn với mức giá ưu đãi cố định"}
              </div>
            </div>

            {categories.map((cat) => {
              const groupComponents = bundleSlots.filter(
                (c) => c.categoryGroup === cat.groupKey || (!c.categoryGroup && cat.groupKey === "pack")
              );

              if (groupComponents.length === 0) return null;

              return (
                <section
                  key={cat.groupKey}
                  className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-7 shadow-xs"
                >
                  <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#CBD5E1]">
                    <SubsystemIcon groupKey={cat.groupKey} />
                    <h3 className="text-base font-bold text-[#111827] uppercase tracking-wide">
                      {cat.title}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {groupComponents.map((comp) => {
                      const isSelected = selectedIds.includes(comp.productId);
                      const isLocked = !bundle.isCustomizable || comp.required;
                      const weight = comp.weightFormatted || `${comp.weightGrams}g`;

                      return (
                        <div
                          key={comp.productId}
                          className={`p-4 rounded-2xl border-2 transition-all flex gap-4 items-start ${
                            isSelected
                              ? "border-[#111827] bg-[#F8FAFC]"
                              : "border-slate-200 bg-white opacity-60"
                          }`}
                        >
                          <div className="pt-1">
                            {isLocked ? (
                              <span
                                className="w-6 h-6 rounded-md bg-[#111827] text-[#FACC15] flex items-center justify-center"
                                title="Trang bị bắt buộc của gói"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                              </span>
                            ) : (
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleComponent(comp)}
                                aria-label={`Chọn ${comp.title || comp.name}`}
                                className="w-5 h-5 rounded border-[#CBD5E1] text-[#F97316] focus:ring-[#F97316] cursor-pointer"
                              />
                            )}
                          </div>

                          <div className="relative w-20 h-20 bg-white border border-[#CBD5E1] rounded-xl overflow-hidden shrink-0">
                            <Image
                              src={comp.thumbnail || comp.image || "/images/placeholder.svg"}
                              alt={comp.title || comp.name}
                              fill
                              quality={95}
                              sizes="80px"
                              className="object-contain p-2"
                            />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              {isLocked ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#111827] text-[#FACC15] uppercase">
                                  Bắt buộc
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-[#64748B]">
                                  Tùy chọn
                                </span>
                              )}
                              <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                                {weight}
                              </span>
                            </div>

                            <h4 className="text-sm font-bold text-[#111827] line-clamp-2 leading-snug mb-1">
                              {comp.title || comp.name}
                            </h4>

                            <div className="text-xs font-bold text-[#111827] tabular-nums mb-3">
                              {formatPrice(comp.price)}
                            </div>

                            {bundle.isCustomizable && comp.alternativeProducts && comp.alternativeProducts.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSwappingTarget(comp)}
                                className="text-[11px] font-semibold text-[#F97316] hover:underline inline-flex items-center gap-1"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                                </svg>
                                Đổi sản phẩm tương đương ({comp.alternativeProducts.length})
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* TECHNICAL RATIONALE SECTION */}
            <section className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-xs">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#CBD5E1]">
                <svg className="w-5 h-5 text-[#F97316]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
                <h3 className="text-base font-bold text-[#111827] uppercase tracking-wide">
                  Cơ Sở Kỹ Thuật &amp; Lý Do Đồng Bộ Trang Bị
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#64748B] leading-relaxed">
                <div>
                  <h4 className="font-bold text-[#111827] mb-2 text-sm">Ngữ cảnh sử dụng đề xuất</h4>
                  <p className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-[#111827]">
                    {bundle.useCase || `Gói trang bị được tối ưu cho các chuyến đi ${bundle.activity} dài ngày.`}
                  </p>
                </div>

                {bundle.features && (
                  <div>
                    <h4 className="font-bold text-[#111827] mb-2 text-sm">5 Phân hệ Trang bị Đồng bộ</h4>
                    <div className="space-y-1.5 p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                      <p><strong>1. Balo:</strong> {bundle.features.pack}</p>
                      <p><strong>2. Nơi trú ẩn:</strong> {bundle.features.shelter}</p>
                      <p><strong>3. Giấc ngủ:</strong> {bundle.features.sleep}</p>
                      <p><strong>4. Nấu nướng:</strong> {bundle.features.cook}</p>
                      <p><strong>5. An toàn:</strong> {bundle.features.safety}</p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (4 cols): STICKY SUMMARY SIDEBAR */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28">
            <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs space-y-5">
              <div className="pb-4 border-b border-[#CBD5E1]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
                  Tóm tắt cấu hình gói
                </span>
                <h3 className="text-lg font-extrabold text-[#111827] mt-1">
                  {bundle.title}
                </h3>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Số lượng trang bị</span>
                  <span className="font-bold text-[#111827] tabular-nums">{currentItemCount} món</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Tổng trọng lượng ước tính</span>
                  <span className="font-mono font-bold text-[#111827] tabular-nums">{totalWeightFormatted}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Tổng giá mua lẻ</span>
                  <span className="line-through text-[#64748B] tabular-nums">{formatPrice(bundle.originalPrice)}</span>
                </div>
                <div className="flex justify-between text-[#16A34A] font-semibold">
                  <span>Tiết kiệm trọn gói ({discountRate}%)</span>
                  <span className="tabular-nums">-{formatPrice(savingsAmount)}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <div className="text-[11px] text-[#64748B] uppercase font-semibold mb-1">
                  Giá thanh toán trọn bộ
                </div>
                <div className="text-3xl font-black text-[#111827] tabular-nums">
                  {formatPrice(bundle.price)}
                </div>
                <div className="text-xs font-medium text-[#16A34A] mt-1">
                  {tierIncentive}
                </div>
              </div>

              {!bundle.isAvailable && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-[#111827]">
                  <strong>Cảnh báo tồn kho:</strong> Một sản phẩm trong bộ đang tạm hết hàng. Vui lòng chọn <em>&quot;Đổi sản phẩm tương đương&quot;</em> ở cột bên trái.
                </div>
              )}

              <button
                type="button"
                onClick={handleAddBundleToCart}
                disabled={!bundle.isAvailable || isPending}
                className={`w-full h-12 px-6 rounded-xl font-bold text-sm tracking-wide transition-all shadow-md flex items-center justify-center gap-2 uppercase ${
                  !bundle.isAvailable
                    ? "bg-slate-300 text-slate-500 cursor-not-allowed border border-slate-300"
                    : "bg-[#F97316] text-white hover:bg-[#ea580c] active:bg-[#c2410c] shadow-orange-500/20"
                }`}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
                {!bundle.isAvailable
                  ? "Tạm hết hàng — Đổi món"
                  : isPending
                  ? "Đang tính lại gói..."
                  : "Thêm cả bộ vào giỏ"}
              </button>

              <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
                Giá và chiết khấu theo bậc được tính trực tiếp từ máy chủ để đảm bảo tính nhất quán khi thanh toán.
              </p>
            </div>
          </aside>
        </div>

        {/* SWAP ALTERNATIVE MODAL */}
        {swappingTarget && (
          <div className="fixed inset-0 z-50 bg-[#111827]/70 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#CBD5E1]">
              <div className="flex items-center justify-between pb-4 border-b border-[#CBD5E1] mb-4">
                <h4 className="text-sm font-bold text-[#111827] uppercase">
                  Chọn Sản Phẩm Thay Thế Tương Thích
                </h4>
                <button
                  type="button"
                  onClick={() => setSwappingTarget(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold hover:bg-slate-200"
                  aria-label="Đóng"
                >
                  ×
                </button>
              </div>

              <p className="text-xs text-[#64748B] mb-4">
                Thay thế món &quot;<strong>{swappingTarget.title || swappingTarget.name}</strong>&quot; bằng sản phẩm tương đương:
              </p>

              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {swappingTarget.alternativeProducts?.map((altProd) => (
                  <div
                    key={altProd.id}
                    className="p-3 rounded-2xl border border-[#CBD5E1] hover:border-[#111827] transition-all flex items-center justify-between gap-3 bg-[#F8FAFC]"
                  >
                    <div className="relative w-12 h-12 bg-white border border-slate-200 rounded-lg overflow-hidden shrink-0">
                      <Image
                        src={altProd.thumbnail || altProd.images[0] || "/images/placeholder.svg"}
                        alt={altProd.title || altProd.name}
                        fill
                        quality={95}
                        sizes="48px"
                        className="object-contain p-1"
                      />
                    </div>
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="font-bold text-[#111827] truncate">
                        {altProd.title || altProd.name}
                      </div>
                      <div className="text-[#64748B] tabular-nums">
                        {altProd.weightFormatted || `${altProd.weightGrams}g`} • {formatPrice(altProd.price)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwapProduct(swappingTarget.productId, altProd)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#111827] text-white hover:bg-[#F97316] transition-colors shrink-0"
                    >
                      Chọn món này
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE STICKY BOTTOM SUMMARY BAR */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#CBD5E1] shadow-2xl py-3 px-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] text-[#64748B] uppercase font-semibold tabular-nums">
              Trọn bộ ({currentItemCount} món) • {totalWeightFormatted}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-[#111827] tabular-nums">
                {formatPrice(bundle.price)}
              </span>
              <span className="text-xs font-bold text-[#16A34A] tabular-nums">
                -{discountRate}%
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddBundleToCart}
            disabled={!bundle.isAvailable || isPending}
            className={`h-11 px-5 rounded-xl font-bold text-xs uppercase transition-all ${
              !bundle.isAvailable
                ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                : "bg-[#F97316] text-white"
            }`}
          >
            {isPending ? "Đang tính..." : "Thêm cả bộ"}
          </button>
        </div>
      </div>
    </div>
  );
}

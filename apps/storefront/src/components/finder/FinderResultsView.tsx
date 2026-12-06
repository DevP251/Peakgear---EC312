"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FinderRecommendations, Product } from "@/types/storefront";
import { useCart } from "@/lib/cart-context";
import { storeApi } from "@/lib/api";
import {
  cleanHiddenFinderBranchAnswers,
  serializeFinderAnswersToQuery,
} from "@/lib/finder-url";

interface FinderResultsViewProps {
  recommendations: FinderRecommendations;
}

const GROUP_DISPLAY_NAMES: Record<string, string> = {
  backpack: "Balo",
  footwear: "Giày & Sandal",
  clothing: "Quần áo",
  wearable_accessory: "Phụ kiện mặc",
  tent: "Lều",
  sleeping_bag: "Túi ngủ",
  pole: "Gậy leo núi",
  lighting: "Đèn",
  hydration: "Bình nước",
  accessory: "Phụ kiện khác",
};

export function FinderResultsView({ recommendations: initialRecommendations }: FinderResultsViewProps) {
  const router = useRouter();
  const [recommendations, setRecommendations] = useState<FinderRecommendations>(initialRecommendations);
  const [activeTab, setActiveTab] = useState<"products" | "bundles">("products");
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>("all");
  const [isUpdatingFilters, setIsUpdatingFilters] = useState(false);
  const { addItem, addFinderBundle, openDrawer } = useCart();
  const [addingId, setAddingId] = useState<string | null>(null);
  const [isAddingBundle, setIsAddingBundle] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Hydrate client-side recommendation session across SSR/client boundary via Adapter Boundary if no URL query was passed
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!initialRecommendations.isFallback) return;

    const cachedRaw = initialRecommendations.id
      ? sessionStorage.getItem(`pg_finder_result_${initialRecommendations.id}`)
      : null;

    if (cachedRaw) {
      try {
        const parsed = JSON.parse(cachedRaw) as FinderRecommendations;
        setRecommendations(parsed);
        return;
      } catch {
        // ignore invalid cache
      }
    }

    const savedAnswers = sessionStorage.getItem("pg_finder_answers");
    if (savedAnswers) {
      try {
        const parsedAnswers = JSON.parse(savedAnswers) as Record<string, unknown>;
        storeApi.submitFinderAnswers(parsedAnswers).then((fresh) => {
          setRecommendations({ ...fresh, id: initialRecommendations.id || fresh.id });
        });
      } catch {
        // keep fallback
      }
    }
  }, [initialRecommendations]);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
  };

  const handleAddProduct = (prod: Product) => {
    setAddingId(prod.id);
    addItem(prod, 1);
    openDrawer();
    setTimeout(() => setAddingId(null), 500);
  };

  const applyNewAnswers = async (nextRawAnswers: Record<string, unknown>) => {
    setIsUpdatingFilters(true);
    try {
      const cleaned = cleanHiddenFinderBranchAnswers(nextRawAnswers);
      const nextRec = await storeApi.submitFinderAnswers(cleaned);
      setRecommendations(nextRec);
      setSelectedGroupFilter("all");

      if (typeof window !== "undefined") {
        sessionStorage.setItem("pg_finder_answers", JSON.stringify(cleaned));
        if (nextRec.id) {
          sessionStorage.setItem(`pg_finder_result_${nextRec.id}`, JSON.stringify(nextRec));
        }
      }

      const qs = serializeFinderAnswersToQuery(cleaned);
      router.replace(`/gear-finder/results/${nextRec.id || "live"}${qs ? `?${qs}` : ""}`, {
        scroll: false,
      });
    } finally {
      setIsUpdatingFilters(false);
    }
  };

  const handleRemoveCriterion = (removableKey?: string, removeValue?: string) => {
    if (!removableKey || !recommendations.appliedAnswers) return;
    const prev = recommendations.appliedAnswers;

    if (removableKey === "gear_groups") {
      const existing = Array.isArray(prev.gear_groups) ? prev.gear_groups : [];
      const nextGroups = existing.filter((g) => g !== removeValue);
      applyNewAnswers({
        ...prev,
        gear_groups: nextGroups.length > 0 ? nextGroups : ["any"],
      });
      return;
    }

    applyNewAnswers({
      ...prev,
      [removableKey]: removeValue || "any",
    });
  };

  const handleApplyRelaxation = (patch: Record<string, unknown>) => {
    const base = recommendations.appliedAnswers || {};
    applyNewAnswers({ ...base, ...patch });
  };

  const {
    summary,
    products = [],
    groupCounts = {},
    relaxationSuggestions = [],
    nearMatchProducts = [],
  } = recommendations;

  const groupEntries = useMemo(() => {
    return Object.entries(groupCounts).filter(([, count]) => count > 0);
  }, [groupCounts]);

  const filteredProducts = useMemo(() => {
    if (selectedGroupFilter === "all") return products;
    return products.filter((item) => item.group === selectedGroupFilter);
  }, [products, selectedGroupFilter]);

  const finderSlots = useMemo(
    () => storeApi.buildFinderBundleGroups(products),
    [products]
  );
  const [finderPicks, setFinderPicks] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const slot of finderSlots) {
      next[slot.group] = slot.defaultProductId;
    }
    setFinderPicks(next);
  }, [finderSlots]);

  const selectedFinderItems = finderSlots.map((slot) => {
    const pickedId = finderPicks[slot.group] || slot.defaultProductId;
    return slot.options.find((option) => option.product.id === pickedId) || slot.options[0];
  });
  const finderListTotal = selectedFinderItems.reduce((sum, item) => sum + item.product.price, 0);

  return (
    <div className="bg-[#F8FAFC] py-8 lg:py-12 min-h-screen">
      <div className="pg-container">
        {/* Breadcrumb */}
        <nav aria-label="Đường dẫn" className="flex items-center gap-2 text-xs text-[#64748B] mb-6">
          <Link href="/" className="hover:text-[#111827] transition-colors">
            Trang chủ
          </Link>
          <span>/</span>
          <Link href="/gear-finder" className="hover:text-[#111827] transition-colors">
            Smart Gear-Finder
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#111827]">Kết quả đối chiếu trang bị</span>
        </nav>

        {/* Top Header & Removable Filter Chips */}
        <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-xs mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[#CBD5E1]">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111827] text-[#FACC15] text-[11px] font-bold uppercase tracking-wider mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
                ĐỐI CHIẾU THÔNG SỐ KỸ THUẬT
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight mb-2">
                Trang Bị Phù Hợp Với Tiêu Chí Của Bạn
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] max-w-3xl leading-relaxed">
                Kết quả lọc trực tiếp từ thuộc tính kỹ thuật chuẩn hóa theo quy tắc rẽ nhánh từng nhóm. Bạn có thể bấm dấu × trên từng điều kiện để nới lọc tức thì.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/gear-finder"
                className="min-h-[44px] inline-flex items-center px-4 py-2.5 rounded-xl text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] hover:bg-slate-100 transition-colors"
              >
                Chỉnh sửa câu trả lời
              </Link>
              <Link
                href="/gear-finder?reset=1"
                className="min-h-[44px] inline-flex items-center px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#DC2626] transition-colors"
              >
                Làm lại từ đầu
              </Link>
            </div>
          </div>

          {/* Interactive Removable Criteria Chips */}
          {summary.userChoices && summary.userChoices.length > 0 && (
            <div className="pt-6">
              <div className="flex items-center justify-between mb-2.5">
                <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Tiêu chí đang áp dụng {isUpdatingFilters && "• Đang cập nhật..."}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {summary.userChoices.map((c, idx) => {
                  const canRemove = Boolean(c.removableKey && recommendations.appliedAnswers);
                  return canRemove ? (
                    <button
                      key={`${c.label}-${c.valueText}-${idx}`}
                      type="button"
                      disabled={isUpdatingFilters}
                      onClick={() => handleRemoveCriterion(c.removableKey, c.removeValue)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs hover:border-[#DC2626] hover:bg-red-50/30 transition-colors disabled:opacity-50"
                      title="Bấm để gỡ tiêu chí này"
                    >
                      <span className="text-[#64748B]">{c.label}:</span>
                      <strong className="text-[#111827]">{c.valueText}</strong>
                      <span className="ml-1 text-[#64748B] font-bold">×</span>
                    </button>
                  ) : (
                    <div
                      key={`${c.label}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs"
                    >
                      <span className="text-[#64748B]">{c.label}:</span>
                      <strong className="text-[#111827]">{c.valueText}</strong>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Technical Specs Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 mt-6 border-t border-[#CBD5E1]/60">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]/60">
              <div className="text-[11px] text-[#64748B] uppercase font-semibold mb-1">
                Sản phẩm đạt điều kiện
              </div>
              <div className="text-2xl font-black text-[#111827] font-mono tabular-nums">
                {products.length} sản phẩm
              </div>
              <div className="text-[11px] text-[#64748B] font-medium mt-1">
                {summary.appliedGroups?.join(", ") || "Danh mục chuẩn hóa"}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]/60">
              <div className="text-[11px] text-[#64748B] uppercase font-semibold mb-1">
                Dung tích / Phạm vi áp dụng
              </div>
              <div className="text-base font-bold text-[#111827] leading-snug">
                {summary.packVolume}
              </div>
              <div className="text-[11px] text-[#64748B] font-medium mt-1 tabular-nums">
                Trọng lượng: {summary.totalEstimatedWeightFormatted || "Không giới hạn"}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]/60">
              <div className="text-[11px] text-[#64748B] uppercase font-semibold mb-1">
                Điều kiện thời tiết &amp; chống nước
              </div>
              <div className="text-sm font-bold text-[#111827] leading-snug line-clamp-2">
                {summary.weatherFit}
              </div>
              <div className="text-[11px] text-[#16A34A] font-medium mt-1">
                Lọc trực tiếp từ thông số sản phẩm
              </div>
            </div>
          </div>

          <div className="mt-4 p-4 rounded-2xl bg-amber-50/60 border border-amber-200/60 text-xs text-[#111827] leading-relaxed">
            <strong className="text-[#F97316]">Tóm tắt đối chiếu:</strong> {summary.rationale}
          </div>
        </div>

        {/* 2 INDEPENDENT TABS */}
        <div className="flex items-center gap-6 border-b border-[#CBD5E1] mb-6">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`pb-3 text-sm font-bold transition-all relative min-h-[44px] tabular-nums ${
              activeTab === "products"
                ? "text-[#111827] border-b-2 border-[#111827]"
                : "text-[#64748B] hover:text-[#111827]"
            }`}
          >
            Sản phẩm phù hợp ({products.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("bundles")}
            className={`pb-3 text-sm font-bold transition-all relative min-h-[44px] tabular-nums ${
              activeTab === "bundles"
                ? "text-[#111827] border-b-2 border-[#111827]"
                : "text-[#64748B] hover:text-[#111827]"
            }`}
          >
            Bộ trang bị ({finderSlots.length > 0 ? 1 : 0})
          </button>
        </div>

        {/* TAB 1: INDIVIDUAL PRODUCTS */}
        {activeTab === "products" && (
          <div>
            {products.length === 0 ? (
              <div className="space-y-12">
                {/* Empty State + Quick Relaxation Suggestions */}
                <div className="bg-white border border-[#CBD5E1] rounded-3xl p-8 sm:p-12 max-w-4xl mx-auto">
                  <div className="text-center mb-8">
                    <h2 className="text-xl sm:text-2xl font-bold text-[#111827] mb-2">
                      Chưa tìm thấy sản phẩm khớp toàn bộ điều kiện
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed max-w-2xl mx-auto">
                      {summary.emptyHint ||
                        "Chưa có sản phẩm nào thỏa mãn toàn bộ điều kiện bạn đã chọn. Bạn có thể điều chỉnh nhanh một tiêu chí bên dưới để xem ngay sản phẩm phù hợp."}
                    </p>
                  </div>

                  {relaxationSuggestions.length > 0 && (
                    <div className="mb-8 space-y-3">
                      <h3 className="text-sm font-bold text-[#111827]">
                        Gợi ý điều chỉnh nhanh để xem sản phẩm phù hợp:
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {relaxationSuggestions.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            disabled={isUpdatingFilters}
                            onClick={() => handleApplyRelaxation(sug.patch)}
                            className="text-left p-4 rounded-2xl border-2 border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#F97316] hover:bg-white transition-all flex flex-col justify-between gap-2 disabled:opacity-50"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-bold text-[#111827]">{sug.label}</span>
                              <span className="px-2.5 py-0.5 rounded-md bg-[#16A34A]/10 text-[#16A34A] text-xs font-bold tabular-nums shrink-0">
                                {sug.estimatedCount} sản phẩm
                              </span>
                            </div>
                            <p className="text-xs text-[#64748B] leading-relaxed">{sug.description}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-5 border-t border-[#CBD5E1]/60">
                    <Link
                      href="/gear-finder"
                      className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-xl text-xs font-bold bg-[#F97316] text-white hover:bg-[#ea580c] transition-colors"
                    >
                      Chỉnh sửa câu trả lời
                    </Link>
                    <Link
                      href="/gear-finder?reset=1"
                      className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-xl text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] hover:bg-slate-100 transition-colors"
                    >
                      Làm lại từ đầu
                    </Link>
                  </div>
                </div>

                {/* Near-Match Fallback Section (Honest Mismatch Notes, Zero Fake % Match) */}
                {nearMatchProducts.length > 0 && (
                  <section className="pt-8 border-t border-[#CBD5E1]">
                    <div className="mb-6">
                      <h2 className="text-xl sm:text-2xl font-extrabold text-[#111827] tracking-tight">
                        Gợi ý gần nhất với nhu cầu của bạn
                      </h2>
                      <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                        Các sản phẩm cùng nhóm đáp ứng phần lớn tiêu chí của bạn. Điểm còn khác biệt được ghi chú rõ ràng bên dưới.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                      {nearMatchProducts.map((nm) => {
                        const prod = nm.product;
                        const isAdding = addingId === prod.id;
                        const img = brokenImages[prod.id]
                          ? "/images/placeholder.svg"
                          : prod.thumbnail || prod.images?.[0] || "/images/placeholder.svg";
                        const title = prod.title || prod.name;
                        const weight = prod.weightFormatted || (prod.weightGrams ? `${prod.weightGrams} g` : null);
                        const hasMultipleVariants = Boolean(prod.variants && prod.variants.length > 1);
                        const isOutOfStock = prod.stock <= 0;

                        return (
                          <article
                            key={prod.id}
                            className="h-full flex flex-col bg-white border border-[#CBD5E1] rounded-2xl overflow-hidden hover:border-[#111827] hover:shadow-md transition-all"
                          >
                            <Link
                              href={`/products/${prod.handle}`}
                              className="relative block aspect-square bg-[#F8FAFC] overflow-hidden shrink-0"
                            >
                              <Image
                                src={img}
                                alt={`${title} - ${prod.brand}`}
                                fill
                                quality={95}
                                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                                className="object-contain p-5"
                                onError={() => setBrokenImages((prev) => ({ ...prev, [prod.id]: true }))}
                              />
                            </Link>

                            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[11px] text-[#64748B]">
                                  <span className="px-2 py-0.5 rounded bg-[#111827] text-white font-bold uppercase text-[10px]">
                                    {nm.groupName}
                                  </span>
                                  <span className="font-semibold text-[#111827] uppercase">{prod.brand}</span>
                                  {weight && (
                                    <>
                                      <span>•</span>
                                      <span className="font-mono tabular-nums">{weight}</span>
                                    </>
                                  )}
                                </div>

                                <Link href={`/products/${prod.handle}`}>
                                  <h3 className="text-sm font-bold text-[#111827] leading-snug line-clamp-2 min-h-[2.5rem] hover:text-[#F97316] transition-colors mb-3">
                                    {title}
                                  </h3>
                                </Link>

                                {nm.mismatchNotes.length > 0 && (
                                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 mb-4">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#111827] mb-1.5">
                                      Điểm khác biệt
                                    </div>
                                    <ul className="space-y-1 text-[11px] text-[#64748B]">
                                      {nm.mismatchNotes.map((note, idx) => (
                                        <li key={idx} className="flex items-start gap-1.5">
                                          <span className="text-[#F97316] font-bold">•</span>
                                          <span>{note}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>

                              <div className="pt-3 border-t border-[#CBD5E1]/50 mt-auto">
                                <div className="flex items-baseline gap-2 mb-3">
                                  <span className="text-base font-extrabold text-[#111827] tabular-nums">
                                    {formatPrice(prod.price)}
                                  </span>
                                  {prod.originalPrice && prod.originalPrice > prod.price && (
                                    <span className="text-xs text-[#64748B] line-through tabular-nums">
                                      {formatPrice(prod.originalPrice)}
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <Link
                                    href={`/products/${prod.handle}`}
                                    className="w-full h-10 px-3 text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl hover:bg-slate-100 flex items-center justify-center transition-colors"
                                  >
                                    Chi tiết
                                  </Link>
                                  {hasMultipleVariants && !isOutOfStock ? (
                                    <Link
                                      href={`/products/${prod.handle}`}
                                      className="w-full h-10 px-3 text-xs font-semibold rounded-xl bg-[#111827] text-white hover:bg-[#F97316] flex items-center justify-center transition-colors"
                                    >
                                      Chọn loại
                                    </Link>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleAddProduct(prod)}
                                      disabled={isAdding || isOutOfStock}
                                      className={`w-full h-10 px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center ${
                                        isOutOfStock
                                          ? "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
                                          : "bg-[#F97316] text-white hover:bg-[#ea580c]"
                                      }`}
                                    >
                                      {isOutOfStock ? "Hết" : isAdding ? "Đã thêm" : "+ Giỏ hàng"}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <div>
                {/* Near Zero Multi-Group Filter Strip */}
                {groupEntries.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2 mb-6">
                    <button
                      type="button"
                      onClick={() => setSelectedGroupFilter("all")}
                      className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors tabular-nums ${
                        selectedGroupFilter === "all"
                          ? "bg-[#111827] text-white border-[#111827]"
                          : "bg-white text-[#111827] border-[#CBD5E1] hover:border-[#111827]"
                      }`}
                    >
                      Tất cả nhóm ({products.length})
                    </button>
                    {groupEntries.map(([grp, cnt]) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setSelectedGroupFilter(grp)}
                        className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors tabular-nums ${
                          selectedGroupFilter === grp
                            ? "bg-[#F97316] text-white border-[#F97316]"
                            : "bg-white text-[#111827] border-[#CBD5E1] hover:border-[#111827]"
                        }`}
                      >
                        {GROUP_DISPLAY_NAMES[grp] || grp} ({cnt})
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-5">
                  {filteredProducts.map((item) => {
                    const prod = item.product;
                    const isAdding = addingId === prod.id;
                    const img = brokenImages[prod.id]
                      ? "/images/placeholder.svg"
                      : prod.thumbnail || prod.images?.[0] || "/images/placeholder.svg";
                    const title = prod.title || prod.name;
                    const weight = prod.weightFormatted || (prod.weightGrams ? `${prod.weightGrams} g` : null);
                    const hasMultipleVariants = Boolean(prod.variants && prod.variants.length > 1);
                    const isOutOfStock = prod.stock <= 0;

                    return (
                      <article
                        key={item.slotId}
                        className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs hover:border-[#111827] transition-all flex flex-col lg:flex-row gap-6 items-start lg:items-center"
                      >
                        {/* Thumbnail */}
                        <div className="flex items-center gap-4 shrink-0">
                          <Link
                            href={`/products/${prod.handle}`}
                            className="relative w-28 h-28 sm:w-32 sm:h-32 bg-[#F8FAFC] border border-[#CBD5E1] rounded-2xl overflow-hidden shrink-0 block"
                          >
                            <Image
                              src={img}
                              alt={`${title} - ${prod.brand}`}
                              fill
                              quality={95}
                              sizes="(max-width: 640px) 112px, 128px"
                              className="object-contain p-3"
                              onError={() => setBrokenImages((prev) => ({ ...prev, [prod.id]: true }))}
                            />
                          </Link>
                        </div>

                        {/* Product Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span className="px-2.5 py-0.5 rounded bg-[#111827] text-white text-[10px] font-bold uppercase tracking-wider">
                              {item.slotName}
                            </span>
                            <span className="text-xs font-semibold text-[#64748B] uppercase">
                              {prod.brand}
                            </span>
                            {prod.rawSku && (
                              <span className="text-[11px] font-mono text-[#64748B]">
                                #{prod.rawSku}
                              </span>
                            )}
                          </div>

                          <Link
                            href={`/products/${prod.handle}`}
                            className="text-base sm:text-lg font-bold text-[#111827] hover:text-[#F97316] transition-colors line-clamp-2 mb-2 block"
                          >
                            {title}
                          </Link>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] mb-4">
                            {weight && (
                              <>
                                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                                  Trọng lượng: {weight}
                                </span>
                                <span>•</span>
                              </>
                            )}
                            <span className={isOutOfStock ? "text-[#DC2626] font-medium" : "text-[#16A34A] font-medium"}>
                              {prod.availability || (isOutOfStock ? "Hết hàng" : "Còn hàng")}
                            </span>
                          </div>

                          {/* Reason Tags (ZERO % MATCH SCORE) */}
                          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs">
                            <div className="text-[11px] font-bold text-[#111827] uppercase tracking-wider mb-1.5">
                              Lý do phù hợp
                            </div>

                            {item.reasonTags && item.reasonTags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {item.reasonTags.map((tag, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="px-2.5 py-0.5 rounded-md bg-white border border-[#CBD5E1] text-[11px] font-semibold text-[#111827]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            {item.reasonText && (
                              <p className="text-[11px] text-[#64748B] leading-relaxed">
                                {item.reasonText}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Price & Actions */}
                        <div className="w-full lg:w-48 shrink-0 flex flex-row lg:flex-col items-center lg:items-end justify-between pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 gap-3">
                          <div className="text-left lg:text-right">
                            <div className="text-xl font-black text-[#111827] tabular-nums">
                              {formatPrice(prod.price)}
                            </div>
                            {prod.originalPrice && prod.originalPrice > prod.price && (
                              <div className="text-xs text-[#64748B] line-through tabular-nums">
                                {formatPrice(prod.originalPrice)}
                              </div>
                            )}
                          </div>

                          <div className="flex lg:flex-col gap-2 w-auto lg:w-full">
                            <Link
                              href={`/products/${prod.handle}`}
                              className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] hover:bg-slate-100 text-center transition-colors"
                            >
                              Chi tiết
                            </Link>
                            {hasMultipleVariants && !isOutOfStock ? (
                              <Link
                                href={`/products/${prod.handle}`}
                                className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#111827] hover:bg-[#F97316] transition-all text-center"
                              >
                                Chọn phân loại
                              </Link>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddProduct(prod)}
                                disabled={isAdding || isOutOfStock}
                                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                                  isOutOfStock
                                    ? "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
                                    : "text-white bg-[#F97316] hover:bg-[#ea580c] active:bg-[#c2410c]"
                                }`}
                              >
                                {isOutOfStock ? "Hết hàng" : isAdding ? "Đã thêm" : "+ Thêm vào giỏ"}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GEAR-FINDER BUNDLE */}
        {activeTab === "bundles" && (
          <div>
            {finderSlots.length === 0 ? (
              <div className="bg-white border border-[#CBD5E1] rounded-3xl p-12 text-center max-w-2xl mx-auto">
                <h2 className="text-base font-bold text-[#111827] mb-2">
                  Chưa đủ nhóm để tạo bộ trang bị
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B] mb-6 leading-relaxed">
                  Bộ Gear-Finder cần ít nhất 3 nhóm còn sản phẩm. Bạn có thể xem sản phẩm lẻ ở tab bên cạnh hoặc chỉnh lại câu trả lời.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("products")}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold bg-[#111827] text-white hover:bg-[#F97316] transition-colors"
                  >
                    Xem sản phẩm phù hợp ({products.length})
                  </button>
                  <Link
                    href="/gear-finder"
                    className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-xl text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] hover:bg-slate-100 transition-colors"
                  >
                    Chỉnh sửa câu trả lời
                  </Link>
                </div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8">
                <h2 className="text-lg font-extrabold text-[#111827]">Bộ trang bị Gear-Finder</h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Mỗi nhóm một món. Đổi món trong cùng nhóm nếu muốn.
                </p>
                <div className="mt-6 flex flex-col gap-4">
                  {finderSlots.map((slot) => (
                    <label key={slot.group} className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                        {slot.groupName}
                      </span>
                      <select
                        value={finderPicks[slot.group] || slot.defaultProductId}
                        onChange={(event) =>
                          setFinderPicks((prev) => ({ ...prev, [slot.group]: event.target.value }))
                        }
                        className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm text-[#111827]"
                      >
                        {slot.options.map((option) => (
                          <option key={option.product.id} value={option.product.id}>
                            {option.product.title || option.product.name} — {formatPrice(option.product.price)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <div className="mt-6 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] p-4 text-sm">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Giá lẻ</span>
                    <span className="tabular-nums">{formatPrice(finderListTotal)}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
                    Giảm 10% khi thêm bộ vào giỏ. Giỏ hàng hiển thị số tiền đã giảm.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isAddingBundle}
                  onClick={() => {
                    if (isAddingBundle) return;
                    setIsAddingBundle(true);
                    void addFinderBundle(selectedFinderItems.map((item) => item.product)).finally(() => {
                      setIsAddingBundle(false);
                    });
                  }}
                  className="mt-5 min-h-[44px] w-full rounded-xl bg-[#F97316] px-5 py-3 text-sm font-bold text-white hover:bg-[#ea580c] disabled:opacity-60"
                >
                  {isAddingBundle ? "Đang thêm bộ..." : "Thêm bộ vào giỏ"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

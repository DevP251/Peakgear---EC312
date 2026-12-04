"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Bundle } from "@/types/storefront";
import { useCart } from "@/lib/cart-context";

interface BundleCardProps {
  bundle: Bundle;
}

const GROUP_SHORT_NAMES: Record<string, string> = {
  pack: "Balo",
  shelter: "Lều",
  sleep: "Ngủ",
  cook: "Bếp",
  safety: "Chiếu sáng & An toàn",
};

export function BundleCard({ bundle }: BundleCardProps) {
  const { addBundle, openDrawer } = useCart();

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
  };

  const handleAddBundle = () => {
    addBundle(bundle);
    openDrawer();
  };

  const discount = bundle.discountPercent ?? bundle.discountPercentage;
  const bundlePrice = bundle.bundlePrice ?? bundle.price;
  const savings = bundle.savingsAmount ?? bundle.savings;
  const weightFormatted =
    bundle.totalWeightFormatted ??
    (bundle.totalWeightGrams > 1000
      ? `${(bundle.totalWeightGrams / 1000).toFixed(1)}kg`
      : `${bundle.totalWeightGrams}g`);

  const subsystemSummary = Array.from(
    new Set(
      bundle.components
        .map((c) => (c.categoryGroup ? GROUP_SHORT_NAMES[c.categoryGroup] || c.categoryGroup : null))
        .filter(Boolean)
    )
  ).join(" + ");

  return (
    <article className="h-full flex flex-col bg-white border border-[#CBD5E1] rounded-2xl overflow-hidden hover:border-[#111827] hover:shadow-lg transition-all duration-200">
      {/* Top Banner Tag */}
      <div className="bg-[#111827] text-white px-5 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#FACC15] shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15] truncate">
            Tiết kiệm {discount}%
          </span>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
          Tổng TL: {weightFormatted}
        </span>
      </div>

      {/* Mode Badge (Pre-made vs Customizable) */}
      <div className="px-5 pt-4 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold ${
            bundle.isCustomizable
              ? "bg-[#F97316]/10 text-[#F97316] border border-[#F97316]/25"
              : "bg-[#111827]/10 text-[#111827] border border-[#111827]/20"
          }`}
        >
          {bundle.isCustomizable
            ? "Tùy chỉnh linh hoạt — Chọn đúng món cần"
            : "Gói tiêu chuẩn — Tiết kiệm tối đa"}
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
              {bundle.activity}
            </span>
            <span className="text-xs font-medium px-2 py-0.5 bg-[#F8FAFC] border border-[#CBD5E1] rounded text-[#64748B] tabular-nums">
              {bundle.components.length} món đồng bộ
            </span>
          </div>

          <h3 className="text-lg font-bold text-[#111827] mb-1.5 leading-snug">
            {bundle.title}
          </h3>

          {subsystemSummary && (
            <p className="text-xs font-semibold text-[#111827] mb-2">
              Phân hệ: <span className="text-[#64748B] font-medium">{subsystemSummary}</span>
            </p>
          )}

          <p className="text-xs text-[#64748B] mb-4 line-clamp-2 leading-relaxed">
            {bundle.description}
          </p>

          {/* Component Item Thumbnails */}
          <div className="mb-4">
            <div className="grid grid-cols-3 gap-2">
              {bundle.components.slice(0, 3).map((comp) => {
                const img = comp.thumbnail || comp.image || "/images/placeholder.svg";
                const title = comp.title || comp.name;
                const weight =
                  comp.weightFormatted ||
                  (comp.weightGrams ? `${comp.weightGrams}g` : "400g");

                return (
                  <div
                    key={comp.productId}
                    className="p-2 border border-[#CBD5E1]/60 rounded-lg bg-[#F8FAFC] flex flex-col items-center text-center"
                  >
                    <div className="relative w-12 h-12 mb-1.5">
                      <Image
                        src={img}
                        alt={title}
                        fill
                        quality={95}
                        sizes="96px"
                        className="object-contain p-1"
                      />
                    </div>
                    <span className="text-[10px] font-medium text-[#111827] line-clamp-1">
                      {title}
                    </span>
                    <span className="text-[10px] text-[#64748B] tabular-nums">
                      x{comp.quantity} • {weight}
                    </span>
                  </div>
                );
              })}
            </div>
            {bundle.components.length > 3 && (
              <div className="text-[11px] font-medium text-[#64748B] mt-2 text-right tabular-nums">
                + {bundle.components.length - 3} trang bị khác trong gói
              </div>
            )}
          </div>
        </div>

        {/* Pricing & CTA */}
        <div className="pt-4 border-t border-[#CBD5E1] mt-auto">
          <div className="mb-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xl font-extrabold text-[#111827] tabular-nums">
                {formatPrice(bundlePrice)}
              </div>
              <span className="text-xs font-bold text-[#16A34A] tabular-nums">
                Tiết kiệm {formatPrice(savings)}
              </span>
            </div>
            <div className="text-xs text-[#64748B] line-through tabular-nums">
              Giá lẻ: {formatPrice(bundle.originalPrice)}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleAddBundle}
              className="w-full h-11 px-4 text-sm font-semibold rounded-xl bg-[#F97316] text-white hover:bg-[#ea580c] active:bg-[#c2410c] transition-colors flex items-center justify-center gap-1.5 shadow-xs"
            >
              + Chọn trọn bộ
            </button>
            <Link
              href={`/bundles/${bundle.handle}`}
              className="w-full h-10 px-4 text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl hover:bg-slate-100 hover:border-[#111827] transition-colors flex items-center justify-center"
            >
              {bundle.isCustomizable ? "Tùy chỉnh thành phần gói" : "Xem chi tiết gói"}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

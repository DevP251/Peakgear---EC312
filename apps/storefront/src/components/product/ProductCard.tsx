"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Product } from "@/types/storefront";
import { useCart } from "@/lib/cart-context";
import { RatingStars } from "./RatingStars";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();
  const [imgSrc, setImgSrc] = useState(product.thumbnail || product.images?.[0] || "/images/placeholder.svg");
  const [isAdding, setIsAdding] = useState(false);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
  };

  const hasMultipleVariants = Boolean(product.variants && product.variants.length > 1);

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock <= 0 || hasMultipleVariants || isAdding) return;

    setIsAdding(true);
    const added = await addItem(product, 1);
    if (added) {
      setTimeout(() => setIsAdding(false), 500);
      return;
    }
    setIsAdding(false);
  };

  const isOutOfStock = product.stock <= 0;
  const productTitle = product.title || product.name || "Sản phẩm";
  const discountPercent = product.originalPrice && product.originalPrice > product.price
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  return (
    <article className="h-full group relative flex flex-col bg-white border border-[#CBD5E1] rounded-2xl overflow-hidden hover:border-[#111827] hover:shadow-md transition-all duration-200">
      {/* Top Badges */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        {discountPercent > 0 ? (
          <span className="px-2 py-0.5 text-xs font-semibold bg-[#F97316] text-white rounded-md tracking-tight tabular-nums">
            -{discountPercent}%
          </span>
        ) : (
          <span />
        )}

        {isOutOfStock ? (
          <span className="px-2 py-0.5 text-xs font-medium bg-[#111827]/85 text-white rounded-md backdrop-blur-xs">
            Hết hàng
          </span>
        ) : product.stock < 10 ? (
          <span className="px-2 py-0.5 text-xs font-medium bg-[#FACC15] text-[#111827] rounded-md tabular-nums">
            Còn {product.stock} món
          </span>
        ) : null}
      </div>

      {/* Image Container with 1:1 Ratio */}
      <Link href={`/products/${product.handle}`} className="relative block aspect-square bg-[#F8FAFC] overflow-hidden shrink-0">
        <Image
          src={imgSrc}
          alt={`${productTitle} - ${product.brand}`}
          fill
          quality={95}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-contain p-5 group-hover:scale-105 transition-transform duration-300"
          onError={() => setImgSrc("/images/placeholder.svg")}
          loading="lazy"
        />
      </Link>

      {/* Product Information */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Brand & Weight Tags */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5 text-xs text-[#64748B]">
            <span className="font-semibold text-[#111827] uppercase tracking-wider">
              {product.brand}
            </span>
            {product.activity && (
              <>
                <span>•</span>
                <span className="capitalize">{product.activity}</span>
              </>
            )}
            {product.weightFormatted && (
              <>
                <span>•</span>
                <span className="tabular-nums font-mono text-[11px] text-[#64748B]">
                  {product.weightFormatted}
                </span>
              </>
            )}
          </div>

          {/* Product Title (Max 2 lines, consistent height) */}
          <Link href={`/products/${product.handle}`}>
            <h3 className="text-sm font-semibold text-[#111827] leading-snug line-clamp-2 min-h-[2.5rem] hover:text-[#F97316] transition-colors mb-2">
              {productTitle}
            </h3>
          </Link>
          <RatingStars rating={product.rating} count={product.reviewCount} />
        </div>

        {/* Price & Action Row */}
        <div className="pt-3 border-t border-[#CBD5E1]/50 mt-auto">
          <div className="flex items-baseline justify-between mb-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold text-[#111827] tabular-nums">
                {formatPrice(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-[#64748B] line-through tabular-nums">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href={`/products/${product.handle}`}
              className="w-full h-11 px-3 text-xs font-semibold text-[#111827] bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl hover:bg-slate-100 hover:border-slate-400 transition-colors flex items-center justify-center"
            >
              Chi tiết
            </Link>
            {hasMultipleVariants && !isOutOfStock ? (
              <Link
                href={`/products/${product.handle}`}
                className="w-full h-11 px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center bg-[#111827] text-white hover:bg-[#F97316] text-center"
              >
                Chọn loại
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={isOutOfStock || isAdding}
                className={`w-full h-11 px-3 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1 ${
                  isOutOfStock
                    ? "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
                    : "bg-[#F97316] text-white hover:bg-[#ea580c] active:bg-[#c2410c]"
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
}

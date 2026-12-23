"use client"

import React, { useEffect, useState } from "react"
import { storeApi } from "@/lib/api"
import type { ProductReview, ProductReviewList } from "@/lib/medusa-reviews"
import { RatingStars } from "./RatingStars"

const PREVIEW_COUNT = 2

export function ProductReviewsPanel({ productId }: { productId: string }) {
  const [list, setList] = useState<ProductReviewList | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setExpanded(false)
    storeApi
      .getProductReviews(productId)
      .then((next) => {
        if (!cancelled) setList(next)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được nhận xét.")
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [productId])

  const reviews = list?.reviews || []
  const visible = expanded ? reviews : reviews.slice(0, PREVIEW_COUNT)
  const hiddenCount = Math.max(0, reviews.length - PREVIEW_COUNT)

  return (
    <section className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-10 shadow-xs">
      <h2 className="text-2xl font-extrabold text-[#111827] tracking-tight">Nhận xét</h2>
      {loading ? (
        <p className="mt-3 text-sm text-[#64748B]">Đang tải nhận xét...</p>
      ) : error ? (
        <p className="mt-3 text-sm font-semibold text-[#DC2626]">{error}</p>
      ) : (
        <>
          <div className="mt-3">
            {list && list.count > 0 ? (
              <RatingStars rating={list.average} count={list.count} />
            ) : (
              <p className="text-sm text-[#64748B]">Chưa có nhận xét.</p>
            )}
          </div>

          {visible.length > 0 ? (
            <ul className="mt-6 space-y-4">
              {visible.map((review: ProductReview) => (
                <li key={review.id} className="border-t border-[#CBD5E1] pt-4">
                  <p className="text-sm font-semibold text-[#111827]">{review.customer_name}</p>
                  <RatingStars rating={review.rating} />
                  {review.content ? (
                    <p className="mt-1 text-sm text-[#111827] whitespace-pre-wrap">{review.content}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              className="mt-5 text-xs font-bold text-[#F97316] hover:text-[#ea580c]"
            >
              {expanded ? "Thu gọn nhận xét" : `Xem thêm ${hiddenCount} nhận xét`}
            </button>
          ) : null}
        </>
      )}
    </section>
  )
}

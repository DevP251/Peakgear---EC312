"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { storeApi } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import type { ProductReview, ProductReviewList } from "@/lib/medusa-reviews"
import { RatingStars } from "./RatingStars"

export function ProductReviewsPanel({ productId }: { productId: string }) {
  const { isAuthenticated } = useAuth()
  const [list, setList] = useState<ProductReviewList | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [canReview, setCanReview] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState("")
  const [submitting, setSubmitting] = useState(false)

  async function reload() {
    setLoading(true)
    setError(null)
    try {
      const next = await storeApi.getProductReviews(productId)
      setList(next)
      if (isAuthenticated) {
        const eligibility = await storeApi.getProductReviewEligibility(productId)
        setCanReview(eligibility.can_review)
        setReason(eligibility.reason)
      } else {
        setCanReview(false)
        setReason(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được nhận xét.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
    // Reload when the product or login state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, isAuthenticated])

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

          {canReview ? (
            <form
              className="mt-6 space-y-3"
              onSubmit={async (event) => {
                event.preventDefault()
                setSubmitting(true)
                setError(null)
                try {
                  await storeApi.createProductReview(productId, {
                    rating,
                    content: content.trim() || undefined,
                  })
                  setContent("")
                  await reload()
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Không gửi được nhận xét.")
                } finally {
                  setSubmitting(false)
                }
              }}
            >
              <label className="block text-xs font-bold uppercase tracking-wider text-[#111827]">
                Số sao
                <select
                  value={rating}
                  onChange={(event) => setRating(Number(event.target.value))}
                  className="mt-2 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((value) => (
                    <option key={value} value={value}>
                      {value} sao
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#111827]">
                Nhận xét thêm
                <textarea
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  className="mt-2 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  placeholder="Không bắt buộc, tối đa 1000 ký tự"
                />
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-2 rounded-xl bg-[#F97316] text-white text-xs font-bold hover:bg-[#ea580c] disabled:opacity-50"
              >
                {submitting ? "Đang gửi..." : "Gửi nhận xét"}
              </button>
            </form>
          ) : (
            <p className="mt-4 text-xs text-[#64748B]">
              {isAuthenticated
                ? reason || "Chỉ nhận xét sau khi đơn đã giao."
                : (
                  <>
                    Đăng nhập và nhận hàng rồi mới viết nhận xét.{" "}
                    <Link href="/account/login" className="font-bold text-[#F97316]">
                      Đăng nhập
                    </Link>
                  </>
                )}
            </p>
          )}

          <ul className="mt-6 space-y-4">
            {(list?.reviews || []).map((review: ProductReview) => (
              <li key={review.id} className="border-t border-[#CBD5E1] pt-4">
                <p className="text-sm font-semibold text-[#111827]">{review.customer_name}</p>
                <RatingStars rating={review.rating} />
                {review.content ? (
                  <p className="mt-1 text-sm text-[#111827] whitespace-pre-wrap">{review.content}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

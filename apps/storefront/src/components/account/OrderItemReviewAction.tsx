"use client"

import React, { useEffect, useState } from "react"
import { storeApi } from "@/lib/api"

export function OrderItemReviewAction({ productId }: { productId?: string }) {
  const [loading, setLoading] = useState(Boolean(productId))
  const [canReview, setCanReview] = useState(false)
  const [alreadyReviewed, setAlreadyReviewed] = useState(false)
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!productId) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    storeApi
      .getProductReviewEligibility(productId)
      .then((eligibility) => {
        if (cancelled) return
        setCanReview(eligibility.can_review)
        setAlreadyReviewed(eligibility.already_reviewed)
      })
      .catch(() => {
        if (cancelled) return
        setCanReview(false)
        setAlreadyReviewed(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [productId])

  if (!productId || loading) return null

  if (alreadyReviewed) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-[#CBD5E1] bg-slate-100 text-[11px] font-bold text-[#111827] shrink-0">
        Đã nhận xét
      </span>
    )
  }

  if (!canReview) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="px-3 py-1.5 rounded-xl border border-[#F97316] text-[11px] font-bold text-[#F97316] hover:bg-[#F97316]/10"
      >
        {open ? "Đóng" : "Nhận xét"}
      </button>
      {open ? (
        <form
          className="basis-full mt-1 space-y-2"
          onSubmit={async (event) => {
            event.preventDefault()
            setSubmitting(true)
            setError(null)
            try {
              await storeApi.createProductReview(productId, {
                rating,
                content: content.trim() || undefined,
              })
              setAlreadyReviewed(true)
              setCanReview(false)
              setOpen(false)
              setContent("")
            } catch (err) {
              setError(err instanceof Error ? err.message : "Không gửi được nhận xét.")
            } finally {
              setSubmitting(false)
            }
          }}
        >
          <label className="block text-[11px] font-bold text-[#111827]">
            Số sao
            <select
              value={rating}
              onChange={(event) => setRating(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
            >
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} sao
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[11px] font-bold text-[#111827]">
            Nhận xét thêm
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={1000}
              rows={3}
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5 text-xs"
              placeholder="Không bắt buộc, tối đa 1000 ký tự"
            />
          </label>
          {error ? <p className="text-[11px] font-semibold text-[#DC2626]">{error}</p> : null}
          <button
            type="submit"
            disabled={submitting}
            className="px-3 py-1.5 rounded-lg bg-[#F97316] text-white text-[11px] font-bold hover:bg-[#ea580c] disabled:opacity-50"
          >
            {submitting ? "Đang gửi..." : "Gửi nhận xét"}
          </button>
        </form>
      ) : null}
    </>
  )
}

export function RatingStars({
  rating,
  count,
}: {
  rating?: number
  count?: number
}) {
  if (!rating) return null
  if (count !== undefined && count <= 0) return null
  const rounded = Math.round(rating)
  return (
    <p className="text-xs text-[#64748B] tabular-nums">
      <span className="text-[#F97316] font-semibold" aria-hidden="true">
        {"★".repeat(rounded)}
        {"☆".repeat(Math.max(0, 5 - rounded))}
      </span>{" "}
      {rating.toFixed(1)}
      {count ? ` · ${count} nhận xét` : null}
    </p>
  )
}

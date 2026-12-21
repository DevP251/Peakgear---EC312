import { Text } from "@medusajs/ui"

const vnd = new Intl.NumberFormat("vi-VN")

type Slice = {
  label: string
  value: number
  className: string
}

export function BarChart({
  days,
}: {
  days: { date: string; orders: number; revenue: number }[]
}) {
  const maxRevenue = Math.max(...days.map((day) => day.revenue), 1)
  const maxOrders = Math.max(...days.map((day) => day.orders), 1)

  return (
    <div className="flex h-[220px] items-end gap-1 px-2">
      {days.map((day) => {
        const revenueHeight = Math.max((day.revenue / maxRevenue) * 160, day.revenue ? 8 : 2)
        const orderHeight = Math.max((day.orders / maxOrders) * 160, day.orders ? 8 : 2)
        return (
          <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <div className="flex h-[168px] w-full items-end justify-center gap-0.5">
              <div
                className="w-[42%] rounded-t-sm bg-ui-bg-interactive"
                style={{ height: revenueHeight }}
                title={`${day.date}: ${vnd.format(day.revenue)} đ`}
              />
              <div
                className="w-[42%] rounded-t-sm bg-ui-tag-blue-icon"
                style={{ height: orderHeight }}
                title={`${day.date}: ${day.orders} đơn`}
              />
            </div>
            <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
              {day.date.slice(8)}
            </Text>
          </div>
        )
      })}
    </div>
  )
}

export function HorizontalBars({
  rows,
}: {
  rows: { label: string; value: number; display?: string }[]
}) {
  const max = Math.max(...rows.map((row) => row.value), 1)
  return (
    <div className="flex flex-col gap-3 px-6 py-4">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {row.label}
            </Text>
            <Text size="small" leading="compact" weight="plus">
              {row.display || row.value}
            </Text>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ui-bg-subtle">
            <div
              className="h-full rounded-full bg-ui-bg-interactive"
              style={{ width: `${Math.round((row.value / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function DonutChart({ slices }: { slices: Slice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const radius = 54
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="flex flex-col items-center gap-4 px-6 py-4 md:flex-row md:items-center">
      <svg viewBox="0 0 140 140" className="h-[140px] w-[140px] shrink-0">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          className="stroke-ui-border-base"
          strokeWidth="16"
        />
        {slices.map((slice) => {
          const length = total ? (slice.value / total) * circumference : 0
          const circle = (
            <circle
              key={slice.label}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              className={slice.className}
              strokeWidth="16"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              transform="rotate(-90 70 70)"
            />
          )
          offset += length
          return circle
        })}
        <text
          x="70"
          y="66"
          textAnchor="middle"
          className="fill-ui-fg-base text-[16px] font-medium"
        >
          {total}
        </text>
        <text
          x="70"
          y="84"
          textAnchor="middle"
          className="fill-ui-fg-subtle text-[10px]"
        >
          đơn
        </text>
      </svg>
      <div className="flex w-full flex-col gap-2">
        {slices.map((slice) => (
          <div key={slice.label} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${slice.className.replace("stroke-", "bg-")}`} />
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                {slice.label}
              </Text>
            </div>
            <Text size="small" leading="compact" weight="plus">
              {slice.value}
              {total ? ` · ${Math.round((slice.value / total) * 100)}%` : ""}
            </Text>
          </div>
        ))}
      </div>
    </div>
  )
}

export function FunnelChart({
  steps,
}: {
  steps: { label: string; value: number }[]
}) {
  const max = Math.max(...steps.map((step) => step.value), 1)
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-4">
      {steps.map((step, index) => {
        const width = 46 + Math.round((step.value / max) * 54)
        return (
          <div key={step.label} className="flex w-full flex-col items-center gap-1">
            <div
              className="flex h-10 items-center justify-center rounded-md bg-ui-bg-interactive"
              style={{ width: `${width}%`, opacity: 1 - index * 0.12 }}
            >
              <Text size="small" leading="compact" weight="plus" className="text-ui-fg-on-color">
                {step.value}
              </Text>
            </div>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {step.label}
            </Text>
          </div>
        )
      })}
    </div>
  )
}

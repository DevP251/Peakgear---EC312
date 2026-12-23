import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { sdk } from "../lib/client"

type ReturnRow = {
  id: string
  order_id: string
  display_id: string
  customer: string
  queue: string
  action_label: string
}

type ReturnsResponse = {
  counts: { action: number; receive: number; refund: number }
  returns: ReturnRow[]
}

function badgeColor(queue: string) {
  if (queue === "refund") return "red" as const
  return "orange" as const
}

const OrderListReturnsWidget = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["peakgear-returns", "action"],
    queryFn: () => sdk.client.fetch<ReturnsResponse>("/admin/peakgear/returns?queue=action"),
  })

  const rows = (data?.returns || []).slice(0, 5)

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-3 px-6 py-4">
        <div>
          <Text size="small" leading="compact" weight="plus">
            Trả hàng cần xử lý
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Cột Fulfillment vẫn là Delivered sau khi giao. Dùng danh sách này để nhận hàng và hoàn tiền.
          </Text>
        </div>
        <Button size="small" variant="secondary" asChild>
          <Link to="/returns">Mở bộ lọc</Link>
        </Button>
      </div>

      {isLoading ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">
          Đang tải đơn trả hàng...
        </Text>
      ) : null}
      {isError ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-error">
          Không tải được đơn trả hàng.
        </Text>
      ) : null}
      {!isLoading && !isError && rows.length === 0 ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">
          Không có đơn cần nhận hàng hoặc hoàn tiền.
        </Text>
      ) : null}

      {rows.map((row) => (
        <Link
          key={row.id}
          to={`/orders/${row.order_id}`}
          className="flex items-center justify-between gap-3 px-6 py-3 hover:bg-ui-bg-subtle-hover"
        >
          <div className="flex flex-col">
            <Text size="small" leading="compact" weight="plus">
              #{row.display_id || row.order_id.slice(-6)}
            </Text>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {row.customer}
            </Text>
          </div>
          <StatusBadge color={badgeColor(row.queue)}>{row.action_label}</StatusBadge>
        </Link>
      ))}

      {data && data.counts.action > rows.length ? (
        <div className="px-6 py-3">
          <Link to="/returns">
            <Text size="small" leading="compact" className="text-ui-fg-interactive">
              Xem tất cả {data.counts.action} đơn
            </Text>
          </Link>
        </div>
      ) : null}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.list",
  id: "peakgear:order-list-returns",
})

export default OrderListReturnsWidget

import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { sdk } from "../lib/client"

const vnd = new Intl.NumberFormat("vi-VN")

type ReturnRow = {
  id: string
  return_id: string | null
  queue: string
  action_label: string
  refund_amount: number
  item_quantity: number
  payment_status: string
}

type ReturnsResponse = {
  returns: ReturnRow[]
}

function badgeColor(queue: string) {
  if (queue === "receive") return "orange" as const
  if (queue === "refund") return "red" as const
  if (queue === "refunded") return "green" as const
  return "blue" as const
}

function hint(queue: string) {
  if (queue === "receive") {
    return "Khách đã gửi yêu cầu trả. Nhận hàng ở mục Returns trên trang này. Fulfillment vẫn là Delivered."
  }
  if (queue === "refund") {
    return "Kho đã nhận hàng. Chuyển khoản theo STK ở widget Hoàn tiền, rồi bấm Đã hoàn tiền."
  }
  if (queue === "refunded") {
    return "Đơn đã hoàn tiền. Fulfillment vẫn có thể hiện Delivered."
  }
  return "Kho đã nhận hàng trả. Fulfillment vẫn có thể hiện Delivered."
}

const OrderReturnStatusWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const { data: payload, isLoading } = useQuery({
    queryKey: ["peakgear-returns", "order", data.id],
    queryFn: () =>
      sdk.client.fetch<ReturnsResponse>(
        `/admin/peakgear/returns?order_id=${encodeURIComponent(data.id)}`
      ),
  })

  const row = payload?.returns[0]

  if (isLoading) {
    return (
      <Container className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          Đang tải trạng thái trả hàng...
        </Text>
      </Container>
    )
  }

  if (!row) return null

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-3 px-6 py-4">
        <div>
          <Text size="small" leading="compact" weight="plus">
            Trả hàng
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {hint(row.queue)}
          </Text>
        </div>
        <StatusBadge color={badgeColor(row.queue)}>{row.action_label}</StatusBadge>
      </div>
      <div className="flex flex-col gap-2 px-6 py-4">
        {row.item_quantity ? (
          <Text size="small">Số món trả: {row.item_quantity}</Text>
        ) : null}
        {row.refund_amount ? (
          <Text size="small">Số tiền hoàn: {vnd.format(row.refund_amount)} đ</Text>
        ) : null}
        <Button size="small" variant="secondary" asChild>
          <Link to="/returns">Xem danh sách trả hàng</Link>
        </Button>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
  id: "peakgear:order-return-status",
})

export default OrderReturnStatusWidget

import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { sdk } from "../lib/client"

type DeleteOrder = {
  id: string
  status?: string | null
  metadata?: Record<string, unknown> | null
  fulfillments?: { delivered_at?: string | null; canceled_at?: string | null }[] | null
}

function metaText(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key]
  return typeof value === "string" ? value : ""
}

function canDelete(order: DeleteOrder) {
  const status = order.status
  if (status !== "canceled" && status !== "cancelled") return false
  const delivered = (order.fulfillments || []).some(
    (fulfillment) => Boolean(fulfillment.delivered_at) && !fulfillment.canceled_at
  )
  if (delivered) return false
  const payment =
    metaText(order.metadata, "payment_status") || metaText(order.metadata, "mock_payment_status")
  if (payment === "pending_refund" || payment === "paid") return false
  return true
}

const OrderDeleteCanceledWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const navigate = useNavigate()
  const { data: orderData, isLoading } = useQuery({
    queryKey: ["order-delete-canceled", data.id],
    queryFn: () =>
      sdk.admin.order.retrieve(data.id, {
        fields: "id,status,metadata,*fulfillments",
      }),
  })

  const order = (orderData?.order || data) as DeleteOrder
  const allowed = canDelete(order)

  const remove = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/orders/${data.id}/delete`, {
        method: "POST",
      }),
    onSuccess: () => {
      toast.success("Đã xóa đơn.")
      navigate("/orders")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message ? error.message : "Không xóa được đơn."
      toast.error(message)
    },
  })

  if (isLoading || !allowed) {
    return null
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Text size="small" leading="compact" weight="plus">
          Xóa đơn đã hủy
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Chỉ xóa đơn đã hủy, chưa giao, và đã hoàn tiền nếu từng thanh toán.
        </Text>
      </div>
      <div className="px-6 py-4">
        <Button
          size="small"
          variant="danger"
          isLoading={remove.isPending}
          onClick={() => {
            if (window.confirm("Xóa đơn đã hủy này? Không hoàn tác được.")) {
              remove.mutate()
            }
          }}
        >
          Xóa đơn
        </Button>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default OrderDeleteCanceledWidget

import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../lib/client"

const vnd = new Intl.NumberFormat("vi-VN")

type OrderRefund = {
  id: string
  status?: string | null
  metadata?: Record<string, unknown> | null
}

function metaText(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key]
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : ""
}

const OrderCancelRefundWidget = ({ data }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const queryClient = useQueryClient()
  const { data: order, isLoading } = useQuery({
    queryKey: ["order-cancel-refund", data.id],
    queryFn: () =>
      sdk.admin.order.retrieve(data.id, {
        fields: "id,status,metadata",
      }),
  })

  const refund = (order?.order || data) as OrderRefund
  const status = metaText(refund.metadata, "payment_status")
  const pending = status === "pending_refund"
  const refunded = status === "refunded"

  const markRefunded = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/orders/${data.id}/refund`, {
        method: "POST",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order-cancel-refund", data.id] })
      toast.success("Đã ghi hoàn tiền.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Không ghi được hoàn tiền."
      toast.error(message)
    },
  })

  if (isLoading) {
    return (
      <Container className="px-6 py-4">
        <Text size="small" className="text-ui-fg-subtle">
          Đang tải thông tin hoàn tiền...
        </Text>
      </Container>
    )
  }

  if (!pending && !refunded) {
    return null
  }

  const amount = Number(metaText(refund.metadata, "refund_amount") || 0)

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Text size="small" leading="compact" weight="plus">
          Hoàn tiền
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {pending ? "Chờ hoàn tiền" : "Đã hoàn tiền"}
        </Text>
      </div>
      <div className="flex flex-col gap-2 px-6 py-4">
        <Text size="small">Ngân hàng: {metaText(refund.metadata, "refund_bank_name")}</Text>
        <Text size="small">Số tài khoản: {metaText(refund.metadata, "refund_account_number")}</Text>
        <Text size="small">Chủ tài khoản: {metaText(refund.metadata, "refund_account_name")}</Text>
        <Text size="small">Số tiền hoàn: {vnd.format(amount)} đ</Text>
        {pending ? (
          <Button
            size="small"
            onClick={() => {
              if (window.confirm("Xác nhận đã chuyển khoản hoàn tiền cho khách?")) {
                markRefunded.mutate()
              }
            }}
            isLoading={markRefunded.isPending}
          >
            Đã hoàn tiền
          </Button>
        ) : null}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details",
})

export default OrderCancelRefundWidget

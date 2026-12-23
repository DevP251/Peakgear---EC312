import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUturnLeft } from "@medusajs/icons"
import { Button, Container, Heading, Input, StatusBadge, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { sdk } from "../../lib/client"

const vnd = new Intl.NumberFormat("vi-VN")

const QUEUES = [
  { id: "action", label: "Cần xử lý" },
  { id: "receive", label: "Cần nhận hàng" },
  { id: "refund", label: "Chờ hoàn tiền" },
  { id: "received", label: "Đã nhận hàng" },
  { id: "refunded", label: "Đã hoàn tiền" },
  { id: "all", label: "Tất cả" },
] as const

type ReturnQueue = (typeof QUEUES)[number]["id"]

type ReturnRow = {
  id: string
  return_id: string | null
  order_id: string
  display_id: string
  customer: string
  created_at: string
  return_status: string | null
  payment_status: string
  queue: string
  action_label: string
  refund_amount: number
  item_quantity: number
}

type ReturnsResponse = {
  counts: Record<ReturnQueue, number>
  returns: ReturnRow[]
}

function isQueue(value: string | null): value is ReturnQueue {
  return QUEUES.some((item) => item.id === value)
}

function badgeColor(queue: string) {
  if (queue === "receive") return "orange" as const
  if (queue === "refund") return "red" as const
  if (queue === "refunded") return "green" as const
  return "blue" as const
}

function formatDate(value: string) {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("vi-VN")
}

const ReturnsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const queueParam = searchParams.get("queue")
  const queue: ReturnQueue = isQueue(queueParam) ? queueParam : "action"
  const [search, setSearch] = useState("")

  const { data, isLoading, isError } = useQuery({
    queryKey: ["peakgear-returns", queue],
    queryFn: () =>
      sdk.client.fetch<ReturnsResponse>(`/admin/peakgear/returns?queue=${queue}`),
    placeholderData: (previous) => previous,
  })

  const rows = useMemo(() => {
    const list = data?.returns || []
    const keyword = search.trim().toLowerCase()
    if (!keyword) return list
    return list.filter((row) => {
      return (
        row.display_id.toLowerCase().includes(keyword) ||
        row.customer.toLowerCase().includes(keyword) ||
        row.order_id.toLowerCase().includes(keyword)
      )
    })
  }, [data?.returns, search])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-3 px-6 py-4">
        <div>
          <Heading>Trả hàng</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Medusa vẫn ghi Fulfillment là Delivered sau khi giao. Lọc ở đây để nhận hàng trả và hoàn tiền.
          </Text>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUEUES.map((item) => (
            <Button
              key={item.id}
              size="small"
              variant={queue === item.id ? "primary" : "secondary"}
              onClick={() => {
                setSearchParams(item.id === "action" ? {} : { queue: item.id })
              }}
            >
              {item.label}
              {data ? ` (${data.counts[item.id] || 0})` : ""}
            </Button>
          ))}
        </div>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Tìm theo mã đơn hoặc tên khách"
          className="max-w-sm"
        />
      </div>

      {isLoading ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">
          Đang tải danh sách trả hàng...
        </Text>
      ) : null}
      {isError ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-error">
          Không tải được danh sách trả hàng.
        </Text>
      ) : null}
      {!isLoading && !isError && rows.length === 0 ? (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">
          Không có đơn trong bộ lọc này.
        </Text>
      ) : null}

      {rows.length > 0 ? (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Đơn</Table.HeaderCell>
              <Table.HeaderCell>Khách</Table.HeaderCell>
              <Table.HeaderCell>Ngày</Table.HeaderCell>
              <Table.HeaderCell>Việc cần làm</Table.HeaderCell>
              <Table.HeaderCell>Số món</Table.HeaderCell>
              <Table.HeaderCell>Tiền hoàn</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((row) => (
              <Table.Row key={row.id}>
                <Table.Cell>
                  <Link to={`/orders/${row.order_id}`} className="txt-compact-small-plus">
                    #{row.display_id || row.order_id.slice(-6)}
                  </Link>
                </Table.Cell>
                <Table.Cell>{row.customer}</Table.Cell>
                <Table.Cell>{formatDate(row.created_at)}</Table.Cell>
                <Table.Cell>
                  <StatusBadge color={badgeColor(row.queue)}>{row.action_label}</StatusBadge>
                </Table.Cell>
                <Table.Cell>{row.item_quantity || "—"}</Table.Cell>
                <Table.Cell>
                  {row.refund_amount ? `${vnd.format(row.refund_amount)} đ` : "—"}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      ) : null}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Trả hàng",
  icon: ArrowUturnLeft,
  nested: "/orders",
  rank: 1,
})

export default ReturnsPage

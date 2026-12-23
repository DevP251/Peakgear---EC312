import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartBar } from "@medusajs/icons"
import { Badge, Container, Heading, Skeleton, StatusBadge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/client"
import { BarChart, DonutChart, FunnelChart, HorizontalBars } from "./charts"

const vnd = new Intl.NumberFormat("vi-VN")

type DashboardResponse = {
  days: { date: string; orders: number; revenue: number }[]
  payments: { pending: number; paid: number; cod: number }
  fulfillment: { pending: number; confirmed: number; shipping: number; completed: number }
  aftercare: { return_requested: number; pending_refund: number; refunded: number }
  kpis: {
    orders: number
    revenue: number
    avg_order: number
    completed: number
    orders_delta: number
    revenue_delta: number
  }
  top_products: { title: string; quantity: number; revenue: number }[]
  recent_orders: {
    id: string
    display_id: string
    created_at: string
    status: string
    total: number
    payment_method: string
  }[]
}

function deltaLabel(value: number) {
  if (value > 0) return `+${value}%`
  return `${value}%`
}

function statusLabel(status: string) {
  if (status === "canceled" || status === "cancelled") return "Đã hủy"
  if (status === "completed") return "Hoàn tất"
  return "Đang xử lý"
}

function KpiCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint: string
  tone: string
}) {
  return (
    <div className={`rounded-lg px-5 py-4 shadow-elevation-card-rest ${tone}`}>
      <Text size="small" leading="compact" className="text-ui-fg-subtle">
        {label}
      </Text>
      <div className="mt-3 flex items-end justify-between gap-2">
        <Text size="xlarge" leading="compact" weight="plus">
          {value}
        </Text>
        <Badge size="2xsmall" className="bg-ui-bg-base text-ui-fg-subtle">
          {hint}
        </Badge>
      </div>
    </div>
  )
}

const DashboardPage = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["peakgear-dashboard"],
    queryFn: () => sdk.client.fetch<DashboardResponse>("/admin/peakgear/dashboard"),
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <Heading>Dashboard</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Số đơn và doanh thu 14 ngày gần nhất. Doanh thu không gồm đơn hủy và chuyển khoản chưa trả.
          </Text>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <Skeleton className="h-[96px] w-full" />
          <Skeleton className="h-[96px] w-full" />
          <Skeleton className="h-[96px] w-full" />
          <Skeleton className="h-[96px] w-full" />
        </div>
      ) : null}

      {isError ? (
        <Container className="px-6 py-4">
          <Text size="small" className="text-ui-fg-error">
            Không tải được dashboard.
          </Text>
        </Container>
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Đơn 14 ngày"
              value={String(data.kpis.orders)}
              hint={deltaLabel(data.kpis.orders_delta)}
              tone="bg-ui-tag-blue-bg"
            />
            <KpiCard
              label="Doanh thu"
              value={`${vnd.format(data.kpis.revenue)} đ`}
              hint={deltaLabel(data.kpis.revenue_delta)}
              tone="bg-ui-tag-green-bg"
            />
            <KpiCard
              label="Giá trị đơn TB"
              value={`${vnd.format(data.kpis.avg_order)} đ`}
              hint="14 ngày"
              tone="bg-ui-tag-orange-bg"
            />
            <KpiCard
              label="Đơn hoàn tất"
              value={String(data.kpis.completed)}
              hint="14 ngày"
              tone="bg-ui-tag-purple-bg"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Container className="divide-y p-0 xl:col-span-2">
              <div className="flex items-center justify-between px-6 py-4">
                <div>
                  <Text size="small" leading="compact" weight="plus">
                    Doanh thu và số đơn theo ngày
                  </Text>
                  <Text size="small" leading="compact" className="text-ui-fg-subtle">
                    Cột đậm là doanh thu, cột nhạt là số đơn.
                  </Text>
                </div>
              </div>
              <BarChart days={data.days} />
            </Container>
            <Container className="divide-y p-0">
              <div className="px-6 py-4">
                <Text size="small" leading="compact" weight="plus">
                  Cơ cấu thanh toán
                </Text>
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  Đơn chưa hủy theo hình thức trả tiền.
                </Text>
              </div>
              <DonutChart
                slices={[
                  {
                    label: "COD",
                    value: data.payments.cod,
                    className: "stroke-ui-tag-blue-icon",
                  },
                  {
                    label: "Đã trả",
                    value: data.payments.paid,
                    className: "stroke-ui-tag-green-icon",
                  },
                  {
                    label: "Chờ thanh toán",
                    value: data.payments.pending,
                    className: "stroke-ui-tag-orange-icon",
                  },
                ]}
              />
            </Container>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Container className="divide-y p-0">
              <div className="px-6 py-4">
                <Text size="small" leading="compact" weight="plus">
                  Tiến độ giao hàng
                </Text>
              </div>
              <HorizontalBars
                rows={[
                  { label: "Chờ xác nhận", value: data.fulfillment.pending },
                  { label: "Đã xác nhận", value: data.fulfillment.confirmed },
                  { label: "Đang giao", value: data.fulfillment.shipping },
                  { label: "Hoàn tất", value: data.fulfillment.completed },
                ]}
              />
            </Container>
            <Container className="divide-y p-0">
              <div className="px-6 py-4">
                <Text size="small" leading="compact" weight="plus">
                  Phễu xử lý đơn
                </Text>
              </div>
              <FunnelChart
                steps={[
                  {
                    label: "Đang mở",
                    value:
                      data.fulfillment.pending +
                      data.fulfillment.confirmed +
                      data.fulfillment.shipping +
                      data.fulfillment.completed,
                  },
                  {
                    label: "Đã xác nhận trở đi",
                    value:
                      data.fulfillment.confirmed +
                      data.fulfillment.shipping +
                      data.fulfillment.completed,
                  },
                  {
                    label: "Đang giao hoặc đã giao",
                    value: data.fulfillment.shipping + data.fulfillment.completed,
                  },
                  { label: "Hoàn tất", value: data.fulfillment.completed },
                ]}
              />
            </Container>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Container className="divide-y p-0">
              <div className="px-6 py-4">
                <Text size="small" leading="compact" weight="plus">
                  Doanh thu theo sản phẩm
                </Text>
              </div>
              {data.top_products.length ? (
                <HorizontalBars
                  rows={data.top_products.map((product) => ({
                    label: `${product.title} · ${product.quantity}`,
                    value: product.revenue,
                    display: `${vnd.format(product.revenue)} đ`,
                  }))}
                />
              ) : (
                <div className="px-6 py-4">
                  <Text size="small" leading="compact" className="text-ui-fg-subtle">
                    Chưa có sản phẩm trong 14 ngày.
                  </Text>
                </div>
              )}
            </Container>
            <Container className="divide-y p-0">
              <div className="flex items-center justify-between px-6 py-4">
                <Text size="small" leading="compact" weight="plus">
                  Đơn gần đây
                </Text>
                <Link to="/orders">
                  <Text size="small" leading="compact" className="text-ui-fg-interactive">
                    Xem tất cả
                  </Text>
                </Link>
              </div>
              <div className="flex flex-col">
                {data.recent_orders.map((order) => (
                  <Link
                    key={order.id}
                    to={`/orders/${order.id}`}
                    className="flex items-center justify-between gap-3 px-6 py-3 hover:bg-ui-bg-subtle-hover"
                  >
                    <div className="flex flex-col">
                      <Text size="small" leading="compact" weight="plus">
                        #{order.display_id || order.id.slice(-6)}
                      </Text>
                      <Text size="small" leading="compact" className="text-ui-fg-subtle">
                        {order.payment_method === "cod"
                          ? "COD"
                          : order.payment_method === "bank_transfer"
                            ? "Chuyển khoản"
                            : "Khác"}
                      </Text>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge color={order.status === "canceled" ? "red" : "green"}>
                        {statusLabel(order.status)}
                      </StatusBadge>
                      <Text size="small" leading="compact" weight="plus">
                        {vnd.format(order.total)} đ
                      </Text>
                    </div>
                  </Link>
                ))}
              </div>
            </Container>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Link to="/returns?queue=receive">
              <Container className="px-6 py-4 hover:bg-ui-bg-subtle-hover">
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  Yêu cầu trả
                </Text>
                <Text size="small" leading="compact" weight="plus">
                  {data.aftercare.return_requested}
                </Text>
              </Container>
            </Link>
            <Link to="/returns?queue=refund">
              <Container className="px-6 py-4 hover:bg-ui-bg-subtle-hover">
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  Chờ hoàn tiền
                </Text>
                <Text size="small" leading="compact" weight="plus">
                  {data.aftercare.pending_refund}
                </Text>
              </Container>
            </Link>
            <Link to="/returns?queue=refunded">
              <Container className="px-6 py-4 hover:bg-ui-bg-subtle-hover">
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  Đã hoàn
                </Text>
                <Text size="small" leading="compact" weight="plus">
                  {data.aftercare.refunded}
                </Text>
              </Container>
            </Link>
          </div>
        </>
      ) : null}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "Dashboard",
  icon: ChartBar,
  rank: 0,
})

export default DashboardPage

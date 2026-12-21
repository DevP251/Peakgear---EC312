import {
  buildDashboardOverview,
  buildDashboardSummary,
  fulfillmentBucket,
  percentChange,
} from "../admin-dashboard"

const now = new Date("2026-12-20T10:00:00.000Z")

describe("fulfillmentBucket", () => {
  it("should map shipped orders to shipping", () => {
    expect(fulfillmentBucket({ id: "1", status: "pending", fulfillment_status: "shipped" })).toBe(
      "shipping"
    )
  })

  it("should skip canceled orders", () => {
    expect(fulfillmentBucket({ id: "1", status: "canceled", fulfillment_status: "not_fulfilled" })).toBeNull()
  })

  it("should treat a delivered fulfillment as completed when status is missing", () => {
    expect(
      fulfillmentBucket({
        id: "1",
        status: "pending",
        fulfillments: [{ delivered_at: "2026-12-19T00:00:00.000Z" }],
      })
    ).toBe("completed")
  })
})

describe("buildDashboardSummary", () => {
  it("should count daily orders and skip unpaid bank transfers from revenue", () => {
    const summary = buildDashboardSummary(
      [
        {
          id: "cod",
          created_at: "2026-12-20T03:00:00.000Z",
          status: "pending",
          fulfillment_status: "not_fulfilled",
          total: 100000,
          metadata: { payment_method: "cod" },
        },
        {
          id: "unpaid",
          created_at: "2026-12-20T04:00:00.000Z",
          status: "pending",
          fulfillment_status: "not_fulfilled",
          total: 200000,
          metadata: { payment_method: "bank_transfer", payment_status: "pending" },
        },
        {
          id: "paid",
          created_at: "2026-12-20T05:00:00.000Z",
          status: "pending",
          fulfillment_status: "fulfilled",
          total: 300000,
          metadata: { payment_method: "bank_transfer", payment_status: "paid" },
        },
        {
          id: "canceled",
          created_at: "2026-12-20T06:00:00.000Z",
          status: "canceled",
          total: 400000,
          metadata: { payment_method: "cod" },
        },
      ],
      [{ id: "ret_1", status: "requested" }],
      2,
      now
    )

    const today = summary.days[summary.days.length - 1]
    expect(today.orders).toBe(4)
    expect(today.revenue).toBe(400000)
    expect(summary.payments).toEqual({ pending: 1, paid: 1, cod: 1 })
    expect(summary.fulfillment.pending).toBe(2)
    expect(summary.fulfillment.confirmed).toBe(1)
    expect(summary.aftercare.return_requested).toBe(1)
  })

  it("should count pending refund and refunded orders", () => {
    const summary = buildDashboardSummary(
      [
        {
          id: "wait",
          created_at: "2026-12-20T03:00:00.000Z",
          status: "canceled",
          metadata: { payment_status: "pending_refund" },
        },
        {
          id: "done",
          created_at: "2026-12-20T03:00:00.000Z",
          status: "canceled",
          metadata: { payment_status: "refunded" },
        },
      ],
      [],
      1,
      now
    )
    expect(summary.aftercare.pending_refund).toBe(1)
    expect(summary.aftercare.refunded).toBe(1)
  })
})

describe("percentChange", () => {
  it("should return 100 when previous is zero and current is positive", () => {
    expect(percentChange(4, 0)).toBe(100)
  })

  it("should round the percent difference", () => {
    expect(percentChange(15, 10)).toBe(50)
  })
})

describe("buildDashboardOverview", () => {
  it("should compare the current window with the previous window and rank products", () => {
    const overview = buildDashboardOverview(
      [
        {
          id: "now",
          display_id: 12,
          created_at: "2026-12-20T03:00:00.000Z",
          status: "pending",
          fulfillment_status: "delivered",
          total: 200000,
          metadata: { payment_method: "cod" },
          items: [{ title: "Lều 2 người", detail: { quantity: 1 }, total: 200000 }],
        },
        {
          id: "prev",
          display_id: 8,
          created_at: "2026-12-05T03:00:00.000Z",
          status: "pending",
          fulfillment_status: "not_fulfilled",
          total: 100000,
          metadata: { payment_method: "cod" },
          items: [{ title: "Balo", quantity: 1, total: 100000 }],
        },
      ],
      [],
      14,
      now
    )

    expect(overview.kpis.orders).toBe(1)
    expect(overview.kpis.revenue).toBe(200000)
    expect(overview.kpis.orders_delta).toBe(0)
    expect(overview.kpis.revenue_delta).toBe(100)
    expect(overview.top_products[0]?.title).toBe("Lều 2 người")
    expect(overview.top_products[0]?.quantity).toBe(1)
    expect(overview.recent_orders[0]?.display_id).toBe("12")
  })
})

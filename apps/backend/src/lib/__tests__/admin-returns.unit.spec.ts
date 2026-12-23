import {
  buildReturnQueue,
  countReturnQueue,
  filterReturnQueue,
  parseReturnQueue,
  queueForReturn,
} from "../admin-returns"

describe("queueForReturn", () => {
  it("should mark a requested return as needing warehouse receipt", () => {
    expect(queueForReturn({ id: "ret_1", status: "requested" })).toBe("receive")
  })

  it("should mark a received return as waiting for refund when payment is pending", () => {
    expect(
      queueForReturn(
        { id: "ret_1", status: "received" },
        { id: "order_1", metadata: { payment_status: "pending_refund" } }
      )
    ).toBe("refund")
  })

  it("should skip canceled returns", () => {
    expect(queueForReturn({ id: "ret_1", status: "canceled" })).toBeNull()
  })
})

describe("buildReturnQueue", () => {
  it("should keep requested returns even when fulfillment stays delivered", () => {
    const rows = buildReturnQueue(
      [
        {
          id: "ret_43",
          order_id: "order_43",
          status: "requested",
          created_at: "2026-12-21T00:00:00.000Z",
          items: [{ quantity: 1 }],
        },
      ],
      [
        {
          id: "order_43",
          display_id: 43,
          fulfillment_status: "delivered",
          shipping_address: { first_name: "Khach", last_name: "SePay Test" },
          metadata: { payment_status: "paid" },
        },
      ]
    )

    expect(rows).toHaveLength(1)
    expect(rows[0]?.display_id).toBe("43")
    expect(rows[0]?.queue).toBe("receive")
    expect(rows[0]?.action_label).toBe("Cần nhận hàng")
    expect(rows[0]?.customer).toBe("Khach SePay Test")
  })

  it("should include canceled paid orders that wait for a manual refund", () => {
    const rows = buildReturnQueue(
      [],
      [
        {
          id: "order_cancel",
          display_id: 12,
          metadata: { payment_status: "pending_refund", refund_amount: 150000 },
        },
      ]
    )

    expect(rows[0]?.queue).toBe("refund")
    expect(rows[0]?.return_id).toBeNull()
    expect(rows[0]?.refund_amount).toBe(150000)
  })
})

describe("filterReturnQueue", () => {
  const rows = buildReturnQueue(
    [
      {
        id: "ret_open",
        order_id: "order_open",
        status: "requested",
        created_at: "2026-12-21T00:00:00.000Z",
      },
      {
        id: "ret_done",
        order_id: "order_done",
        status: "received",
        created_at: "2026-12-20T00:00:00.000Z",
      },
    ],
    [
      { id: "order_open", display_id: 1, metadata: { payment_status: "paid" } },
      { id: "order_done", display_id: 2, metadata: { payment_status: "refunded" } },
    ]
  )

  it("should default the action queue to receive and refund work", () => {
    expect(filterReturnQueue(rows, "action").map((row) => row.queue)).toEqual(["receive"])
    expect(countReturnQueue(rows)).toEqual({
      action: 1,
      receive: 1,
      refund: 0,
      received: 0,
      refunded: 1,
      all: 2,
    })
  })

  it("should fall back to the action queue for unknown filters", () => {
    expect(parseReturnQueue("delivered")).toBe("action")
  })
})

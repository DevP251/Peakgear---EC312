import {
  hasOpenReturnRequest,
  orderReturnBlockReason,
  remainingReturnQuantity,
  returnItemsBlockReason,
  type ReturnGuardOrder,
} from "../order-return-guard"

const deliveredAt = "2026-12-01T00:00:00.000Z"
const now = Date.parse("2026-12-19T00:00:00.000Z")

function baseOrder(overrides: Partial<ReturnGuardOrder> = {}): ReturnGuardOrder {
  return {
    id: "order_1",
    status: "completed",
    customer_id: "cus_1",
    fulfillment_status: "delivered",
    metadata: { payment_method: "cod" },
    fulfillments: [{ delivered_at: deliveredAt }],
    items: [
      {
        id: "orli_combo",
        quantity: 1,
        variant: { product: { metadata: { kind: "combo" } } },
        detail: { quantity: 1, return_requested_quantity: 0 },
      },
      {
        id: "orli_finder",
        quantity: 2,
        metadata: { bundle_source: "finder" },
        detail: { quantity: 2, return_requested_quantity: 0 },
      },
    ],
    ...overrides,
  }
}

describe("orderReturnBlockReason", () => {
  it("should allow a delivered COD order within 30 days", () => {
    expect(orderReturnBlockReason(baseOrder(), "cus_1", now)).toBeNull()
  })

  it("should hide another customer's order", () => {
    expect(orderReturnBlockReason(baseOrder(), "cus_other", now)).toBe(
      "Không tìm thấy đơn hàng."
    )
  })

  it("should block an unpaid online order", () => {
    expect(
      orderReturnBlockReason(
        baseOrder({
          metadata: { payment_method: "bank_transfer", payment_status: "pending" },
        }),
        "cus_1",
        now
      )
    ).toBe("Đơn online chưa thanh toán, không trả hàng được.")
  })

  it("should block a return after 30 days from delivered_at", () => {
    expect(
      orderReturnBlockReason(baseOrder(), "cus_1", Date.parse("2027-01-02T00:00:00.000Z"))
    ).toBe("Đã quá 30 ngày kể từ ngày giao, không trả hàng được.")
  })

  it("should allow a paid bank transfer order", () => {
    expect(
      orderReturnBlockReason(
        baseOrder({
          metadata: { payment_method: "bank_transfer", payment_status: "paid" },
        }),
        "cus_1",
        now
      )
    ).toBeNull()
  })

  it("should block a return while the order is waiting for refund", () => {
    expect(
      orderReturnBlockReason(
        baseOrder({
          metadata: { payment_method: "cod", payment_status: "pending_refund" },
        }),
        "cus_1",
        now
      )
    ).toBe("Đơn đang chờ hoàn tiền, không gửi thêm yêu cầu trả.")
  })

  it("should block a return after the order is refunded", () => {
    expect(
      orderReturnBlockReason(
        baseOrder({
          metadata: { payment_method: "bank_transfer", payment_status: "refunded" },
        }),
        "cus_1",
        now
      )
    ).toBe("Đơn đã hoàn tiền, không gửi thêm yêu cầu trả.")
  })

  it("should block a return while a requested return is waiting for the warehouse", () => {
    expect(
      orderReturnBlockReason(
        baseOrder({
          items: [
            {
              id: "orli_finder",
              quantity: 1,
              detail: {
                quantity: 1,
                return_requested_quantity: 1,
                return_received_quantity: 0,
              },
            },
          ],
        }),
        "cus_1",
        now
      )
    ).toBe("Đã gửi yêu cầu trả hàng. Kho sẽ nhận và kiểm hàng.")
  })
})

describe("returnItemsBlockReason", () => {
  it("should require returning the whole remaining combo line", () => {
    expect(
      returnItemsBlockReason(baseOrder(), [{ id: "orli_combo", quantity: 1 }])
    ).toBeNull()
  })

  it("should allow returning one finder item", () => {
    expect(
      returnItemsBlockReason(baseOrder(), [{ id: "orli_finder", quantity: 1 }])
    ).toBeNull()
  })

  it("should reject a quantity above the remaining line quantity", () => {
    expect(
      returnItemsBlockReason(baseOrder(), [{ id: "orli_finder", quantity: 3 }])
    ).toBe("Số lượng trả vượt quá phần còn lại của dòng hàng.")
  })
})

describe("remainingReturnQuantity", () => {
  it("should subtract requested return quantity from the line quantity", () => {
    expect(
      remainingReturnQuantity({
        id: "orli_finder",
        quantity: 2,
        detail: { quantity: 2, return_requested_quantity: 1 },
      })
    ).toBe(1)
  })
})

describe("hasOpenReturnRequest", () => {
  it("should detect a requested return that the warehouse has not received", () => {
    expect(
      hasOpenReturnRequest(
        baseOrder({
          items: [
            {
              id: "orli_finder",
              quantity: 1,
              detail: {
                quantity: 1,
                return_requested_quantity: 1,
                return_received_quantity: 0,
              },
            },
          ],
        })
      )
    ).toBe(true)
  })

  it("should ignore a return after the warehouse received the requested quantity", () => {
    expect(
      hasOpenReturnRequest(
        baseOrder({
          items: [
            {
              id: "orli_finder",
              quantity: 1,
              detail: {
                quantity: 1,
                return_requested_quantity: 1,
                return_received_quantity: 1,
              },
            },
          ],
        })
      )
    ).toBe(false)
  })
})

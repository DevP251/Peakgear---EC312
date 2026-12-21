import {
  deliveredOrderIdForProduct,
  reviewWriteBlockReason,
  summarizeReviews,
} from "../product-review-guard"

const deliveredOrder = {
  id: "order_1",
  status: "completed",
  customer_id: "cus_1",
  fulfillments: [{ delivered_at: "2026-12-01T00:00:00.000Z" }],
  items: [{ product_id: "prod_1" }],
}

describe("deliveredOrderIdForProduct", () => {
  it("should return the order id when the customer received the product", () => {
    expect(deliveredOrderIdForProduct([deliveredOrder], "cus_1", "prod_1")).toBe("order_1")
  })

  it("should return null when the order is not delivered", () => {
    expect(
      deliveredOrderIdForProduct(
        [{ ...deliveredOrder, fulfillments: [{ delivered_at: null }] }],
        "cus_1",
        "prod_1"
      )
    ).toBeNull()
  })

  it("should return null when another customer owns the delivered order", () => {
    expect(deliveredOrderIdForProduct([deliveredOrder], "cus_2", "prod_1")).toBeNull()
  })
})

describe("reviewWriteBlockReason", () => {
  it("should allow a delivered first review with optional empty content", () => {
    expect(
      reviewWriteBlockReason({
        rating: 5,
        content: "  ",
        alreadyReviewed: false,
        deliveredOrderId: "order_1",
      })
    ).toBeNull()
  })

  it("should block a rating outside 1 to 5", () => {
    expect(
      reviewWriteBlockReason({
        rating: 0,
        alreadyReviewed: false,
        deliveredOrderId: "order_1",
      })
    ).toBe("Chọn số sao từ 1 đến 5.")
  })

  it("should block content longer than 1000 characters", () => {
    expect(
      reviewWriteBlockReason({
        rating: 4,
        content: "a".repeat(1001),
        alreadyReviewed: false,
        deliveredOrderId: "order_1",
      })
    ).toBe("Nhận xét tối đa 1000 ký tự.")
  })

  it("should block a review before delivery", () => {
    expect(
      reviewWriteBlockReason({
        rating: 4,
        alreadyReviewed: false,
        deliveredOrderId: null,
      })
    ).toBe("Chỉ nhận xét sau khi đơn đã giao.")
  })

  it("should block a second review of the same product", () => {
    expect(
      reviewWriteBlockReason({
        rating: 4,
        alreadyReviewed: true,
        deliveredOrderId: "order_1",
      })
    ).toBe("Bạn đã nhận xét sản phẩm này.")
  })
})

describe("summarizeReviews", () => {
  it("should average ratings per product", () => {
    expect(
      summarizeReviews([
        { product_id: "prod_1", rating: 5 },
        { product_id: "prod_1", rating: 4 },
        { product_id: "prod_2", rating: 3 },
      ])
    ).toEqual([
      { product_id: "prod_1", average: 4.5, count: 2 },
      { product_id: "prod_2", average: 3, count: 1 },
    ])
  })
})

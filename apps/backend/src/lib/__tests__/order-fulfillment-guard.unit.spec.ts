import { fulfillmentBlockReason } from "../order-fulfillment-guard"

describe("fulfillmentBlockReason", () => {
  it("should allow fulfillment when the order is COD", () => {
    expect(
      fulfillmentBlockReason({
        status: "pending",
        metadata: { payment_method: "cod" },
      })
    ).toBeNull()
  })

  it("should allow fulfillment when a bank transfer order is paid", () => {
    expect(
      fulfillmentBlockReason({
        status: "pending",
        metadata: {
          payment_method: "bank_transfer",
          payment_status: "paid",
        },
      })
    ).toBeNull()
  })

  it("should allow fulfillment when an old mock order is paid", () => {
    expect(
      fulfillmentBlockReason({
        status: "pending",
        metadata: {
          payment_method: "bank_transfer",
          mock_payment_status: "paid",
        },
      })
    ).toBeNull()
  })

  it("should block fulfillment when a bank transfer order is unpaid", () => {
    expect(
      fulfillmentBlockReason({
        status: "pending",
        metadata: {
          payment_method: "bank_transfer",
          payment_status: "pending",
        },
      })
    ).toBe("Đơn online chưa thanh toán, không tạo vận đơn được.")
  })

  it("should block fulfillment when payment method is missing and the order is unpaid", () => {
    expect(
      fulfillmentBlockReason({
        status: "pending",
        metadata: {},
      })
    ).toBe("Đơn online chưa thanh toán, không tạo vận đơn được.")
  })

  it("should block fulfillment when the order is canceled", () => {
    expect(
      fulfillmentBlockReason({
        status: "canceled",
        metadata: { payment_method: "cod" },
      })
    ).toBe("Đơn đã hủy, không tạo vận đơn được.")
  })
})

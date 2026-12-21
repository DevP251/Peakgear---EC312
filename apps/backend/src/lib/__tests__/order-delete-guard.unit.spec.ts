import { deleteCanceledOrderBlockReason } from "../order-delete-guard"

describe("deleteCanceledOrderBlockReason", () => {
  it("should allow deleting a canceled COD order that was never delivered", () => {
    expect(
      deleteCanceledOrderBlockReason({
        status: "canceled",
        metadata: { payment_method: "cod" },
        fulfillments: [],
      })
    ).toBeNull()
  })

  it("should allow deleting an unpaid bank transfer that expired", () => {
    expect(
      deleteCanceledOrderBlockReason({
        status: "canceled",
        metadata: { payment_method: "bank_transfer", payment_status: "pending" },
      })
    ).toBeNull()
  })

  it("should reject a pending order", () => {
    expect(
      deleteCanceledOrderBlockReason({
        status: "pending",
        metadata: { payment_method: "cod" },
      })
    ).toBe("Chỉ xóa được đơn đã hủy.")
  })

  it("should reject a canceled order that is waiting for refund", () => {
    expect(
      deleteCanceledOrderBlockReason({
        status: "canceled",
        metadata: { payment_method: "bank_transfer", payment_status: "pending_refund" },
      })
    ).toBe("Đơn đang chờ hoàn tiền, không xóa được.")
  })

  it("should allow deleting a canceled paid order after it is refunded", () => {
    expect(
      deleteCanceledOrderBlockReason({
        status: "canceled",
        metadata: { payment_method: "bank_transfer", payment_status: "refunded" },
      })
    ).toBeNull()
  })

  it("should reject a delivered order even if it is canceled", () => {
    expect(
      deleteCanceledOrderBlockReason({
        status: "canceled",
        metadata: { payment_method: "cod" },
        fulfillments: [{ delivered_at: "2026-12-20T00:00:00.000Z" }],
      })
    ).toBe("Đơn đã giao, không xóa được.")
  })
})

import { cancelRefundBlockReason, needsCancelRefund } from "../order-payment"

describe("needsCancelRefund", () => {
  it("should require a refund account only for a paid bank transfer", () => {
    expect(
      needsCancelRefund({
        payment_method: "bank_transfer",
        payment_status: "paid",
      })
    ).toBe(true)
  })

  it("should skip refund account for unpaid bank transfer and COD", () => {
    expect(
      needsCancelRefund({
        payment_method: "bank_transfer",
        payment_status: "pending",
      })
    ).toBe(false)
    expect(needsCancelRefund({ payment_method: "cod" })).toBe(false)
  })
})

describe("cancelRefundBlockReason", () => {
  const paid = {
    payment_method: "bank_transfer",
    payment_status: "paid",
  }

  it("should reject a paid cancel without bank account fields", () => {
    expect(cancelRefundBlockReason(paid, {})).toBe(
      "Đơn đã thanh toán, cần ngân hàng, số tài khoản và tên chủ tài khoản để hoàn tiền."
    )
  })

  it("should accept a paid cancel with bank account fields", () => {
    expect(
      cancelRefundBlockReason(paid, {
        refund_bank_name: "MSB",
        refund_account_number: "0123456789",
        refund_account_name: "NGUYEN VAN A",
      })
    ).toBeNull()
  })

  it("should ignore bank account fields when the order is unpaid", () => {
    expect(
      cancelRefundBlockReason(
        { payment_method: "bank_transfer", payment_status: "pending" },
        {}
      )
    ).toBeNull()
  })
})

import { refundableReceivedQuantity, returnRefundAmount } from "../order-return-refund"
import {
  markRefundedBlockReason,
  returnRefundAccountBlockReason,
} from "../order-payment"

describe("returnRefundAccountBlockReason", () => {
  it("should reject a return without bank account fields", () => {
    expect(returnRefundAccountBlockReason({})).toBe(
      "Cần ngân hàng, số tài khoản và tên chủ tài khoản để hoàn tiền hàng."
    )
  })

  it("should accept a return with bank account fields", () => {
    expect(
      returnRefundAccountBlockReason({
        refund_bank_name: "MSB",
        refund_account_number: "0123456789",
        refund_account_name: "NGUYEN VAN A",
      })
    ).toBeNull()
  })
})

describe("returnRefundAmount", () => {
  const lines = [
    {
      id: "orli_1",
      quantity: 2,
      unit_price: 200000,
      discount_total: 20000,
      total: 380000,
    },
    {
      id: "orli_2",
      quantity: 1,
      unit_price: 150000,
      discount_total: 0,
      total: 150000,
    },
  ]

  it("should refund only the received merchandise and skip shipping", () => {
    expect(
      returnRefundAmount(lines, [{ item_id: "orli_1", received_quantity: 1 }])
    ).toBe(190000)
  })

  it("should apply the line discount when refunding a partial quantity", () => {
    expect(
      returnRefundAmount(
        [
          {
            id: "orli_1",
            quantity: 2,
            unit_price: 200000,
            discount_total: 20000,
          },
        ],
        [{ item_id: "orli_1", received_quantity: 1 }]
      )
    ).toBe(190000)
  })

  it("should ignore dismissed items with zero received quantity", () => {
    expect(
      returnRefundAmount(lines, [
        { item_id: "orli_1", received_quantity: 0 },
        { item_id: "orli_2", received_quantity: 1 },
      ])
    ).toBe(150000)
  })
  it("should exclude damaged items included in the received quantity", () => {
    expect(refundableReceivedQuantity({ received_quantity: 1, damaged_quantity: 1 })).toBe(0)
    expect(
      returnRefundAmount(lines, [
        { item_id: "orli_1", received_quantity: 2, damaged_quantity: 1 },
        { item_id: "orli_2", received_quantity: 1, damaged_quantity: 1 },
      ])
    ).toBe(190000)
  })

})

describe("markRefundedBlockReason", () => {
  it("should allow a returned order that is waiting for refund", () => {
    expect(
      markRefundedBlockReason({
        payment_status: "pending_refund",
        refund_amount: 190000,
      })
    ).toBeNull()
  })

  it("should reject an order that is not waiting for refund", () => {
    expect(markRefundedBlockReason({ payment_status: "paid" })).toBe(
      "Đơn này không chờ hoàn tiền."
    )
  })
})

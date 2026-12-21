import { displayIdFromPaymentCode, paymentCodeFromDisplayId } from "../order-payment"
import { apiKeyMatches, sepayMatchBlockReason } from "../sepay-webhook"

const order = {
  id: "order_1",
  status: "pending",
  display_id: 42,
  total: 150000,
  metadata: {
    payment_method: "bank_transfer",
    payment_status: "pending",
    payment_code: "PG00000042",
    payment_expires_at: "2026-12-20T12:10:00.000Z",
  },
}

describe("paymentCodeFromDisplayId", () => {
  it("should pad the display id to 8 digits", () => {
    expect(paymentCodeFromDisplayId(42)).toBe("PG00000042")
  })
})

describe("displayIdFromPaymentCode", () => {
  it("should read the display id from a payment code", () => {
    expect(displayIdFromPaymentCode("PG00000042")).toBe(42)
  })
})

describe("apiKeyMatches", () => {
  it("should reject a wrong API key", () => {
    expect(apiKeyMatches("Apikey wrong", "secret")).toBe(false)
  })

  it("should accept the configured API key", () => {
    expect(apiKeyMatches("Apikey secret", "secret")).toBe(true)
  })
})

describe("sepayMatchBlockReason", () => {
  const now = Date.parse("2026-12-20T12:05:00.000Z")

  it("should accept a matching inbound transfer", () => {
    expect(
      sepayMatchBlockReason(
        { id: 9, code: "PG00000042", transferType: "in", transferAmount: 150000 },
        order,
        now
      )
    ).toBeNull()
  })

  it("should ignore a wrong payment code", () => {
    expect(
      sepayMatchBlockReason(
        { id: 9, code: "PG00000099", transferType: "in", transferAmount: 150000 },
        order,
        now
      )
    ).toBe("ignore")
  })

  it("should ignore a wrong amount", () => {
    expect(
      sepayMatchBlockReason(
        { id: 9, code: "PG00000042", transferType: "in", transferAmount: 140000 },
        order,
        now
      )
    ).toBe("ignore")
  })

  it("should ignore an expired order", () => {
    expect(
      sepayMatchBlockReason(
        { id: 9, code: "PG00000042", transferType: "in", transferAmount: 150000 },
        order,
        Date.parse("2026-12-20T12:11:00.000Z")
      )
    ).toBe("ignore")
  })

  it("should treat a repeated transaction id as duplicate", () => {
    expect(
      sepayMatchBlockReason(
        { id: 9, code: "PG00000042", transferType: "in", transferAmount: 150000 },
        {
          ...order,
          metadata: {
            ...order.metadata,
            payment_status: "paid",
            sepay_transaction_id: "9",
          },
        },
        now
      )
    ).toBe("duplicate")
  })
})

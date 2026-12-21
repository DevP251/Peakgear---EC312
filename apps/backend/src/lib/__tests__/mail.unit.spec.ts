import { smtpConfig } from "../mail"
import {
  orderCanceledMail,
  orderPlacedMail,
  orderRefundedMail,
  returnReceivedMail,
  shipmentCreatedMail,
} from "../mail-templates"

const baseOrder = {
  id: "order_1",
  display_id: 43,
  email: "khach@peakgear.vn",
  total: 874000,
  shipping_total: 35000,
  metadata: { payment_method: "cod" },
  items: [{ title: "Giày MH100", quantity: 1, total: 839000 }],
}

describe("smtpConfig", () => {
  it("should skip sending when SMTP settings are missing", () => {
    expect(smtpConfig({})).toBeNull()
  })

  it("should strip spaces from the app password", () => {
    expect(
      smtpConfig({
        SMTP_HOST: "smtp.gmail.com",
        SMTP_PORT: "465",
        SMTP_USER: "shop@gmail.com",
        SMTP_PASS: "abcd efgh ijkl mnop",
        SMTP_FROM: "PeakGear <shop@gmail.com>",
      })
    ).toEqual({
      host: "smtp.gmail.com",
      port: 465,
      user: "shop@gmail.com",
      pass: "abcdefghijklmnop",
      from: "PeakGear <shop@gmail.com>",
    })
  })
})

describe("mail templates", () => {
  it("should confirm a COD order and mention paying on delivery", () => {
    const mail = orderPlacedMail(baseOrder)
    expect(mail.subject).toContain("#43")
    expect(mail.text).toContain("Thanh toán khi nhận hàng")
    expect(mail.text).toContain("Giày MH100")
    expect(mail.text).toContain("839.000 đ")
    expect(mail.text).toContain("35.000 đ")
  })

  it("should tell a bank transfer order to pay within 10 minutes", () => {
    const mail = orderPlacedMail({
      ...baseOrder,
      metadata: { payment_method: "bank_transfer", payment_status: "pending" },
    })
    expect(mail.text).toContain("Chuyển khoản SePay / VietQR")
    expect(mail.text).toContain("10 phút")
  })

  it("should mention pending refund when a paid order is canceled", () => {
    const mail = orderCanceledMail({
      ...baseOrder,
      metadata: {
        payment_method: "bank_transfer",
        payment_status: "pending_refund",
        refund_amount: 874000,
      },
    })
    expect(mail.text).toContain("đã được hủy")
    expect(mail.text).toContain("chờ hoàn tiền")
    expect(mail.text).toContain("874.000 đ")
  })

  it("should include the tracking number when the order is shipping", () => {
    const mail = shipmentCreatedMail(baseOrder, {
      tracking_number: "PGTRACK123",
      tracking_url: "https://tracking.example/PGTRACK123",
    })
    expect(mail.text).toContain("đang được giao")
    expect(mail.text).toContain("PGTRACK123")
    expect(mail.html).toContain("https://tracking.example/PGTRACK123")
  })

  it("should say merchandise refund is pending after the warehouse receives a return", () => {
    const mail = returnReceivedMail({
      ...baseOrder,
      metadata: { payment_status: "pending_refund", refund_amount: 839000 },
    })
    expect(mail.text).toContain("đã nhận hàng trả")
    expect(mail.text).toContain("chờ hoàn tiền hàng")
    expect(mail.text).toContain("839.000 đ")
    expect(mail.text).toContain("Phí giao không hoàn")
  })

  it("should include the refund amount after admin marks the order refunded", () => {
    const mail = orderRefundedMail({
      ...baseOrder,
      metadata: { payment_status: "refunded", refund_amount: 839000 },
    })
    expect(mail.subject).toContain("đã hoàn tiền")
    expect(mail.text).toContain("839.000 đ")
  })
})

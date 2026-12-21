import {
  BANK_TRANSFER,
  metadataText,
  paymentStatusOf,
  readableAmount,
} from "./order-payment"

const vnd = new Intl.NumberFormat("vi-VN")

export type MailOrderItem = {
  title?: string | null
  quantity?: number | null
  unit_price?: unknown
  total?: unknown
}

export type MailOrder = {
  id: string
  display_id?: number | string | null
  email?: string | null
  total?: unknown
  item_subtotal?: unknown
  shipping_total?: unknown
  discount_total?: unknown
  metadata?: Record<string, unknown> | null
  items?: MailOrderItem[] | null
}

export type MailContent = {
  subject: string
  html: string
  text: string
}

export type ShipmentMailInput = {
  tracking_number?: string | null
  tracking_url?: string | null
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function money(value: unknown) {
  const amount = readableAmount(value)
  return Number.isFinite(amount) ? `${vnd.format(amount)} đ` : "0 đ"
}

function orderCode(order: MailOrder) {
  return order.display_id != null ? `#${order.display_id}` : order.id
}

function paymentMethodLabel(order: MailOrder) {
  const method = metadataText(order.metadata, "payment_method")
  if (method === BANK_TRANSFER) return "Chuyển khoản SePay / VietQR"
  if (method === "cod") return "Thanh toán khi nhận hàng"
  return method || "Chưa rõ"
}

function itemLines(order: MailOrder) {
  return (order.items || []).map((item) => {
    const title = (item.title || "Sản phẩm").trim()
    const quantity = Number(item.quantity ?? 0)
    const lineTotal = Number.isFinite(readableAmount(item.total))
      ? item.total
      : readableAmount(item.unit_price) * quantity
    return {
      title,
      quantity,
      amount: money(lineTotal),
    }
  })
}

function wrapMail(title: string, paragraphs: string[], extraHtml = "") {
  const body = paragraphs
    .map((line) => `<p style="margin:0 0 12px;line-height:1.5">${escapeHtml(line)}</p>`)
    .join("")
  const html = `<!DOCTYPE html>
<html lang="vi">
  <body style="margin:0;padding:24px;background:#F8FAFC;color:#111827;font-family:Arial,sans-serif">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #CBD5E1;border-radius:16px;padding:24px">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;color:#F97316;font-weight:700">PEAKGEAR</p>
      <h1 style="margin:0 0 16px;font-size:20px">${escapeHtml(title)}</h1>
      ${body}
      ${extraHtml}
      <p style="margin:24px 0 0;font-size:12px;color:#64748B">Website đồ án môn học, không phải cửa hàng thương mại.</p>
    </div>
  </body>
</html>`
  const text = [title, "", ...paragraphs, "", "Website đồ án môn học, không phải cửa hàng thương mại."].join(
    "\n"
  )
  return { html, text }
}

function itemsHtml(order: MailOrder) {
  const rows = itemLines(order)
    .map(
      (item) =>
        `<tr><td style="padding:6px 0">${escapeHtml(item.title)} × ${item.quantity}</td><td style="padding:6px 0;text-align:right">${escapeHtml(item.amount)}</td></tr>`
    )
    .join("")
  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 16px">${rows}</table>`
}

function itemsText(order: MailOrder) {
  return itemLines(order)
    .map((item) => `- ${item.title} × ${item.quantity}: ${item.amount}`)
    .join("\n")
}

export function passwordResetMail(link: string): MailContent {
  const wrapped = wrapMail("Đặt lại mật khẩu", [
    "Bạn vừa yêu cầu đặt lại mật khẩu PeakGear.",
    "Mở liên kết sau để đặt mật khẩu mới. Nếu bạn không yêu cầu, hãy bỏ qua mail này.",
    link,
  ])
  return {
    subject: "PeakGear: đặt lại mật khẩu",
    html: wrapped.html.replace(
      escapeHtml(link),
      `<a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`
    ),
    text: wrapped.text,
  }
}

export function orderPlacedMail(order: MailOrder): MailContent {
  const method = metadataText(order.metadata, "payment_method")
  const payNote =
    method === BANK_TRANSFER
      ? "Đơn chuyển khoản chưa thanh toán. Hãy chuyển khoản trong 10 phút, nếu không đơn sẽ bị hủy."
      : "Đơn thanh toán khi nhận hàng. Bạn trả tiền lúc nhận hàng."
  const paragraphs = [
    `Đơn ${orderCode(order)} đã được tạo.`,
    `Cách trả: ${paymentMethodLabel(order)}.`,
    payNote,
    `Phí giao: ${money(order.shipping_total)}. Tổng: ${money(order.total)}.`,
  ]
  const wrapped = wrapMail("Xác nhận đơn hàng", paragraphs, itemsHtml(order))
  return {
    subject: `PeakGear: xác nhận đơn ${orderCode(order)}`,
    html: wrapped.html,
    text: `${wrapped.text}\n${itemsText(order)}`,
  }
}

export function paymentPaidMail(order: MailOrder): MailContent {
  const wrapped = wrapMail("Đã nhận thanh toán", [
    `PeakGear đã nhận chuyển khoản cho đơn ${orderCode(order)}.`,
    `Số tiền: ${money(order.total)}.`,
    "Cửa hàng sẽ chuẩn bị và giao hàng.",
  ])
  return {
    subject: `PeakGear: đã thanh toán đơn ${orderCode(order)}`,
    html: wrapped.html,
    text: wrapped.text,
  }
}

export function orderCanceledMail(order: MailOrder): MailContent {
  const pendingRefund = paymentStatusOf(order.metadata) === "pending_refund"
  const paragraphs = [`Đơn ${orderCode(order)} đã được hủy.`]
  if (pendingRefund) {
    paragraphs.push(
      `Đơn đang chờ hoàn tiền ${money(order.metadata?.refund_amount || order.total)}.`
    )
  }
  const wrapped = wrapMail("Đơn hàng đã hủy", paragraphs)
  return {
    subject: `PeakGear: đơn ${orderCode(order)} đã hủy`,
    html: wrapped.html,
    text: wrapped.text,
  }
}

export function shipmentCreatedMail(
  order: MailOrder,
  shipment: ShipmentMailInput
): MailContent {
  const paragraphs = [`Đơn ${orderCode(order)} đang được giao.`]
  if (shipment.tracking_number) {
    paragraphs.push(`Mã vận đơn: ${shipment.tracking_number}.`)
  }
  if (shipment.tracking_url) {
    paragraphs.push(`Theo dõi: ${shipment.tracking_url}`)
  }
  const wrapped = wrapMail("Đơn hàng đang giao", paragraphs)
  const html = shipment.tracking_url
    ? wrapped.html.replace(
        escapeHtml(shipment.tracking_url),
        `<a href="${escapeHtml(shipment.tracking_url)}">${escapeHtml(shipment.tracking_url)}</a>`
      )
    : wrapped.html
  return {
    subject: `PeakGear: đơn ${orderCode(order)} đang giao`,
    html,
    text: wrapped.text,
  }
}

export function returnRequestedMail(order: MailOrder): MailContent {
  const wrapped = wrapMail("Đã nhận yêu cầu trả hàng", [
    `PeakGear đã nhận yêu cầu trả hàng cho đơn ${orderCode(order)}.`,
    "Kho sẽ kiểm hàng khi nhận được. Chỉ hoàn tiền hàng, phí giao không hoàn.",
  ])
  return {
    subject: `PeakGear: đã nhận yêu cầu trả đơn ${orderCode(order)}`,
    html: wrapped.html,
    text: wrapped.text,
  }
}

export function returnReceivedMail(order: MailOrder): MailContent {
  const wrapped = wrapMail("Đã nhận hàng trả", [
    `Kho đã nhận hàng trả của đơn ${orderCode(order)}.`,
    `Đơn đang chờ hoàn tiền hàng ${money(order.metadata?.refund_amount)}. Phí giao không hoàn.`,
  ])
  return {
    subject: `PeakGear: đã nhận hàng trả đơn ${orderCode(order)}`,
    html: wrapped.html,
    text: wrapped.text,
  }
}

export function orderRefundedMail(order: MailOrder): MailContent {
  const wrapped = wrapMail("Đã hoàn tiền", [
    `PeakGear đã hoàn tiền cho đơn ${orderCode(order)}.`,
    `Số tiền hoàn: ${money(order.metadata?.refund_amount || order.total)}.`,
  ])
  return {
    subject: `PeakGear: đã hoàn tiền đơn ${orderCode(order)}`,
    html: wrapped.html,
    text: wrapped.text,
  }
}

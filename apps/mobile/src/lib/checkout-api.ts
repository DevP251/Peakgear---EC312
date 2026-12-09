import { currentCartId, forgetCart } from "@/lib/cart-api"
import { sdk } from "@/lib/medusa"
import { getCustomerOrder } from "@/lib/order-api"

const VN_PHONE = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/

export type PaymentMethod = "cod" | "bank_transfer" | "ewallet"

export type ShippingChoice = {
  id: string
  name: string
  amount: number
  code: "standard" | "bulky"
}

export type CheckoutInput = {
  email: string
  fullName: string
  phone: string
  address: string
  ward: string
  district: string
  province: string
  note?: string
  paymentMethod: PaymentMethod
  bulky: boolean
}

type StoreShippingOption = {
  id?: string
  name?: string | null
  amount?: number | string | null
  type?: { code?: string | null } | null
}

type CompletedOrder = {
  id?: string
}

type CompleteResult = {
  type: string
  order?: CompletedOrder
  error?: { message?: string }
}

export function normalizePhone(phone: string) {
  return phone.replace(/[\s.-]/g, "")
}

export function checkoutFieldErrors(input: {
  fullName: string
  phone: string
  district: string
  ward: string
  address: string
}) {
  const errors: Record<string, string> = {}
  if (input.fullName.trim().length < 2) {
    errors.fullName = "Vui lòng nhập đầy đủ họ và tên người nhận hàng."
  }
  if (!VN_PHONE.test(normalizePhone(input.phone))) {
    errors.phone = "Số điện thoại Việt Nam phải gồm 10 số bắt đầu bằng 03, 05, 07, 08, 09."
  }
  if (!input.district.trim() || !input.ward.trim()) {
    errors.region = "Vui lòng nhập đầy đủ Quận/Huyện và Phường/Xã giao hàng."
  }
  if (input.address.trim().length < 5) {
    errors.address = "Vui lòng nhập địa chỉ cụ thể (số nhà, tên đường, tòa nhà)."
  }
  return errors
}

function amount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  return null
}

function missingShipping(): Error {
  return new Error("Chưa có phí giao từ cửa hàng.")
}

export async function listShippingChoice(bulky: boolean): Promise<ShippingChoice | null> {
  const cartId = await currentCartId()
  if (!cartId) return null
  const code = bulky ? "bulky" : "standard"
  const { shipping_options } = await sdk.store.fulfillment.listCartOptions({ cart_id: cartId })
  const match = ((shipping_options || []) as StoreShippingOption[]).find((option) => option.type?.code === code)
  const price = amount(match?.amount)
  if (!match?.id || price == null) return null
  return {
    id: match.id,
    name: match.name || (code === "bulky" ? "Giao hàng cồng kềnh" : "Giao tiêu chuẩn"),
    amount: price,
    code,
  }
}

export async function placeOrder(input: CheckoutInput): Promise<string> {
  const cartId = await currentCartId()
  if (!cartId) {
    throw new Error("Giỏ hàng không còn. Vui lòng thêm sản phẩm rồi thử lại.")
  }
  const token = await sdk.client.getToken()
  if (!token) {
    throw new Error("Vui lòng đăng nhập để đặt hàng.")
  }

  const shippingAddress = {
    first_name: input.fullName.trim(),
    address_1: input.address.trim(),
    address_2: input.ward.trim(),
    city: input.province.trim(),
    province: input.district.trim(),
    country_code: "vn",
    phone: normalizePhone(input.phone),
  }
  const metadata: Record<string, string> = { payment_method: input.paymentMethod }
  const note = input.note?.trim()
  if (note) metadata.note = note

  await sdk.store.cart.update(cartId, {
    email: input.email.trim(),
    shipping_address: shippingAddress,
    billing_address: shippingAddress,
    metadata,
  })

  const choice = await listShippingChoice(input.bulky)
  if (!choice) throw missingShipping()

  await sdk.store.cart.addShippingMethod(cartId, { option_id: choice.id })

  const { cart: paymentCart } = await sdk.store.cart.retrieve(cartId)
  try {
    await sdk.store.payment.initiatePaymentSession(paymentCart, {
      provider_id: "pp_system_default",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    if (!/already|exist/i.test(message)) throw error
  }

  const result = (await sdk.store.cart.complete(cartId, { fields: "id" })) as CompleteResult
  if (result.type !== "order" || !result.order?.id) {
    throw new Error(result.error?.message || "Không hoàn tất được đơn hàng.")
  }

  await forgetCart()
  await getCustomerOrder(result.order.id).catch(() => undefined)
  return result.order.id
}

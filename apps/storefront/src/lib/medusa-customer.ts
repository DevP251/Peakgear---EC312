import { sdk } from "@/lib/api/sdk"
import { mapMedusaCart, mapMockPaymentStatus } from "@/lib/medusa-cart"
import type {
  Order,
  OrderStatus,
  OrderTracking,
  RegisterCustomerPayload,
  SafeUserSession,
  UpdateProfilePayload,
  UserAddress,
} from "@/types/storefront"

const CUSTOMER_FIELDS = "id,email,first_name,phone,created_at,*addresses"

const ORDER_FIELDS = [
  "id",
  "status",
  "fulfillment_status",
  "created_at",
  "email",
  "item_subtotal",
  "discount_total",
  "shipping_total",
  "total",
  "metadata",
  "*items",
  "*items.detail",
  "items.metadata",
  "items.discount_total",
  "items.adjustments.code",
  "items.adjustments.amount",
  "*items.variant",
  "*items.variant.product",
  "items.variant.product.handle",
  "items.variant.product.metadata",
  "items.detail.return_requested_quantity",
  "items.detail.return_received_quantity",
  "items.detail.return_dismissed_quantity",
  "*shipping_methods",
  "*shipping_address",
  "fulfillments",
  "fulfillments.id",
  "fulfillments.canceled_at",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.labels.tracking_number",
  "fulfillments.labels.tracking_url",
].join(",")

type MedusaAddress = {
  id: string
  first_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  phone?: string | null
  is_default_shipping?: boolean | null
}

type MedusaCustomer = {
  id: string
  email: string
  first_name?: string | null
  phone?: string | null
  created_at?: string | null
  addresses?: MedusaAddress[] | null
}

type MedusaOrder = {
  id: string
  status?: string | null
  fulfillment_status?: string | null
  created_at?: string | null
  email?: string | null
  item_subtotal?: number | string | null
  discount_total?: number | string | null
  shipping_total?: number | string | null
  total?: number | string | null
  metadata?: Record<string, unknown> | null
  items?: Array<
    NonNullable<Parameters<typeof mapMedusaCart>[0]["items"]>[number] & {
      detail?: {
        return_requested_quantity?: number | null
        return_received_quantity?: number | null
        return_dismissed_quantity?: number | null
      } | null
    }
  >
  shipping_methods?: { name?: string | null }[] | null
  shipping_address?: {
    first_name?: string | null
    address_1?: string | null
    address_2?: string | null
    city?: string | null
    province?: string | null
    postal_code?: string | null
    country_code?: string | null
    phone?: string | null
  } | null
  fulfillments?: {
    id?: string | null
    canceled_at?: string | null
    shipped_at?: string | null
    delivered_at?: string | null
    labels?: { tracking_number?: string | null; tracking_url?: string | null }[] | null
  }[] | null
}

function finiteAmount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return Math.round(parsed)
  }
  return 0
}

function metadataText(metadata: Record<string, unknown> | null | undefined, key: string): string {
  const value = metadata?.[key]
  return typeof value === "string" ? value : ""
}

function authError(error: unknown, fallback: string): Error {
  const message = error instanceof Error ? error.message : ""
  if (/invalid email or password|unauthorized/i.test(message)) {
    return new Error("Email hoặc mật khẩu không chính xác.")
  }
  if (/already exists|identity with email/i.test(message)) {
    return new Error("Email này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng email khác.")
  }
  return new Error(message || fallback)
}

function googleAuthError(error: unknown, fallback: string): Error {
  const message = error instanceof Error ? error.message : ""
  return new Error(message || fallback)
}

function isExistingCustomerError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : ""
  return /already exists|already has an account|identity with email/i.test(message)
}

const GOOGLE_RETURN_TO_KEY = "pg_google_return_to"

type GoogleJwtPayload = {
  actor_id?: string
  user_metadata?: {
    email?: string
    name?: string
    given_name?: string
    family_name?: string
  }
}

function decodeJwtPayload(token: string): GoogleJwtPayload {
  const payload = token.split(".")[1]
  if (!payload) {
    throw new Error("Phiên Google không hợp lệ.")
  }
  const normalized = payload.replace(/-/g, "+").replace(/_/g, "/")
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4)
  return JSON.parse(atob(padded)) as GoogleJwtPayload
}

function googleDisplayName(metadata: GoogleJwtPayload["user_metadata"], email: string): string {
  const fullName = metadata?.name?.trim()
  if (fullName) return fullName
  const parts = [metadata?.given_name, metadata?.family_name]
    .map((part) => part?.trim())
    .filter(Boolean)
  if (parts.length) return parts.join(" ")
  return email.split("@")[0] || "Khách PeakGear"
}

function readGoogleReturnTo(): string {
  if (typeof window === "undefined") return "/account"
  const stored = sessionStorage.getItem(GOOGLE_RETURN_TO_KEY) || "/account"
  sessionStorage.removeItem(GOOGLE_RETURN_TO_KEY)
  return stored.startsWith("/") ? stored : "/account"
}

function defaultAddressOf(customer: MedusaCustomer): UserAddress | undefined {
  const addresses = customer.addresses || []
  const address = addresses.find((item) => item.is_default_shipping) || addresses[0]
  if (!address) return undefined
  if (!address.address_1 && !address.city && !address.province && !address.address_2) return undefined
  return {
    province: address.city || "",
    district: address.province || "",
    ward: address.address_2 || "",
    address: address.address_1 || "",
  }
}

async function readToken(): Promise<string | null> {
  const token = await sdk.client.getToken()
  return typeof token === "string" && token ? token : null
}

function toSession(customer: MedusaCustomer, token: string): SafeUserSession {
  const defaultAddress = defaultAddressOf(customer)
  return {
    id: customer.id,
    email: customer.email,
    fullName: customer.first_name || "",
    phone: customer.phone || undefined,
    role: "customer",
    createdAt: customer.created_at || new Date().toISOString(),
    sessionToken: token,
    ...(defaultAddress ? { defaultAddress } : {}),
  }
}

async function loadSession(): Promise<SafeUserSession> {
  const { customer } = await sdk.store.customer.retrieve({ fields: CUSTOMER_FIELDS })
  const token = await readToken()
  if (!token) throw new Error("Phiên đăng nhập không còn. Vui lòng đăng nhập lại.")
  return toSession(customer as MedusaCustomer, token)
}

export async function loginMedusaCustomer(email: string, password: string): Promise<SafeUserSession> {
  try {
    const result = await sdk.auth.login("customer", "emailpass", {
      email: email.trim().toLowerCase(),
      password,
    })
    if (typeof result !== "string") {
      throw new Error("Không đăng nhập được bằng email và mật khẩu.")
    }
    return await loadSession()
  } catch (error) {
    throw authError(error, "Email hoặc mật khẩu không chính xác.")
  }
}

export async function startGoogleLogin(returnTo = "/account"): Promise<void> {
  try {
    const result = await sdk.auth.login("customer", "google", {})
    if (typeof result === "object" && result && "location" in result && result.location) {
      const next = returnTo.startsWith("/") ? returnTo : "/account"
      sessionStorage.setItem(GOOGLE_RETURN_TO_KEY, next)
      window.location.href = result.location
      return
    }
    if (typeof result === "string") {
      return
    }
    throw new Error("Không mở được đăng nhập Google.")
  } catch (error) {
    throw googleAuthError(error, "Không mở được đăng nhập Google.")
  }
}

export async function completeGoogleLogin(
  query: Record<string, string>
): Promise<{ session: SafeUserSession; returnTo: string }> {
  const returnTo = readGoogleReturnTo()
  if (query.error || !query.code) {
    throw new Error("Đăng nhập Google đã bị hủy hoặc thiếu mã xác thực.")
  }

  try {
    const token = await sdk.auth.callback("customer", "google", query)
    if (typeof token !== "string") {
      throw new Error("Không xác thực được tài khoản Google.")
    }

    const decoded = decodeJwtPayload(token)
    if (!decoded.actor_id) {
      const email = decoded.user_metadata?.email?.trim().toLowerCase()
      if (!email) {
        throw new Error("Google không trả về email.")
      }

      try {
        await sdk.store.customer.create({
          email,
          first_name: googleDisplayName(decoded.user_metadata, email),
        })
      } catch (error) {
        if (!isExistingCustomerError(error)) {
          throw error
        }
        await sdk.client.fetch("/auth/link", { method: "POST" })
      }

      await sdk.auth.refresh()
    }

    return { session: await loadSession(), returnTo }
  } catch (error) {
    await sdk.auth.logout().catch(() => undefined)
    throw googleAuthError(error, "Đăng nhập Google không thành công.")
  }
}

export async function registerMedusaCustomer(payload: RegisterCustomerPayload): Promise<SafeUserSession> {
  const email = payload.email.trim().toLowerCase()
  const phone = payload.phone.replace(/[\s.-]/g, "")
  try {
    await sdk.auth.register("customer", "emailpass", {
      email,
      password: payload.password,
    })
    await sdk.store.customer.create({
      email,
      first_name: payload.fullName.trim(),
      phone,
    })
    return await loginMedusaCustomer(email, payload.password)
  } catch (error) {
    await sdk.auth.logout().catch(() => undefined)
    throw authError(error, "Không tạo được tài khoản.")
  }
}

export async function getMedusaSession(): Promise<SafeUserSession | null> {
  const token = await readToken()
  if (!token) return null
  try {
    return await loadSession()
  } catch {
    await sdk.auth.logout().catch(() => undefined)
    return null
  }
}

export async function logoutMedusaCustomer(_sessionToken?: string): Promise<void> {
  await sdk.auth.logout()
}

export async function updateMedusaProfile(
  _session: SafeUserSession,
  patch: UpdateProfilePayload
): Promise<SafeUserSession> {
  const fullName = patch.fullName.trim()
  const phone = patch.phone.replace(/[\s.-]/g, "")
  if (fullName.length < 2) {
    throw new Error("Họ và tên phải có tối thiểu 2 ký tự.")
  }
  if (!/^(0|\+84)(3|5|7|8|9)[0-9]{8}$/.test(phone)) {
    throw new Error("Số điện thoại Việt Nam không hợp lệ.")
  }

  await sdk.store.customer.update(
    { first_name: fullName, phone },
    { fields: CUSTOMER_FIELDS }
  )

  if (patch.defaultAddress) {
    const { customer } = await sdk.store.customer.retrieve({ fields: CUSTOMER_FIELDS })
    const addresses = ((customer as MedusaCustomer).addresses || [])
    const current = addresses.find((item) => item.is_default_shipping) || addresses[0]
    const body = {
      first_name: fullName,
      address_1: patch.defaultAddress.address,
      address_2: patch.defaultAddress.ward,
      city: patch.defaultAddress.province,
      province: patch.defaultAddress.district,
      country_code: "vn",
      phone,
      is_default_shipping: true,
    }
    if (current?.id) {
      await sdk.store.customer.updateAddress(current.id, body, { fields: CUSTOMER_FIELDS })
    } else {
      await sdk.store.customer.createAddress(body, { fields: CUSTOMER_FIELDS })
    }
  }

  return loadSession()
}

export async function changeMedusaPassword(
  _session: SafeUserSession,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword === currentPassword) {
    throw new Error("Mật khẩu mới phải khác mật khẩu hiện tại.")
  }
  try {
    await sdk.client.fetch("/store/customers/me/password", {
      method: "POST",
      body: {
        current_password: currentPassword,
        password: newPassword,
      },
    })
  } catch (error) {
    throw authError(error, "Không đổi được mật khẩu.")
  }
}

export async function requestMedusaPasswordReset(email: string): Promise<void> {
  await sdk.auth.resetPassword("customer", "emailpass", {
    identifier: email.trim().toLowerCase(),
  })
}

export async function resetMedusaPassword(token: string, password: string): Promise<void> {
  try {
    await sdk.auth.updateProvider(
      "customer",
      "emailpass",
      { password },
      token
    )
  } catch (error) {
    throw authError(error, "Link đặt lại mật khẩu không còn dùng được.")
  }
}

function hasOpenReturnRequest(
  items:
    | {
        detail?: {
          return_requested_quantity?: number | null
          return_received_quantity?: number | null
          return_dismissed_quantity?: number | null
        } | null
      }[]
    | null
    | undefined
) {
  return (items || []).some((item) => {
    const requested = Number(item.detail?.return_requested_quantity ?? 0)
    const received = Number(item.detail?.return_received_quantity ?? 0)
    const dismissed = Number(item.detail?.return_dismissed_quantity ?? 0)
    return requested > received + dismissed
  })
}

function receivedReturnStatus(items: MedusaOrder["items"]) {
  const lines = items || []
  if (!lines.some((item) => Number(item.detail?.return_received_quantity ?? 0) > 0)) return null
  const allReceived = lines.every((item) => {
    const quantity = Number(item.quantity ?? 0)
    return quantity > 0 && Number(item.detail?.return_received_quantity ?? 0) >= quantity
  })
  return allReceived ? "returned" as const : "partially_returned" as const
}

function mapOrderStatus(
  status: string | null | undefined,
  fulfillmentStatus: string | null | undefined,
  items?: MedusaOrder["items"]
): OrderStatus {
  if (status === "canceled" || status === "cancelled") {
    return "cancelled"
  }
  if (fulfillmentStatus === "returned") return "returned"
  if (fulfillmentStatus === "partially_returned") return "partially_returned"
  if (hasOpenReturnRequest(items)) return "return_requested"
  const received = receivedReturnStatus(items)
  if (received) return received
  if (status === "completed" || fulfillmentStatus === "delivered") return "completed"
  if (
    fulfillmentStatus === "shipped" ||
    fulfillmentStatus === "partially_shipped" ||
    fulfillmentStatus === "partially_delivered"
  ) {
    return "shipping"
  }
  if (fulfillmentStatus === "fulfilled" || fulfillmentStatus === "partially_fulfilled") {
    return "confirmed"
  }
  return "pending"
}

function mapTracking(order: MedusaOrder): OrderTracking[] {
  const rows: OrderTracking[] = []
  for (const fulfillment of order.fulfillments || []) {
    if (fulfillment.canceled_at || !fulfillment.shipped_at) continue
    for (const label of fulfillment.labels || []) {
      const trackingNumber = (label.tracking_number || "").trim()
      const trackingUrl = (label.tracking_url || "").trim() || null
      if (!trackingNumber && !trackingUrl) continue
      rows.push({
        trackingNumber,
        trackingUrl,
        shippedAt: fulfillment.shipped_at,
        deliveredAt: fulfillment.delivered_at || null,
      })
    }
  }
  return rows
}

function mapCustomerOrder(order: MedusaOrder): Order {
  const lines = mapMedusaCart({ id: order.id, items: order.items })
  const address = order.shipping_address
  const street = [address?.address_1, address?.address_2].filter(Boolean).join(", ")
  const subtotal = finiteAmount(order.item_subtotal)
  const discountTotal = finiteAmount(order.discount_total)
  const shippingTotal = finiteAmount(order.shipping_total)
  const merchandise = Math.max(0, subtotal - discountTotal)
  const company = metadataText(order.metadata, "vat_company")
  return {
    id: order.id,
    createdAt: order.created_at || new Date().toISOString(),
    status: mapOrderStatus(order.status, order.fulfillment_status, order.items),
    customer: {
      email: order.email || "",
      first_name: address?.first_name || "",
      phone: address?.phone || "",
    },
    shipping_address: {
      first_name: address?.first_name || "",
      address_1: street,
      city: address?.city || "",
      province: address?.province || "",
      postal_code: address?.postal_code || "",
      country_code: address?.country_code || "vn",
      phone: address?.phone || "",
    },
    items: lines.map((line) => ({
      lineId: line.medusaLineId || line.id,
      productId: line.productId,
      sku: line.sku,
      title: line.title || line.name || "Sản phẩm",
      quantity: line.quantity,
      unit_price: line.unitPrice || line.price,
      thumbnail: line.thumbnail || line.image,
      bundleId: line.bundleId,
      bundleTitle: line.bundleTitle,
      bundleDiscountRate: line.bundleDiscountRate,
      isCombo: line.bundleSource === "preset",
    })),
    shipping_method: {
      name: order.shipping_methods?.[0]?.name || "Giao hàng",
      price: shippingTotal,
    },
    payment_method: metadataText(order.metadata, "payment_method"),
    payment_status: mapMockPaymentStatus(
      metadataText(order.metadata, "payment_method"),
      order.metadata
    ),
    subtotal,
    discount_total: discountTotal,
    shipping_total: shippingTotal,
    vat_total: Math.round((merchandise * 8) / 108),
    total: finiteAmount(order.total) || merchandise + shippingTotal,
    note: metadataText(order.metadata, "note") || undefined,
    vatInvoice: company
      ? {
          companyName: company,
          taxId: metadataText(order.metadata, "vat_tax_id"),
          email: metadataText(order.metadata, "vat_email"),
        }
      : undefined,
    tracking: mapTracking(order),
  }
}

export type CancelRefundPayload = {
  refund_bank_name: string
  refund_account_number: string
  refund_account_name: string
}

export async function cancelMedusaCustomerOrder(
  orderId: string,
  refund?: CancelRefundPayload
): Promise<void> {
  await sdk.client.fetch(`/store/orders/${orderId}/cancel`, {
    method: "POST",
    body: refund || {},
  })
}

export type OrderReturnState = {
  order_id: string
  eligible: boolean
  reason: string | null
  delivered_at: string | null
  items: { id: string; remaining_quantity: number; combo: boolean }[]
}

export async function getMedusaOrderReturnState(orderId: string): Promise<OrderReturnState> {
  return sdk.client.fetch(`/store/orders/${orderId}/returns`, {
    method: "GET",
  })
}

export async function requestMedusaOrderReturn(
  orderId: string,
  input: {
    items: { id: string; quantity: number }[]
    unused_with_tags: true
    note?: string
    refund_bank_name: string
    refund_account_number: string
    refund_account_name: string
  }
): Promise<{ id: string; order_id: string; status: string }> {
  return sdk.client.fetch(`/store/orders/${orderId}/returns`, {
    method: "POST",
    body: input,
  })
}

export type OrderPaymentView = {
  paid: boolean
  expired: boolean
  amount: number
  code: string
  qr_url: string
  bank_code: string
  account_number: string
  account_name: string
  expires_at: string | null
}

export async function getMedusaOrderPayment(orderId: string): Promise<OrderPaymentView> {
  return sdk.client.fetch(`/store/orders/${orderId}/payment`, {
    method: "GET",
  })
}

export async function listMedusaCustomerOrders(_customer?: SafeUserSession): Promise<Order[]> {
  const { orders } = await sdk.store.order.list({
    fields: ORDER_FIELDS,
    limit: 50,
    order: "-created_at",
  })
  return (orders as MedusaOrder[])
    .map(mapCustomerOrder)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

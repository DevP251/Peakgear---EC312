import { sdk } from "@/lib/api/sdk"
import { mapMedusaCart, mapMockPaymentStatus } from "@/lib/medusa-cart"
import type {
  Order,
  OrderStatus,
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
  "items.metadata",
  "items.discount_total",
  "items.adjustments.code",
  "items.adjustments.amount",
  "*items.variant",
  "*items.variant.product",
  "items.variant.product.handle",
  "items.variant.product.metadata",
  "*shipping_methods",
  "*shipping_address",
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
  items?: Parameters<typeof mapMedusaCart>[0]["items"]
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

function mapOrderStatus(
  status: string | null | undefined,
  fulfillmentStatus: string | null | undefined
): OrderStatus {
  if (status === "canceled" || status === "cancelled" || fulfillmentStatus === "canceled") {
    return "cancelled"
  }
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
    status: mapOrderStatus(order.status, order.fulfillment_status),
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
      productId: line.productId,
      sku: line.sku,
      title: line.title || line.name || "Sản phẩm",
      quantity: line.quantity,
      unit_price: line.unitPrice || line.price,
      thumbnail: line.thumbnail || line.image,
      bundleId: line.bundleId,
      bundleTitle: line.bundleTitle,
      bundleDiscountRate: line.bundleDiscountRate,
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
  }
}

export async function cancelMedusaCustomerOrder(orderId: string): Promise<void> {
  await sdk.client.fetch(`/store/orders/${orderId}/cancel`, {
    method: "POST",
  })
}

export async function requestMockPaymentLink(
  orderId: string
): Promise<{ url: string; paid: boolean }> {
  return sdk.client.fetch(`/store/orders/${orderId}/mock-payment-link`, {
    method: "POST",
  })
}

export async function confirmMockPayment(
  orderId: string,
  token: string
): Promise<{ paid: boolean; already: boolean }> {
  return sdk.client.fetch(`/store/orders/${orderId}/mock-payment`, {
    method: "POST",
    body: { token },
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

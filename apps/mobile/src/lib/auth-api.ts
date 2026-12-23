import Constants, { ExecutionEnvironment } from "expo-constants"
import { getBundleOrigin } from "expo/internal/bundle-origin"
import * as Linking from "expo-linking"
import * as WebBrowser from "expo-web-browser"
import { storefrontUrl } from "@/lib/env"
import { sdk } from "@/lib/medusa"
import { isNetworkError, markOffline, markOnline } from "@/lib/network"
import { readProfile, saveProfile } from "@/lib/snapshot"
import { clearCustomerId, readCustomerId, TOKEN_KEY, tokenStorage, writeCustomerId } from "@/lib/token-storage"

const CUSTOMER_FIELDS = "id,email,first_name,phone,*addresses"

const VN_PHONE = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/
const EMAIL = /\S+@\S+\.\S+/

export type CustomerAddress = {
  province: string
  district: string
  ward: string
  address: string
}

export type CustomerSession = {
  id: string
  email: string
  fullName: string
  phone?: string
  defaultAddress?: CustomerAddress
}

export type ProfileInput = {
  fullName: string
  phone: string
  defaultAddress: CustomerAddress
}

export type RegisterInput = {
  fullName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  agreeTerms: boolean
}

type MedusaAddress = {
  id?: string
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  is_default_shipping?: boolean | null
}

type MedusaCustomer = {
  id: string
  email: string
  first_name?: string | null
  phone?: string | null
  addresses?: MedusaAddress[] | null
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function normalizePhone(phone: string) {
  return phone.replace(/[\s.-]/g, "")
}

function passwordOk(password: string) {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password)
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object" || !("status" in error)) return null
  const status = (error as { status?: unknown }).status
  return typeof status === "number" ? status : null
}

function isRejectedToken(error: unknown) {
  const status = statusOf(error)
  if (status === 401 || status === 403) return true
  const message = error instanceof Error ? error.message : ""
  return /unauthorized|invalid token/i.test(message)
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

function defaultAddressOf(customer: MedusaCustomer): CustomerAddress | undefined {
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

export function formatAddress(address?: CustomerAddress) {
  if (!address) return ""
  return [address.address, address.ward, address.district, address.province].filter((part) => part.trim()).join(", ")
}

function toSession(customer: MedusaCustomer): CustomerSession {
  const defaultAddress = defaultAddressOf(customer)
  return {
    id: customer.id,
    email: customer.email,
    fullName: customer.first_name || "",
    phone: customer.phone || undefined,
    ...(defaultAddress ? { defaultAddress } : {}),
  }
}

async function readCustomer(): Promise<CustomerSession> {
  const { customer } = await sdk.store.customer.retrieve({ fields: CUSTOMER_FIELDS })
  const session = toSession(customer as MedusaCustomer)
  try {
    await writeCustomerId(session.id)
    await saveProfile(session.id, session)
  } catch {
    // Phiên trên màn hình vẫn dùng bản server vừa tải.
  }
  markOnline()
  return session
}

export function loginFieldErrors(email: string, password: string) {
  const errors: Record<string, string> = {}
  if (!email.trim() || !EMAIL.test(email.trim())) {
    errors.email = "Vui lòng nhập địa chỉ email hợp lệ."
  }
  if (!password) {
    errors.password = "Vui lòng nhập mật khẩu."
  }
  return errors
}

export function registerFieldErrors(input: RegisterInput) {
  const errors: Record<string, string> = {}
  if (input.fullName.trim().length < 2) {
    errors.fullName = "Vui lòng nhập họ và tên đầy đủ (tối thiểu 2 ký tự)."
  }
  if (!input.email.trim() || !EMAIL.test(input.email.trim())) {
    errors.email = "Vui lòng nhập địa chỉ email hợp lệ."
  }
  if (!VN_PHONE.test(normalizePhone(input.phone))) {
    errors.phone = "Số điện thoại Việt Nam phải gồm 10 số bắt đầu bằng 03, 05, 07, 08, 09."
  }
  if (!passwordOk(input.password)) {
    errors.password = "Mật khẩu phải có từ 8 ký tự trở lên, bao gồm cả chữ cái và chữ số."
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = "Mật khẩu xác nhận không khớp."
  }
  if (!input.agreeTerms) {
    errors.agreeTerms =
      "Quý khách bắt buộc đồng ý Điều kiện giao dịch chung & Chính sách bảo vệ dữ liệu cá nhân (NĐ 13/2023) để tạo tài khoản."
  }
  return errors
}

export async function loadCustomerSession(): Promise<CustomerSession | null> {
  const token = await sdk.client.getToken()
  if (typeof token !== "string" || !token) return null
  try {
    return await readCustomer()
  } catch (error) {
    if (isRejectedToken(error)) {
      await sdk.auth.logout().catch(() => undefined)
      await tokenStorage.removeItem(TOKEN_KEY)
      await clearCustomerId()
      return null
    }
    if (!isNetworkError(error)) return null
    markOffline()
    const customerId = await readCustomerId()
    if (!customerId) return null
    return readProfile<CustomerSession>(customerId)
  }
}

export async function loginCustomer(email: string, password: string): Promise<CustomerSession> {
  try {
    const result = await sdk.auth.login("customer", "emailpass", {
      email: normalizeEmail(email),
      password,
    })
    if (typeof result !== "string") {
      throw new Error("Không đăng nhập được bằng email và mật khẩu.")
    }
    return await readCustomer()
  } catch (error) {
    if (isNetworkError(error)) markOffline()
    throw authError(error, "Email hoặc mật khẩu không chính xác.")
  }
}

type GoogleRelay = { verifier?: string; callback?: Record<string, string>; error?: string }

async function mobileGoogleRelay(body: Record<string, string>): Promise<GoogleRelay> {
  const response = await fetch(`${storefrontUrl}/api/mobile-google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const result = await response.json() as GoogleRelay
  if (!response.ok) throw new Error(result.error || "Không kết nối được phiên Google.")
  return result
}

async function googleRedirectUrl() {
  const initial = await Linking.getInitialURL()
  const launch = [initial, Constants.linkingUri].find((url) => url && /^exps?:\/\//.test(url))
  if (launch && /^exps?:\/\//.test(launch)) {
    const url = new URL(launch)
    return `${url.protocol}//${url.host}/--/google/callback`
  }

  const bundleOrigin = getBundleOrigin()
  if (__DEV__ && bundleOrigin) {
    const url = new URL(bundleOrigin)
    return `exp://${url.host}/--/google/callback`
  }

  const host = Constants.expoConfig?.hostUri?.split("/")[0]
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.expoGoConfig || (__DEV__ && host)) {
    if (!host) throw new Error("Không xác định được địa chỉ Expo Go.")
    return `exp://${host}/--/google/callback`
  }

  return Linking.createURL("google/callback")
}

export async function loginCustomerGoogle(): Promise<CustomerSession> {
  try {
    const login = await sdk.auth.login("customer", "google", {})
    if (typeof login !== "object" || !("location" in login) || !login.location) {
      throw new Error("Không mở được đăng nhập Google.")
    }
    const authorization = new URL(login.location)
    const state = authorization.searchParams.get("state")
    if (!state || authorization.origin !== "https://accounts.google.com") {
      throw new Error("Phiên Google không hợp lệ.")
    }
    if (authorization.searchParams.get("client_id") === "local-disabled") {
      throw new Error("Google OAuth chưa được cấu hình trên server.")
    }
    const redirect = await googleRedirectUrl()
    const { verifier } = await mobileGoogleRelay({ action: "begin", state, redirect })
    if (!verifier) throw new Error("Không khởi tạo được phiên Google.")
    const browser = await WebBrowser.openAuthSessionAsync(login.location, redirect)
    if (browser.type === "success" && Linking.parse(browser.url).queryParams?.state !== state) {
      throw new Error("Phiên Google không hợp lệ.")
    }
    let callback: Record<string, string> | undefined
    try {
      // Android users can also close the browser after the callback has completed.
      callback = (await mobileGoogleRelay({ action: "redeem", state, verifier })).callback
    } catch (error) {
      if (browser.type !== "success" && !isNetworkError(error)) {
        throw new Error("Đăng nhập Google đã bị hủy hoặc chưa hoàn tất.")
      }
      throw error
    }
    if (!callback?.code || callback.error) throw new Error("Google không trả về mã xác thực.")
    const token = await sdk.auth.callback("customer", "google", callback)
    if (typeof token !== "string") throw new Error("Không xác thực được tài khoản Google.")

    const encoded = token.split(".")[1]
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/")
    const raw = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4))
    const payload = JSON.parse(decodeURIComponent(Array.from(raw, (char) => "%" + char.charCodeAt(0).toString(16).padStart(2, "0")).join(""))) as {
      actor_id?: string
      user_metadata?: { email?: string; name?: string; given_name?: string; family_name?: string }
    }
    if (!payload.actor_id) {
      const email = normalizeEmail(payload.user_metadata?.email || "")
      if (!email) throw new Error("Google không trả về email.")
      const name = payload.user_metadata?.name || [payload.user_metadata?.given_name, payload.user_metadata?.family_name].filter(Boolean).join(" ") || email.split("@")[0]
      try {
        await sdk.store.customer.create({ email, first_name: name })
      } catch (error) {
        const message = error instanceof Error ? error.message : ""
        if (!/already exists|already has an account|identity with email/i.test(message)) throw error
        await sdk.client.fetch("/auth/link", { method: "POST" })
      }
      await sdk.auth.refresh()
    }
    return await readCustomer()
  } catch (error) {
    await sdk.auth.logout().catch(() => undefined)
    await tokenStorage.removeItem(TOKEN_KEY)
    await clearCustomerId()
    if (isNetworkError(error)) markOffline()
    throw error instanceof Error ? error : new Error("Đăng nhập Google không thành công.")
  }
}

export async function registerCustomer(input: RegisterInput): Promise<CustomerSession> {
  const email = normalizeEmail(input.email)
  const phone = normalizePhone(input.phone)
  const fullName = input.fullName.trim()
  const errors = registerFieldErrors(input)
  const firstError = Object.values(errors)[0]
  if (firstError) throw new Error(firstError)

  try {
    await sdk.auth.register("customer", "emailpass", {
      email,
      password: input.password,
    })
    await sdk.store.customer.create({
      email,
      first_name: fullName,
      phone,
    })
    return await loginCustomer(email, input.password)
  } catch (error) {
    if (isNetworkError(error)) markOffline()
    await sdk.auth.logout().catch(() => undefined)
    await tokenStorage.removeItem(TOKEN_KEY)
    await clearCustomerId()
    throw authError(error, "Không tạo được tài khoản.")
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const identifier = normalizeEmail(email)
  if (!EMAIL.test(identifier)) {
    throw new Error("Vui lòng nhập địa chỉ email hợp lệ.")
  }
  await sdk.auth.resetPassword("customer", "emailpass", { identifier }).catch((error: unknown) => {
    if (isNetworkError(error)) markOffline()
    throw error
  })
}

export function profileFieldErrors(input: ProfileInput) {
  const errors: Record<string, string> = {}
  if (input.fullName.trim().length < 2) {
    errors.fullName = "Họ và tên phải có tối thiểu 2 ký tự."
  }
  if (!VN_PHONE.test(normalizePhone(input.phone))) {
    errors.phone = "Số điện thoại Việt Nam không hợp lệ."
  }
  return errors
}

export function passwordChangeFieldErrors(currentPassword: string, newPassword: string, confirmPassword: string) {
  const errors: Record<string, string> = {}
  if (!currentPassword) {
    errors.currentPassword = "Vui lòng nhập mật khẩu hiện tại."
  }
  if (!passwordOk(newPassword)) {
    errors.newPassword = "Mật khẩu mới cần tối thiểu 8 ký tự gồm cả chữ cái và chữ số."
  } else if (newPassword === currentPassword) {
    errors.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại."
  }
  if (confirmPassword !== newPassword) {
    errors.confirmPassword = "Mật khẩu xác nhận không khớp."
  }
  return errors
}

function serverMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message.trim() : ""
  if (!message || /^unauthorized$/i.test(message)) return fallback
  return message
}

export async function updateCustomerProfile(input: ProfileInput): Promise<CustomerSession> {
  const firstError = Object.values(profileFieldErrors(input))[0]
  if (firstError) throw new Error(firstError)
  const fullName = input.fullName.trim()
  const phone = normalizePhone(input.phone)
  const body = {
    first_name: fullName,
    address_1: input.defaultAddress.address.trim(),
    address_2: input.defaultAddress.ward.trim(),
    city: input.defaultAddress.province.trim(),
    province: input.defaultAddress.district.trim(),
    country_code: "vn",
    phone,
    is_default_shipping: true,
  }
  await sdk.store.customer.update({ first_name: fullName, phone }, { fields: CUSTOMER_FIELDS })
  const current = await sdk.store.customer.retrieve({ fields: CUSTOMER_FIELDS })
  const addresses = ((current.customer as MedusaCustomer).addresses || [])
  const existing = addresses.find((item) => item.is_default_shipping) || addresses[0]
  if (existing?.id) {
    await sdk.store.customer.updateAddress(existing.id, body, { fields: CUSTOMER_FIELDS })
  } else {
    await sdk.store.customer.createAddress(body, { fields: CUSTOMER_FIELDS })
  }
  return readCustomer()
}

export async function changeCustomerPassword(currentPassword: string, newPassword: string): Promise<void> {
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
    if (isNetworkError(error)) markOffline()
    throw new Error(serverMessage(error, "Không đổi được mật khẩu."))
  }
}

export async function logoutCustomer(): Promise<void> {
  try {
    await sdk.auth.logout()
  } catch {
    // Đăng xuất local vẫn xong khi server không tới.
  }
  await tokenStorage.removeItem(TOKEN_KEY)
  await clearCustomerId()
}

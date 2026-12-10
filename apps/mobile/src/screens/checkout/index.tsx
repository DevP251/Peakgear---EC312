import { Image } from "expo-image"
import { router } from "expo-router"
import { useEffect, useRef, useState, type ComponentRef } from "react"
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { PurchaseBar } from "@/components/purchase-bar"
import { SymbolIcon } from "@/components/symbol-icon"
import { StackHeader } from "@/components/stack-header"
import { defaultProvince, ProvinceField } from "@/components/province-field"
import { bulkyShippingFee, freeshipThreshold, palette, standardShippingFee } from "@/constants/palette"
import { useAuth } from "@/lib/auth-context"
import { useCart } from "@/lib/cart-context"
import {
  checkoutFieldErrors,
  listShippingChoice,
  normalizePhone,
  placeOrder,
  type PaymentMethod,
  type ShippingChoice,
} from "@/lib/checkout-api"
import { storefrontUrl } from "@/lib/env"
import { formatVnd } from "@/lib/money"
import { getOffline, isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"

import { AuthField, FormError } from "../account/form"

const PAYMENTS: { code: PaymentMethod; title: string; copy: string }[] = [
  {
    code: "cod",
    title: "Thanh toán khi nhận hàng (COD)",
    copy: "Trả tiền khi nhận hàng.",
  },
  {
    code: "bank_transfer",
    title: "Chuyển khoản ngân hàng / VietQR",
    copy: "Mã QR giả lập hiện sau khi có mã đơn.",
  },
  {
    code: "ewallet",
    title: "Thanh toán trực tuyến qua VNPAY / Ví MoMo",
    copy: "Mã QR giả lập hiện sau khi có mã đơn.",
  },
]

const TERMS_ERROR =
  "Quý khách bắt buộc đồng ý với Điều khoản dịch vụ, Chính sách đổi trả và xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP trước khi đặt hàng."

function openPolicy(path: string) {
  void Linking.openURL(`${storefrontUrl}${path}`)
}

export function CheckoutScreen() {
  const { session } = useAuth()
  const cart = useCart()
  const { offline } = useNetwork()
  const saved = session?.defaultAddress
  const [fullName, setFullName] = useState(session?.fullName || "")
  const [phone, setPhone] = useState(session?.phone || "")
  const [province, setProvince] = useState(saved?.province || defaultProvince)
  const [district, setDistrict] = useState(saved?.district || "")
  const [ward, setWard] = useState(saved?.ward || "")
  const [address, setAddress] = useState(saved?.address || "")
  const [note, setNote] = useState("")
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod")
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [shipping, setShipping] = useState<ShippingChoice | null>(null)
  const [shippingReady, setShippingReady] = useState(false)
  const [shippingAttempt, setShippingAttempt] = useState(0)
  const [editingAddress, setEditingAddress] = useState(false)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const addressLabel = [address, ward, district, province].filter(Boolean).join(", ")

  const bulky = cart.lines.some((line) => line.bulky)
  const lineKey = cart.lines
    .map((line) => `${line.id}:${line.quantity}:${line.price}:${line.discountAmount || 0}:${line.bulky}`)
    .join("|")
  const subtotal = cart.lines.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const discount = cart.lines.reduce((sum, line) => sum + (line.discountAmount || 0), 0)
  const payable = Math.max(0, subtotal - discount)
  const previewShipping =
    payable === 0 ? 0 : bulky ? bulkyShippingFee : payable >= freeshipThreshold ? 0 : standardShippingFee
  const shippingFee = shipping?.amount ?? (offline ? previewShipping : 0)
  const total = payable + shippingFee

  useEffect(() => {
    if (session) return
    router.replace({ pathname: "/account", params: { returnTo: "/checkout" } })
  }, [session])

  useEffect(() => {
    if (!session || cart.lines.length === 0) {
      setShipping(null)
      setShippingReady(cart.ready)
      return
    }
    let active = true
    setShippingReady(false)
    listShippingChoice(bulky)
      .then((choice) => {
        if (!active) return
        setShipping(choice)
        setShippingReady(true)
      })
      .catch((error: unknown) => {
        if (!active) return
        if (isNetworkError(error)) markOffline()
        setShipping(null)
        setShippingReady(true)
      })
    return () => {
      active = false
    }
  }, [session, bulky, lineKey, cart.ready, cart.lines.length, shippingAttempt])

  async function submit() {
    if (!session || cart.lines.length === 0 || submitting) return
    if (offline || getOffline()) {
      setFormError("Cần có mạng để đặt hàng.")
      return
    }
    const nextErrors = checkoutFieldErrors({ fullName, phone, district, ward, address })
    if (!agreeTerms) nextErrors.terms = TERMS_ERROR
    if (!shipping) nextErrors.shipping = "Chưa có phí giao từ cửa hàng."
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length > 0) {
      if (nextErrors.fullName || nextErrors.phone || nextErrors.region || nextErrors.address) {
        setEditingAddress(true)
        scroll.current?.scrollTo({ y: 0, animated: true })
      }
      return
    }

    setSubmitting(true)
    try {
      const orderId = await placeOrder({
        email: session.email,
        fullName,
        phone: normalizePhone(phone),
        address,
        ward,
        district,
        province,
        note,
        paymentMethod,
        bulky,
      })
      router.replace({ pathname: "/order/[id]", params: { id: orderId, placed: "1" } })
      cart.clear()
    } catch (error) {
      if (isNetworkError(error)) markOffline()
      setFormError(error instanceof Error ? error.message : "Không hoàn tất được đơn hàng.")
      setSubmitting(false)
    }
  }

  if (!session) return null

  return (
    <View style={styles.screen}>
      <StackHeader title="Đặt hàng" />
      <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <OfflineBanner />
        {!cart.ready ? <Text style={styles.copy}>Đang tải giỏ hàng.</Text> : null}
        {cart.ready && cart.lines.length === 0 ? <Text style={styles.copy}>Giỏ đang trống.</Text> : null}
        {cart.ready && cart.lines.length > 0 ? (
          <>
            <FormError message={formError} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sửa địa chỉ giao hàng"
              accessibilityState={{ expanded: editingAddress }}
              onPress={() => setEditingAddress((open) => !open)}
              style={styles.addressCard}
            >
              <SymbolIcon name="pin" color={palette.accentPressed} />
              <View style={styles.addressBody}>
                <Text style={styles.cardTitle}>{[fullName, phone].filter(Boolean).join(" · ") || "Thông tin người nhận"}</Text>
                <Text style={styles.copy}>{address ? addressLabel : "Thêm địa chỉ giao hàng"}</Text>
              </View>
              <Text style={styles.editLabel}>{editingAddress ? "Đóng" : "Sửa"}</Text>
            </Pressable>
            {editingAddress ? (
              <View style={styles.editForm}>
                <Text style={styles.section}>Người nhận</Text>
                <View style={styles.fieldWrap}>
                  <Text style={styles.label}>Email</Text>
                  <Text style={styles.locked}>{session.email}</Text>
                </View>
                <AuthField
                  label="Họ và tên người nhận"
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Nguyễn Văn A"
                  error={errors.fullName}
                  autoComplete="name"
                />
                <AuthField
                  label="Số điện thoại (VN)"
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="0912 345 678"
                  error={errors.phone}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                />
                <Text style={styles.section}>Địa chỉ giao hàng</Text>
                <ProvinceField value={province} onChange={setProvince} disabled={offline} />
                <AuthField
                  label="Quận / Huyện / TP"
                  value={district}
                  onChangeText={setDistrict}
                  placeholder="Thành phố Thủ Đức"
                  error={errors.region}
                />
                <AuthField
                  label="Phường / Xã"
                  value={ward}
                  onChangeText={setWard}
                  placeholder="Phường Linh Trung"
                />
                <AuthField
                  label="Địa chỉ cụ thể"
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Số nhà, tên đường"
                  error={errors.address}
                />
                <AuthField
                  label="Ghi chú đơn"
                  value={note}
                  onChangeText={setNote}
                  placeholder="Không bắt buộc"
                />
              </View>
            ) : null}
            <Text style={styles.section}>Đơn hàng</Text>
            {cart.lines.map((line) => (
              <View key={line.id} style={styles.orderLine}>
                {line.image ? <Image source={{ uri: line.image }} style={styles.thumb} contentFit="cover" recyclingKey={line.id} /> : <View style={styles.thumb} />}
                <View style={styles.line}>
                  <Text style={styles.cardTitle}>
                    {line.name} × {line.quantity}
                  </Text>
                  <Text style={styles.copy}>{formatVnd(line.price * line.quantity)}</Text>
                  {line.discountAmount ? (
                    <Text style={styles.save}>Giảm bộ Gear-Finder -{formatVnd(line.discountAmount)}</Text>
                  ) : null}
                </View>
              </View>
            ))}

            <Text style={styles.section}>Vận chuyển</Text>
            {shipping ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{shipping.name}</Text>
                <Text style={styles.copy}>
                  {shipping.code === "bulky"
                    ? "Giỏ có lều hoặc gậy, hệ thống chọn giao cồng kềnh."
                    : "Hệ thống chọn giao tiêu chuẩn."}
                </Text>
                <Text style={styles.price}>{shipping.amount === 0 ? "Miễn phí" : formatVnd(shipping.amount)}</Text>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={shippingReady && !offline ? styles.error : styles.copy}>
                  {offline
                    ? `Phí giao dự tính: ${previewShipping === 0 ? "Miễn phí" : formatVnd(previewShipping)}`
                    : shippingReady ? "Chưa có phí giao từ cửa hàng." : "Đang tải phí giao."}
                </Text>
                {shippingReady && !offline ? (
                  <Pressable accessibilityRole="button" style={styles.retry} onPress={() => setShippingAttempt((attempt) => attempt + 1)}>
                    <Text style={styles.editLabel}>Thử lại</Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            <Text style={styles.section}>Thanh toán</Text>
            {PAYMENTS.map((item) => {
              const selected = item.code === paymentMethod
              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setPaymentMethod(item.code)}
                  style={[styles.card, selected ? styles.cardOn : null]}
                >
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.copy}>{item.copy}</Text>
                </Pressable>
              )
            })}

            <View style={styles.summary}>
              <Row label="Tạm tính" value={formatVnd(subtotal)} />
              {discount > 0 ? <Row label="Giảm bộ Gear-Finder" value={`-${formatVnd(discount)}`} /> : null}
              <Row
                label="Phí vận chuyển"
                value={
                  shipping
                    ? shipping.amount === 0
                      ? "Miễn phí"
                      : formatVnd(shipping.amount)
                    : offline
                      ? previewShipping === 0
                        ? "Miễn phí"
                        : formatVnd(previewShipping)
                      : "Đang tải"
                }
              />
              <Row
                label="Tổng thanh toán"
                value={shipping || offline ? formatVnd(total) : "Đang tải"}
                strong
              />
              <Text style={styles.vat}>Đã bao gồm thuế VAT (8%)</Text>
            </View>

            <View style={styles.terms}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel="Đồng ý với điều khoản dịch vụ và chính sách"
                hitSlop={10}
                accessibilityState={{ checked: agreeTerms }}
                onPress={() => setAgreeTerms((current) => !current)}
                style={[styles.box, agreeTerms ? styles.boxOn : null]}
              >
                {agreeTerms ? <Text style={styles.boxMark}>✓</Text> : null}
              </Pressable>
              <Text style={styles.termsCopy}>
                Tôi đã đọc và đồng ý với{" "}
                <Text style={styles.policy} onPress={() => openPolicy("/policies/dieu-kien-giao-dich-chung")}>
                  Điều khoản dịch vụ
                </Text>
                ,{" "}
                <Text style={styles.policy} onPress={() => openPolicy("/policies/doi-tra-hoan-tien")}>
                  Chính sách đổi trả
                </Text>{" "}
                và cho phép PeakGear xử lý dữ liệu cá nhân để thực hiện đơn hàng theo{" "}
                <Text style={styles.policy} onPress={() => openPolicy("/policies/bao-ve-thong-tin-ca-nhan")}>
                  Nghị định 13/2023/NĐ-CP
                </Text>
                .
              </Text>
            </View>
            {errors.terms ? <Text style={styles.error}>{errors.terms}</Text> : null}
          </>
        ) : null}
      </ScrollView>
      {cart.ready && cart.lines.length ? (
        <PurchaseBar
          total={shipping || offline ? formatVnd(total) : "—"}
          label={submitting ? "Đang đặt hàng…" : "Đặt hàng"}
          disabled={submitting || offline || cart.busy || !shippingReady || !shipping}
          note={(!agreeTerms && errors.terms) || formError}
          onPress={() => void submit()}
        />
      ) : null}
    </View>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={strong ? styles.strong : styles.copy}>{label}</Text>
      <Text style={strong ? styles.strong : styles.copy}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  addressCard: {
    flexDirection: "row", alignItems: "center", gap: 10, padding: 12,
    borderRadius: 10, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.card,
  },
  addressBody: { flex: 1, gap: 3 },
  editLabel: { color: palette.accentPressed, fontSize: 14, fontWeight: "800" },
  editForm: { padding: 12, borderRadius: 10, gap: 10, backgroundColor: palette.card },
  orderLine: {
    flexDirection: "row", gap: 8, alignItems: "center",
    padding: 8, borderRadius: 10, backgroundColor: palette.card,
  },
  thumb: { width: 52, height: 52, borderRadius: 6, backgroundColor: palette.background },
  retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  screen: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  section: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
  },
  fieldWrap: {
    gap: 6,
  },
  label: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "700",
  },
  locked: {
    color: palette.muted,
    fontSize: 15,
  },
  copy: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 14,
    gap: 4,
  },
  cardOn: {
    borderColor: palette.text,
  },
  cardTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  price: {
    color: palette.accentPressed,
    fontSize: 15,
    fontWeight: "800",
  },
  line: {
    flex: 1,
    gap: 2,
  },
  save: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "700",
  },
  summary: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 14,
    gap: 8,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  strong: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  vat: {
    color: palette.success,
    fontSize: 13,
    fontWeight: "600",
  },
  terms: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  box: {
    width: 22,
    height: 22,
    marginTop: 2,
    borderRadius: 6,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.card,
  },
  boxOn: {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  },
  boxMark: {
    color: palette.white,
    fontSize: 14,
    fontWeight: "800",
  },
  termsCopy: {
    flex: 1,
    color: palette.text,
    fontSize: 14,
    lineHeight: 20,
  },
  policy: {
    color: palette.accent,
    fontWeight: "700",
  },
})

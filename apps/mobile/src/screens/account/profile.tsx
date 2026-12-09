import { router } from "expo-router"
import { useEffect, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { palette } from "@/constants/palette"
import { profileFieldErrors, type CustomerAddress } from "@/lib/auth-api"
import { useAuth } from "@/lib/auth-context"
import { getOffline, isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"

import { AuthButton, AuthField, AuthStackHeader, FormError } from "./form"

const PROVINCES = [
  "Thành phố Hồ Chí Minh",
  "Thành phố Hà Nội",
  "Thành phố Đà Nẵng",
  "Tỉnh Lâm Đồng",
  "Tỉnh Bình Dương",
  "Tỉnh Khánh Hòa",
]

const DEFAULT_PROVINCE = PROVINCES[0]

function provinceOptions(current: string) {
  if (!current || PROVINCES.includes(current)) return PROVINCES
  return [current, ...PROVINCES]
}

export function ProfileScreen() {
  const { session, updateProfile } = useAuth()
  const { offline } = useNetwork()
  const saved = session?.defaultAddress
  const [fullName, setFullName] = useState(session?.fullName || "")
  const [phone, setPhone] = useState(session?.phone || "")
  const [province, setProvince] = useState(saved?.province || DEFAULT_PROVINCE)
  const [district, setDistrict] = useState(saved?.district || "")
  const [ward, setWard] = useState(saved?.ward || "")
  const [address, setAddress] = useState(saved?.address || "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const options = provinceOptions(province)

  useEffect(() => {
    if (!session) router.replace("/account")
  }, [session])

  if (!session) return null

  async function submit() {
    if (offline || getOffline()) {
      setFormError("Cần có mạng để sửa hồ sơ.")
      return
    }
    const nextAddress: CustomerAddress = { province, district, ward, address }
    const nextErrors = profileFieldErrors({ fullName, phone, defaultAddress: nextAddress })
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length > 0) return
    setSubmitting(true)
    try {
      await updateProfile({ fullName, phone, defaultAddress: nextAddress })
      if (router.canGoBack()) router.back()
      else router.replace("/account")
    } catch (error) {
      if (isNetworkError(error)) markOffline()
      setFormError(error instanceof Error ? error.message : "Không thể cập nhật thông tin.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.screen}>
      <AuthStackHeader title="Hồ sơ" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <OfflineBanner />
        <FormError message={formError} />
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Email đăng nhập</Text>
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
        <Text style={styles.section}>Địa chỉ giao hàng mặc định</Text>
        <Text style={styles.label}>Tỉnh / Thành phố</Text>
        <View style={styles.provinces}>
          {options.map((item) => {
            const selected = item === province
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setProvince(item)}
                style={[styles.province, selected ? styles.provinceOn : null]}
              >
                <Text style={[styles.provinceText, selected ? styles.provinceTextOn : null]}>{item}</Text>
              </Pressable>
            )
          })}
        </View>
        <AuthField
          label="Quận / Huyện / TP"
          value={district}
          onChangeText={setDistrict}
          placeholder="Thành phố Thủ Đức"
        />
        <AuthField
          label="Phường / Xã"
          value={ward}
          onChangeText={setWard}
          placeholder="Phường Linh Trung"
        />
        <AuthField
          label="Số nhà, tên đường cụ thể"
          value={address}
          onChangeText={setAddress}
          placeholder="Khu phố 6, Đường Hàn Thuyên"
        />
        <AuthButton label={submitting ? "Đang lưu..." : "Lưu"} disabled={submitting || offline} onPress={() => void submit()} />
        <Text style={styles.note}>Mất mạng thì chỉ xem, không lưu.</Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.card,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  fieldWrap: {
    gap: 6,
  },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  locked: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.background,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: palette.muted,
    fontSize: 15,
  },
  section: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
  },
  provinces: {
    gap: 8,
  },
  province: {
    minHeight: 44,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  provinceOn: {
    borderColor: palette.accent,
    backgroundColor: palette.soft,
  },
  provinceText: {
    color: palette.text,
    fontSize: 15,
  },
  provinceTextOn: {
    color: palette.accent,
    fontWeight: "700",
  },
  note: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
})

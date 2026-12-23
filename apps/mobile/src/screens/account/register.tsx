import { router, useLocalSearchParams, type Href } from "expo-router"
import { useState } from "react"
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"

import { palette } from "@/constants/palette"
import { storefrontUrl } from "@/lib/env"
import { registerFieldErrors, type RegisterInput } from "@/lib/auth-api"
import { useAuth } from "@/lib/auth-context"
import { useNetwork } from "@/lib/network-context"

import { AuthButton, AuthField, AuthStackHeader, FormError } from "./form"

function safeReturnTo(value: string | string[] | undefined): string | null {
  const path = Array.isArray(value) ? value[0] : value
  if (!path || !path.startsWith("/") || path.startsWith("//") || path === "/account") return null
  return path
}

const empty: RegisterInput = {
  fullName: "",
  phone: "",
  email: "",
  password: "",
  confirmPassword: "",
  agreeTerms: false,
}

export function RegisterScreen() {
  const { register, loginGoogle } = useAuth()
  const { offline } = useNetwork()
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>()
  const returnTo = safeReturnTo(params.returnTo)
  const [form, setForm] = useState<RegisterInput>(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function patch(partial: Partial<RegisterInput>) {
    setForm((current) => ({ ...current, ...partial }))
  }

  function openPolicy(path: string) {
    void Linking.openURL(`${storefrontUrl}${path}`)
  }

  async function google() {
    setSubmitting(true)
    setFormError(null)
    try {
      await loginGoogle()
      if (returnTo) router.replace(returnTo as Href)
      else router.replace("/account")
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Đăng nhập Google không thành công.")
    } finally {
      setSubmitting(false)
    }
  }

  async function submit() {
    const nextErrors = registerFieldErrors(form)
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length > 0) return
    setSubmitting(true)
    try {
      await register(form)
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }))
      if (returnTo) router.replace(returnTo as Href)
      else if (router.canGoBack()) router.back()
      else router.replace("/account")
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Đăng ký không thành công. Vui lòng thử lại.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.screen}>
      <AuthStackHeader title="Đăng ký" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormError message={formError} />
        <AuthField
          label="Họ và tên"
          value={form.fullName}
          onChangeText={(fullName) => patch({ fullName })}
          placeholder="Nguyễn Văn A"
          error={errors.fullName}
          autoComplete="name"
        />
        <AuthField
          label="Số điện thoại"
          value={form.phone}
          onChangeText={(phone) => patch({ phone })}
          placeholder="0912 345 678"
          error={errors.phone}
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <AuthField
          label="Địa chỉ email"
          value={form.email}
          onChangeText={(email) => patch({ email })}
          placeholder="khachhang@peakgear.vn"
          error={errors.email}
          keyboardType="email-address"
          autoComplete="email"
        />
        <AuthField
          label="Mật khẩu"
          value={form.password}
          onChangeText={(password) => patch({ password })}
          placeholder="Ít nhất 8 ký tự, có chữ và số"
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
        />
        <AuthField
          label="Nhập lại mật khẩu"
          value={form.confirmPassword}
          onChangeText={(confirmPassword) => patch({ confirmPassword })}
          placeholder="Nhập lại mật khẩu"
          error={errors.confirmPassword}
          secureTextEntry
          autoComplete="new-password"
        />
        <View style={styles.terms}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: form.agreeTerms }}
            onPress={() => patch({ agreeTerms: !form.agreeTerms })}
            style={[styles.box, form.agreeTerms ? styles.boxOn : null]}
          >
            {form.agreeTerms ? <Text style={styles.boxMark}>✓</Text> : null}
          </Pressable>
          <Text style={styles.termsCopy}>
            Tôi đã đọc, hiểu rõ và đồng ý với{" "}
            <Text style={styles.policy} onPress={() => openPolicy("/policies/dieu-kien-giao-dich-chung")}>
              Điều kiện giao dịch chung
            </Text>
            {" "}và cho phép xử lý dữ liệu cá nhân theo{" "}
            <Text style={styles.policy} onPress={() => openPolicy("/policies/bao-ve-thong-tin-ca-nhan")}>
              Chính sách bảo vệ thông tin cá nhân (NĐ 13/2023/NĐ-CP)
            </Text>
            .
          </Text>
        </View>
        {errors.agreeTerms ? <Text style={styles.error}>{errors.agreeTerms}</Text> : null}
        <AuthButton
          label={submitting ? "Đang khởi tạo tài khoản…" : "Hoàn tất đăng ký"}
          disabled={submitting}
          onPress={() => void submit()}
        />
        <AuthButton label="Đăng nhập bằng Google" disabled={submitting || offline} onPress={() => void google()} />
        <Text style={styles.note}>Email lưu chữ thường. Tạo xong thì đăng nhập luôn.</Text>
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
    backgroundColor: palette.background,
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
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  note: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
})

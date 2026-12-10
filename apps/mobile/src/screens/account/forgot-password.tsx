import { useState } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"

import { palette } from "@/constants/palette"
import { useAuth } from "@/lib/auth-context"

import { AuthButton, AuthField, AuthStackHeader, FormError } from "./form"

export function ForgotPasswordScreen() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function submit() {
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email.trim())) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.")
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch {
      setError("Không tạo được link đặt lại mật khẩu. Vui lòng thử lại.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.screen}>
      <AuthStackHeader title="Quên mật khẩu" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.copy}>
          Nhập email đã đăng ký. Link đặt lại in trong log backend, app không gửi email.
        </Text>
        {sent ? (
          <Text style={styles.sent}>
            Nếu email có tài khoản, link đặt lại mật khẩu nằm trong log backend.
          </Text>
        ) : (
          <>
            <FormError message={error} />
            <AuthField
              label="Địa chỉ email"
              value={email}
              onChangeText={setEmail}
              placeholder="khachhang@peakgear.vn"
              keyboardType="email-address"
              autoComplete="email"
            />
            <AuthButton
              label={submitting ? "Đang gửi..." : "Gửi yêu cầu"}
              disabled={submitting}
              onPress={() => void submit()}
            />
          </>
        )}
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
  copy: {
    color: palette.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  sent: {
    color: palette.success,
    backgroundColor: palette.successSoft,
    borderRadius: 12,
    borderCurve: "continuous",
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
})

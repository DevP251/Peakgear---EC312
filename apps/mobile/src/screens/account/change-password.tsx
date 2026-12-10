import { router } from "expo-router"
import { useEffect, useState } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"

import { OfflineBanner } from "@/components/offline-banner"
import { palette } from "@/constants/palette"
import { passwordChangeFieldErrors } from "@/lib/auth-api"
import { useAuth } from "@/lib/auth-context"
import { getOffline, isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"

import { AuthButton, AuthField, AuthStackHeader, FormError } from "./form"

export function ChangePasswordScreen() {
  const { session, changePassword } = useAuth()
  const { offline } = useNetwork()
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!session) router.replace("/account")
  }, [session])

  if (!session) return null

  async function submit() {
    if (offline || getOffline()) {
      setFormError("Cần có mạng để đổi mật khẩu.")
      return
    }
    const nextErrors = passwordChangeFieldErrors(currentPassword, newPassword, confirmPassword)
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length > 0) return
    setSubmitting(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setDone("Đã đổi mật khẩu.")
      if (router.canGoBack()) router.back()
      else router.replace("/account")
    } catch (error) {
      if (isNetworkError(error)) markOffline()
      setFormError(error instanceof Error ? error.message : "Không đổi được mật khẩu.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View style={styles.screen}>
      <AuthStackHeader title="Đổi mật khẩu" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <OfflineBanner />
        <FormError message={formError} />
        {done ? <Text style={styles.done}>{done}</Text> : null}
        <AuthField
          label="Mật khẩu hiện tại"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Mật khẩu hiện tại"
          error={errors.currentPassword}
          secureTextEntry
          autoComplete="current-password"
        />
        <AuthField
          label="Mật khẩu mới"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Ít nhất 8 ký tự, có chữ và số"
          error={errors.newPassword}
          secureTextEntry
          autoComplete="new-password"
        />
        <AuthField
          label="Xác nhận mật khẩu mới"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Nhập lại mật khẩu mới"
          error={errors.confirmPassword}
          secureTextEntry
          autoComplete="new-password"
        />
        <AuthButton
          label={submitting ? "Đang cập nhật..." : "Cập nhật"}
          disabled={submitting || offline}
          onPress={() => void submit()}
        />
        <Text style={styles.note}>Mật khẩu mới phải khác mật khẩu đang dùng.</Text>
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
  note: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  done: {
    color: palette.success,
    backgroundColor: palette.successSoft,
    borderRadius: 12,
    borderCurve: "continuous",
    padding: 12,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
})

import { router, useLocalSearchParams, useNavigation, type Href } from "expo-router"
import { useEffect, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useTabClearance } from "@/components/peak-tab-bar"
import { OfflineBanner } from "@/components/offline-banner"
import { palette } from "@/constants/palette"
import { formatAddress, loginFieldErrors } from "@/lib/auth-api"
import { useAuth } from "@/lib/auth-context"
import { useNetwork } from "@/lib/network-context"

import { AuthButton, AuthField, BrandLockup, FormError } from "./form"

function safeReturnTo(value: string | string[] | undefined): string | null {
  const path = Array.isArray(value) ? value[0] : value
  if (!path || !path.startsWith("/") || path.startsWith("//") || path === "/account") return null
  return path
}

export function AccountScreen() {
  const { session } = useAuth()
  if (session) return <SignedIn />
  return <LoginForm />
}

function LoginForm() {
  const { login } = useAuth()
  const insets = useSafeAreaInsets()
  const bottom = useTabClearance()
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>()
  const returnTo = safeReturnTo(params.returnTo)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function submit() {
    const nextErrors = loginFieldErrors(email, password)
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length > 0) return
    setSubmitting(true)
    try {
      await login(email, password)
      setPassword("")
      if (returnTo) router.navigate(returnTo as Href)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Đăng nhập không thành công. Vui lòng thử lại.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.login, { paddingTop: insets.top + 28, paddingBottom: bottom }]}
      keyboardShouldPersistTaps="handled"
    >
      <BrandLockup />
      <OfflineBanner />
      <Text style={styles.title}>Đăng nhập</Text>
      <FormError message={formError} />
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="khachhang@peakgear.vn"
        error={errors.email}
        keyboardType="email-address"
        autoComplete="email"
      />
      <AuthField
        label="Mật khẩu"
        value={password}
        onChangeText={setPassword}
        placeholder="Mật khẩu"
        error={errors.password}
        secureTextEntry
        autoComplete="current-password"
      />
      <View style={styles.links}>
        <Pressable accessibilityRole="button" onPress={() => router.push("/forgot-password")}>
          <Text style={styles.link}>Quên mật khẩu?</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push(returnTo ? { pathname: "/register", params: { returnTo } } : "/register")
          }
        >
          <Text style={styles.link}>Đăng ký</Text>
        </Pressable>
      </View>
      <AuthButton label={submitting ? "Đang đăng nhập..." : "Đăng nhập"} disabled={submitting} onPress={() => void submit()} />
      <Text style={styles.note}>Xem hàng không cần đăng nhập. Thêm giỏ và đặt hàng thì cần.</Text>
    </ScrollView>
  )
}

function SignedIn() {
  const { session, logout } = useAuth()
  const { offline } = useNetwork()
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const bottom = useTabClearance()
  const [busy, setBusy] = useState(false)
  const name = session?.fullName || session?.email || ""
  const initial = (name.trim()[0] || "?").toUpperCase()
  const addressLine = formatAddress(session?.defaultAddress)

  useEffect(() => {
    const setParams = navigation.setParams as unknown as (params: { returnTo: string }) => void
    setParams({ returnTo: "" })
  }, [navigation])

  async function signOut() {
    setBusy(true)
    try {
      await logout()
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={[styles.screen, { paddingBottom: bottom }]}>
      <View style={[styles.me, { paddingTop: insets.top + 20 }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={styles.meCopy}>
          <Text style={styles.meName}>{name}</Text>
          {session?.email ? <Text style={styles.meEmail}>{session.email}</Text> : null}
        </View>
      </View>
      {offline ? (
        <View style={styles.banner}>
          <OfflineBanner />
        </View>
      ) : null}
      <View style={styles.list}>
        <Text style={styles.fact}>{session?.phone || "Chưa có số điện thoại"}</Text>
        <Text style={styles.fact}>{addressLine || "Chưa có địa chỉ giao"}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push("/profile")} style={styles.menu}>
          <Text style={styles.menuText}>Hồ sơ và địa chỉ</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push("/change-password")} style={styles.menu}>
          <Text style={styles.menuText}>Đổi mật khẩu</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void signOut()}
        style={[styles.logout, busy ? styles.logoutOff : null]}
      >
        <Text style={styles.logoutText}>{busy ? "Đang đăng xuất..." : "Đăng xuất"}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.card,
  },
  login: {
    paddingHorizontal: 20,
    gap: 14,
  },
  title: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  links: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  link: {
    color: palette.muted,
    fontSize: 14,
    fontWeight: "700",
  },
  note: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  me: {
    backgroundColor: palette.accent,
    paddingHorizontal: 20,
    paddingBottom: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: palette.accent,
    fontSize: 22,
    fontWeight: "800",
  },
  meCopy: {
    flex: 1,
    gap: 2,
  },
  meName: {
    color: palette.white,
    fontSize: 18,
    fontWeight: "800",
  },
  meEmail: {
    color: palette.white,
    fontSize: 14,
  },
  banner: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  list: {
    margin: 16,
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    overflow: "hidden",
  },
  fact: {
    color: palette.text,
    fontSize: 15,
    lineHeight: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
  },
  menu: {
    minHeight: 48,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
  },
  menuText: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "700",
  },
  chevron: {
    color: palette.muted,
    fontSize: 22,
    fontWeight: "500",
  },
  logout: {
    margin: 16,
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutOff: {
    opacity: 0.6,
  },
  logoutText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
})

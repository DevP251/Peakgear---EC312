import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { Linking, Pressable, StyleSheet, Text, View } from "react-native"
import QRCode from "react-native-qrcode-svg"

import { palette } from "@/constants/palette"
import { isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import { browserPaymentUrl, rememberPaymentUrl, requestMockPaymentLink } from "@/lib/order-api"

export function PaymentPanel({
  orderId,
  method,
  paid,
  savedUrl,
}: {
  orderId: string
  method: string
  paid: boolean
  savedUrl: string
}) {
  const { offline } = useNetwork()
  const [url, setUrl] = useState(savedUrl)
  const [linkPaid, setLinkPaid] = useState(false)
  const [error, setError] = useState("")
  const [openError, setOpenError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const online = method === "bank_transfer" || method === "ewallet"
  const settled = paid || linkPaid

  useFocusEffect(
    useCallback(() => {
      if (!online || paid) return undefined
      if (offline) {
        if (savedUrl) setUrl(savedUrl)
        return undefined
      }
      let active = true
      requestMockPaymentLink(orderId)
        .then((result) => {
          if (!active) return
          if (result.paid || !result.url) {
            setLinkPaid(true)
            setUrl("")
            setError("")
            return
          }
          setUrl(result.url)
          setError("")
          void rememberPaymentUrl(orderId, result.url)
        })
        .catch((error: unknown) => {
          if (!active) return
          if (isNetworkError(error)) {
            markOffline()
            if (savedUrl) {
              setUrl(savedUrl)
              setError("")
              return
            }
          }
          setError("Không tạo được mã thanh toán giả lập.")
        })
      return () => {
        active = false
      }
    }, [attempt, offline, online, orderId, paid, savedUrl])
  )

  if (method === "cod") {
    return (
      <View style={styles.card}>
        <Text style={styles.copy}>Đơn này thanh toán khi nhận hàng. Không có mã QR.</Text>
      </View>
    )
  }

  if (!online) return null

  async function openPage() {
    if (!url || offline) return
    setOpenError("")
    try {
      await Linking.openURL(browserPaymentUrl(url))
    } catch {
      setOpenError("Không mở được trang giả lập.")
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Thanh toán giả lập</Text>
      <Text style={styles.copy}>Đây là thanh toán giả lập của đồ án, không phải cổng ngân hàng.</Text>
      {settled ? <Text style={styles.paid}>Đơn này đã được thanh toán.</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
      {error && !offline && !settled ? (
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => {
          setError("")
          setAttempt((current) => current + 1)
        }}>
          <Text style={styles.buttonText}>Thử lại</Text>
        </Pressable>
      ) : null}
      {openError ? <Text style={styles.error}>{openError}</Text> : null}
      {!settled && url ? (
        <View style={styles.qr}>
          <QRCode value={url} size={220} backgroundColor={palette.white} color={palette.ink} />
        </View>
      ) : null}
      {!settled && !url && !error ? (
        <Text style={styles.copy}>
          {offline ? "Chưa có mã thanh toán đã lưu trên máy." : "Đang tạo mã thanh toán giả lập."}
        </Text>
      ) : null}
      {!settled && url && !offline ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void openPage()}
          style={({ pressed }) => [styles.button, pressed ? styles.buttonPressed : null]}
        >
          <Text style={styles.buttonText}>Mở trang giả lập</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    padding: 14,
    gap: 8,
  },
  title: {
    color: palette.text,
    fontSize: 16,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  paid: {
    color: palette.success,
    fontSize: 14,
    fontWeight: "700",
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  qr: {
    alignSelf: "center",
    marginTop: 4,
    padding: 8,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.white,
  },
  button: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  buttonPressed: {
    backgroundColor: palette.accentPressed,
  },
  buttonText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
})

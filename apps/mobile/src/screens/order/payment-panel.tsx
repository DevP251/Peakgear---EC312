import { Image } from "expo-image"
import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"

import { palette } from "@/constants/palette"
import { formatVnd } from "@/lib/money"
import { isNetworkError, markOffline } from "@/lib/network"
import { useNetwork } from "@/lib/network-context"
import { getOrderPayment, type OrderPayment } from "@/lib/order-api"

export function PaymentPanel({
  orderId,
  method,
  paid,
  onChanged,
}: {
  orderId: string
  method: string
  paid: boolean
  onChanged: () => void
}) {
  const { offline } = useNetwork()
  const [payment, setPayment] = useState<OrderPayment | null>(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [loadedQr, setLoadedQr] = useState("")
  const [failedQr, setFailedQr] = useState("")
  const [qrAttempt, setQrAttempt] = useState(0)

  useFocusEffect(
    useCallback(() => {
      if (method !== "bank_transfer" || paid || offline) return
      let active = true
      let busy = false
      let timer: ReturnType<typeof setInterval>
      async function load() {
        if (busy || !active) return
        busy = true
        try {
          const result = await getOrderPayment(orderId)
          if (!active) return
          setPayment(result)
          setError("")
          if (result.paid || result.expired) {
            clearInterval(timer)
            onChanged()
          }
        } catch (err) {
          if (!active) return
          if (isNetworkError(err)) markOffline()
          setError(err instanceof Error ? err.message : "Không tải được mã VietQR.")
        } finally {
          busy = false
        }
      }
      timer = setInterval(() => void load(), 5000)
      const clock = setInterval(() => setNow(Date.now()), 1000)
      void load()
      return () => {
        active = false
        clearInterval(timer)
        clearInterval(clock)
      }
    }, [attempt, method, offline, onChanged, orderId, paid])
  )

  if (method === "cod") {
    return <View style={styles.card}><Text style={styles.copy}>Đơn này thanh toán khi nhận hàng.</Text></View>
  }
  if (method !== "bank_transfer") return null

  const seconds = payment?.expires_at
    ? Math.max(0, Math.ceil((Date.parse(payment.expires_at) - now) / 1000))
    : null
  const settled = paid || payment?.paid
  const expired = payment?.expired || seconds === 0
  const showQr = !offline && !settled && !expired && payment?.qr_url
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Chuyển khoản ngân hàng / VietQR</Text>
      {settled ? <Text style={styles.paid}>Đơn này đã được thanh toán.</Text> : null}
      {!settled && expired ? <Text style={styles.error}>Đã hết hạn thanh toán.</Text> : null}
      {!settled && offline ? <Text style={styles.copy}>Cần có mạng để kiểm tra thanh toán.</Text> : null}
      {!settled && !expired && !offline && !payment && !error ? (
        <Text style={styles.copy}>Đang tải mã VietQR...</Text>
      ) : null}
      {error && !offline && !settled && !expired ? (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => setAttempt((value) => value + 1)}>
            <Text style={styles.buttonText}>Thử lại</Text>
          </Pressable>
        </>
      ) : null}
      {!settled && !expired && !offline && payment && !payment.qr_url && !error ? (
        <Text style={styles.error}>Cửa hàng chưa cấu hình mã VietQR.</Text>
      ) : null}
      {showQr && payment ? (
        <>
          <Text style={styles.copy}>Quét mã bằng ứng dụng ngân hàng. Hệ thống tự cập nhật khi nhận tiền.</Text>
          <View style={styles.qr}>
            <Image
              key={`${payment.qr_url}:${qrAttempt}`}
              source={{ uri: payment.qr_url! }}
              style={styles.qrImage}
              contentFit="contain"
              accessibilityLabel={loadedQr === payment.qr_url ? "Mã VietQR đã tải" : "Mã VietQR"}
              onLoad={() => {
                setLoadedQr(payment.qr_url || "")
                setFailedQr("")
              }}
              onError={() => {
                setLoadedQr("")
                setFailedQr(payment.qr_url || "")
              }}
            />
          </View>
          {failedQr === payment.qr_url ? (
            <Pressable accessibilityRole="button" onPress={() => {
              setFailedQr("")
              setQrAttempt((value) => value + 1)
            }}>
              <Text style={styles.error}>Không tải được mã VietQR. Thử lại.</Text>
            </Pressable>
          ) : null}
          <Text selectable style={styles.copy}>Số tiền: {formatVnd(payment.amount)}</Text>
          <Text selectable style={styles.copy}>Nội dung: {payment.code}</Text>
          {payment.bank_code ? <Text selectable style={styles.copy}>Ngân hàng: {payment.bank_code}</Text> : null}
          {payment.account_number ? <Text selectable style={styles.copy}>Số tài khoản: {payment.account_number}</Text> : null}
          {payment.account_name ? <Text selectable style={styles.copy}>Chủ tài khoản: {payment.account_name}</Text> : null}
          {seconds !== null ? <Text style={styles.title}>Còn {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</Text> : null}
        </>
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
  qrImage: { width: 240, height: 240 },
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

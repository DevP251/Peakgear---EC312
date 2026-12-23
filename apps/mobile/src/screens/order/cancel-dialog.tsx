import { BottomSheet, RNHostView } from "@expo/ui"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"

import type { RefundAccount } from "@/lib/order-api"
import { EMPTY_REFUND_ACCOUNT, RefundAccountFields, refundAccountInput } from "./refund-account-fields"
import { palette } from "@/constants/palette"

type CancelOrderDialogProps = {
  visible: boolean
  busy: boolean
  error: string | null
  onKeep: () => void
  requiresRefund?: boolean
  onConfirm: (refund?: RefundAccount) => void
}

export function CancelOrderDialog({ visible, busy, error, onKeep, onConfirm, requiresRefund = false }: CancelOrderDialogProps) {
  const [refund, setRefund] = useState(EMPTY_REFUND_ACCOUNT)
  const [validation, setValidation] = useState<string | null>(null)
  useEffect(() => {
    if (visible) {
      setRefund(EMPTY_REFUND_ACCOUNT)
      setValidation(null)
    }
  }, [visible])
  function confirm() {
    const account = requiresRefund ? refundAccountInput(refund) : undefined
    if (requiresRefund && !account) {
      setValidation("Cần nhập ngân hàng, số tài khoản và tên chủ tài khoản.")
      return
    }
    onConfirm(account || undefined)
  }
  return (
    <BottomSheet
      isPresented={visible}
      onDismiss={onKeep}
      shouldDismissOnBackPress={!busy}
      shouldDismissOnClickOutside={!busy}
      containerColor={palette.card}
      contentPadding={{ left: 16, right: 16, bottom: 20 }}
    >
      <RNHostView matchContents={{ vertical: true }}>
        <View style={styles.card}>
          <Text style={styles.title}>Hủy đơn này?</Text>
          <Text style={styles.copy}>
            Chỉ hủy được khi đơn còn Chờ xác nhận và chưa có vận đơn đang mở.
          </Text>
          {requiresRefund ? <RefundAccountFields value={refund} onChange={setRefund} disabled={busy} /> : null}
          {validation ? <Text style={styles.error}>{validation}</Text> : null}
          {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onKeep}
              style={styles.keep}
            >
              <Text style={styles.keepText}>Giữ đơn</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={confirm}
              style={styles.confirm}
            >
              <Text style={styles.confirmText}>{busy ? "Đang hủy..." : "Xác nhận hủy"}</Text>
            </Pressable>
          </View>
        </View>
      </RNHostView>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    paddingVertical: 8,
    gap: 12,
  },
  title: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 4,
  },
  keep: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.card,
    alignItems: "center",
    justifyContent: "center",
  },
  keepText: {
    color: palette.text,
    fontSize: 14,
    fontWeight: "800",
  },
  confirm: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: {
    color: palette.white,
    fontSize: 14,
    fontWeight: "800",
  },
})

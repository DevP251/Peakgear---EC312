import { StyleSheet, Text } from "react-native"

import { palette } from "@/constants/palette"
import type { OrderBadge, PaymentState } from "@/lib/order-api"

export function OrderStatusBadge({ label, state }: { label: string; state: OrderBadge | PaymentState | null }) {
  return (
    <Text style={[
      styles.badge,
      (state === "pending" || state === "unpaid" || state === "return_requested" || state === "pending_refund") && styles.waiting,
      (state === "paid" || state === "completed") && styles.success,
      (state === "returned" || state === "partially_returned" || state === "refunded") && styles.returned,
      state === "cancelled" && styles.cancelled,
    ]}>{label}</Text>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: palette.background,
    color: palette.text,
    fontSize: 12,
    fontWeight: "700",
  },
  waiting: { color: palette.accentPressed, backgroundColor: palette.soft },
  success: { color: palette.success, backgroundColor: palette.successSoft },
  cancelled: { color: palette.danger, backgroundColor: "#FEF2F2" },
  returned: { color: palette.text, backgroundColor: palette.soft },
})

import { StyleSheet, Text } from "react-native"

import { palette } from "@/constants/palette"
import { useNetwork } from "@/lib/network-context"

export function OfflineBanner() {
  const { offline } = useNetwork()
  if (!offline) return null
  return <Text accessibilityLiveRegion="polite" style={styles.note}>Mất mạng. Đang xem dữ liệu đã lưu trên máy.</Text>
}

const styles = StyleSheet.create({
  note: {
    color: palette.accentPressed,
    backgroundColor: palette.soft,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    lineHeight: 18,
  },
})

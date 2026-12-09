import { StyleSheet, Text } from "react-native"

import { palette } from "@/constants/palette"
import { useNetwork } from "@/lib/network-context"

export function OfflineBanner() {
  const { offline } = useNetwork()
  if (!offline) return null
  return <Text style={styles.note}>Đang xem dữ liệu đã lưu trên máy.</Text>
}

const styles = StyleSheet.create({
  note: {
    color: palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
})

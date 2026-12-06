import { StyleSheet, Text, View } from "react-native"

import { useTabClearance } from "@/components/peak-tab-bar"
import { palette } from "@/constants/palette"

export function AccountScreen() {
  const bottom = useTabClearance()
  return (
    <View style={[styles.screen, { paddingBottom: bottom }]}>
      <Text style={styles.title}>Tài khoản</Text>
      <Text style={styles.copy}>Màn này để trống. Đăng nhập và tài khoản sẽ do phần giao diện web đảm nhiệm.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: palette.background,
    padding: 20,
    gap: 8,
    justifyContent: "center",
  },
  title: {
    color: palette.text,
    fontSize: 28,
    fontWeight: "800",
  },
  copy: {
    color: palette.muted,
    fontSize: 15,
    lineHeight: 22,
  },
})

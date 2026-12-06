import { router } from "expo-router"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { palette } from "@/constants/palette"

export function StackHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>Quay lại</Text>
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: palette.card,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 4,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 32,
    justifyContent: "center",
  },
  backText: {
    color: palette.accent,
    fontSize: 15,
    fontWeight: "700",
  },
  title: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "800",
  },
})

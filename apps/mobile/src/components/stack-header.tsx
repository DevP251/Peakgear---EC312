import { router } from "expo-router"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { SymbolIcon } from "@/components/symbol-icon"
import { palette } from "@/constants/palette"

export function StackHeader({ title, overImage = false }: { title: string; overImage?: boolean }) {
  const insets = useSafeAreaInsets()

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }, overImage && styles.overImage]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.canGoBack() ? router.back() : router.navigate("/")} style={styles.back}>
        <SymbolIcon name="back" color={palette.text} />
      </Pressable>
      {overImage ? null : <Text style={styles.title} accessibilityRole="header">{title}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: palette.card,
    borderBottomWidth: 1,
    borderBottomColor: palette.line,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  overImage: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 1,
    backgroundColor: "transparent",
    borderBottomWidth: 0,
    paddingHorizontal: 12,
  },
  back: {
    backgroundColor: palette.card,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
    flex: 1,
  },
})

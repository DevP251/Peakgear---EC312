import { Pressable, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { SymbolIcon } from "@/components/symbol-icon"
import { palette } from "@/constants/palette"

export function PurchaseBar({
  label,
  total,
  note,
  disabled,
  onPress,
}: {
  label: string
  total?: string
  note?: string | null
  disabled?: boolean
  onPress: () => void
}) {
  const { bottom } = useSafeAreaInsets()

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, 8) }]}>
      {note ? <Text accessibilityLiveRegion="polite" style={styles.note}>{note}</Text> : null}
      <View style={styles.row}>
        {total ? (
          <View style={styles.total}>
            <Text style={styles.note}>Tổng thanh toán</Text>
            <Text style={styles.amount}>{total}</Text>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [styles.button, disabled && styles.disabled, pressed && styles.pressed]}
        >
          {total ? null : <SymbolIcon name="cart" size={18} color={disabled ? palette.muted : palette.white} />}
          <Text style={[styles.label, disabled && styles.disabledLabel]}>{label}</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: palette.card,
    borderTopWidth: 1,
    borderTopColor: palette.line,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  total: {
    flex: 1,
    gap: 2,
  },
  amount: {
    color: palette.accentPressed,
    fontSize: 17,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  note: {
    color: palette.muted,
    fontSize: 13,
  },
  button: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: palette.accentPressed,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    backgroundColor: palette.line,
  },
  label: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
    flexShrink: 1,
  },
  disabledLabel: {
    color: palette.muted,
  },
})

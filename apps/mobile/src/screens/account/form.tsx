import { router } from "expo-router"
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { palette } from "@/constants/palette"

export function AuthStackHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets()
  const words = title.split(" ")
  const last = words.pop() ?? title
  const lead = words.join(" ")

  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backMark}>‹</Text>
      </Pressable>
      <Text style={styles.headerTitle}>
        {lead ? `${lead} ` : null}
        <Text style={styles.headerStrong}>{last}</Text>
      </Text>
    </View>
  )
}

export function BrandLockup() {
  return (
    <View style={styles.brand}>
      <View style={styles.mark}>
        <Text style={styles.markText}>▲</Text>
      </View>
      <Text style={styles.word}>
        Peak<Text style={styles.gear}>gear</Text>
      </Text>
    </View>
  )
}

export function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry,
  keyboardType,
  autoComplete,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
  placeholder: string
  error?: string
  secureTextEntry?: boolean
  keyboardType?: "email-address" | "phone-pad" | "default"
  autoComplete?: "email" | "password" | "name" | "tel" | "new-password" | "current-password"
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.muted}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType ?? "default"}
        autoCapitalize={keyboardType === "default" && !secureTextEntry ? "sentences" : "none"}
        autoCorrect={keyboardType === "default" && !secureTextEntry}
        autoComplete={autoComplete}
        textContentType={secureTextEntry ? "password" : undefined}
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return <Text style={styles.banner}>{message}</Text>
}

export function AuthButton({
  label,
  disabled,
  onPress,
}: {
  label: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled ? styles.buttonOff : null]}
    >
      <Text style={[styles.buttonText, disabled ? styles.buttonTextOff : null]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: palette.card,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 4,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 36,
    minWidth: 36,
    justifyContent: "center",
  },
  backMark: {
    color: palette.text,
    fontSize: 32,
    lineHeight: 34,
    fontWeight: "500",
  },
  headerTitle: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "700",
  },
  headerStrong: {
    fontWeight: "800",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderCurve: "continuous",
    backgroundColor: palette.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: {
    color: palette.white,
    fontSize: 14,
    fontWeight: "700",
  },
  word: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "800",
  },
  gear: {
    color: palette.accent,
  },
  fieldWrap: {
    gap: 6,
  },
  label: {
    color: palette.text,
    fontSize: 13,
    fontWeight: "700",
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: "#F5F5F5",
    paddingHorizontal: 14,
    color: palette.text,
    fontSize: 15,
  },
  inputError: {
    borderWidth: 1,
    borderColor: palette.danger,
  },
  error: {
    color: palette.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  banner: {
    color: palette.danger,
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
    borderCurve: "continuous",
    padding: 12,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
  button: {
    minHeight: 48,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonOff: {
    backgroundColor: palette.line,
  },
  buttonText: {
    color: palette.white,
    fontSize: 15,
    fontWeight: "800",
  },
  buttonTextOff: {
    color: palette.muted,
  },
})

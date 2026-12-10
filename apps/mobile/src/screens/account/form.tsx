import { Pressable, StyleSheet, Text, TextInput, View } from "react-native"

import { StackHeader } from "@/components/stack-header"
import { palette } from "@/constants/palette"

export { StackHeader as AuthStackHeader }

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
        accessibilityLabel={label}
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
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
    </View>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return <Text accessibilityLiveRegion="polite" style={styles.banner}>{message}</Text>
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
    backgroundColor: palette.background,
    borderWidth: 1,
    borderColor: palette.line,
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
    backgroundColor: palette.accentPressed,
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

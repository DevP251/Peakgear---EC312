import { Text, TextInput, View, StyleSheet } from "react-native"

import { palette } from "@/constants/palette"
import type { RefundAccount } from "@/lib/order-api"

export const EMPTY_REFUND_ACCOUNT: RefundAccount = {
  refund_bank_name: "",
  refund_account_number: "",
  refund_account_name: "",
}

const fields = [
  { key: "refund_bank_name", label: "Ngân hàng", max: 80 },
  { key: "refund_account_number", label: "Số tài khoản", max: 40 },
  { key: "refund_account_name", label: "Tên chủ tài khoản", max: 80 },
] as const

export function refundAccountInput(value: RefundAccount): RefundAccount | null {
  const account = {
    refund_bank_name: value.refund_bank_name.trim(),
    refund_account_number: value.refund_account_number.trim(),
    refund_account_name: value.refund_account_name.trim(),
  }
  return fields.every(({ key, max }) => account[key].length > 0 && account[key].length <= max)
    ? account
    : null
}

export function RefundAccountFields({ value, onChange, disabled }: {
  value: RefundAccount
  onChange: (value: RefundAccount) => void
  disabled?: boolean
}) {
  return (
    <View style={styles.fields}>
      <Text style={styles.label}>Tài khoản nhận hoàn tiền</Text>
      {fields.map(({ key, label, max }) => (
        <View key={key} style={styles.fields}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            accessibilityLabel={label}
            value={value[key]}
            onChangeText={(text) => onChange({ ...value, [key]: text })}
            maxLength={max}
            editable={!disabled}
            autoCorrect={false}
            style={styles.input}
            placeholder={label}
            placeholderTextColor={palette.muted}
          />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  fields: { gap: 6 },
  label: { color: palette.text, fontSize: 13, fontWeight: "700" },
  input: {
    borderWidth: 1, borderColor: palette.line, borderRadius: 10,
    color: palette.text, minHeight: 44, paddingHorizontal: 12,
  },
})

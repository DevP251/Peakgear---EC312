import { Host, Picker } from "@expo/ui"
import { StyleSheet, Text, View } from "react-native"

import { palette } from "@/constants/palette"

const PROVINCES = [
  "Thành phố Hồ Chí Minh",
  "Thành phố Hà Nội",
  "Thành phố Đà Nẵng",
  "Tỉnh Lâm Đồng",
  "Tỉnh Bình Dương",
  "Tỉnh Khánh Hòa",
]

export const defaultProvince = PROVINCES[0]

export function ProvinceField({ value, onChange, disabled }: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const options = PROVINCES.includes(value) ? PROVINCES : [value, ...PROVINCES]

  return (
    <View style={styles.field}>
      <Text style={styles.label}>Tỉnh / Thành phố</Text>
      <View style={styles.input}>
        <Host matchContents={{ vertical: true }}>
          <Picker selectedValue={value} onValueChange={onChange} enabled={!disabled} accessibilityLabel="Tỉnh / Thành phố">
            {options.map((option) => <Picker.Item key={option} value={option} label={option} />)}
          </Picker>
        </Host>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: palette.text, fontSize: 13, fontWeight: "700" },
  input: {
    minHeight: 48, justifyContent: "center", borderRadius: 10,
    borderWidth: 1, borderColor: palette.line, backgroundColor: palette.background,
  },
})

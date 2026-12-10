import { SymbolView } from "expo-symbols"
import type { StyleProp, ViewStyle } from "react-native"

const NAMES = {
  home: { ios: "house.fill", android: "home", web: "home" },
  catalog: { ios: "square.grid.2x2", android: "grid_view", web: "grid_view" },
  bolt: { ios: "bolt.fill", android: "bolt", web: "bolt" },
  orders: { ios: "list.bullet.rectangle.fill", android: "receipt_long", web: "receipt_long" },
  person: { ios: "person.fill", android: "person", web: "person" },
  cart: { ios: "cart.fill", android: "shopping_cart", web: "shopping_cart" },
  back: { ios: "chevron.left", android: "chevron_left", web: "chevron_left" },
  filter: { ios: "line.3.horizontal.decrease", android: "filter_alt", web: "filter_alt" },
  plus: { ios: "plus", android: "add", web: "add" },
  pin: { ios: "location.fill", android: "location_on", web: "location_on" },
  check: { ios: "checkmark", android: "check", web: "check" },
} as const

export function SymbolIcon({
  name,
  color,
  size = 22,
  style,
}: {
  name: keyof typeof NAMES
  color: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
  return <SymbolView name={NAMES[name]} tintColor={color} size={size} style={style} />
}

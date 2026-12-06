import { SymbolView } from "expo-symbols"
import type { StyleProp, ViewStyle } from "react-native"

type IconName = "home" | "bag" | "bolt" | "orders" | "person" | "bell" | "cart"

const NAMES = {
  home: { ios: "house.fill", android: "home", web: "home" },
  bag: { ios: "bag.fill", android: "shopping_bag", web: "shopping_bag" },
  bolt: { ios: "bolt.fill", android: "bolt", web: "bolt" },
  orders: { ios: "list.bullet.rectangle.fill", android: "receipt_long", web: "receipt_long" },
  person: { ios: "person.fill", android: "person", web: "person" },
  bell: { ios: "bell.fill", android: "notifications", web: "notifications" },
  cart: { ios: "cart.fill", android: "shopping_cart", web: "shopping_cart" },
} as const

export function SymbolIcon({
  name,
  color,
  size = 22,
  style,
}: {
  name: IconName
  color: string
  size?: number
  style?: StyleProp<ViewStyle>
}) {
  return <SymbolView name={NAMES[name]} tintColor={color} size={size} style={style} />
}

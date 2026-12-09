import { useLocalSearchParams } from "expo-router"

import { OrderScreen } from "@/screens/order"

export default function OrderRoute() {
  const params = useLocalSearchParams<{ id?: string | string[]; placed?: string | string[] }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id || ""
  const placed = (Array.isArray(params.placed) ? params.placed[0] : params.placed) === "1"
  return <OrderScreen id={id} placed={placed} />
}

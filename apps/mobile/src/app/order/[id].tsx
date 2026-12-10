import { useLocalSearchParams } from "expo-router"

import { OrderScreen } from "@/screens/order"

export default function OrderRoute() {
  const params = useLocalSearchParams<{ id?: string | string[]; placed?: string | string[]; payment?: string | string[] }>()
  const id = Array.isArray(params.id) ? params.id[0] : params.id || ""
  const placed = (Array.isArray(params.placed) ? params.placed[0] : params.placed) === "1"
  const payment = (Array.isArray(params.payment) ? params.payment[0] : params.payment) === "1"
  return <OrderScreen key={id} id={id} placed={placed} focusPayment={payment} />
}

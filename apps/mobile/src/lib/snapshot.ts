import { readJson, writeJson } from "@/lib/db"

export function profileKey(customerId: string) {
  return `profile:${customerId}`
}

export function cartLinesKey(customerId: string) {
  return `cart_lines:${customerId}`
}

export function ordersKey(customerId: string) {
  return `orders:${customerId}`
}

export function readProfile<T>(customerId: string) {
  return readJson<T>(profileKey(customerId))
}

export function saveProfile(customerId: string, session: unknown) {
  return writeJson(profileKey(customerId), session)
}

export function readCartLines<T>(customerId: string) {
  return readJson<T[]>(cartLinesKey(customerId))
}

export function saveCartLines(customerId: string, lines: unknown) {
  return writeJson(cartLinesKey(customerId), lines)
}

export function readOrders<T>(customerId: string) {
  return readJson<T[]>(ordersKey(customerId))
}

export function saveOrders(customerId: string, orders: unknown) {
  return writeJson(ordersKey(customerId), orders)
}

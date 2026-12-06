import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"

import { addFinderLines, addLine, loadCart, removeLines, updateLine } from "@/lib/cart-api"
import type { CartLine } from "@/lib/types"

type CartResult = { ok: boolean; message: string }

type CartState = {
  lines: CartLine[]
  count: number
  ready: boolean
  busy: boolean
  error: string | null
  refresh: () => Promise<void>
  addVariant: (variantId: string, quantity?: number) => Promise<CartResult>
  addFinder: (items: { variant_id: string; quantity: number }[]) => Promise<CartResult>
  setQuantity: (lineId: string, quantity: number) => Promise<void>
  removeLine: (lineId: string) => Promise<void>
  removeFinder: (bundleId: string) => Promise<void>
}

const CartContext = createContext<CartState | null>(null)

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const next = await loadCart()
      setLines(next)
      setError(null)
    } catch (err) {
      setError(messageOf(err, "Không tải được giỏ hàng"))
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const run = useCallback(async (work: () => Promise<CartLine[]>, fallback: string): Promise<CartResult> => {
    setBusy(true)
    try {
      const next = await work()
      setLines(next)
      setError(null)
      return { ok: true, message: "Đã thêm vào giỏ" }
    } catch (err) {
      const message = messageOf(err, fallback)
      setError(message)
      return { ok: false, message }
    } finally {
      setBusy(false)
    }
  }, [])

  const addVariant = useCallback(
    (variantId: string, quantity = 1) => run(() => addLine(variantId, quantity), "Không thêm được vào giỏ"),
    [run]
  )

  const addFinder = useCallback(
    (items: { variant_id: string; quantity: number }[]) =>
      run(() => addFinderLines(items), "Không thêm được bộ trang bị vào giỏ"),
    [run]
  )

  const setQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      setBusy(true)
      try {
        const next = quantity < 1 ? await removeLines([lineId]) : await updateLine(lineId, quantity)
        setLines(next)
        setError(null)
      } catch (err) {
        setError(messageOf(err, "Không cập nhật được số lượng"))
      } finally {
        setBusy(false)
      }
    },
    []
  )

  const removeLine = useCallback(async (lineId: string) => {
    setBusy(true)
    try {
      setLines(await removeLines([lineId]))
      setError(null)
    } catch (err) {
      setError(messageOf(err, "Không xóa được sản phẩm"))
    } finally {
      setBusy(false)
    }
  }, [])

  const removeFinder = useCallback(
    async (bundleId: string) => {
      const ids = lines.flatMap((line) =>
        line.bundleSource === "finder" && line.bundleId === bundleId ? [line.id] : []
      )
      if (ids.length === 0) return
      setBusy(true)
      try {
        setLines(await removeLines(ids))
        setError(null)
      } catch (err) {
        setError(messageOf(err, "Không xóa được bộ trang bị"))
      } finally {
        setBusy(false)
      }
    },
    [lines]
  )

  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const value = useMemo(
    () => ({ lines, count, ready, busy, error, refresh, addVariant, addFinder, setQuantity, removeLine, removeFinder }),
    [lines, count, ready, busy, error, refresh, addVariant, addFinder, setQuantity, removeLine, removeFinder]
  )

  return <CartContext value={value}>{children}</CartContext>
}

export function useCart() {
  const value = use(CartContext)
  if (!value) throw new Error("useCart phải nằm trong CartProvider")
  return value
}

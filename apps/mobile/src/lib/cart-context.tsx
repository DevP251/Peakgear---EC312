import { router, usePathname } from "expo-router"
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"

import { useAuth } from "@/lib/auth-context"
import {
  addFinderLines,
  addLine,
  cartGeneration,
  forgetCart,
  loadCustomerCart,
  removeLines,
  updateLine,
} from "@/lib/cart-api"
import { getOffline, isNetworkError, markOffline, markOnline } from "@/lib/network"
import { readCartLines, saveCartLines } from "@/lib/snapshot"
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
  clear: () => void
}

const CartContext = createContext<CartState | null>(null)

const OFFLINE_CART = "Cần có mạng để sửa giỏ."

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function loginReturn(pathname: string) {
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname === "/account") return null
  return pathname
}

function openLogin(pathname: string) {
  const returnTo = loginReturn(pathname)
  router.navigate({
    pathname: "/account",
    params: returnTo ? { returnTo } : {},
  })
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const customerId = session?.id ?? null
  const pathname = usePathname()
  const [lines, setLines] = useState<CartLine[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const applyCart = useCallback(async (generation: number) => {
    if (!customerId) {
      setLines([])
      setError(null)
      setReady(true)
      return
    }
    try {
      const next = await loadCustomerCart(customerId)
      if (cartGeneration() !== generation) return
      markOnline()
      try {
        await saveCartLines(customerId, next)
      } catch {
        // Giỏ trên màn hình vẫn là bản server vừa tải.
      }
      if (cartGeneration() !== generation) return
      setLines(next)
      setError(null)
    } catch (err) {
      if (cartGeneration() !== generation) return
      if (!isNetworkError(err)) {
        setLines([])
        setError(messageOf(err, "Không tải được giỏ hàng"))
        return
      }
      markOffline()
      const cached = await readCartLines<CartLine>(customerId)
      if (cartGeneration() !== generation) return
      setLines(cached ?? [])
      setError(null)
    } finally {
      if (cartGeneration() === generation) setReady(true)
    }
  }, [customerId])

  const refresh = useCallback(async () => {
    await applyCart(cartGeneration())
  }, [applyCart])

  useEffect(() => {
    let active = true
    setLines([])
    setReady(false)
    void (async () => {
      await forgetCart()
      if (!active) return
      await applyCart(cartGeneration())
    })()
    return () => {
      active = false
    }
  }, [customerId, applyCart])

  const run = useCallback(async (work: () => Promise<CartLine[]>, fallback: string): Promise<CartResult> => {
    if (getOffline()) return { ok: false, message: OFFLINE_CART }
    const generation = cartGeneration()
    setBusy(true)
    try {
      const next = await work()
      if (cartGeneration() !== generation) {
        return { ok: false, message: "Giỏ hàng đã đổi theo tài khoản." }
      }
      if (customerId) {
        markOnline()
        try {
          await saveCartLines(customerId, next)
        } catch {
          // Giỏ trên màn hình vẫn là bản server vừa tải.
        }
      }
      if (cartGeneration() !== generation) {
        return { ok: false, message: "Giỏ hàng đã đổi theo tài khoản." }
      }
      setLines(next)
      setError(null)
      return { ok: true, message: "Đã thêm vào giỏ" }
    } catch (err) {
      if (cartGeneration() !== generation) {
        return { ok: false, message: "Giỏ hàng đã đổi theo tài khoản." }
      }
      if (isNetworkError(err)) markOffline()
      const message = isNetworkError(err) ? OFFLINE_CART : messageOf(err, fallback)
      setError(message)
      return { ok: false, message }
    } finally {
      setBusy(false)
    }
  }, [customerId])

  const addVariant = useCallback(
    (variantId: string, quantity = 1) => {
      if (!customerId) {
        openLogin(pathname)
        return Promise.resolve({ ok: false, message: "Đăng nhập để thêm vào giỏ" })
      }
      return run(() => addLine(variantId, quantity), "Không thêm được vào giỏ")
    },
    [customerId, pathname, run]
  )

  const addFinder = useCallback(
    (items: { variant_id: string; quantity: number }[]) => {
      if (!customerId) {
        openLogin(pathname)
        return Promise.resolve({ ok: false, message: "Đăng nhập để thêm vào giỏ" })
      }
      return run(() => addFinderLines(items), "Không thêm được bộ trang bị vào giỏ")
    },
    [customerId, pathname, run]
  )

  const setQuantity = useCallback(async (lineId: string, quantity: number) => {
    if (getOffline()) {
      setError(OFFLINE_CART)
      return
    }
    const generation = cartGeneration()
    setBusy(true)
    try {
      const next = quantity < 1 ? await removeLines([lineId]) : await updateLine(lineId, quantity)
      if (cartGeneration() !== generation) return
      if (customerId) {
        markOnline()
        try {
          await saveCartLines(customerId, next)
        } catch {
          // Giỏ trên màn hình vẫn là bản server vừa tải.
        }
      }
      if (cartGeneration() !== generation) return
      setLines(next)
      setError(null)
    } catch (err) {
      if (cartGeneration() !== generation) return
      if (isNetworkError(err)) markOffline()
      setError(isNetworkError(err) ? OFFLINE_CART : messageOf(err, "Không cập nhật được số lượng"))
    } finally {
      setBusy(false)
    }
  }, [customerId])

  const removeLine = useCallback(async (lineId: string) => {
    if (getOffline()) {
      setError(OFFLINE_CART)
      return
    }
    const generation = cartGeneration()
    setBusy(true)
    try {
      const next = await removeLines([lineId])
      if (cartGeneration() !== generation) return
      if (customerId) {
        markOnline()
        try {
          await saveCartLines(customerId, next)
        } catch {
          // Giỏ trên màn hình vẫn là bản server vừa tải.
        }
      }
      if (cartGeneration() !== generation) return
      setLines(next)
      setError(null)
    } catch (err) {
      if (cartGeneration() !== generation) return
      if (isNetworkError(err)) markOffline()
      setError(isNetworkError(err) ? OFFLINE_CART : messageOf(err, "Không xóa được sản phẩm"))
    } finally {
      setBusy(false)
    }
  }, [customerId])

  const removeFinder = useCallback(
    async (bundleId: string) => {
      if (getOffline()) {
        setError(OFFLINE_CART)
        return
      }
      const ids = lines.flatMap((line) =>
        line.bundleSource === "finder" && line.bundleId === bundleId ? [line.id] : []
      )
      if (ids.length === 0) return
      const generation = cartGeneration()
      setBusy(true)
      try {
        const next = await removeLines(ids)
        if (cartGeneration() !== generation) return
        if (customerId) {
          markOnline()
          try {
            await saveCartLines(customerId, next)
          } catch {
            // Giỏ trên màn hình vẫn là bản server vừa tải.
          }
        }
        if (cartGeneration() !== generation) return
        setLines(next)
        setError(null)
      } catch (err) {
        if (cartGeneration() !== generation) return
        if (isNetworkError(err)) markOffline()
        setError(isNetworkError(err) ? OFFLINE_CART : messageOf(err, "Không xóa được bộ trang bị"))
      } finally {
        setBusy(false)
      }
    },
    [customerId, lines]
  )

  const clear = useCallback(() => {
    setLines([])
    setError(null)
    setReady(true)
    if (customerId) {
      void saveCartLines(customerId, []).catch(() => undefined)
    }
  }, [customerId])

  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const value = useMemo(
    () => ({
      lines,
      count,
      ready,
      busy,
      error,
      refresh,
      addVariant,
      addFinder,
      setQuantity,
      removeLine,
      removeFinder,
      clear,
    }),
    [lines, count, ready, busy, error, refresh, addVariant, addFinder, setQuantity, removeLine, removeFinder, clear]
  )

  return <CartContext value={value}>{children}</CartContext>
}

export function useCart() {
  const value = use(CartContext)
  if (!value) throw new Error("useCart phải nằm trong CartProvider")
  return value
}

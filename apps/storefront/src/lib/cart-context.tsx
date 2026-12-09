'use client'

// ─────────────────────────────────────────────────────────────────────────────
// Cart Context & Slide-over Drawer State
// Decoupled calculations powered by storeApi.calculateCartTotals
// ─────────────────────────────────────────────────────────────────────────────

import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback, ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { Cart, CartItem, Product, Bundle } from '@/types/storefront'
import { storeApi } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import {
  addMedusaFinderBundle,
  addMedusaLineItem,
  clearMedusaCartLines,
  forgetMedusaCart,
  loadCustomerCart,
  loadMedusaCartItems,
  removeMedusaLineItem,
  removeMedusaLineItems,
  resolveFinderVariantId,
  resolveVariantId,
  updateMedusaLineItem,
} from '@/lib/medusa-cart'

interface Toast {
  id: string
  text: string
}

interface CartContextType {
  cart: Cart
  items: CartItem[]
  addItem: (
    product: Product,
    quantity?: number,
    variantColor?: string,
    variantSize?: string,
    bundleId?: string,
    bundleTitle?: string,
    variantPrice?: number,
    variantSku?: string
  ) => Promise<boolean>
  addBundle: (bundle: Bundle, quantity?: number) => Promise<void>
  addFinderBundle: (products: Product[]) => Promise<boolean>
  updateQuantity: (itemId: string, quantity: number) => void
  removeItem: (itemId: string) => void
  removeFinderBundle: (bundleId: string) => Promise<void>
  removingBundleId: string | null
  isCartReady: boolean
  clearCart: () => Promise<void>
  isDrawerOpen: boolean
  openDrawer: () => void
  closeDrawer: () => void
  toasts: Toast[]
  removeToast: (id: string) => void
}

const STORAGE_KEY = 'peakgear-next-cart-v2'

const CartContext = createContext<CartContextType | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { session, isLoading: authLoading } = useAuth()
  const customerId = session?.id
  const [medusaItems, setMedusaItems] = useState<CartItem[]>([])
  const [extraItems, setExtraItems] = useState<CartItem[]>([])
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [removingBundleId, setRemovingBundleId] = useState<string | null>(null)
  const removingBundleRef = useRef<string | null>(null)
  const items = useMemo(() => [...medusaItems, ...extraItems], [medusaItems, extraItems])

  useEffect(() => {
    if (authLoading) return
    let active = true
    forgetMedusaCart()
    setMedusaItems([])
    setExtraItems([])
    if (!customerId) {
      setIsLoaded(true)
      return () => {
        active = false
      }
    }
    setIsLoaded(false)
    loadCustomerCart(customerId)
      .then((lines) => {
        if (active) setMedusaItems(lines)
      })
      .catch(() => {
        if (active) setMedusaItems([])
      })
      .finally(() => {
        if (active) setIsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [authLoading, customerId])

  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(extraItems))
      } catch {
        // ignore storage write errors
      }
    }
  }, [extraItems, isLoaded])

  const addToast = useCallback((text: string) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((prev) => [...prev, { id, text }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3500)
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const openDrawer = useCallback(() => setIsDrawerOpen(true), [])
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), [])

  const ensureCustomer = useCallback(() => {
    if (authLoading) {
      addToast('Đang kiểm tra tài khoản...')
      return false
    }
    if (session) return true
    const returnTo = pathname?.startsWith('/') ? pathname : '/'
    router.push(`/account/login?returnTo=${encodeURIComponent(returnTo)}`)
    return false
  }, [addToast, authLoading, pathname, router, session])

  const addItem = useCallback(
    async (
      product: Product,
      quantity = 1,
      variantColor?: string,
      variantSize?: string,
      bundleId?: string,
      bundleTitle?: string,
      variantPrice?: number,
      variantSku?: string
    ) => {
      if (!ensureCustomer()) return false
      if (!bundleId) {
        const variantId = resolveVariantId(product, variantColor, variantSize, variantSku)
        if (!variantId) {
          addToast('Không xác định được phân loại để thêm vào giỏ')
          return false
        }
        try {
          const lines = await addMedusaLineItem(variantId, quantity)
          setMedusaItems(lines)
          addToast(`Đã thêm "${product.title || product.name}" vào giỏ hàng`)
          openDrawer()
          return true
        } catch {
          addToast('Không thêm được vào giỏ. Hãy kiểm tra máy chủ và số lượng tồn.')
          return false
        }
      }

      setExtraItems((prev) => {
        const itemKey = `${product.id}_${variantColor || ''}_${variantSize || ''}_${bundleId}`
        const existing = prev.find((it) => it.id === itemKey)
        if (existing) {
          return prev.map((it) =>
            it.id === itemKey ? { ...it, quantity: it.quantity + quantity } : it
          )
        }
        const effectivePrice = variantPrice !== undefined ? variantPrice : product.price
        return [
          ...prev,
          {
            id: itemKey,
            productId: product.id,
            sku: variantSku || product.sku,
            name: product.name || product.title || 'Sản phẩm',
            title: product.title || product.name || 'Sản phẩm',
            image: product.thumbnail || product.images[0] || '/images/placeholder.svg',
            thumbnail: product.thumbnail || product.images[0] || '/images/placeholder.svg',
            price: effectivePrice,
            unitPrice: effectivePrice,
            quantity,
            variantColor,
            variantSize,
            weightGrams: product.weightGrams,
            weightFormatted: product.weightFormatted,
            bundleId,
            bundleTitle,
            product,
          },
        ]
      })
      addToast(`Đã thêm "${product.title || product.name}" vào giỏ hàng`)
      openDrawer()
      return true
    },
    [addToast, ensureCustomer, openDrawer]
  )

  const addBundle = useCallback(
    async (bundle: Bundle, quantity = 1) => {
      if (!ensureCustomer()) return
      if (!bundle.variantId) {
        addToast('Không xác định được gói để thêm vào giỏ')
        return
      }
      try {
        const lines = await addMedusaLineItem(bundle.variantId, quantity)
        setMedusaItems(lines)
        addToast(`Đã thêm gói "${bundle.title}" vào giỏ hàng`)
        openDrawer()
      } catch {
        addToast('Không thêm được gói vào giỏ. Hãy kiểm tra máy chủ và số lượng tồn.')
      }
    },
    [addToast, ensureCustomer, openDrawer]
  )

  const addFinderBundle = useCallback(
    async (products: Product[]) => {
      if (!ensureCustomer()) return false
      if (products.length < 3) return false
      const items = products.map((product) => ({
        variant_id: resolveFinderVariantId(product),
        quantity: 1,
      }))
      if (items.some((item) => !item.variant_id)) {
        addToast('Không tìm thấy phân loại còn hàng đúng giá đang hiển thị')
        return false
      }
      try {
        const lines = await addMedusaFinderBundle(
          items.map((item) => ({ variant_id: item.variant_id as string, quantity: item.quantity }))
        )
        setMedusaItems(lines)
        addToast('Đã thêm bộ trang bị Gear-Finder vào giỏ hàng')
        openDrawer()
        return true
      } catch (error) {
        const message = error instanceof Error ? error.message : ''
        addToast(message || 'Không thêm được bộ trang bị vào giỏ')
        return false
      }
    },
    [addToast, ensureCustomer, openDrawer]
  )

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    const medusaLine = medusaItems.find((it) => it.medusaLineId === itemId)
    if (medusaLine) {
      const request = quantity <= 0 ? removeMedusaLineItem(itemId) : updateMedusaLineItem(itemId, quantity)
      request
        .then((lines) => setMedusaItems(lines))
        .catch(() => addToast('Không cập nhật được số lượng trong giỏ'))
      return
    }
    if (quantity <= 0) {
      setExtraItems((prev) => prev.filter((it) => it.id !== itemId))
    } else {
      setExtraItems((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, quantity } : it))
      )
    }
  }, [addToast, medusaItems])

  const removeItem = useCallback((itemId: string) => {
    if (removingBundleRef.current) return
    if (medusaItems.some((it) => it.medusaLineId === itemId)) {
      removeMedusaLineItem(itemId)
        .then((lines) => setMedusaItems(lines))
        .catch(() => addToast('Không xóa được sản phẩm khỏi giỏ'))
      return
    }
    setExtraItems((prev) => prev.filter((it) => it.id !== itemId))
  }, [addToast, medusaItems])

  const removeFinderBundle = useCallback((bundleId: string) => {
    if (removingBundleRef.current) return Promise.resolve()
    const lineIds = medusaItems.flatMap((item) =>
      item.bundleSource === 'finder' && item.bundleId === bundleId && item.medusaLineId
        ? [item.medusaLineId]
        : []
    )
    if (lineIds.length === 0) return Promise.resolve()
    removingBundleRef.current = bundleId
    setRemovingBundleId(bundleId)
    return removeMedusaLineItems(lineIds)
      .then((lines) => {
        setMedusaItems(lines)
      })
      .catch(() => {
        addToast('Không xóa được bộ trang bị khỏi giỏ')
        return loadMedusaCartItems()
          .then((lines) => setMedusaItems(lines))
          .catch(() => undefined)
      })
      .finally(() => {
        removingBundleRef.current = null
        setRemovingBundleId(null)
      })
  }, [addToast, medusaItems])

  const clearCart = useCallback(async () => {
    try {
      await clearMedusaCartLines()
      setMedusaItems([])
      setExtraItems([])
    } catch {
      addToast('Không xóa được giỏ hàng')
    }
  }, [addToast])

  // Calculate cart totals using adapter
  const cart = storeApi.calculateCartTotals(items)

  return (
    <CartContext.Provider
      value={{
        cart,
        items,
        addItem,
        addBundle,
        addFinderBundle,
        updateQuantity,
        removeItem,
        removeFinderBundle,
        removingBundleId,
        isCartReady: isLoaded,
        clearCart,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        toasts,
        removeToast,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}

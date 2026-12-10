import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"

import { fetchCatalogProducts, fetchCombos } from "@/lib/catalog-api"
import { readJson, writeJson } from "@/lib/db"
import { normalizeCatalog } from "@/lib/normalize-catalog"
import { isNetworkError, markOffline, markOnline } from "@/lib/network"
import type { CatalogProduct, Combo } from "@/lib/types"

type CatalogState = {
  products: CatalogProduct[]
  combos: Combo[]
  ready: boolean
  refreshing: boolean
  error: string | null
  refresh: () => Promise<void>
}

const CatalogContext = createContext<CatalogState | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [combos, setCombos] = useState<Combo[]>([])
  const [ready, setReady] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pull = useCallback(async () => {
    const [nextProducts, nextCombos] = await Promise.all([fetchCatalogProducts(), fetchCombos()])
    setProducts(nextProducts)
    setCombos(nextCombos)
    setError(null)
    markOnline()
    await Promise.all([writeJson("catalog", nextProducts), writeJson("combos", nextCombos)])
  }, [])

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await pull()
    } catch (err) {
      if (isNetworkError(err)) markOffline()
      setError(err instanceof Error ? err.message : "Không tải được dữ liệu")
    } finally {
      setRefreshing(false)
    }
  }, [pull])

  useEffect(() => {
    let cancelled = false
    async function start() {
      const [cachedProducts, cachedCombos] = await Promise.all([
        readJson<CatalogProduct[]>("catalog"),
        readJson<Combo[]>("combos"),
      ])
      if (cancelled) return
      if (cachedProducts) setProducts(normalizeCatalog(cachedProducts))
      if (cachedCombos) setCombos(cachedCombos)
      setReady(true)
      try {
        await pull()
      } catch (err) {
        if (cancelled) return
        if (isNetworkError(err)) markOffline()
        setError(err instanceof Error ? err.message : "Không tải được dữ liệu")
      }
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [pull])

  const value = useMemo(
    () => ({ products, combos, ready, refreshing, error, refresh }),
    [products, combos, ready, refreshing, error, refresh]
  )

  return <CatalogContext value={value}>{children}</CatalogContext>
}

export function useCatalog() {
  const value = use(CatalogContext)
  if (!value) throw new Error("useCatalog phải nằm trong CatalogProvider")
  return value
}

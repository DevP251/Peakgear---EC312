import { createContext, use, useState, type ReactNode } from "react"

type SearchState = {
  query: string
  setQuery: (value: string) => void
}

const SearchContext = createContext<SearchState | null>(null)

export function SearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("")
  return <SearchContext value={{ query, setQuery }}>{children}</SearchContext>
}

export function useSearch() {
  const value = use(SearchContext)
  if (!value) throw new Error("useSearch phải nằm trong SearchProvider")
  return value
}

export function normalizeQuery(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
}

export function matchesQuery(haystack: string, query: string): boolean {
  const needle = normalizeQuery(query)
  if (!needle) return true
  const hay = haystack.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  return hay.includes(needle)
}

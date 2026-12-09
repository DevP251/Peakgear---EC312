import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react"

import { getOffline, subscribeNetwork } from "@/lib/network"

type NetworkState = {
  offline: boolean
}

const NetworkContext = createContext<NetworkState | null>(null)

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [offline, setOffline] = useState(getOffline)

  useEffect(() => {
    setOffline(getOffline())
    return subscribeNetwork(setOffline)
  }, [])

  const value = useMemo(() => ({ offline }), [offline])
  return <NetworkContext value={value}>{children}</NetworkContext>
}

export function useNetwork() {
  const value = use(NetworkContext)
  if (!value) throw new Error("useNetwork phải nằm trong NetworkProvider")
  return value
}

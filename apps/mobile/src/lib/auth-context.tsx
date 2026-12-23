import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react"

import {
  changeCustomerPassword,
  loginCustomer,
  loginCustomerGoogle,
  logoutCustomer,
  registerCustomer,
  requestPasswordReset,
  updateCustomerProfile,
  type CustomerSession,
  type ProfileInput,
  type RegisterInput,
} from "@/lib/auth-api"

type AuthState = {
  session: CustomerSession | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  loginGoogle: () => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  updateProfile: (input: ProfileInput) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({
  children,
  initialSession,
}: {
  children: ReactNode
  initialSession: CustomerSession | null
}) {
  const [session, setSession] = useState<CustomerSession | null>(initialSession)

  const login = useCallback(async (email: string, password: string) => {
    const next = await loginCustomer(email, password)
    setSession(next)
  }, [])

  const loginGoogle = useCallback(async () => {
    setSession(await loginCustomerGoogle())
  }, [])
  const register = useCallback(async (input: RegisterInput) => {
    const next = await registerCustomer(input)
    setSession(next)
  }, [])

  const resetPassword = useCallback(async (email: string) => {
    await requestPasswordReset(email)
  }, [])

  const updateProfile = useCallback(async (input: ProfileInput) => {
    const next = await updateCustomerProfile(input)
    setSession(next)
  }, [])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await changeCustomerPassword(currentPassword, newPassword)
  }, [])

  const logout = useCallback(async () => {
    await logoutCustomer()
    setSession(null)
  }, [])

  const value = useMemo(
    () => ({
      session,
      ready: true,
      login,
      loginGoogle,
      register,
      requestPasswordReset: resetPassword,
      updateProfile,
      changePassword,
      logout,
    }),
    [session, login, loginGoogle, register, resetPassword, updateProfile, changePassword, logout]
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const value = use(AuthContext)
  if (!value) throw new Error("useAuth phải nằm trong AuthProvider")
  return value
}

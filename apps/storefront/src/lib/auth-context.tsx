'use client'

// ─────────────────────────────────────────────────────────────────────────────
// Security-First AuthContext
// STRICT INVARIANT: Passwords NEVER touch context state, storage, cookies, or logs.
// Only SafeUserSession ({ id, email, fullName, phone, role, createdAt, sessionToken, defaultAddress }) is held.
// ─────────────────────────────────────────────────────────────────────────────

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import type { SafeUserSession, RegisterCustomerPayload, UpdateProfilePayload } from '@/types/storefront'
import { storeApi } from '@/lib/api'

interface AuthContextValue {
  session: SafeUserSession | null
  isLoading: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  isCustomer: boolean
  loginCustomer: (email: string, password: string) => Promise<SafeUserSession>
  loginAdmin: (email: string, password: string) => Promise<SafeUserSession>
  registerCustomer: (payload: RegisterCustomerPayload) => Promise<SafeUserSession>
  updateProfile: (patch: UpdateProfilePayload) => Promise<SafeUserSession>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SafeUserSession | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshSession = useCallback(async () => {
    try {
      const current = await storeApi.getSession()
      setSession(current)
    } catch {
      setSession(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshSession()
  }, [refreshSession])

  const loginCustomer = useCallback(async (email: string, password: string) => {
    const safeSession = await storeApi.loginCustomer(email, password)
    setSession(safeSession)
    return safeSession
  }, [])

  const loginAdmin = useCallback(async (email: string, password: string) => {
    const safeSession = await storeApi.loginAdmin(email, password)
    setSession(safeSession)
    return safeSession
  }, [])

  const registerCustomer = useCallback(async (payload: RegisterCustomerPayload) => {
    const safeSession = await storeApi.registerCustomer(payload)
    setSession(safeSession)
    return safeSession
  }, [])

  const updateProfile = useCallback(
    async (patch: UpdateProfilePayload) => {
      if (!session) throw new Error('Vui lòng đăng nhập để cập nhật hồ sơ.')
      const updated = await storeApi.updateProfile(session, patch)
      setSession(updated)
      return updated
    },
    [session]
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!session) throw new Error('Vui lòng đăng nhập để đổi mật khẩu.')
      await storeApi.changePassword(session, currentPassword, newPassword)
    },
    [session]
  )

  const logout = useCallback(async () => {
    await storeApi.logout(session?.sessionToken)
    setSession(null)
  }, [session])

  return (
    <AuthContext.Provider
      value={{
        session,
        isLoading,
        isAuthenticated: Boolean(session),
        isAdmin: session?.role === 'admin',
        isCustomer: session?.role === 'customer',
        loginCustomer,
        loginAdmin,
        registerCustomer,
        updateProfile,
        changePassword,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}

// ─────────────────────────────────────────────────────────────────────────────
// MedusaJS v2 Store & Admin API Client
// Store prefix: /store (x-publishable-api-key + customer Bearer token)
// Admin prefix: /admin (admin Bearer token)
// ─────────────────────────────────────────────────────────────────────────────

import type {
  Product,
  Collection,
  Bundle,
  FinderQuestion,
  FinderPreviewResult,
  FinderRecommendations,
  Cart,
  ShippingOption,
  CheckoutTotals,
  SafeUserSession,
  RegisterCustomerPayload,
  UpdateProfilePayload,
  Order,
  OrderStatus,
  AdminDashboardMetrics,
  AdminProductUpdatePayload,
  AdminBundleUpdatePayload,
  AdminCustomerRecord,
  SiteOperationalSettings,
} from '@/types/storefront'

const MEDUSA_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || 'http://localhost:9000'
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || 'pk_test_peakgear_storefront'

async function medusaFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  scope: 'store' | 'admin' | 'auth' = 'store',
  bearerToken?: string
): Promise<T> {
  const prefix = scope === 'auth' ? '/auth' : scope === 'admin' ? '/admin' : '/store'
  const url = `${MEDUSA_BACKEND_URL}${prefix}${endpoint}`
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(scope === 'store' ? { 'x-publishable-api-key': PUBLISHABLE_API_KEY } : {}),
    ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  }

  const res = await fetch(url, { ...options, headers })
  if (!res.ok) {
    const errorBody = await res.text()
    throw new Error(`Medusa API Error [${res.status}] ${prefix}${endpoint}: ${errorBody}`)
  }
  return res.json()
}

export const medusaClient = {
  // Standard Medusa v2 Store endpoints
  async getProducts(params?: Record<string, string>): Promise<{ products: Product[]; count: number }> {
    const search = params ? `?${new URLSearchParams(params).toString()}` : ''
    return medusaFetch<{ products: Product[]; count: number }>(`/products${search}`)
  },

  async getProductByHandle(handle: string): Promise<{ product: Product }> {
    return medusaFetch<{ product: Product }>(`/products?handle=${encodeURIComponent(handle)}`)
  },

  async getCollections(): Promise<{ collections: Collection[] }> {
    return medusaFetch<{ collections: Collection[] }>('/collections')
  },

  async getCart(cartId: string): Promise<{ cart: Cart }> {
    return medusaFetch<{ cart: Cart }>(`/carts/${cartId}`)
  },

  async createCart(): Promise<{ cart: Cart }> {
    return medusaFetch<{ cart: Cart }>('/carts', { method: 'POST' })
  },

  // Custom Storefront Endpoints (Gear-Finder v2 + Bundles + Totals)
  async getFinderConfig(activity = 'outdoor'): Promise<FinderQuestion[]> {
    return medusaFetch<FinderQuestion[]>(`/gear-finder/config?activity=${encodeURIComponent(activity)}`)
  },

  async previewFinderMatch(answers: Record<string, unknown>): Promise<FinderPreviewResult> {
    return medusaFetch<FinderPreviewResult>('/gear-finder/preview', {
      method: 'POST',
      body: JSON.stringify(answers),
    })
  },

  async submitFinderAnswers(answers: Record<string, unknown>): Promise<FinderRecommendations> {
    return medusaFetch<FinderRecommendations>('/gear-finder/recommendations', {
      method: 'POST',
      body: JSON.stringify(answers),
    })
  },

  async getFinderRecommendationsById(id: string): Promise<FinderRecommendations> {
    return medusaFetch<FinderRecommendations>(`/gear-finder/recommendations/${encodeURIComponent(id)}`)
  },

  async getBundleByHandle(handle: string): Promise<Bundle> {
    return medusaFetch<Bundle>(`/bundles/${encodeURIComponent(handle)}`)
  },

  async previewBundleCustomization(bundleId: string, selectedComponentIds: string[]): Promise<Bundle> {
    return medusaFetch<Bundle>(`/bundles/${encodeURIComponent(bundleId)}/preview`, {
      method: 'POST',
      body: JSON.stringify({ components: selectedComponentIds }),
    })
  },

  async addBundleToCart(cartId: string, bundleId: string, selectedComponentIds: string[], quantity = 1): Promise<Cart> {
    return medusaFetch<Cart>(`/carts/${encodeURIComponent(cartId)}/bundles`, {
      method: 'POST',
      body: JSON.stringify({ bundleId, components: selectedComponentIds, quantity }),
    })
  },

  async getShippingOptions(cartId: string): Promise<ShippingOption[]> {
    return medusaFetch<ShippingOption[]>(`/shipping-options?cart_id=${encodeURIComponent(cartId)}`)
  },

  async calculateCheckoutTotals(cartId: string, shippingOptionId: string): Promise<CheckoutTotals> {
    return medusaFetch<CheckoutTotals>(`/carts/${encodeURIComponent(cartId)}/totals?shipping_option_id=${encodeURIComponent(shippingOptionId)}`)
  },

  // Store Auth & Customer Account Endpoints (MedusaJS v2)
  async loginCustomer(email: string, password: string): Promise<{ token: string }> {
    return medusaFetch<{ token: string }>(
      '/customer/emailpass',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      'auth'
    )
  },

  async registerCustomer(payload: RegisterCustomerPayload): Promise<SafeUserSession> {
    const authRes = await medusaFetch<{ token: string }>(
      '/customer/emailpass/register',
      { method: 'POST', body: JSON.stringify({ email: payload.email, password: payload.password }) },
      'auth'
    )
    const custRes = await medusaFetch<{ customer: { id: string; email: string; first_name: string; phone?: string; created_at: string } }>(
      '/customers',
      {
        method: 'POST',
        body: JSON.stringify({
          email: payload.email,
          first_name: payload.fullName,
          phone: payload.phone,
        }),
      },
      'store',
      authRes.token
    )
    return {
      id: custRes.customer.id,
      email: custRes.customer.email,
      fullName: custRes.customer.first_name,
      phone: custRes.customer.phone,
      role: 'customer',
      createdAt: custRes.customer.created_at,
      sessionToken: authRes.token,
    }
  },

  async getCustomerMe(token: string): Promise<{ customer: SafeUserSession }> {
    return medusaFetch<{ customer: SafeUserSession }>('/customers/me', {}, 'store', token)
  },

  async updateCustomerMe(token: string, patch: UpdateProfilePayload): Promise<{ customer: SafeUserSession }> {
    return medusaFetch<{ customer: SafeUserSession }>(
      '/customers/me',
      { method: 'POST', body: JSON.stringify(patch) },
      'store',
      token
    )
  },

  async getCustomerOrders(token: string): Promise<{ orders: Order[] }> {
    return medusaFetch<{ orders: Order[] }>('/customers/me/orders', {}, 'store', token)
  },

  // Admin Auth & Operational Endpoints (MedusaJS v2)
  async loginAdmin(email: string, password: string): Promise<{ token: string }> {
    return medusaFetch<{ token: string }>(
      '/user/emailpass',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      'auth'
    )
  },

  async getAdminDashboard(token: string): Promise<AdminDashboardMetrics> {
    return medusaFetch<AdminDashboardMetrics>('/dashboard/metrics', {}, 'admin', token)
  },

  async getAdminOrders(token: string, query?: string): Promise<{ orders: Order[] }> {
    return medusaFetch<{ orders: Order[] }>(`/orders${query ? `?${query}` : ''}`, {}, 'admin', token)
  },

  async updateAdminOrderStatus(token: string, orderId: string, status: OrderStatus): Promise<{ order: Order }> {
    return medusaFetch<{ order: Order }>(
      `/orders/${encodeURIComponent(orderId)}`,
      { method: 'POST', body: JSON.stringify({ status }) },
      'admin',
      token
    )
  },

  async getAdminProducts(token: string, query?: string): Promise<{ products: Product[]; count: number }> {
    return medusaFetch<{ products: Product[]; count: number }>(`/products${query ? `?${query}` : ''}`, {}, 'admin', token)
  },

  async updateAdminProduct(token: string, productId: string, patch: AdminProductUpdatePayload): Promise<{ product: Product }> {
    return medusaFetch<{ product: Product }>(
      `/products/${encodeURIComponent(productId)}`,
      { method: 'POST', body: JSON.stringify(patch) },
      'admin',
      token
    )
  },

  async getAdminBundles(token: string): Promise<{ bundles: Bundle[] }> {
    return medusaFetch<{ bundles: Bundle[] }>('/bundles', {}, 'admin', token)
  },

  async updateAdminBundle(token: string, bundleId: string, patch: AdminBundleUpdatePayload): Promise<{ bundle: Bundle }> {
    return medusaFetch<{ bundle: Bundle }>(
      `/bundles/${encodeURIComponent(bundleId)}`,
      { method: 'POST', body: JSON.stringify(patch) },
      'admin',
      token
    )
  },

  async getAdminCustomers(token: string): Promise<{ customers: AdminCustomerRecord[] }> {
    return medusaFetch<{ customers: AdminCustomerRecord[] }>('/customers', {}, 'admin', token)
  },

  async updateAdminSettings(token: string, patch: Partial<SiteOperationalSettings>): Promise<SiteOperationalSettings> {
    return medusaFetch<SiteOperationalSettings>(
      '/settings/operational',
      { method: 'POST', body: JSON.stringify(patch) },
      'admin',
      token
    )
  },
}

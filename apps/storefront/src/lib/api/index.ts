import { medusaClient } from './client'
import { liveCatalog } from './live-catalog'
import { liveCombos } from './live-combos'
import { mockAdapter } from './mock-adapter'
import {
  cancelMedusaCustomerOrder,
  changeMedusaPassword,
  getMedusaSession,
  listMedusaCustomerOrders,
  loginMedusaCustomer,
  logoutMedusaCustomer,
  registerMedusaCustomer,
  updateMedusaProfile,
} from '@/lib/medusa-customer'

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_DATA !== 'false'

export const storeApi = {
  ...mockAdapter,
  getProducts: liveCatalog.getProducts,
  getProductByHandle: liveCatalog.getProductByHandle,
  getCollectionBrands: liveCatalog.getCollectionBrands,
  previewFinderMatch: liveCatalog.previewFinderMatch,
  submitFinderAnswers: liveCatalog.submitFinderAnswers,
  getFinderRecommendationsById: liveCatalog.getFinderRecommendationsById,
  getBundles: liveCombos.getBundles,
  getBundleByHandle: liveCombos.getBundleByHandle,
  getBundlesForProduct: liveCombos.getBundlesForProduct,
  loginCustomer: loginMedusaCustomer,
  registerCustomer: registerMedusaCustomer,
  getSession: getMedusaSession,
  logout: logoutMedusaCustomer,
  updateProfile: updateMedusaProfile,
  changePassword: changeMedusaPassword,
  getCustomerOrders: listMedusaCustomerOrders,
  cancelCustomerOrder: cancelMedusaCustomerOrder,
}

export { mockAdapter, medusaClient }

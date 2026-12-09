import { liveCatalog } from './live-catalog'
import { liveCombos } from './live-combos'
import {
  buildFinderBundleGroups,
  calculateCartTotals,
  getFinderConfig,
} from './mock-adapter'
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

export const storeApi = {
  getProducts: liveCatalog.getProducts,
  getProductByHandle: liveCatalog.getProductByHandle,
  getCollectionBrands: liveCatalog.getCollectionBrands,
  previewFinderMatch: liveCatalog.previewFinderMatch,
  submitFinderAnswers: liveCatalog.submitFinderAnswers,
  getFinderRecommendationsById: liveCatalog.getFinderRecommendationsById,
  getBundles: liveCombos.getBundles,
  getBundleByHandle: liveCombos.getBundleByHandle,
  getBundlesForProduct: liveCombos.getBundlesForProduct,
  getFinderConfig,
  buildFinderBundleGroups,
  calculateCartTotals,
  loginCustomer: loginMedusaCustomer,
  registerCustomer: registerMedusaCustomer,
  getSession: getMedusaSession,
  logout: logoutMedusaCustomer,
  updateProfile: updateMedusaProfile,
  changePassword: changeMedusaPassword,
  getCustomerOrders: listMedusaCustomerOrders,
  cancelCustomerOrder: cancelMedusaCustomerOrder,
}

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
  getMedusaOrderReturnState,
  getMedusaSession,
  listMedusaCustomerOrders,
  requestMedusaOrderReturn,
  loginMedusaCustomer,
  logoutMedusaCustomer,
  registerMedusaCustomer,
  startGoogleLogin,
  completeGoogleLogin,
  updateMedusaProfile,
} from '@/lib/medusa-customer'
import {
  createProductReview,
  getProductReviewEligibility,
  getProductReviews,
} from '@/lib/medusa-reviews'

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
  startGoogleLogin,
  completeGoogleLogin,
  getSession: getMedusaSession,
  logout: logoutMedusaCustomer,
  updateProfile: updateMedusaProfile,
  changePassword: changeMedusaPassword,
  getCustomerOrders: listMedusaCustomerOrders,
  cancelCustomerOrder: cancelMedusaCustomerOrder,
  getOrderReturnState: getMedusaOrderReturnState,
  requestOrderReturn: requestMedusaOrderReturn,
  getProductReviews,
  getProductReviewEligibility,
  createProductReview,
}

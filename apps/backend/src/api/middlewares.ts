import { allowFields, authenticate, configureStoreSearch, defineMiddlewares } from '@medusajs/framework/http'
import { adminComboMiddlewares } from './admin/combos/middlewares'
import { adminPeakgearReturnMiddlewares } from './admin/peakgear/returns/middlewares'
import { adminOrderFulfillmentMiddlewares } from './admin/orders/[id]/fulfillments/middlewares'
import { storeCartBundleMiddlewares } from './store/carts/[id]/bundles/middlewares'
import { storeCustomerPasswordMiddlewares } from './store/customers/me/password/middlewares'
import { storeOrderCancelMiddlewares } from './store/orders/[id]/cancel/middlewares'
import { storeOrderPaymentMiddlewares } from './store/orders/[id]/payment/middlewares'
import { storeOrderReturnMiddlewares } from './store/orders/[id]/returns/middlewares'
import { storeReturnLockMiddlewares } from './store/returns/middlewares'
import { storeProductReviewMiddlewares } from './store/products/[id]/reviews/middlewares'

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    ...adminComboMiddlewares,
    ...adminPeakgearReturnMiddlewares,
    ...adminOrderFulfillmentMiddlewares,
    ...storeCartBundleMiddlewares,
    ...storeCustomerPasswordMiddlewares,
    ...storeOrderCancelMiddlewares,
    ...storeOrderPaymentMiddlewares,
    ...storeOrderReturnMiddlewares,
    ...storeReturnLockMiddlewares,
    ...storeProductReviewMiddlewares,
    {
      matcher: '/auth/link',
      method: ['POST'],
      middlewares: [
        authenticate('customer', ['bearer'], {
          allowUnregistered: true,
        }),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/carts',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      method: ['POST'],
      matcher: '/store/carts/:id/line-items',
      middlewares: [authenticate('customer', ['session', 'bearer'])],
    },
    {
      matcher: '/store/orders',
      middlewares: [
        allowFields(
          'fulfillments',
          'fulfillments.id',
          'fulfillments.canceled_at',
          'fulfillments.shipped_at',
          'fulfillments.delivered_at',
          'fulfillments.labels',
          'fulfillments.labels.tracking_number',
          'fulfillments.labels.tracking_url'
        ),
      ],
    },
    {
      matcher: '/store/orders/:id',
      middlewares: [
        allowFields(
          'fulfillments',
          'fulfillments.id',
          'fulfillments.canceled_at',
          'fulfillments.shipped_at',
          'fulfillments.delivered_at',
          'fulfillments.labels',
          'fulfillments.labels.tracking_number',
          'fulfillments.labels.tracking_url'
        ),
      ],
    },
    {
      method: ['POST'],
      matcher: '/store/search',
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
  ],
})

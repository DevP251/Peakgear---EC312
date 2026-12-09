import { authenticate, configureStoreSearch, defineMiddlewares } from '@medusajs/framework/http'
import { adminComboMiddlewares } from './admin/combos/middlewares'
import { storeCartBundleMiddlewares } from './store/carts/[id]/bundles/middlewares'
import { storeCustomerPasswordMiddlewares } from './store/customers/me/password/middlewares'
import { storeOrderCancelMiddlewares } from './store/orders/[id]/cancel/middlewares'
import { storeMockPaymentMiddlewares } from './store/orders/[id]/mock-payment/middlewares'

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    ...adminComboMiddlewares,
    ...storeCartBundleMiddlewares,
    ...storeCustomerPasswordMiddlewares,
    ...storeOrderCancelMiddlewares,
    ...storeMockPaymentMiddlewares,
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

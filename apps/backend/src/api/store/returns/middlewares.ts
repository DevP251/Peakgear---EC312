import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

function rejectRawStoreReturns(
  _req: MedusaRequest,
  _res: MedusaResponse,
  _next: MedusaNextFunction
) {
  throw new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    "Gửi yêu cầu trả hàng qua đơn của bạn."
  )
}

export const storeReturnLockMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/returns",
    method: "POST",
    middlewares: [rejectRawStoreReturns],
  },
]

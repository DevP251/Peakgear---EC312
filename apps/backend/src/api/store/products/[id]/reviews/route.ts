import {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  createProductReviewWorkflow,
  listProductReviewsWorkflow,
} from "../../../../../workflows/product-review"
import type { PostStoreProductReviewSchema } from "./middlewares"

function productIdOf(req: MedusaRequest) {
  const productId = req.params.id
  if (!productId || Array.isArray(productId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã sản phẩm.")
  }
  return productId
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await listProductReviewsWorkflow(req.scope).run({
    input: { product_id: productIdOf(req) },
  })
  res.status(200).json(result)
}

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreProductReviewSchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }
  const body = req.validatedBody
  const { result } = await createProductReviewWorkflow(req.scope).run({
    input: {
      product_id: productIdOf(req),
      customer_id: customerId,
      rating: body.rating,
      content: body.content,
    },
  })
  res.status(200).json(result)
}

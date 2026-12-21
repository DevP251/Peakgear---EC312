import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getProductReviewEligibilityWorkflow } from "../../../../../../workflows/product-review"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }
  const productId = req.params.id
  if (!productId || Array.isArray(productId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã sản phẩm.")
  }

  const { result } = await getProductReviewEligibilityWorkflow(req.scope).run({
    input: { product_id: productId, customer_id: customerId },
  })
  res.status(200).json(result)
}

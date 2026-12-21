import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listReviewSummariesWorkflow } from "../../../../workflows/product-review"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await listReviewSummariesWorkflow(req.scope).run({
    input: {},
  })
  res.status(200).json(result)
}

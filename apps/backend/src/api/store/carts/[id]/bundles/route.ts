import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { addFinderBundleWorkflow } from "../../../../../workflows/add-finder-bundle"
import type { PostStoreCartBundleSchema } from "./middlewares"

export async function POST(
  req: MedusaRequest<PostStoreCartBundleSchema>,
  res: MedusaResponse
) {
  const { result } = await addFinderBundleWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      items: req.validatedBody.items,
    },
  })

  res.status(200).json({ cart: result.cart })
}

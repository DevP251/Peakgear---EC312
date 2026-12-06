import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listCatalogOptions } from "../../../../lib/combo-read"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const products = await listCatalogOptions(req.scope)
  res.status(200).json({ products })
}

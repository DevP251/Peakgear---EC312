import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listCombos } from "../../../lib/combo-read"
import { createComboWorkflow } from "../../../workflows/create-combo"
import type { ComboWriteSchema } from "./middlewares"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const combos = await listCombos(req.scope)
  res.status(200).json({ combos })
}

export async function POST(
  req: MedusaRequest<ComboWriteSchema>,
  res: MedusaResponse
) {
  const { result } = await createComboWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  const combos = await listCombos(req.scope)
  const combo = combos.find((item) => item.id === result.id)
  res.status(200).json({ combo })
}

import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getCombo } from "../../../../lib/combo-read"
import { updateComboWorkflow } from "../../../../workflows/update-combo"
import type { ComboWriteSchema } from "../middlewares"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const combo = await getCombo(req.scope, req.params.id)
  res.status(200).json({ combo })
}

export async function POST(
  req: MedusaRequest<ComboWriteSchema>,
  res: MedusaResponse
) {
  const id = req.params.id
  await updateComboWorkflow(req.scope).run({
    input: {
      ...req.validatedBody,
      id,
    },
  })
  const combo = await getCombo(req.scope, id)
  res.status(200).json({ combo })
}

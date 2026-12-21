import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { sendPaymentPaidMail } from "../../../lib/order-mail"
import { sepayConfig } from "../../../lib/order-payment"
import { apiKeyMatches, type SepayWebhookPayload } from "../../../lib/sepay-webhook"
import { confirmSepayPaymentWorkflow } from "../../../workflows/confirm-sepay-payment"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const config = sepayConfig()
  const header = req.headers.authorization
  if (!apiKeyMatches(typeof header === "string" ? header : undefined, config.apiKey)) {
    res.status(401).json({ success: false })
    return
  }

  const payload = (req.body || {}) as SepayWebhookPayload
  const { result } = await confirmSepayPaymentWorkflow(req.scope).run({
    input: { payload },
  })

  if (result.paid && result.order_id) {
    await sendPaymentPaidMail(req.scope, result.order_id)
  }

  res.status(200).json({ success: true })
}

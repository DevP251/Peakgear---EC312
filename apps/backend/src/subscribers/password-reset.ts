import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendMail } from "../lib/mail"
import { passwordResetMail } from "../lib/mail-templates"

type PasswordResetData = {
  entity_id: string
  actor_type: string
  token: string
}

export default async function passwordResetHandler({
  event: { data },
  container,
}: SubscriberArgs<PasswordResetData>) {
  if (data.actor_type !== "customer") {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const storefrontUrl = process.env.STOREFRONT_URL || "http://localhost:3000"
  const link = new URL("/account/reset-password", storefrontUrl)
  link.searchParams.set("token", data.token)
  link.searchParams.set("email", data.entity_id)
  logger.info(`Password reset link for ${data.entity_id}: ${link.toString()}`)

  const content = passwordResetMail(link.toString())
  await sendMail(
    {
      to: data.entity_id,
      ...content,
    },
    logger
  )
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}

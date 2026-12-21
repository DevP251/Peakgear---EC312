import nodemailer from "nodemailer"

export type SmtpConfig = {
  host: string
  port: number
  user: string
  pass: string
  from: string
}

export type MailMessage = {
  to: string
  subject: string
  html: string
  text: string
}

type MailLogger = {
  info: (message: string) => void
  warn: (message: string) => void
  error: (message: string) => void
}

export function smtpConfig(
  env: NodeJS.ProcessEnv = process.env
): SmtpConfig | null {
  const host = (env.SMTP_HOST || "").trim()
  const port = Number(env.SMTP_PORT || "")
  const user = (env.SMTP_USER || "").trim()
  const pass = (env.SMTP_PASS || "").replace(/\s+/g, "")
  const from = (env.SMTP_FROM || "").trim()
  if (!host || !Number.isInteger(port) || port <= 0 || !user || !pass || !from) {
    return null
  }
  return { host, port, user, pass, from }
}

export async function sendMail(
  message: MailMessage,
  logger?: MailLogger
): Promise<boolean> {
  const config = smtpConfig()
  if (!config) {
    logger?.warn("Bỏ qua gửi mail: thiếu cấu hình SMTP.")
    return false
  }
  const to = message.to.trim()
  if (!to) {
    logger?.warn("Bỏ qua gửi mail: đơn không có email.")
    return false
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    })
    await transporter.sendMail({
      from: config.from,
      to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    })
    logger?.info(`Đã gửi mail "${message.subject}" tới ${to}`)
    return true
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown"
    logger?.error(`Không gửi được mail "${message.subject}": ${detail}`)
    return false
  }
}

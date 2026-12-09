import { createHash, randomBytes, timingSafeEqual } from "crypto"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

const ONLINE_METHODS = new Set(["bank_transfer", "ewallet"])

type OrderRow = {
  id: string
  status?: string | null
  customer_id?: string | null
  total?: number | string | null
  metadata?: Record<string, unknown> | null
}

type IssueInput = {
  order_id: string
  customer_id: string
}

type ConfirmInput = {
  order_id: string
  token: string
}

type MetadataUpdate = {
  id: string
  user_id: string
  metadata: Record<string, unknown>
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

function metadataText(metadata: Record<string, unknown> | null | undefined, key: string) {
  const value = metadata?.[key]
  return typeof value === "string" ? value : ""
}

function readableAmount(value: unknown) {
  if (typeof value === "number" || typeof value === "string") return Number(value)
  if (value && typeof value === "object" && "numeric" in value) {
    return Number((value as { numeric?: unknown }).numeric)
  }
  return Number.NaN
}

function sameHash(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

async function readOrder(container: { resolve: (key: string) => unknown }, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as {
    graph: (config: {
      entity: string
      fields: string[]
      filters: { id: string }
    }) => Promise<{ data: OrderRow[] }>
  }
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "status", "customer_id", "total", "metadata"],
    filters: { id: orderId },
  })
  return data[0]
}

function assertOnlineOrder(order: OrderRow | undefined, customerId?: string) {
  if (!order || (customerId && order.customer_id !== customerId)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
  }
  if (order.status === "canceled" || order.status === "cancelled") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Đơn đã hủy, không thanh toán được.")
  }
  const method = metadataText(order.metadata, "payment_method")
  if (!ONLINE_METHODS.has(method)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Đơn này thanh toán khi nhận hàng."
    )
  }
  return method
}

async function writeMetadata(
  container: { resolve: (key: string) => unknown },
  update: MetadataUpdate
) {
  await updateOrderWorkflow(container as never).run({ input: update })
}

export const issueMockPaymentLinkStep = createStep(
  "issue-mock-payment-link",
  async (input: IssueInput, { container }) => {
    const order = await readOrder(container, input.order_id)
    assertOnlineOrder(order, input.customer_id)
    const current = order.metadata || {}
    if (metadataText(current, "mock_payment_status") === "paid") {
      return new StepResponse({ url: "", paid: true })
    }

    const token = randomBytes(32).toString("base64url")
    const previous = { ...current }
    const metadata = {
      ...current,
      mock_payment_status: "pending",
      mock_pay_token: hashToken(token),
    }
    const update = {
      id: order.id,
      user_id: input.customer_id,
      metadata,
    }
    await writeMetadata(container, update)

    const storefrontUrl = process.env.STOREFRONT_URL || "http://localhost:3000"
    const link = new URL("/pay/mock", storefrontUrl)
    link.searchParams.set("order", order.id)
    link.searchParams.set("token", token)
    const total = readableAmount(order.total)
    if (Number.isFinite(total)) {
      link.searchParams.set("amount", String(Math.round(total)))
    }

    return new StepResponse(
      { url: link.toString(), paid: false },
      { id: order.id, user_id: input.customer_id, metadata: previous }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    await writeMetadata(container, previous)
  }
)

export const confirmMockPaymentStep = createStep(
  "confirm-mock-payment",
  async (input: ConfirmInput, { container }) => {
    const order = await readOrder(container, input.order_id)
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }
    assertOnlineOrder(order)
    const current = order.metadata || {}
    if (metadataText(current, "mock_payment_status") === "paid") {
      return new StepResponse({ paid: true, already: true })
    }

    const stored = metadataText(current, "mock_pay_token")
    const provided = hashToken(input.token || "")
    if (!stored || !sameHash(stored, provided)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Link thanh toán không còn dùng được."
      )
    }

    const previous = { ...current }
    const metadata = { ...current, mock_payment_status: "paid", mock_pay_token: null }
    await writeMetadata(container, {
      id: order.id,
      user_id: "storefront-mock",
      metadata,
    })

    return new StepResponse(
      { paid: true, already: false },
      { id: order.id, user_id: "storefront-mock", metadata: previous }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    await writeMetadata(container, previous)
  }
)

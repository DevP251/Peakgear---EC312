import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type PendingLogin = {
  verifierHash: Buffer
  redirect: string
  expiresAt: number
  callback?: Record<string, string>
}

const pending = new Map<string, PendingLogin>()
const TTL = 5 * 60 * 1000

function digest(value: string) {
  return createHash("sha256").update(value).digest()
}

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } })
}

function allowedRedirect(value: string) {
  try {
    const url = new URL(value)
    if (url.search || url.hash || url.username || url.password) return false
    if (url.protocol === "peakgear:") {
      return url.hostname === "google" && url.pathname === "/callback"
    }
    const site = process.env.NEXT_PUBLIC_SITE_URL || ""
    const local = /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/.test(site)
    return local && url.protocol === "exp:" && url.pathname.endsWith("/--/google/callback")
  } catch {
    return false
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const state = typeof body?.state === "string" ? body.state : ""
  if (!/^[a-f0-9]{64}$/.test(state)) return reply({ error: "Phiên Google không hợp lệ." }, 400)

  const now = Date.now()
  for (const [key, value] of pending) {
    if (value.expiresAt <= now) pending.delete(key)
  }
  const login = pending.get(state)

  if (body.action === "begin") {
    if (typeof body.redirect !== "string" || !allowedRedirect(body.redirect)) {
      return reply({ error: "Địa chỉ quay lại ứng dụng không hợp lệ." }, 400)
    }
    if (login || pending.size >= 1000) return reply({ error: "Không bắt đầu được phiên Google." }, 409)
    const verifier = randomBytes(32).toString("hex")
    pending.set(state, { verifierHash: digest(verifier), redirect: body.redirect, expiresAt: now + TTL })
    return reply({ verifier })
  }

  if (body.action === "complete") {
    if (!login) return reply({ handled: false })
    if (!login.callback) {
      const callback = { state, code: typeof body.code === "string" ? body.code : "", error: typeof body.error === "string" ? body.error : "" }
      if (!callback.code && !callback.error) return reply({ error: "Thiếu mã xác thực Google." }, 400)
      if (callback.code.length > 4096 || callback.error.length > 256) return reply({ error: "Mã xác thực không hợp lệ." }, 400)
      login.callback = callback
    }
    const url = new URL(login.redirect)
    url.searchParams.set("state", state)
    return reply({ handled: true, redirect: url.toString() })
  }

  if (body.action === "redeem") {
    const verifier = typeof body.verifier === "string" ? body.verifier : ""
    if (!login || !/^[a-f0-9]{64}$/.test(verifier) || !timingSafeEqual(digest(verifier), login.verifierHash)) {
      return reply({ error: "Phiên đăng nhập Google hết hạn hoặc không hợp lệ." }, 403)
    }
    if (!login.callback) return reply({ error: "Chưa hoàn tất xác thực Google." }, 409)
    pending.delete(state)
    return reply({ callback: login.callback })
  }

  return reply({ error: "Yêu cầu không hợp lệ." }, 400)
}

let offline = false
const listeners = new Set<(value: boolean) => void>()

const NETWORK_MESSAGE =
  /network request failed|failed to fetch|fetch failed|network error|unexpected end of stream|connection reset|internet connection|unable to resolve host|econnrefused|enotfound|etimedout|timeout|aborted|offline/i

export function getOffline() {
  return offline
}

export function markOffline() {
  if (offline) return
  offline = true
  listeners.forEach((listener) => listener(true))
}

export function markOnline() {
  if (!offline) return
  offline = false
  listeners.forEach((listener) => listener(false))
}

export function subscribeNetwork(listener: (value: boolean) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== "object") return null
  if ("status" in error && typeof error.status === "number") return error.status
  if ("statusCode" in error && typeof error.statusCode === "number") return error.statusCode
  return null
}

export function isNetworkError(error: unknown): boolean {
  const status = statusOf(error)
  if (status != null && status > 0) return false
  if (status === 0) return true
  if (!error || typeof error !== "object") return false
  const name = "name" in error && typeof error.name === "string" ? error.name : ""
  const message = error instanceof Error ? error.message : "message" in error && typeof error.message === "string" ? error.message : ""
  if (name === "AbortError") return true
  if (NETWORK_MESSAGE.test(message)) return true
  if (name === "TypeError" && !message) return true
  if ("cause" in error && error.cause && error.cause !== error) return isNetworkError(error.cause)
  return false
}

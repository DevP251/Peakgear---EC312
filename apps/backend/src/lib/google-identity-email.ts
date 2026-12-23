const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type GoogleProviderIdentity = {
  entity_id?: string | null
  user_metadata?: Record<string, unknown> | null
}

export type GoogleAuthIdentity = {
  provider_identities?: (GoogleProviderIdentity | null)[] | null
}

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") {
    return null
  }
  const email = value.trim().toLowerCase()
  return EMAIL_PATTERN.test(email) ? email : null
}

export function googleIdentityEmail(
  identity: GoogleAuthIdentity | null | undefined
): string | null {
  const providers = identity?.provider_identities || []

  for (const provider of providers) {
    const fromMetadata = normalizeEmail(provider?.user_metadata?.email)
    if (fromMetadata) {
      return fromMetadata
    }
  }

  for (const provider of providers) {
    const fromEntity = normalizeEmail(provider?.entity_id)
    if (fromEntity) {
      return fromEntity
    }
  }

  return null
}

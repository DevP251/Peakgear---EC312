import { googleIdentityEmail } from "../google-identity-email"

describe("googleIdentityEmail", () => {
  it("should read a lowercase email from Google user_metadata", () => {
    expect(
      googleIdentityEmail({
        provider_identities: [
          {
            entity_id: "1234567890",
            user_metadata: { email: "Khach@Gmail.com" },
          },
        ],
      })
    ).toBe("khach@gmail.com")
  })

  it("should fall back to entity_id when it is an email", () => {
    expect(
      googleIdentityEmail({
        provider_identities: [{ entity_id: "khach@peakgear.vn" }],
      })
    ).toBe("khach@peakgear.vn")
  })

  it("should return null when Google identity has no email", () => {
    expect(
      googleIdentityEmail({
        provider_identities: [{ entity_id: "1234567890" }],
      })
    ).toBeNull()
  })
})

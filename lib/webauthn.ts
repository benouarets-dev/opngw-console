// Browser side of the passkey ceremonies. The server sends WebAuthn options with base64url-encoded
// binary fields and expects the same encoding back (webauthn-rs JSON format).

function fromBase64Url(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
  return bytes.buffer
}

function toBase64Url(buffer: ArrayBuffer | null): string | null {
  if (!buffer) return null
  const bytes = new Uint8Array(buffer)
  let binary = ""
  bytes.forEach((b) => (binary += String.fromCharCode(b)))
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

interface Descriptor {
  id: string
  type: "public-key"
  transports?: AuthenticatorTransport[]
}

/** Whether this browser supports passkeys at all. */
export function passkeysSupported(): boolean {
  return typeof window !== "undefined" && "PublicKeyCredential" in window
}

/** Runs `navigator.credentials.create` with options from a `…/start` endpoint. */
export async function createPasskey(options: unknown): Promise<unknown> {
  const { publicKey } = options as { publicKey: Record<string, unknown> }
  const user = publicKey.user as {
    id: string
    name: string
    displayName: string
  }
  const credential = (await navigator.credentials.create({
    publicKey: {
      ...(publicKey as unknown as PublicKeyCredentialCreationOptions),
      challenge: fromBase64Url(publicKey.challenge as string),
      user: { ...user, id: fromBase64Url(user.id) },
      excludeCredentials: (
        (publicKey.excludeCredentials as Descriptor[] | undefined) ?? []
      ).map((c) => ({
        ...c,
        id: fromBase64Url(c.id),
      })),
    },
  })) as PublicKeyCredential | null
  if (!credential) throw new Error("no credential")
  const response = credential.response as AuthenticatorAttestationResponse
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    extensions: credential.getClientExtensionResults(),
    response: {
      attestationObject: toBase64Url(response.attestationObject),
      clientDataJSON: toBase64Url(response.clientDataJSON),
      transports: response.getTransports?.() ?? [],
    },
  }
}

/** Runs `navigator.credentials.get` with options from `/auth/login/start`. */
export async function getPasskey(options: unknown): Promise<unknown> {
  const { publicKey } = options as { publicKey: Record<string, unknown> }
  const credential = (await navigator.credentials.get({
    publicKey: {
      ...(publicKey as unknown as PublicKeyCredentialRequestOptions),
      challenge: fromBase64Url(publicKey.challenge as string),
      allowCredentials: (
        (publicKey.allowCredentials as Descriptor[] | undefined) ?? []
      ).map((c) => ({
        ...c,
        id: fromBase64Url(c.id),
      })),
    },
  })) as PublicKeyCredential | null
  if (!credential) throw new Error("no credential")
  const response = credential.response as AuthenticatorAssertionResponse
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    extensions: credential.getClientExtensionResults(),
    response: {
      authenticatorData: toBase64Url(response.authenticatorData),
      clientDataJSON: toBase64Url(response.clientDataJSON),
      signature: toBase64Url(response.signature),
      userHandle: toBase64Url(response.userHandle),
    },
  }
}

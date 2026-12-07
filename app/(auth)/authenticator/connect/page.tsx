import { ConnectHint } from "@/components/auth/connect-hint"

/**
 * Where a pairing QR code of Authenticator leads (opngw ADR-0163 §2). On the phone Authenticator
 * opens the link itself (Universal Link); a desktop browser that opens it lands here.
 */
export default function AuthenticatorConnect() {
  return <ConnectHint client="authenticator" />
}

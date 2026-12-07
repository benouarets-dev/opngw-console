import { ConnectHint } from "@/components/auth/connect-hint"

/**
 * Where a pairing QR code of the opngw app leads (opngw ADR-0163 §2). On the phone the app opens
 * the link itself (Universal Link); a desktop browser that opens it lands here.
 */
export default function AppConnect() {
  return <ConnectHint client="app" />
}

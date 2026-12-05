/**
 * The SMTP submission endpoint of the control plane (opngw ADR-0108 §10) with its defaults: the
 * private name `smtp.opngw` resolves only in opngw's internal DNS, never as a public MX. The
 * management API does not publish an installation's own hostname and ports yet.
 */
export const SUBMISSION = {
  hostname: "smtp.opngw",
  starttlsPort: 587,
  tlsPort: 465,
} as const

# opngw console (tenant console)

The public console for organizations and tenants: APIs, routes, targets, access, certificates,
single sign-on of the tenant, deployments, members. Platform administration (setup, nodes, CA,
platform admins) lives in the separate app [opngw-platform](https://github.com/benouarets-dev/opngw-platform) (ADR-0017 in [opngw](https://github.com/benouarets-dev/opngw)).

Next.js 16 (App Router) with shadcn/ui (`base-nova`, Base UI) and Tailwind CSS v4. Read
`node_modules/next/dist/docs/` before changing code – Next 16 has breaking changes (see `AGENTS.md`).

## Architecture (server-first, ADR-0009)

- Pages are **Server Components** that load data from `opngw-control` on the console server
  (`lib/control.ts`, `server-only`). The browser never calls the management API.
- Every change is a **Server Action** (`app/**/actions.ts`) used through `components/action-form.tsx`
  (`useActionState`: pending state, error message, one-time secrets, works without JavaScript).
- Client components only where the browser is required: passkey ceremonies
  (`components/passkey-form.tsx`, `lib/webauthn.ts`), sidebar/menus, theme.
- The session cookie is set by the control plane and relayed by the console server as
  `__Host-opngw_session` (HTTPS) or `opngw_session` (http://localhost); `HttpOnly`,
  `SameSite=Strict`, 30 days with "stay signed in".
- No `useEffect`: browser state via `useSyncExternalStore`, imperative setup via ref callbacks.
- Tenant context lives in the URL: `/t/<tenant>/{apis,routes,targets,deployments,audit}`.
- i18n (DE/EN): `lib/i18n` – locale from the `opngw_locale` cookie or `Accept-Language`.
- `proxy.ts` sets a strict Content Security Policy with a per-request nonce.

## Development

```bash
# opngw-control on 127.0.0.1:8080 (see deploy/config/control.example.toml)
cargo run -p opngw-control -- --config deploy/config/control.example.toml --pretty

# console on http://localhost:3000
pnpm install
pnpm dev
```

| Variable | Default | Meaning |
|---|---|---|
| `OPNGW_CONTROL_URL` | `http://127.0.0.1:8080` | tenant API of opngw-control (`[listener]`, server side only) |
| `OPNGW_PUBLIC_ORIGIN` | `http://localhost:3000` | console origin; must equal `public_origin` of opngw-control |
| `OPNGW_STREAM_HOST` | unset | `[hosting.stream] host` of opngw-control; only the Stream pages' Content Security Policy allows `https://<host>` (player, thumbnails, uploads). Unset: Stream plays under the console origin |
| `OPNGW_APPLE_APP_IDS` | unset | comma-separated `<team id>.<bundle id>` of the opngw iOS apps; served as `/.well-known/apple-app-site-association` so the opngw app opens the console's device, grant, GitHub return and `/app/connect` links and Authenticator (bundle `*.authenticator`) its `/authenticator/connect` links. Unset: no association |

The installation is set up in the platform console; afterwards sign in here with the same passkey.

## Part of opngw

This app talks to the control plane of [opngw](https://github.com/benouarets-dev/opngw) over its
management API; ADRs referenced here are in that repository (`docs/adr/`). The installation
builds its image from a tagged release of this repository (`Dockerfile`).

```sh
scripts/check.sh   # format, lint, typecheck, build, secret scan
```

## License

[AGPL-3.0-only](LICENSE)

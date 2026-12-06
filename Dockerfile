# syntax=docker/dockerfile:1.7
# Image of the tenant console of opngw: the traced Next.js standalone
# server on distroless Node.js, non-root.
#   docker build -t opngw/console .
# Runtime: OPNGW_CONTROL_URL (management API), OPNGW_PUBLIC_ORIGIN and, with a Stream host,
# OPNGW_STREAM_HOST; the sign-in pages (ADR-0048) only
# OPNGW_LOGIN_API_URL.

ARG NODE_IMAGE=node:22-bookworm-slim
ARG RUNTIME_IMAGE=gcr.io/distroless/nodejs22-debian12:nonroot

FROM ${NODE_IMAGE} AS build
WORKDIR /src
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . ./
ENV NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1
RUN pnpm build \
    && mkdir -p .next/standalone/.next \
    && cp -r .next/static .next/standalone/.next/static \
    && if [ -d public ]; then cp -r public .next/standalone/public; fi

FROM ${RUNTIME_IMAGE}
LABEL org.opencontainers.image.source="https://github.com/benouarets-dev/opngw-console" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
WORKDIR /app
COPY --from=build /src/.next/standalone ./
USER nonroot
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["server.js"]

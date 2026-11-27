# Security Architecture

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

- **Server-Side Secrets Only**: Cloudflare D1 credentials (`CLOUDFLARE_API_TOKEN`, `D1_GATEWAY_TOKEN`), `ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH`, and `TURNSTILE_SECRET_KEY` are never prefixed with `NEXT_PUBLIC_`.
- **Admin Authentication**: Uses `scrypt` password hashing (`scripts/hash-password.mjs`) and HMAC-SHA256 signed `HttpOnly`, `SameSite=Strict` cookies (`src/lib/security/admin-auth.ts`). No default passwords ship in code.
- **Input Validation & SQL Safety**: All API inputs validated via Zod; all SQL queries are strictly parameterized.
- **Abuse Prevention**: Sliding-window rate limiting (`src/lib/quota/guard.ts`), PII regex guard, and Cloudflare Turnstile verification (`src/lib/security/turnstile.ts`).
- **HTTP Security Headers**: CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and HSTS configured in `next.config.ts`.


# Frontend Guide

Stack: **Next.js 14** (App Router), **TypeScript**, **Tailwind CSS**, **TanStack Query**, **Zustand**, **next-intl** (English + Arabic).

## Structure

```
apps/web/src/
├── app/
│   ├── layout.tsx              # Root layout + Providers
│   ├── globals.css             # Design tokens + utilities
│   └── [locale]/
│       ├── page.tsx            # Landing
│       ├── login/page.tsx
│       └── dashboard/
│           ├── layout.tsx      # AuthGuard + AppShell
│           ├── loading.tsx     # Route loading skeleton
│           ├── page.tsx        # Command center
│           ├── emails/         # Inbox + detail
│           ├── quarantine/
│           ├── mlops/          # MLOps Studio
│           ├── training/
│           ├── rollout/
│           ├── integrations/
│           ├── admin/
│           └── impact/
├── components/
│   ├── AppShell.tsx            # Sidebar + mobile nav
│   ├── AuthGuard.tsx           # Session gate
│   ├── ui/                     # Button, Card, Sheet, etc.
│   ├── layout/                 # PageHeader, ThreatFeed, prefetch
│   └── mlops/                  # Charts (Recharts)
├── lib/
│   ├── api.ts                  # Typed API client + token refresh
│   ├── store.ts                # Auth Zustand store
│   └── brand.ts                # Dynamic API/WS URL for LAN
├── messages/                   # en.json, ar.json
└── i18n/                       # next-intl routing
```

## Design system — "Watchpost at Dusk"

| Token | Value | Usage |
|-------|-------|-------|
| Base | `#12172B` | Background |
| Surface | `#1B2140` | Cards, sidebar |
| Brass | `#C9A227` | Accent, active nav |
| Teal | `#3FA796` | Safe states |
| Alert | `#E15554` | Threats only |

Fonts: **Fraunces** (display), **Inter** (UI), **IBM Plex Mono** (metrics).

## Key behaviors

- **LAN-aware API:** `getApiUrl()` in `lib/brand.ts` uses the browser hostname so phones on Wi‑Fi hit the correct API.
- **Auth:** JWT in `localStorage`; 401 triggers silent refresh via `api.ts`.
- **Permissions:** Nav items filtered by `user.permissions` from `/auth/me`.
- **Live feed:** `ThreatFeed` connects to `/ws/alerts`.
- **Prefetch:** `RoutePrefetcher` warms routes + React Query cache after login.

## Scripts

```bash
cd apps/web
npm install
npm run dev          # Turbopack dev server on :3000 (mapped to :3001 in Docker)
npm run dev:webpack  # Webpack fallback
npm run build
npm run start
```

## Mobile

- Bottom nav on `< lg` breakpoint
- "More" sheet for training, rollout, admin, impact, integrations
- Safe-area padding for notched phones

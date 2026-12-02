# Frontend Next.js Conventions

This document defines the architecture, folder organization, and coding conventions for `frontend/`. All agents working on the F-BUS frontend must follow these rules so new code stays consistent with the existing codebase.

## 1. Tech Stack & Constraints

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`).
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss"` + `@theme inline` in `src/app/globals.css`).
- **Icons & Media:** `lucide-react` for icons, `qrcode.react` for QR rendering, `html5-qrcode` for QR scanning.
- **Path Alias:** Always use `@/*` (maps to `./src/*`). Avoid deep relative imports like `../../../`.
- **No Unnecessary Dependencies:** Do not introduce external UI libraries (MUI, AntD, Chakra) or global state libraries (Redux, Zustand) unless explicitly approved.

## 2. Directory Organization (`src/`)

Organize code by **layer and domain/feature**:

```text
src/
├── app/                      # Next.js App Router pages & root layout (routing + page composition only)
│   ├── login/, register/     # Auth routes
│   ├── trips/, my-tickets/, pass/, notifications/  # Student routes
│   └── coordinator/, boarding/, admin/             # Ops routes (Coordinator & Admin)
├── components/
│   ├── ui/                   # Generic, reusable primitives (ModalDialog, Skeleton, StatusBadge)
│   ├── layout/               # Role-based app shells (StudentShell; OpsShell for ops)
│   ├── auth/                 # Auth feature components (AuthCardShell, OtpInput)
│   ├── trips/                # Trip search & booking components (TripCard, TripFilterBar, BookTripModal)
│   ├── tickets/              # Ticket & boarding pass components (TicketCard, BoardingPassModal, CancelTicketModal)
│   ├── pass/                 # Pass & wallet components (PassOverviewCard, PricingPlanCards, WalletCard, PayosQrCheckout)
│   └── notifications/        # Notification & strike appeal components (NotificationBell, NotificationInbox, StrikeAppeal*)
├── hooks/                    # Custom React hooks (useStudentSession, useCountdown)
├── lib/                      # API client, formatters, storage helpers, mock fallback data
└── types/                    # Shared TypeScript interfaces & union types by domain (e.g. student.ts)
```

### Feature-First Component Organization (Mandatory)

All feature components **must be grouped by business feature/domain** under `src/components/<feature>/` — never dump feature-specific components into `src/components/` root or inline large UI blocks inside `src/app/**/page.tsx`.

- **Existing feature folders:**
  - `src/components/auth/` — Login, registration, OTP verification (`AuthCardShell`, `OtpInput`)
  - `src/components/trips/` — Trip search, filtering, booking (`TripCard`, `TripFilterBar`, `BookTripModal`)
  - `src/components/tickets/` — My tickets, QR boarding pass, cancellation (`TicketCard`, `BoardingPassModal`, `CancelTicketModal`)
  - `src/components/pass/` — Bus pass, pricing plans, wallet, PayOS QR checkout (`PassOverviewCard`, `PricingPlanCards`, `WalletCard`, `PayosQrCheckout`)
  - `src/components/notifications/` — Inbox, bell, strike & appeal flow (`NotificationBell`, `NotificationInbox`, `StrikeAppealBanner`, `StrikeAppealPanel`)
- **Adding or refactoring Ops / new features:**
  - When building or splitting features for **Coordinator**, **Boarding**, or **Admin** (e.g., tabs, tables, forms, modals currently inside `app/admin/page.tsx` or `app/coordinator/page.tsx`), create dedicated feature folders: `src/components/admin/`, `src/components/coordinator/`, `src/components/boarding/`, and matching domain type files in `src/types/` (e.g., `admin.ts`, `coordinator.ts`).
  - Only place truly cross-feature, domain-agnostic primitives in `src/components/ui/` (`ModalDialog`, `Skeleton`, `StatusBadge`) and role-level app frames in `src/components/layout/` (`StudentShell`).
- **Keep `app/**/page.tsx` thin:** Pages only handle routing, data fetching, state wiring, and composing components from `src/components/<feature>/`.
- **Legacy root components:** `OpsShell.tsx`, `QrScannerBox.tsx`, and `NotificationBell.tsx` currently exist at `src/components/` — do not break their existing imports unless migrating all callers, and never add new files directly to `src/components/`.

## 3. API, Auth & State Management

- **Single API Entry Point (`src/lib/api.ts`):**
  - Always use `apiFetch<T>(path, init)` for backend requests. Never scatter raw `fetch()` calls across pages or components.
  - Backend errors return `{"error": "..."}` and throw `ApiError(status, message)`. Always handle `ApiError` cleanly and surface user-friendly Vietnamese messages.
- **Session & Caching:**
  - Auth token (`fbus_token`) and user (`fbus_user`) are managed via `getToken`, `getStoredUser`, `saveSession`, `clearSession`, and `logoutAndRedirect` in `src/lib/api.ts`.
  - Use `sessionCache` for lightweight in-memory caching across route transitions to avoid UI flicker.
- **Role-Based Shells & Guards:**
  - **Student pages:** Use `useStudentSession()` (handles auth check, role redirect, pass/wallet refresh) and wrap content in `<StudentShell>`.
  - **Ops pages (`COORDINATOR`, `ADMIN`):** Wrap content in `<OpsShell>` and enforce role checks against `/api/auth/me`, redirecting unauthorized roles to their respective home (`/trips`, `/coordinator`, `/admin`, or `/login`).
- **Cross-Component Sync:** Trigger and listen to `window` custom events (`fbus:pass-updated`, `fbus:wallet-updated`, `fbus:user-updated`) when mutations affect session, pass, or wallet state.

## 4. Formatting & Domain Utilities (`src/lib/`)

- **Vietnam Timezone & Currency (`src/lib/format.ts`):**
  - Always format dates, times, and VND currency using `formatTimeVN`, `formatDateVN`, `formatDateTimeVN`, `todayIsoVN`, and `formatVnd` (locked to `VN_TIMEZONE = "Asia/Ho_Chi_Minh"`).
  - Never write ad-hoc `new Date().toLocaleDateString()` or manual currency formatting in components.
- **Maps & Checkout:** Reuse `buildDirectionsUrl` (`src/lib/format.ts`) and `src/lib/checkoutStorage.ts` for Google Maps links and payment checkout persistence.
- **Ops Offline Fallback:** Ops pages may gracefully fall back to `src/lib/opsMockData.ts` using `isBackendOfflineError` when the backend is unreachable.

## 5. Design System & Styling (`src/app/globals.css`)

- **Brand Tokens (`@theme inline`):**
  - Primary Orange: `#f37021` (`--color-fpt-orange`), Hover: `#dc5f14` (`--color-fpt-orange-hover`)
  - Navy Text: `#0f172a` (`--color-fpt-navy`), Canvas: `#f8fafc` (`--color-canvas`)
- **Fonts (`src/app/layout.tsx`):** `Inter` (`--font-sans`), `Plus_Jakarta_Sans` (`--font-display`), `Public_Sans` (`--font-ui`), `JetBrains_Mono` (`--font-mono`).
- **Two Surface Languages — Do Not Mix:**
  - **Student Portal:** Clean "Ignite Modern" surfaces (`.fbus-card`, `.fbus-card-elevated`, `.fbus-skeleton`, `.fbus-pass-card`).
  - **Ops Portal (Coordinator / Admin):** Liquid Glass surfaces (`.fbus-ambient-bg`, `.liquid-glass`, `.liquid-glass-sidebar`, `.liquid-glass-subtle`, `.liquid-glass-orange`, `.liquid-shine`).
  - Never remove or repurpose existing `.liquid-glass*` or `.fbus-*` classes in `globals.css`.

## 6. Language & Verification

- **Language:** All user-facing UI text, labels, placeholders, and error messages must be in **Vietnamese**. Code identifiers, file names, types, and code comments should be in **English**.
- **Pre-Completion Checks:** Before considering any frontend task done, run from `frontend/`:
  - `npm run lint`
  - `npm run build` (verifies TypeScript types and Next.js production build)

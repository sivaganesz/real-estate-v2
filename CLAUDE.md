# CLAUDE.md — RealSpec CRM (real-estate-v2)

A frontend-only real-estate CRM demo (React 19, Vite, TypeScript, Tailwind v4, shadcn/ui + Radix, zustand, i18next EN/Tamil). There's no backend. Data lives in localStorage, and the AI is simulated and labelled "Demo AI". Read `PROGRESS.md` first for the current status and open issues.

## Run, test, verify
- `pnpm install`, then `pnpm dev` runs the app at http://localhost:5174 (strict port: the demo data is stored per origin).
- `pnpm verify` runs typecheck, lint (oxlint), unit tests (Vitest) and build. It must be green before every commit.
- `pnpm e2e` runs the Playwright suite against a fresh build on port 5176, using Microsoft Edge (`PW_CHANNEL=chrome` uses Chrome instead). The full suite takes about 25 minutes, so for a quick check run `pnpm exec playwright test e2e/smoke.spec.ts`.
- If you run more than one Playwright process at once, give each one its own `--output` directory.
- Stop any dev or preview server you start.
- Profiles are switched at the bottom of the sidebar: Admin Meera Iyer, Manager Rohit Khanna, and Executives Arjun Mehta, Sneha Reddy and Vikram Singh.

## Main folders
- `src/app/`: router, routes, nav, guards, and the app shell (`shell/`: sidebar, mobile nav, topbar, profile switcher).
- `src/modules/`: one folder per feature (today, leads, clients, properties, pipeline, appointments, tasks, import, reports, team, settings, …).
- `src/components/`: shared UI (`ui/` is shadcn).
- `src/domain/` holds the types, `src/services/` the business logic and effects, and `src/store/` the zustand stores. Seed data is in `src/data/`.
- `src/ai/`: the AI layer (`simulated/` is the default provider; `live/` is the proxy client).
- `src/i18n/`: English and Tamil strings. Every user-facing string goes through i18next.
- `e2e/` holds the Playwright specs, and `notes/` the planning and QA notes.

## Design system rule
Follow `DESIGN_SYSTEM.md` and `CONVENTIONS.md`. Use the existing tokens, shadcn/ui components and shared components. Don't use raw colours, ad-hoc spacing or one-off components when a shared one exists. Check light and dark mode, Tamil, and phone, tablet and desktop widths.

## Layout rule (owner feedback)
The Sales Executive and Sales Manager use a **top navbar**, and the Admin uses the **sidebar**.
The app does not follow this yet: today every role gets the sidebar from `md` up and a bottom nav on phones (`src/app/shell/app-shell.tsx`). Don't change the shell until the owner asks for it.

## Git rules
- Work on `main` unless told otherwise. Commit locally with clear messages. **Never push without asking the owner.**
- Don't commit secrets or `.env`. There is no API key in the frontend (`VITE_*` values are public).
- Old docs and commit messages mention `crm-e2e/...` paths and old commit hashes. Paths now start at the repository root. Find old commits with `git log` by their message.

# PROGRESS — real-estate-v2

Master prompt: `d:\Docs\Real_Estate_CRM_Master_Prompt_v2.md`
Repository: `real-estate-v2` (GitHub `sivaganesz/real-estate-v2`), branch `main`. The app is at the repository root.
History: the app was built in the old repository as `crm-e2e/` on `feature/crm-e2e` and then moved here with its full history. Old notes write paths as `crm-e2e/src/...`; read them as `src/...`. Commit hashes changed in the move, so find old commits with `git log` by their message.

## Current phase
**Standalone repository (1 Dec 2026).** The app was moved to `real-estate-v2` and the docs were adapted (this file, README.md, and the new CLAUDE.md). Check on 1 Dec: `pnpm verify` green (55 test files, 788 unit tests, build OK, lint warnings only); e2e smoke 11 of 11 passed. The full e2e suite was not re-run. See "Recent work" below.

**Earlier status, 27 Nov 2026:** **COMPLETE (27 Nov 2026).** All phases done; see DELIVERY_REPORT.md and QA_REPORT.md. Final: pnpm verify green (785 unit tests, build OK); full e2e 224 tests — 220 passed in the single 4-worker run, the 4 failures were test defects, fixed and re-run green; QA round 2 (Admin, Manager, Executive main journeys) all PASS; all 19 major QA bugs fixed. Minor QA bugs deferred as known issues (QA_REPORT.md §3). Not pushed — the owner reviews and pushes.

## Recent work (30 Nov 2026, after the QA phase)
| Commit | Change |
|---|---|
| `9374f3e` | Property location card and photo mosaic |
| `614e009` | Lead page layout: combined follow-up and message, scrolling tabs |
| `d3718b7` | Pipeline board up to Negotiation, with a closing drop bar |
| `df963d5` | `/leads/new` uses the 3-step Add lead form |

## Status by module
| Module | Status |
|---|---|
| Phase 4 QA | DONE — round 1: 57 bugs (19 major) from 5 role-based QA agents; all majors fixed; round 2 one main journey per role PASS (fast mode by owner instruction) |
| Phase 3 integration | DONE — requests applied, §7 interconnections tested, 10 assistants mounted, UI unified, 648 unit + 87 e2e green; DEMO_SCRIPT.md written. Paused 10:33 IST on owner request, resumed. |
| Phase 2 modules M1–M8 | DONE — built + independently reviewed, 631 unit tests, per-module e2e (commit d76d351) |
| Foundation | DONE — verify + 11 e2e green, independent review passed (commit "foundation") |

## Assumptions
- The app was built in `crm-e2e/` on `feature/crm-e2e` in the old repository. It now lives at the root of `real-estate-v2` on `main`.
- Sub-agents do not commit; the lead commits after each phase once the build passes (avoids git index races between parallel agents).

## Open bugs / known issues (from QA_REPORT.md §3, all minor)
- EXE-3: `clockTime` in `src/lib/dates.ts` is still 24-hour, and notification text uses it (`services/automation.ts`, `services/core/effects.ts`). Today and the AI answers already use the 3:00 PM style.
- VIS-7: the Today Team snapshot at tablet width was not changed.
- ADM-3 (cleanup): the batched hand-over notification is done in `users.ts`. It would be cleaner in `effects.ts` (`onLeadAssigned`).
- Design decision pending: DESIGN_SYSTEM.md (around line 1071) says the lead page has three zones from `xl` (1280), but the VIS-11 fix starts them at `2xl` (1536). The doc was not updated.
- Lint reports warnings only, no errors.
- Running several Playwright processes at once shares `test-results/`. Give each runner its own `--output` directory.
- Layout rule not met yet: the owner wants a top navbar for the Sales Executive and Sales Manager and the sidebar for the Admin. Today every role gets the sidebar (see CLAUDE.md).

## Next steps
- Phase 0 DONE: notes/analysis-*.md, ROLE_RESEARCH.md, DESIGN_SYSTEM.md, notes/foundation-plan.md
- Phase 1 foundation → Phase 2 modules (M1–M8) → Phase 3 integration → Phase 4 QA
- Phase 0 analyst notes were returned as text (sub-agent report writes were refused) and saved by the lead into notes/analysis-*.md.

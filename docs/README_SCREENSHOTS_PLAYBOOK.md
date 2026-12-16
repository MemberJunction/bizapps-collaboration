# README & Showcase Screenshots Playbook (BizApps Collaboration)

This playbook documents the repeatable workflow for regenerating the More Cheese (International Cheese Federation — ICF) marketing screenshots in `docs/images/readme/` for `README.md` and `docs/SHOWCASE_GUIDE.md`.

## Prerequisites

1. **Isolated MemberJunction host running**:
   - `MJAPI` serving on `http://localhost:4135` (or your configured `MJAPI_URL`) backed by a SQL Server database with MJ Core, `bizapps-common`, `bizapps-tasks`, and `bizapps-collaboration` migrations + metadata applied.
   - `MJExplorer` serving on `http://localhost:4205` (or your configured `--url`) with local presenter dev-auth set to `claire.dubois@morecheese.org` (*Claire Dubois*, Managing Director, ICF).
2. **`playwright-cli` installed**: `npm i -g @playwright/cli` (verify with `which playwright-cli`).
3. **Active LLM provider key** in `MJAPI`'s `.env` for Shot 08 (Chief of Staff live Collaboration Spaces briefing). Pass `--skip-chat-llm` only when refreshing UI-only shots.

## Exact Two-Command Refresh Workflow

```bash
# 1. Seed (or re-seed idempotently) the public-safe More Cheese (ICF) Collaboration dataset
pnpm run seed:showcase

# 2. Capture all 8 HiDPI (1440x900 @2x) screenshots with zero-console-error assertions
pnpm run screenshots:refresh
```

### Targeting Specific Shots or a Custom Host

```bash
# Refresh only specific shots (1-based indices)
node scripts/capture-readme-screenshots.mjs --url http://localhost:4205 --only 1,5,6

# Run against a custom Explorer URL and mirror copies to another directory
node scripts/capture-readme-screenshots.mjs --url http://localhost:4205 --out docs/images/readme
```

## Curated 8-Shot Catalog

| # | File | Surface Shown |
|---|---|---|
| 01 | `docs/images/readme/01-collaboration-spaces-home.png` | Collaboration Home — multi-space hub cards, active space & open task counters, hierarchical space sidebar |
| 02 | `docs/images/readme/02-space-overview-and-hierarchy.png` | Space Overview — `ICF Global Standards Hub` dual-band Shared/Team preview cards & sealed/inheriting sub-spaces |
| 03 | `docs/images/readme/03-dual-band-library-mj-docs.png` | Dual-Band Files Library — `Team` internal drafts vs `Shared` published standards backed by MJ Docs |
| 04 | `docs/images/readme/04-mj-docs-document-viewer.png` | Inline MJ Docs Studio — versioned `ICF-STD-202` Markdown document viewer with outline and moisture-loss table |
| 05 | `docs/images/readme/05-space-conversations-and-chat.png` | Space Conversations — audience-scoped Shared review thread (`ICF-STD-202 Open Review Discussion`) & Team-private officer sync |
| 06 | `docs/images/readme/06-space-work-wbs-tasks.png` | Space Work Panel — BizApps Tasks deliverables filed directly inside `ICF Global Standards Hub` |
| 07 | `docs/images/readme/07-space-roster-and-roles.png` | Space Roster — ICF staff and external `Space Participant` (`Lucas Moreau`) governed by capability-flag roles |
| 08 | `docs/images/readme/08-chief-of-staff-collaboration-copilot.png` | Chief of Staff AI Copilot — live grounded Collaboration Spaces briefing citing active spaces and sealed vs inheriting sub-spaces |

## Visual Quality Gate (Mandatory Before Committing)

Inspect **every** generated PNG visually before committing:
- Crisp HiDPI rendering (`1440x900 @2x`) and file size `< 500 KB`.
- `0` browser console errors (asserted automatically by `capture-readme-screenshots.mjs`).
- Zero `undefined`, `NaN`, raw UUIDs, truncated headers, or empty-state placeholders where seeded ICF data belongs.
- 100% public-safe International Cheese Federation (`@morecheese.org`) personas and content only.

## Live Integration Verification

Run the end-to-end GraphQL + RLS + live-LLM integration suite alongside screenshot refreshes:

```bash
pnpm run test:integration:live
```

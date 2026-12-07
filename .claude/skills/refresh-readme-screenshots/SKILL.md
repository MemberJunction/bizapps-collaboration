---
name: refresh-readme-screenshots
description: Deterministically re-seed the public-safe More Cheese (ICF) BizApps Collaboration dataset and regenerate all 8 HiDPI marketing screenshots in docs/images/readme/ using playwright-cli with zero console errors.
---

# Refresh README & Showcase Screenshots (`bizapps-collaboration`)

Use this skill whenever Collaboration UI screens, MJ Docs drawers, Space Chat, Work panels, or Chief of Staff capabilities change and `docs/images/readme/01-*.png`..`08-*.png` need to be refreshed.

## Pre-Flight Checklist

1. Confirm your isolated `MJAPI` (`http://localhost:4135` or configured port) and `MJExplorer` (`http://localhost:4205` or configured port) are running with `MJ_DEV_AUTH_DEFAULT_EMAIL=claire.dubois@morecheese.org` (*Claire Dubois*, Managing Director, ICF).
2. Confirm `playwright-cli` is available (`which playwright-cli`).
3. Never use proprietary or internal organization names, emails, or avatars — keep all data 100% public-safe International Cheese Federation (`@morecheese.org`).

## Workflow

### Step 1: Seed the Showcase Dataset (Idempotent)

```bash
pnpm run seed:showcase
```

This runs `scripts/seed-more-cheese-collaboration.mjs`, which idempotently seeds:
- 6 ICF spaces (`ICF Global Standards Hub`, sealed `Raw-Milk Aging Rule Working Group`, inheriting `ICF-STD-202 Net-Weight Labeling 2026`, `2026 World Cheese Championship Operations`, `ICF Europe & Alpine Chapter Portal`, and `2026 Master Affineur Apprenticeship Cohort`).
- 6 dual-band (`Team` vs `Shared`) native **MJ Docs** (`MJ: Artifacts` `Markdown Document`) with `DelegateEntityID`/`DelegateRecordID` band isolation.
- Multi-author `Space Chats` (`ICF-STD-202 Open Review Discussion` & `Standards Officers — Internal Team Sync`), `Space Notes`, `Space Work` WBS tasks, and `Space Notice Events`.

### Step 2: Capture All 8 HiDPI Screenshots

```bash
pnpm run screenshots:refresh
```

Optional targeted refresh:
```bash
node scripts/capture-readme-screenshots.mjs --url http://localhost:4205 --only 1,5,6
```

### Step 3: Mandatory Visual Inspection

Read **every** PNG in `docs/images/readme/` and verify:
- Every file is `< 500 KB` and sharp at `1440x900 @2x`.
- `0` console errors were recorded.
- No `undefined`, raw UUIDs, broken tables, clipped tabs, or empty panels appear.
- Presenter identity is `Claire Dubois` (`CD`) with ICF (`@morecheese.org`) personas only.

### Step 4: Verify Live Integration Suite

```bash
pnpm run test:integration:live
```

Confirm all 7 live checks (CRUD lifecycle, dual-band MJ Docs delegation, 3-persona GraphQL wire RLS across Owner / External Space Participant / Outsider, and live-LLM Chief of Staff briefing) pass.

See [`docs/README_SCREENSHOTS_PLAYBOOK.md`](../../../docs/README_SCREENSHOTS_PLAYBOOK.md) for the full shot table and troubleshooting notes.

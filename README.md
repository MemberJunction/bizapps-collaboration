<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/MemberJunction/MJ/raw/main/MJ_logo_dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/MemberJunction/MJ/raw/main/MJ_logo.webp">
    <img alt="MemberJunction" src="https://github.com/MemberJunction/MJ/raw/main/MJ_logo.webp" width="220">
  </picture>
</p>

<h1 align="center">MemberJunction BizApps Collaboration</h1>

<p align="center">
  <strong>Spaces where your people, your partners, your documents, your work, and your AI operate inside one fail-closed security boundary.</strong>
</p>

<p align="center">
  A free <a href="https://github.com/MemberJunction/MJ">MemberJunction</a> Open App for client portals, boards and committees,<br>
  member chapters, working groups, cohorts, sponsors, and outside reviewers.
</p>

<p align="center">
  <a href="https://github.com/MemberJunction/bizapps-collaboration/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/MemberJunction/bizapps-collaboration/actions/workflows/ci.yml/badge.svg?branch=next"></a>
  <img alt="MemberJunction Open App" src="https://img.shields.io/badge/MemberJunction-Open%20App-264FAF">
  <img alt="Price: free" src="https://img.shields.io/badge/price-free-2e7d32">
  <img alt="Database RLS" src="https://img.shields.io/badge/security-SQL%20RLS%20%2B%20Dual--Band-0d9488">
</p>

<p align="center">
  <a href="#why-collaboration">Why</a> &middot;
  <a href="#feature-tour">Feature Tour</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#get-started">Get Started</a> &middot;
  <a href="#extend-it">Extend It</a> &middot;
  <a href="docs/SHOWCASE_GUIDE.md"><strong>Showcase Guide</strong></a> &middot;
  <a href="#documentation">Docs</a>
</p>

---

![BizApps Collaboration Spaces Home — International Cheese Federation Multi-Space Hub](docs/images/readme/01-collaboration-spaces-home.png)

> **Want the complete functional, security, and AI walkthrough?** Read the public **[International Cheese Federation (ICF) Showcase Guide (`docs/SHOWCASE_GUIDE.md`)](docs/SHOWCASE_GUIDE.md)** — covering multi-space hierarchies, sealed vs. inheriting sub-spaces, dual-band MJ Docs delegation, external `Space Participant` RLS proofs, and live Chief of Staff prompts.

---

## Why Collaboration

Every organization works with people it does not employ: clients, board directors, chapter volunteers, standards reviewers, sponsors, and cohort fellows. Most teams rent siloed portals one engagement at a time, pay per external seat, copy files across clouds, and lose institutional memory when the project wraps up — while bolted-on AI assistants have no understanding of which documents an outside participant is actually allowed to see.

**MemberJunction BizApps Collaboration puts external and internal teamwork inside your own MemberJunction instance.** A **Space** is a single, database-enforced boundary uniting people, dual-band documents (`Team` vs. `Shared`), WBS work items, audience-scoped conversations, and an AI Chief of Staff skill — running directly on your database with zero per-seat pricing.

### Built For

| Use Case | How Collaboration Fits |
|---|---|
| **Federations & Chapters** | Give each regional chapter a dedicated portal alongside federation-wide standards hubs, playbooks, and approved operational data. |
| **Boards & Committees** | Seat outside directors on one roster while keeping executive or regulatory working groups sealed from non-members. |
| **Standards & Peer Review** | Draft internal risk assessments on the `Team` band and promote finalized specifications to the `Shared` band with an audited trail. |
| **Client Portals & Cohorts** | Run long-lived client rooms or apprenticeship cohorts with sub-spaces per workstream, persistent MJ Docs, and reusable space types. |

---

## Feature Tour

All screenshots below are captured directly from a live MemberJunction Explorer instance seeded with our public-safe **International Cheese Federation (ICF)** showcase dataset (`pnpm run seed:showcase`).

### 1. Space Overview & Sealed vs. Inheriting Hierarchy

Every root space coordinates a durable community or program while nesting specialized sub-spaces underneath. A sub-space is **sealed by default** (`Raw-Milk Aging Rule Working Group`) unless explicitly configured to **inherit parent membership** (`ICF-STD-202 Net-Weight Labeling 2026`). Staff see both `Shared` and `Team only` preview cards plus recent discussion activity in one workspace overview.

![Space Overview — ICF Global Standards Hub with Dual-Band Cards and Sub-Spaces](docs/images/readme/02-space-overview-and-hierarchy.png)

### 2. Dual-Band Files Library Backed by Native MJ Docs

Material inside a space lives on one of two explicit bands: **Team** (staff working drafts, risk assessments, internal memos — never visible or quotable to outside participants) and **Shared** (published standards and member guides). Living documents persist as native, versioned **MJ Docs (`MJ: Artifacts` `Markdown Document`)** carrying `DelegateEntityID` / `DelegateRecordID` fail-closed permission delegation.

![Dual-Band Files Library — Team Internal Drafts vs Shared Published Standards](docs/images/readme/03-dual-band-library-mj-docs.png)

### 3. Inline MJ Docs Document Studio

Clicking any Markdown document in a space opens the full **MJ Docs** slide-over studio right inside Collaboration — complete with interactive document outline, version badge, formatted specification tables, and presence indicators without ever leaving the space.

![Inline MJ Docs Studio — ICF-STD-202 Net-Weight & Cut-Wedge Labeling Guidance](docs/images/readme/04-mj-docs-document-viewer.png)

### 4. Audience-Scoped Space Conversations

Spaces host purpose-built conversations powered by MemberJunction's native chat engine — from open `General` review rooms (`ICF-STD-202 Open Review Discussion`) shared with external reviewers to `Private` officer threads (`Standards Officers — Internal Team Sync`) restricted strictly to staff.

![Space Conversations — Audience-Scoped Shared and Team Threads](docs/images/readme/05-space-conversations-and-chat.png)

### 5. Integrated WBS Work Panel (BizApps Tasks)

Collaborators track deliverables directly inside the space's **Work** tab, powered by [BizApps Tasks](https://github.com/MemberJunction/bizapps-tasks). Tasks filed into a space respect the same band isolation and appear seamlessly alongside the team's broader WBS hierarchy.

![Space Work Panel — BizApps Tasks Filed Inside ICF Global Standards Hub](docs/images/readme/06-space-work-wbs-tasks.png)

### 6. Unified Roster & Capability-Flag Roles

Staff and external guests share one roster (`4 Team · 1 Outside`), governed strictly by **role capability flags** (`CanSeeTeamBand`, `CanPromoteToShared`, `CanInvite`, `CanContribute`) rather than hardcoded role names. Outside reviewers (`Lucas Moreau`) hold only the narrow `Space Participant` role enforced in SQL row-level security.

![Space Roster — Staff and External Participants Governed by Capability Flags](docs/images/readme/07-space-roster-and-roles.png)

### 7. Chief of Staff AI Collaboration Copilot

Collaboration ships a first-class **Collaboration Spaces** Chief of Staff skill (`metadata/chief-of-staff-skills/`). Executives and staff ask natural-language questions in MJ Chat and receive grounded, citation-linked briefings across active spaces, sealed vs. inheriting sub-spaces, and dual-band items — strictly honoring the asking user's security reach.

![Chief of Staff AI Collaboration Copilot — Grounded ICF Spaces Briefing](docs/images/readme/08-chief-of-staff-collaboration-copilot.png)

---

## Architecture

Most collaboration tools bolt permissions onto files, chat onto permissions, and AI onto chat. BizApps Collaboration makes the **Space** the single source of truth across SQL row-level security, server entity write gates, native MJ Docs delegation, and AI audience scoping.

```mermaid
flowchart TB
  subgraph SpaceBoundary["Space Security Boundary (SQL fnCollaborationAccess + Entity Write Gates)"]
    Roster["Unified Roster - Staff and External Space Participants"]
    Hierarchy["Space Tree - Root, Sealed Sub-Spaces, Inheriting Sub-Spaces"]
    DualBand["Dual-Band Material - Team Internal vs Shared Published"]
    Docs["Native MJ Docs - Versioned Artifacts with DelegateEntityID"]
    Work["BizApps Tasks Workstream - Space-Filed WBS Deliverables"]
    Chats["Audience-Scoped Space Chats - General and Team-Private"]
  end

  RLS["SQL Row-Level Security - Enforced for Browser, GraphQL, and AI"]
  CoS["Chief of Staff Collaboration Skill - Grounded Read-Only Briefings"]

  Roster --> Hierarchy
  Hierarchy --> DualBand
  DualBand --> Docs
  DualBand --> Work
  Hierarchy --> Chats
  SpaceBoundary --> RLS
  RLS --> CoS
```

### Key Invariants

- **Database-enforced reach (`fnCollaborationAccess`):** An active seat reaches its space and every descendant with `InheritsMembership = 1`. A sealed sub-space (`InheritsMembership = 0`) is reachable only by its own explicit seats. The same reach graph runs in pure TypeScript rules, server write gates, and SQL row-level security.
- **Fail-closed MJ Docs delegation:** Native `MJ: Artifacts` Markdown documents bind `DelegateEntityID` and `DelegateRecordID` to `MJ_BizApps_Collaboration: Space Items`, so `ArtifactPermissionEngine` enforces `Team` vs. `Shared` band boundaries automatically.
- **Role-flag authorization (zero role-name checks):** Administrative capabilities flow through MemberJunction Authorizations (`Administer Spaces`, `Configure Spaces`, `Configure Space Types`, `Close and Reopen Spaces`), while space seats evaluate capability flags on `Space Role Types`.
- **Dual-dialect schema & declarative metadata:** Every SQL Server migration (`migrations/*.sql`) has a split-baked PostgreSQL counterpart (`migrations-pg/*.pg.sql`), covering Priorities/Objectives/KPIs, Outlook/Teams/Google calendar sync bindings, Assistant indexing policies (`in`/`self`/`off`), and member contact privacy controls across `Space`, `SpaceType`, and `SpaceMember`, paired with declarative email templates (`metadata/templates/`), instant/daily/weekly notification types (`metadata/user-notification-types/`), disabled-by-default scheduled digest jobs (`metadata/scheduled-jobs/`), and consolidated application navigation (`metadata/applications/`).
- **Extensible Space Types:** Space types (`Workspace`, `Team`, `Project`, `Working Group`, `Event`, `Community`, `Cohort`) are pure metadata with pluggable server drivers, Angular UI drivers, overview cards, and IS-A subtype support.

---

## Get Started

### Install on a MemberJunction Host

**Requirements** (from [`mj-app.json`](mj-app.json)):
- MemberJunction `>=6.3.0-edge.1 <7.0.0` on SQL Server (`migrations/*.sql`) or PostgreSQL (`migrations-pg/*.pg.sql`)
- [BizApps Common](https://github.com/MemberJunction/bizapps-common) and [BizApps Tasks](https://github.com/MemberJunction/bizapps-tasks)

```bash
mj app install https://github.com/MemberJunction/bizapps-collaboration
```

### Develop, Seed & Test Locally

```bash
# Build all packages and run unit + static-guard test suites
pnpm run build
pnpm test

# Apply database migrations & push metadata during development
pnpm run mj:migrate
pnpm run mj:push

# Seed the public-safe More Cheese (ICF) showcase dataset (100% idempotent)
pnpm run seed:showcase

# Run the live end-to-end GraphQL, 3-persona RLS & Chief of Staff integration suite
pnpm run test:integration:live

# Refresh all 8 HiDPI README & Showcase Guide screenshots (requires running MJExplorer)
pnpm run screenshots:refresh
```

---

## Packages

| Package | Layer | Responsibility |
|---|---|---|
| [`@mj-biz-apps/collaboration-core`](packages/Core/README.md) | L0 | Pure reach rules, dual-band view models, and extension contracts |
| [`@mj-biz-apps/collaboration-entities`](packages/Entities/README.md) | L0 | Generated entity classes, typed GraphQL client, and permission domain |
| [`@mj-biz-apps/collaboration-engine-base`](packages/EngineBase/README.md) | L0 | `BaseEngine` metadata caches and authorization helpers |
| [`@mj-biz-apps/collaboration-actions`](packages/Actions/README.md) | L0 | Server & AI-callable collaboration actions |
| [`@mj-biz-apps/collaboration-core-entities-server`](packages/CoreEntitiesServer/README.md) | Server | Entity server write gates, MJ Docs delegation, drivers, and remote operations |
| [`@mj-biz-apps/collaboration-server`](packages/Server/README.md) | Server | MJAPI server bootstrap and GraphQL resolvers |
| [`@mj-biz-apps/collaboration-ng-widgets`](packages/AngularWidgets/README.md) | L1/L2 | Reusable Angular space widgets for Explorer and external portals |
| [`@mj-biz-apps/collaboration-ng`](packages/Angular/README.md) | L3 | MJ Explorer Collaboration application shell and resource views |

---

## Extend It

Collaboration is designed as a substrate that other MemberJunction Open Apps (such as BizApps Committees or client portals) extend without forking:

1. **Ship a Space Type as metadata** with custom vocabulary, band defaults, settings, and allowed child types.
2. **Register Server & UI Drivers** to add domain validation, overview cards, contributed tabs, and header chips.
3. **Extend `Space` via MemberJunction IS-A** filtered with Collaboration's published `fnCollaborationAccess`.

See [`docs/EXTENSIBILITY_PLAN.md`](docs/EXTENSIBILITY_PLAN.md) for worked examples.

---

## Documentation

| Document | Description |
|---|---|
| **[Notifications & Unified Inbox (`docs/NOTIFICATIONS.md`)](docs/NOTIFICATIONS.md)** | All 9 Collaboration notification types, Space-task deduplication with `bizapps-tasks`, `CollaborationSpaceApprovalDetailPlugin`, NT-1/NT-2 routing, and bell retirement redirect shim |
| **[Built-In Views (`docs/BUILT_IN_VIEWS.md`)](docs/BUILT_IN_VIEWS.md)** | Out-of-the-box Data Explorer views (Spaces Hierarchy, Master-Detail Operations & Cards, Activity Feed, Seat Coverage Pivot, Semantic Content Cluster Map) with stable View IDs and governance controls |
| **[Showcase Guide (`docs/SHOWCASE_GUIDE.md`)](docs/SHOWCASE_GUIDE.md)** | Full International Cheese Federation (ICF) functional, RLS security, and AI walkthrough |
| **[Screenshot Refresh Playbook (`docs/README_SCREENSHOTS_PLAYBOOK.md`)](docs/README_SCREENSHOTS_PLAYBOOK.md)** | Exact two-command Playwright HiDPI refresh workflow & quality checklist |
| **[How Collaboration Works (`docs/HOW_THE_SYSTEM_WORKS.md`)](docs/HOW_THE_SYSTEM_WORKS.md)** | Canonical reach, band, audience, and write-gate specification |
| **[Security Audits & Ingest Disclosure (`docs/security-audits-and-ingest-disclosure.md`)](docs/security-audits-and-ingest-disclosure.md)** | XS-1/XS-7 role audits, XS-2 grant inventory, XS-3 persona probe, XS-8 disclosure |
| **[Extensibility Plan (`docs/EXTENSIBILITY_PLAN.md`)](docs/EXTENSIBILITY_PLAN.md)** | Building plug-in space types, drivers, and IS-A subtypes |
| **[Contributing & Conventions (`CLAUDE.md`)](CLAUDE.md)** | Metadata authoring, performance/caching standards, and MJ Docs vs. Notes rubric |

---

## Built on MemberJunction

BizApps Collaboration is a free [MemberJunction](https://github.com/MemberJunction/MJ) Open App built natively on MemberJunction entities, SQL row-level security, MJ Docs (`MJ: Artifacts`), Conversations, Chief of Staff AI agents, BizApps Common, and BizApps Tasks.

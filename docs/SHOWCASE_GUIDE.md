# BizApps Collaboration — International Cheese Federation (ICF) Showcase Guide

This public walkthrough demonstrates **MemberJunction BizApps Collaboration** end-to-end using the **International Cheese Federation (ICF)** (*More Cheese*) showcase world. Every space, persona, dual-band MJ Doc, Space Chat thread, WBS deliverable, and Chief of Staff prompt below is seeded idempotently via `pnpm run seed:showcase` and verified live against MJAPI via `pnpm run test:integration:live`.

---

## 1. Cast of ICF Personas & Security Boundaries

Collaboration enforces security at the database layer (`fnCollaborationAccess` SQL row-level security) and server entity write gates — never merely by hiding UI controls. The showcase world exercises **three distinct security tiers** over the live GraphQL wire:

| Persona | Email | Role & Seat Assignment | Expected Visibility |
|---|---|---|---|
| **Claire Dubois** *(Presenter)* | `claire.dubois@morecheese.org` | Managing Director, ICF (`Owner` seat, `Team` band across all 6 spaces) | Full access to all 6 spaces, both `Team` and `Shared` MJ Docs, Team-private chats, private notes, and sealed working groups. |
| **Bianca Fonseca** | `bianca.fonseca@morecheese.org` | Head of Technical Standards (`Admin` seat, `Team` band) | Full staff collaboration across Standards Hub, Raw-Milk Working Group, STD-202 Project, and Europe Portal. |
| **Marco Bellini** & **Haruto Yamamoto** | `marco.bellini@morecheese.org`, `haruto.yamamoto@morecheese.org` | ICF Standards & Championship Staff (`Member` / `Admin` seats, `Team` band) | Staff-level collaboration within assigned hubs and working groups. |
| **Lucas Moreau** *(External Reviewer)* | `lucas.moreau@morecheese.org` | Loire Valley Chèvre Collective (`Space Participant` role; `Outside member` seat on `Shared` band) | Sees **only** `Shared` items and `General` conversations in `ICF Global Standards Hub`, inheriting `ICF-STD-202 Net-Weight Labeling 2026`, `ICF Europe & Alpine Chapter Portal`, and `Apprenticeship Cohort`. Sees **zero** `Team` items, **zero** `Team` notes, and **zero** visibility into the sealed `Raw-Milk Aging Rule Working Group`. |
| **Sofia Morales** *(Unaffiliated Observer)* | `sofia.morales@morecheese.org` | Unaffiliated external user (`Space Participant` role, **0 seats**) | Sees **0** private ICF spaces, **0** space items, **0** space notes, and **0** space chats. |

---

## 2. Multi-Space Hub Topology

The ICF showcase demonstrates four top-level spaces across distinct metadata-driven **Space Types** (`Workspace`, `Team`, `Community`, `Cohort`) plus two contrasting child sub-spaces under `ICF Global Standards Hub`:

```mermaid
flowchart LR
  Hub["ICF Global Standards Hub - Workspace"]
  WG["Raw-Milk Aging Rule Working Group - Sealed"]
  STD["ICF-STD-202 Net-Weight Labeling 2026 - Inherits Membership"]
  Champ["2026 World Cheese Championship Ops - Team"]
  Europe["ICF Europe and Alpine Chapter Portal - Community"]
  Cohort["2026 Master Affineur Apprenticeship - Cohort"]

  Hub --> WG
  Hub --> STD
```

![Collaboration Spaces Home — 6 Active ICF Spaces and Open Task Counters](./images/readme/01-collaboration-spaces-home.png)

### Key Architectural Highlights

1. **Workspace Overview & Dual-Band Surface:** Opening `ICF Global Standards Hub` immediately separates `Shared with everyone in this space` (5 people including external reviewer `Lucas Moreau`) from `Team only` (`Internal Risk Assessment — Raw-Milk Regulatory Filing Strategy (Team Draft)`) with one-click audited **Share...** promotion.

![ICF Global Standards Hub Overview](./images/readme/02-space-overview-and-hierarchy.png)

2. **Sealed vs. Inheriting Sub-Spaces:**
   - **`Raw-Milk Aging Rule Working Group`** (`InheritsMembership = false`): Sealed from external reviewers seated on the parent hub. Even though Lucas Moreau sits on `ICF Global Standards Hub`, SQL RLS blocks him from discovering or querying the sealed working group.
   - **`ICF-STD-202 Net-Weight Labeling 2026`** (`InheritsMembership = true`): Automatically extends parent reach down to the active standards revision workstream.

---

## 3. Dual-Band MJ Docs & Fail-Closed Permission Delegation

Instead of uploading static `.md` blobs, Collaboration stores living documents as native, versioned **MJ Docs (`MJ: Artifacts` `Markdown Document` + `MJ: Artifact Versions`)** linked through `SpaceItem.ArtifactVersionID`.

Each document sets `Artifact.DelegateEntityID` (pointing to `MJ_BizApps_Collaboration: Space Items`) and `Artifact.DelegateRecordID` (pointing to its `SpaceItem.ID`). Whenever a user opens a document in the browser, over GraphQL, or via an AI agent, `ArtifactPermissionEngine` delegates authorization to `CollaborationSpaceItemArtifactPermissionDelegate` — failing closed if the caller lacks reach into that Space and Band.

![Dual-Band Files Library — Team vs Shared MJ Docs](./images/readme/03-dual-band-library-mj-docs.png)

Clicking **`ICF-STD-202 Net-Weight & Cut-Wedge Labeling Guidance (v2.0)`** opens the inline **MJ Docs** slide-over studio with interactive document outline, version indicator (`v1`), structured moisture-loss tables, and live presence badges.

![Inline MJ Docs Document Studio — ICF-STD-202](./images/readme/04-mj-docs-document-viewer.png)

---

## 4. Audience-Scoped Conversations, Integrated Work & Roster Governance

### Space Conversations (`General` vs. `Private`)

Spaces support multiple focused conversation threads backed by MemberJunction's `MJ: Conversations` and `MJ: Conversation Details`:
- **`ICF-STD-202 Open Review Discussion` (`Kind = General`):** Open to both ICF staff (`Claire Dubois`, `Bianca Fonseca`) and external standards reviewers (`Lucas Moreau`).
- **`Standards Officers — Internal Team Sync` (`Kind = Private`):** Strictly restricted to staff on the `Team` band.

![Space Conversations — Audience-Scoped Review and Officer Sync](./images/readme/05-space-conversations-and-chat.png)

### Integrated WBS Work Panel (BizApps Tasks)

The **Work** tab surfaces `MJ_BizApps_Tasks: Tasks` deliverables filed into the space via `Space Items` (such as *"Finalize ICF-STD-202 Section 3 moisture-loss table"*, *"Collect Loire Valley & Hokkaido external reviewer sign-offs"*, and the Team-only *"Review DMRI raw-milk pathogen statistical appendix"*).

![Space Work Panel — BizApps Tasks Filed in ICF Global Standards Hub](./images/readme/06-space-work-wbs-tasks.png)

### Capability-Flag Roster

The **People** tab unifies internal staff (`Owner`, `Admin`, `Member`) and outside contributors (`Outside member`) on a single roster where every write and read privilege comes from explicit boolean flags on `Space Role Types`, never string comparisons against role names.

![Space Roster — Unified Staff and External Participant Governance](./images/readme/07-space-roster-and-roles.png)

---

## 5. Chief of Staff AI Collaboration Copilot

Collaboration registers the **`Collaboration Spaces`** skill on MemberJunction's Chief of Staff (`Sage`). Try these live prompts in `/app/chat` as `Claire Dubois`:

- **Space Topology & Sealing Audit (Read-Only):**
  > *"Using the Collaboration Spaces skill, list my active ICF collaboration spaces and note which sub-space under ICF Global Standards Hub is sealed vs inheriting membership. Do not modify any records."*
- **Dual-Band Publication Readiness:**
  > *"Which documents inside ICF Global Standards Hub are still on the Team band versus already published to the Shared band?"*
- **Cross-Space Work Check:**
  > *"Summarize open deliverables and recent discussion topics across my active ICF collaboration spaces."*

![Chief of Staff Collaboration Copilot — Live Grounded Briefing](./images/readme/08-chief-of-staff-collaboration-copilot.png)

---

## 6. Live Integration & Security Verification Matrix

Run `pnpm run test:integration:live` against your local `MJAPI` (`http://localhost:4135`) to execute all **7 live verification checks**:

| Check | Pillar | What Is Proven Live |
|---|---|---|
| **L1** | CRUD Lifecycle | Creates a temporary root Space + sealed child Space + `Owner` seat via real server entity classes and write gates. |
| **L2** | Dual-Band MJ Docs | Creates a `Team`-band MJ Doc (`Artifact` + `ArtifactVersion` + `SpaceItem` with `DelegateEntityID`/`DelegateRecordID`) and `Team` Space Note, asserting **0** visibility leak to external reviewer `Lucas Moreau`. |
| **L3** | Clean Teardown | Removes every temporary test Space, Member, Item, Note, ArtifactVersion, and Artifact cleanly. |
| **R1** | GraphQL Wire RLS — Owner | `Claire Dubois` reads all 6 spaces, sealed working group, and both `Team` + `Shared` items over GraphQL. |
| **R2** | GraphQL Wire RLS — Outside Member | `Lucas Moreau` (`Space Participant`) reads `Shared` items only — **0** `Team` items, **0** `Team` notes, sealed working group hidden. |
| **R3** | GraphQL Wire RLS — Unaffiliated Outsider | `Sofia Morales` (0 seats) reads **0** private spaces, **0** space items, **0** notes, and **0** chats over GraphQL. |
| **AI1** | Live-LLM Chief of Staff | Executes real `RunAIAgent` against the `Collaboration Spaces` skill and asserts grounded ICF facts (`ICF Global Standards Hub`, sealed working group, inheriting project) with **0** unintended mutations. |

---

## 7. Reproducing This Showcase

```bash
# 1. Seed (or re-seed idempotently) the ICF Collaboration dataset
pnpm run seed:showcase

# 2. Verify CRUD, 3-persona GraphQL wire RLS & live-LLM Chief of Staff
pnpm run test:integration:live

# 3. Regenerate all 8 HiDPI screenshots (requires MJExplorer running on :4205)
pnpm run screenshots:refresh
```

For screenshot refresh troubleshooting and targeted capture options, see [`README_SCREENSHOTS_PLAYBOOK.md`](README_SCREENSHOTS_PLAYBOOK.md).

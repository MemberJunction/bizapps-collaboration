# Built-In Data Explorer Views — BizApps Collaboration

BizApps Collaboration ships **5 tenant-agnostic Layer 2 built-in `MJ: User Views`** out of the box so workspace owners, operations teams, and administrators can explore multi-space hierarchies, audit dual-band rosters and items, follow cross-space activity feeds, and cluster vectorized space content directly in **MemberJunction Data Explorer**.

> For the 3-layer built-in views architecture, ownership contract, security model, and authoring standard, see the MemberJunction Core guide: **[`guides/BUILT_IN_VIEWS_GUIDE.md`](https://github.com/MemberJunction/MJ/blob/next/guides/BUILT_IN_VIEWS_GUIDE.md)**.

---

## Collaboration Workflows Covered

1. **Multi-Space Taxonomy & Inheritance (`MJ_BizApps_Collaboration: Spaces`)** — Explore root spaces alongside nested sealed and inheriting sub-spaces in a searchable left-to-right `Hierarchy` tree, or flip to `Grid` to expand recursively into sub-spaces, members, and dual-band items.
2. **Space Operations & Visual Directory (`MJ_BizApps_Collaboration: Spaces`)** — Manage spaces from one Master-Detail `Grid` (with priority and AI-retrieval badges plus inline tabs for `Sub-Spaces`, `Space Members`, `Space Items`, `Space Chats`, `Space Grants`, and `Space Notes`), or switch to a `SpaceType`-grouped masonry `Cards` directory.
3. **Cross-Space Activity Stream (`MJ_BizApps_Collaboration: Space Notice Events`)** — Monitor announcements, approvals, mentions, replies, shares, status changes, and tasks in a day-segmented chronological `Timeline` feed.
4. **Dual-Band Seat & Role Coverage (`MJ_BizApps_Collaboration: Space Members`)** — Audit active `Team` (internal) vs. `Shared` (external/member) seat allocation across every space and role in a data-bar `Pivot` matrix with click-to-drill-down.
5. **Semantic Content Discovery (`MJ_BizApps_Collaboration: Space Items`)** — Analyze vectorized Space Items (indexed via `metadata/entity-documents/.collaboration-entity-documents.json`) in a 2D K-Means `Cluster` map with convex hulls, semantic labels, and outlier callouts, or flip to `Grid` to inspect `Item Uses` and `Share Notices`.

---

## Built-In Views Catalog

Declarative metadata lives in [`metadata/user-views/.builtin-views.json`](../metadata/user-views/.builtin-views.json) with paired `UI`-role read-only permissions in [`metadata/resource-permissions/.builtin-views-permissions.json`](../metadata/resource-permissions/.builtin-views-permissions.json).

| # | Entity | View Name | Primary Modality | Key Capabilities | Stable View ID | Deep Link |
|---|---|---|---|---|---|---|
| 1 | `MJ_BizApps_Collaboration: Spaces` | **Spaces — Organization Hierarchy Tree** | `Hierarchy` (+ `Grid`) | Left-to-right `ParentID` card tree (`IconClass`, `Color`, search, depth 3), plus `Grid` Master-Detail (`Sub-Spaces` self-hierarchy, `Space Members`, `Space Items`) | `5ECADDFB-2F6D-4D44-8A6E-75DCF00E57E4` | `/app/data-explorer/Data?entity=MJ_BizApps_Collaboration%3A%20Spaces&viewId=5ECADDFB-2F6D-4D44-8A6E-75DCF00E57E4` |
| 2 | `MJ_BizApps_Collaboration: Spaces` | **Spaces — Directory & Operations Console** | `Grid` (+ `Cards`) | Priority & `AgentRetrieval` badges, sticky totals, 7-panel Master-Detail (`Space Summary`, `Sub-Spaces`, `Space Members`, `Space Items`, `Space Chats`, `Space Grants`, `Space Notes`), plus `SpaceType`-grouped `Cards` switch | `197076B3-E2AB-44A3-8C90-57710DDBBBD2` | `/app/data-explorer/Data?entity=MJ_BizApps_Collaboration%3A%20Spaces&viewId=197076B3-E2AB-44A3-8C90-57710DDBBBD2` |
| 3 | `MJ_BizApps_Collaboration: Space Notice Events` | **Space Notice Events — Activity Feed** | `Timeline` | Day-segmented vertical `Timeline` (`EventTimestamp`, colored by `EventKind`) across reachable spaces with full audit `GridState` | `34BF8E51-EC6A-4A84-A6A4-E5632D62A1C3` | `/app/data-explorer/Data?entity=MJ_BizApps_Collaboration%3A%20Space%20Notice%20Events&viewId=34BF8E51-EC6A-4A84-A6A4-E5632D62A1C3` |
| 4 | `MJ_BizApps_Collaboration: Space Members` | **Space Members — Seat & Band Coverage Matrix** | `Pivot` | Active seats (`Status = Active`) cross-tabulated by `Space → SpaceRoleType × Band` with `distinct-columns` data bars and `% of Row` share | `2E5D0981-5ADD-47C0-A42A-9070673EB711` | `/app/data-explorer/Data?entity=MJ_BizApps_Collaboration%3A%20Space%20Members&viewId=2E5D0981-5ADD-47C0-A42A-9070673EB711` |
| 5 | `MJ_BizApps_Collaboration: Space Items` | **Space Items — Semantic Content Cluster Map** | `Cluster` (+ `Grid`) | 2D K-Means semantic cluster map (`k=5`, convex hulls, semantic labels, outlier callouts) over vectorized `Space Items`, plus `Grid` Master-Detail into `Item Uses` and `Share Notices` | `E1805959-A0A6-4F73-B412-B199BDE591F7` | `/app/data-explorer/Data?entity=MJ_BizApps_Collaboration%3A%20Space%20Items&viewId=E1805959-A0A6-4F73-B412-B199BDE591F7` |

---

## Security, Administration & Customization

- **Fail-Closed Space & Band Reach (`fnCollaborationAccess`):** Every built-in view is owned by the platform `System` user (`not.set@nowhere.com`) and shared read-only with the `UI` role (`PermissionLevel = View`). All queries, cluster maps, pivots, and Master-Detail panels evaluate the signed-in user's exact SQL row-level security reach and dual-band (`Team` vs. `Shared`) permissions — external participants never see `Team`-band items, chats, or sealed sub-spaces.
- **Hide a View Globally:** Administrators (`User.Type = 'Owner'`) can open **Data Explorer → Configure View → Properties** and set **`IsShared = false`** to turn off any built-in view for non-owner users without deleting the record.
- **Restrict to Specific Roles:** Open **Configure View → Sharing** (`MJ: Resource Permissions`), revoke the `UI` role grant, and assign `View` only to designated administrative or internal roles.
- **Customize Upgrade-Safely (`Save As`):** Open any built-in view and click **Save As** to save a custom organizational copy while leaving shipped metadata upgrade-safe.

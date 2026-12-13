---
'@mj-biz-apps/collaboration-core': minor
'@mj-biz-apps/collaboration-engine-base': minor
'@mj-biz-apps/collaboration-entities': minor
'@mj-biz-apps/collaboration-core-entities-server': minor
'@mj-biz-apps/collaboration-server': minor
---

Add dual-dialect SQL Server and PostgreSQL migrations for `Space`, `SpaceType`, and `SpaceMember` covering Priorities/Objectives/KPIs (`PriorityLevel`, `ObjectiveSummary`, `KpiTargetSummary`), Outlook/Teams calendar sync bindings (`CalendarSyncProvider`, `CalendarSyncBindingID`), Assistant indexing policy (`in`/`self`/`off`), and contact privacy controls (`ContactPrivacyLevel`, `ContactPrivacyMode`, `HideContactEmailFromParticipants`), alongside lockstep entity/GraphQL schemas, split-bake v1 PG parity across `migrations-pg/*.pg.sql`, `Collaboration: Weekly Digest` notification type wiring, `Collaboration: Space Invite` `templateData` binding, disabled-by-default scheduled digest jobs, and consolidated `DefaultNavItems` metadata.

-- @mj-pg-provenance: split-bake v1 source=V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql source-sha256=080a7e24174015024d8c74958fbbb0cb6916911f120e3b4b368539396cf96d9b mode=baked
-- ============================================================================
-- MemberJunction PostgreSQL Migration — V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql
-- Split-and-regenerate with INLINE NATIVE CodeGen baking: hand-written DDL transpiled
-- (AST dialect), metadata DML inline, and CodeGen objects (views/sprocs/triggers/grants)
-- baked natively from `mj codegen`. Applies standalone via `mj migrate` — no deploy codegen.
-- ============================================================================

-- None required: UUID defaults use the built-in gen_random_uuid() (PostgreSQL 13+).
CREATE SCHEMA IF NOT EXISTS "__mj_bizappscollaboration";
SET search_path TO "__mj_bizappscollaboration", public;
SET standard_conforming_strings = on;

ALTER TABLE "__mj_bizappscollaboration"."Space"
  ADD COLUMN "PriorityLevel" VARCHAR(20) NOT NULL DEFAULT (
    'Normal'
  ),
  ADD COLUMN "ObjectiveSummary" VARCHAR(500) NULL,
  ADD COLUMN "KpiTargetSummary" VARCHAR(500) NULL,
  ADD COLUMN "CalendarSyncProvider" VARCHAR(20) NOT NULL DEFAULT (
    'None'
  ),
  ADD COLUMN "CalendarSyncBindingID" VARCHAR(450) NULL,
  ADD COLUMN "AssistantIndexingPolicy" VARCHAR(20) NOT NULL DEFAULT (
    'Included'
  ),
  ADD COLUMN "ContactPrivacyLevel" VARCHAR(20) NOT NULL DEFAULT (
    'Standard'
  ),
  ADD CONSTRAINT "CK_Space_PriorityLevel" CHECK ("PriorityLevel" = 'Low'
  OR "PriorityLevel" = 'Normal'
  OR "PriorityLevel" = 'High'
  OR "PriorityLevel" = 'Critical'),
  ADD CONSTRAINT "CK_Space_CalendarSyncProvider" CHECK ("CalendarSyncProvider" = 'None'
  OR "CalendarSyncProvider" = 'Outlook'
  OR "CalendarSyncProvider" = 'Teams'
  OR "CalendarSyncProvider" = 'Google'),
  ADD CONSTRAINT "CK_Space_AssistantIndexingPolicy" CHECK ("AssistantIndexingPolicy" = 'Included'
  OR "AssistantIndexingPolicy" = 'Self Only'
  OR "AssistantIndexingPolicy" = 'Excluded'),
  ADD CONSTRAINT "CK_Space_ContactPrivacyLevel" CHECK ("ContactPrivacyLevel" = 'Standard'
  OR "ContactPrivacyLevel" = 'Team Only'
  OR "ContactPrivacyLevel" = 'Private')
 /* ============================================================================= */ /* Migration: V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql */ /* Adds Space/SpaceType/SpaceMember schema support for: */ /*   1. Priorities, Objectives / OKRs / Key Results, and KPI targets */ /*   2. Outlook / Teams / Google calendar sync bindings */ /*   3. Assistant indexing policy ('Included' / 'Self Only' / 'Excluded') defaults and overrides */ /*   4. Contact privacy levels and participant email visibility controls */ /* ============================================================================= */ /* 1. Space additions */;

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."PriorityLevel" IS 'Execution priority tier for the space (Low, Normal, High, or Critical).';

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."ObjectiveSummary" IS 'Summary of top-level objectives and OKRs / Key Results anchored to this space.';

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."KpiTargetSummary" IS 'Summary of KPI targets and measurable outcomes tracked for this space.';

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."CalendarSyncProvider" IS 'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).';

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."CalendarSyncBindingID" IS 'External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.';

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."AssistantIndexingPolicy" IS 'Assistant indexing policy governing vector/search scope: Included (included across ancestor/peer retrieval), Self Only (indexed only when querying this space directly), or Excluded (excluded from assistant indexing).';

COMMENT ON COLUMN "__mj_bizappscollaboration"."Space"."ContactPrivacyLevel" IS 'Contact privacy visibility policy for members in this space (Standard, Team Only, or Private).';

ALTER TABLE "__mj_bizappscollaboration"."SpaceType"
  ADD COLUMN "DefaultAssistantIndexingPolicy" VARCHAR(20) NOT NULL DEFAULT (
    'Included'
  ),
  ADD COLUMN "DefaultContactPrivacyLevel" VARCHAR(20) NOT NULL DEFAULT (
    'Standard'
  ),
  ADD CONSTRAINT "CK_SpaceType_DefaultAssistantIndexingPolicy" CHECK ("DefaultAssistantIndexingPolicy" = 'Included'
  OR "DefaultAssistantIndexingPolicy" = 'Self Only'
  OR "DefaultAssistantIndexingPolicy" = 'Excluded'),
  ADD CONSTRAINT "CK_SpaceType_DefaultContactPrivacyLevel" CHECK ("DefaultContactPrivacyLevel" = 'Standard'
  OR "DefaultContactPrivacyLevel" = 'Team Only'
  OR "DefaultContactPrivacyLevel" = 'Private')
 /* 2. SpaceType defaults */;

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceType"."DefaultAssistantIndexingPolicy" IS 'Default AssistantIndexingPolicy applied when creating new spaces of this type (Included, Self Only, or Excluded).';

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceType"."DefaultContactPrivacyLevel" IS 'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, Team Only, or Private).';

ALTER TABLE "__mj_bizappscollaboration"."SpaceMember"
  ADD COLUMN "ContactPrivacyMode" VARCHAR(20) NOT NULL DEFAULT (
    'Inherit'
  ),
  ADD COLUMN "HideContactEmailFromParticipants" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD CONSTRAINT "CK_SpaceMember_ContactPrivacyMode" CHECK ("ContactPrivacyMode" = 'Inherit'
  OR "ContactPrivacyMode" = 'Team Only'
  OR "ContactPrivacyMode" = 'Private')
 /* 3. SpaceMember contact privacy overrides */;

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceMember"."ContactPrivacyMode" IS 'Member-level contact privacy override within the space (Inherit, Team Only, or Private).';

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceMember"."HideContactEmailFromParticipants" IS 'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.';

/* Seed Hierarchy.IsHierarchy on legacy self-referencing FK MJ_BizApps_Collaboration: Spaces.ParentID */
UPDATE "__mj"."EntityField" SET "Configuration" = '{"Hierarchy":{"IsHierarchy":true}}'
WHERE
  "ID" = '5948F19F-70AA-49F4-BB6B-1FB059507477'
  AND (
    "Configuration" IS NULL OR "Configuration" = ''
  );

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '511209d7-0094-4aa9-a563-fd12a33a6f4a' OR ("EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND "Name" = 'DefaultAssistantIndexingPolicy')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('511209d7-0094-4aa9-a563-fd12a33a6f4a', '01596359-EC4B-449C-BA16-316DE4B92A4E' /* Entity: MJ_BizApps_Collaboration: Space Types */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'), 'DefaultAssistantIndexingPolicy', 'Default Assistant Indexing Policy', 'Default AssistantIndexingPolicy applied when creating new spaces of this type (Included, Self Only, or Excluded).', 'nvarchar', 40, 0, 0, FALSE, 'Included', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'f5c82984-7bf7-4801-8893-2222f1515e3a' OR ("EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND "Name" = 'DefaultContactPrivacyLevel')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('f5c82984-7bf7-4801-8893-2222f1515e3a', '01596359-EC4B-449C-BA16-316DE4B92A4E' /* Entity: MJ_BizApps_Collaboration: Space Types */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'), 'DefaultContactPrivacyLevel', 'Default Contact Privacy Level', 'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, Team Only, or Private).', 'nvarchar', 40, 0, 0, FALSE, 'Standard', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '0f0607f8-7ef2-4fc5-8c79-1901bf7f2130' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'PriorityLevel')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0f0607f8-7ef2-4fc5-8c79-1901bf7f2130', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'PriorityLevel', 'Priority Level', 'Execution priority tier for the space (Low, Normal, High, or Critical).', 'nvarchar', 40, 0, 0, FALSE, 'Normal', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '60d07802-6274-45c7-9b3b-13640e7c3ddb' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ObjectiveSummary')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('60d07802-6274-45c7-9b3b-13640e7c3ddb', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ObjectiveSummary', 'Objective Summary', 'Summary of top-level objectives and OKRs / Key Results anchored to this space.', 'nvarchar', 1000, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'e456c712-e684-46da-b359-862ce0945251' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'KpiTargetSummary')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('e456c712-e684-46da-b359-862ce0945251', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'KpiTargetSummary', 'Kpi Target Summary', 'Summary of KPI targets and measurable outcomes tracked for this space.', 'nvarchar', 1000, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '1ab7c83d-8bbf-41c6-bde4-b5f2baa45072' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'CalendarSyncProvider')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1ab7c83d-8bbf-41c6-bde4-b5f2baa45072', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'CalendarSyncProvider', 'Calendar Sync Provider', 'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).', 'nvarchar', 40, 0, 0, FALSE, 'None', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'ed6ff111-2129-46e4-9b9c-2a3257065afd' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'CalendarSyncBindingID')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('ed6ff111-2129-46e4-9b9c-2a3257065afd', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'CalendarSyncBindingID', 'Calendar Sync Binding ID', 'External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.', 'nvarchar', 900, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'd087dc8d-ab37-4fcb-9872-3f84383a1567' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'AssistantIndexingPolicy')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('d087dc8d-ab37-4fcb-9872-3f84383a1567', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'AssistantIndexingPolicy', 'Assistant Indexing Policy', 'Assistant indexing policy governing vector/search scope: Included (included across ancestor/peer retrieval), Self Only (indexed only when querying this space directly), or Excluded (excluded from assistant indexing).', 'nvarchar', 40, 0, 0, FALSE, 'Included', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'b65c5025-f4ca-4c9f-a38e-090c724bb254' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ContactPrivacyLevel')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('b65c5025-f4ca-4c9f-a38e-090c724bb254', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ContactPrivacyLevel', 'Contact Privacy Level', 'Contact privacy visibility policy for members in this space (Standard, Team Only, or Private).', 'nvarchar', 40, 0, 0, FALSE, 'Standard', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'de74973c-b1e5-4e49-9eb2-b5a0b4ddb8fb' OR ("EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND "Name" = 'ContactPrivacyMode')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('de74973c-b1e5-4e49-9eb2-b5a0b4ddb8fb', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' /* Entity: MJ_BizApps_Collaboration: Space Members */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'), 'ContactPrivacyMode', 'Contact Privacy Mode', 'Member-level contact privacy override within the space (Inherit, Team Only, or Private).', 'nvarchar', 40, 0, 0, FALSE, 'Inherit', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'd7f11100-a685-4cc6-8615-19615e50cdf3' OR ("EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND "Name" = 'HideContactEmailFromParticipants')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('d7f11100-a685-4cc6-8615-19615e50cdf3', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' /* Entity: MJ_BizApps_Collaboration: Space Members */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'), 'HideContactEmailFromParticipants', 'Hide Contact Email From Participants', 'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.', 'bit', 1, 1, 0, FALSE, '(0)', FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

/* SQL text to sync 8 entity field value row(s) for entity field ID E8A10004-4F50-4A6B-8C9D-0E1F2A3B4C51 */
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'F9E10007-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 2, "Source" = 'Check'
WHERE
  "ID" = 'F9E10006-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10003-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10004-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 5, "Source" = 'Check'
WHERE
  "ID" = 'F9E10001-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 6, "Source" = 'Check'
WHERE
  "ID" = 'F9E10002-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 7, "Source" = 'Check'
WHERE
  "ID" = 'F9E10008-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 8, "Source" = 'Check'
WHERE
  "ID" = 'F9E10005-4F50-4A6B-8C9D-0E1F2A3B4C51';

/* SQL text to sync 2 entity field value row(s) for entity field ID E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10009-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10010-4F50-4A6B-8C9D-0E1F2A3B4C51';

/* SQL text to sync 4 entity field value row(s) for entity field ID E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53 */
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'F9E30004-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 2, "Source" = 'Check'
WHERE
  "ID" = 'F9E30001-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E30003-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 4, "Source" = 'Check'
WHERE
  "ID" = 'F9E30002-4F50-4A6B-8C9D-0E1F2A3B4C53';

/* SQL text to sync 2 entity field value row(s) for entity field ID E8A30009-4F50-4A6B-8C9D-0E1F2A3B4C53 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E30005-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E30006-4F50-4A6B-8C9D-0E1F2A3B4C53';

/* SQL text to sync 3 entity field value row(s) for entity field ID 511209D7-0094-4AA9-A563-FD12A33A6F4A */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'b518766a-bfba-4c4f-a55d-77e47e31bc70',
    '511209D7-0094-4AA9-A563-FD12A33A6F4A',
    1,
    'Excluded',
    'Excluded',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '88bd528c-cb25-41af-9e2f-62d79e772b36',
    '511209D7-0094-4AA9-A563-FD12A33A6F4A',
    2,
    'Included',
    'Included',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '030f34af-dff1-4c25-ae41-7516d6b9800b',
    '511209D7-0094-4AA9-A563-FD12A33A6F4A',
    3,
    'Self Only',
    'Self Only',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID 511209D7-0094-4AA9-A563-FD12A33A6F4A */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = '511209D7-0094-4AA9-A563-FD12A33A6F4A';

/* SQL text to sync 3 entity field value row(s) for entity field ID F5C82984-7BF7-4801-8893-2222F1515E3A */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'aa3fbcef-c12b-4def-8c48-27c4135bd8d0',
    'F5C82984-7BF7-4801-8893-2222F1515E3A',
    1,
    'Private',
    'Private',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'e5fd254c-736f-4bcf-985e-b38c07f02d18',
    'F5C82984-7BF7-4801-8893-2222F1515E3A',
    2,
    'Standard',
    'Standard',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'e9cb2bf8-0f61-4484-a5cd-4372913c32d3',
    'F5C82984-7BF7-4801-8893-2222F1515E3A',
    3,
    'Team Only',
    'Team Only',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID F5C82984-7BF7-4801-8893-2222F1515E3A */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = 'F5C82984-7BF7-4801-8893-2222F1515E3A';

/* SQL text to sync 3 entity field value row(s) for entity field ID A547E641-F873-405E-8B16-889981DFE331 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '42CEAB23-C947-4112-9B4A-D7E70B45A591';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A67D88AC-5B9A-4FFF-91C3-5A984BAB3040';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A6D206E6-69F3-4D42-A420-B2EF35C7733E';

/* SQL text to sync 2 entity field value row(s) for entity field ID F8CEF3B6-E595-4B00-848A-0467C4DD4C49 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '211465B8-9586-44B6-BF49-C70A1703D4ED';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '26E7B763-87FE-4C44-A45D-03A609B4582D';

/* SQL text to sync 3 entity field value row(s) for entity field ID 7045CA4F-EF10-44C4-8F26-3A40537ADE62 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '20BAD76A-ED31-4549-8A0C-F2CE6C7FCF23';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'CF89F66A-1074-4F4D-91CD-036DD5C952C4';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '903FF30B-3218-499F-9D98-E75626FA3426';

/* SQL text to sync 2 entity field value row(s) for entity field ID 1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A5058DD6-83A3-4AC1-8C45-57E91A75480F';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '3724B52E-D4BB-4533-8B63-9B99F4E2570B';

/* SQL text to sync 3 entity field value row(s) for entity field ID 4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'B1E149BA-553B-4AAE-9CDA-98C4E98927E3';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '4D3CD44A-ADF4-4067-A777-9921A839D7D0';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '0AE5193E-3223-40F5-A825-CD837AC68EA6';

/* SQL text to sync 2 entity field value row(s) for entity field ID D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'D1069379-1134-4120-B478-3E17F1CDDE26';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '89B90D19-E3E0-4796-905D-60B63371C474';

/* SQL text to sync 2 entity field value row(s) for entity field ID B1000007-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'C1000002-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 2, "Source" = 'Check'
WHERE
  "ID" = 'C1000001-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 2 entity field value row(s) for entity field ID B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C1000003-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C1000004-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 4 entity field value row(s) for entity field ID B1000018-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'C1000007-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C1000006-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 3, "Source" = 'Check'
WHERE
  "ID" = 'C1000008-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 4, "Source" = 'Check'
WHERE
  "ID" = 'C1000005-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 2 entity field value row(s) for entity field ID 12BE73D4-06F7-4830-B2CF-4A30F73B74C7 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'FFB095F7-0CA9-4866-9722-D5894510CAA5';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'E64AB2CE-62E4-41A6-B7D8-D1D164F4CE7C';

/* SQL text to sync 3 entity field value row(s) for entity field ID F1850061-8742-4CC6-A6C9-FCCF557D9EB1 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C42A8810-91E1-427E-B822-7ADCC0F3C6BE';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F6016A18-9615-475F-9924-E10E8B188CCA';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '3CB0DA6E-EAE7-4B2F-9228-C9B9DB1C0A22';

/* SQL text to sync 3 entity field value row(s) for entity field ID 6ECC450C-640C-4F79-94D9-641AA433D358 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '05ACCD79-D34A-44EE-AC5A-F2FAD89175FA';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '49D441F6-3828-44FF-B389-51933BFB7FA4';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'DE02FFFD-5847-4641-A3B2-1312D6DEC043';

/* SQL text to sync 4 entity field value row(s) for entity field ID 0F0607F8-7EF2-4FC5-8C79-1901BF7F2130 */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '8ff96841-0854-4c01-b259-20965b44ab0f',
    '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130',
    1,
    'Critical',
    'Critical',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '32685825-7c8c-40d6-836c-c778d9477d83',
    '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130',
    2,
    'High',
    'High',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'cf4b8abd-60bf-4a8f-b809-ab5197ef423b',
    '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130',
    3,
    'Low',
    'Low',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '3858354f-944a-4695-a13c-71464cd5df69',
    '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130',
    4,
    'Normal',
    'Normal',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID 0F0607F8-7EF2-4FC5-8C79-1901BF7F2130 */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130';

/* SQL text to sync 4 entity field value row(s) for entity field ID 1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072 */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '63dc7f74-05f4-46f2-be32-16dcc3684fe1',
    '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072',
    1,
    'Google',
    'Google',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '0502c6e0-836a-4be1-9a04-93cd7ef194d5',
    '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072',
    2,
    'None',
    'None',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '7d65d459-a601-4651-8b39-d7f259a4e914',
    '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072',
    3,
    'Outlook',
    'Outlook',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '899ad442-07aa-4ab4-b9a4-b8f25bb9b031',
    '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072',
    4,
    'Teams',
    'Teams',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID 1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072 */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072';

/* SQL text to sync 3 entity field value row(s) for entity field ID D087DC8D-AB37-4FCB-9872-3F84383A1567 */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'c49948ce-db79-4d35-a43d-ac30cfe3e67f',
    'D087DC8D-AB37-4FCB-9872-3F84383A1567',
    1,
    'Excluded',
    'Excluded',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '340e2fa2-c4a7-4be7-9893-9af94395fc79',
    'D087DC8D-AB37-4FCB-9872-3F84383A1567',
    2,
    'Included',
    'Included',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '83649b08-23b6-41f3-80d6-a8dcb7ef97c3',
    'D087DC8D-AB37-4FCB-9872-3F84383A1567',
    3,
    'Self Only',
    'Self Only',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID D087DC8D-AB37-4FCB-9872-3F84383A1567 */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = 'D087DC8D-AB37-4FCB-9872-3F84383A1567';

/* SQL text to sync 3 entity field value row(s) for entity field ID B65C5025-F4CA-4C9F-A38E-090C724BB254 */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '58bb9bda-b95a-4c11-b1c3-52aad7d61651',
    'B65C5025-F4CA-4C9F-A38E-090C724BB254',
    1,
    'Private',
    'Private',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '61e4410b-fc47-43ac-97a4-0e82fd22d969',
    'B65C5025-F4CA-4C9F-A38E-090C724BB254',
    2,
    'Standard',
    'Standard',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'b68cfb79-6ed4-4781-aacf-7f7e30d7d16d',
    'B65C5025-F4CA-4C9F-A38E-090C724BB254',
    3,
    'Team Only',
    'Team Only',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID B65C5025-F4CA-4C9F-A38E-090C724BB254 */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = 'B65C5025-F4CA-4C9F-A38E-090C724BB254';

/* SQL text to sync 4 entity field value row(s) for entity field ID A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '14A8A02A-D14B-4902-B841-E476BBF478B1';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '34425842-E27B-4BC1-B6A7-8920D4AE03BA';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '49D4845C-3432-48D8-8B53-760A7B468D7E';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'D40C8FF6-EC0B-488A-9CC7-2464A132601D';

/* SQL text to sync 2 entity field value row(s) for entity field ID D3FF7771-EEB6-46D1-A1CF-7D5977142EE1 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '8B2F8EAB-1940-49C9-ACFE-A33B6DEF2571';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C2663101-D5A7-4570-BCFD-C03F6F7AA6FB';

/* SQL text to sync 2 entity field value row(s) for entity field ID AD6A55D3-8F26-4D9F-A277-3C8E92755BA9 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '19E0604E-7013-4157-BC7C-F0D7FA1684E1';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A62336B0-CF07-4F19-9C1F-84DF920EA648';

/* SQL text to sync 2 entity field value row(s) for entity field ID 8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'E2BE5CAA-D037-44CA-8223-AF7A10A06C22';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '3C6B9EB2-4193-495C-9A0A-08D718A1509D';

/* SQL text to sync 2 entity field value row(s) for entity field ID 17968F2E-12CB-4FFE-91A5-CAAD3446A8F6 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'BE024823-010F-4513-851F-B25954B79067';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '97F7F262-104A-4089-830E-5A56DA505751';

/* SQL text to sync 3 entity field value row(s) for entity field ID 0E14CF05-6787-4C37-88D8-25C8D644436C */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'DD2DCED3-D1E3-45AC-B4D8-7EAE7B4E28C7';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '4F93C090-E122-4983-B84E-EF6AABDCEFD7';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '46AB90E4-8034-4DAA-B4A2-D8CFAAFC0C2A';

/* SQL text to sync 3 entity field value row(s) for entity field ID DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB */
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '8049f5d7-230d-4ba1-83a5-791975653548',
    'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB',
    1,
    'Inherit',
    'Inherit',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    '8553ce39-2e78-4b77-8149-a1c8ce0adee7',
    'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB',
    2,
    'Private',
    'Private',
    'Check',
    NOW(),
    NOW()
  );
INSERT INTO "__mj"."EntityFieldValue" (
  "ID",
  "EntityFieldID",
  "Sequence",
  "Value",
  "Code",
  "Source",
  "__mj_CreatedAt",
  "__mj_UpdatedAt"
)
VALUES
  (
    'b23ea259-7a42-49a3-ae4d-d72ea7b34eff',
    'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB',
    3,
    'Team Only',
    'Team Only',
    'Check',
    NOW(),
    NOW()
  );

/* SQL text to update ValueListType for entity field ID DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB */
UPDATE "__mj"."EntityField" SET "ValueListType" = 'List'
WHERE
  "ID" = 'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB';

/* SQL text to sync 2 entity field value row(s) for entity field ID 26914BFF-EE45-4659-825C-C8FC1871D1C1 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '838771A4-ED8B-4161-9A69-FEE13F1A9AD0';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'E7B830BF-0340-4F0E-A839-DCC7E30B2460';

/* SQL text to sync 7 entity field value row(s) for entity field ID B6D77525-17FC-45C7-8F09-832D53239799 */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '202341D4-9094-4C1C-9527-855E9B40E3DE';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'B443309A-84AE-427E-AC8B-6206142FF490';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'D82DAB23-A5A7-49D1-A79B-B07BB943E215';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '6AC4D86E-6597-4CF8-8974-3298DCD21DFD';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '1DE03D24-7456-4F28-890C-B25221ED8E5D';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '757236CF-1F09-47CB-976B-736DF03157A3';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F21F075F-1DDB-4C87-8C4B-6016ED56255E';

/* SQL text to sync 2 entity field value row(s) for entity field ID 304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C */
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '73F66846-7CEE-43E3-98F9-B03DF7516D54';
UPDATE "__mj"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '7F501955-6A94-44F9-9B18-BBD91B67EBAA';

/* Deterministic search-flag hygiene — clear AllowUserSearchAPI */
UPDATE "__mj"."Entity" SET "AllowUserSearchAPI" = FALSE
WHERE
  "ID" IN (
    SELECT
      "e"."ID"
    FROM "__mj"."Entity" AS "e"
    WHERE
      "e"."AllowUserSearchAPI" = TRUE
      AND "e"."AutoUpdateAllowUserSearchAPI" = TRUE
      AND "e"."VirtualEntity" = FALSE
      AND COALESCE("e"."FullTextSearchEnabled", FALSE) = FALSE
      AND "e"."SchemaName" IN ('__mj_BizAppsCollaboration')
      AND NOT "e"."SchemaName" IN ('sys', 'staging', 'dbo', '__mj')
      AND NOT EXISTS(
        SELECT
          1
        FROM "__mj"."EntityField" AS "f2"
        WHERE
          "f2"."EntityID" = "e"."ID" AND "f2"."IncludeInUserSearchAPI" = TRUE
      )
  );

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityRelationship" WHERE "ID" = '2eb22bfb-2005-4036-9ff3-7668228a0b2a' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND "RelatedEntityJoinField" = 'TargetEntityID')) THEN
    INSERT INTO "__mj"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2eb22bfb-2005-4036-9ff3-7668228a0b2a', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'TargetEntityID', 'One To Many', TRUE, TRUE, 139, NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityRelationship" WHERE "ID" = 'a6cbf093-132e-42c0-88f1-19ba8c5a3913' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "RelatedEntityJoinField" = 'TargetEntityID')) THEN
    INSERT INTO "__mj"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('a6cbf093-132e-42c0-88f1-19ba8c5a3913', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'TargetEntityID', 'One To Many', TRUE, TRUE, 140, NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '2c4d71f5-d3e2-49e5-82d8-30b3cddc7c3b' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'ConversationDetail')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2c4d71f5-d3e2-49e5-82d8-30b3cddc7c3b', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' /* Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'), 'ConversationDetail', 'Conversation Detail', NULL, 'nvarchar', 200, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'c6ccbed0-9b9a-4e82-912f-5eb8d4806b0d' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'AgentRun')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('c6ccbed0-9b9a-4e82-912f-5eb8d4806b0d', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' /* Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'), 'AgentRun', 'Agent Run', NULL, 'nvarchar', 510, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'fc3e7f78-6985-469c-b904-bbbd463a1ef4' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'RootParentID')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('fc3e7f78-6985-469c-b904-bbbd463a1ef4', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'RootParentID', 'Root Parent ID', NULL, 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'ef69086a-ed5b-44e0-9131-6eb8dd228490' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDDepth')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('ef69086a-ed5b-44e0-9131-6eb8dd228490', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDDepth', 'Parent ID Depth', NULL, 'int', 4, 10, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '44a53d6a-1f6d-4e2e-9374-5e29dc56c890' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDPath')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('44a53d6a-1f6d-4e2e-9374-5e29dc56c890', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDPath', 'Parent ID Path', NULL, 'nvarchar', -1, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '09c2d121-a6b6-4b0c-aeb6-8c62ed215f6c' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDIsLeaf')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('09c2d121-a6b6-4b0c-aeb6-8c62ed215f6c', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDIsLeaf', 'Parent ID Is Leaf', NULL, 'bit', 1, 1, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'a9565cf6-5862-4207-8b81-7d85cc6cbbf7' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDChildCount')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('a9565cf6-5862-4207-8b81-7d85cc6cbbf7', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDChildCount', 'Parent ID Child Count', NULL, 'int', 4, 10, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

-- ===================== CodeGen (native PG, baked) =====================

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'ItemUse'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ItemID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_item_use_item_id"
            ON "__mj_bizappscollaboration"."ItemUse" ("ItemID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'ItemUse'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_item_use_user_id"
            ON "__mj_bizappscollaboration"."ItemUse" ("UserID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'ItemUse'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_item_use_space_id"
            ON "__mj_bizappscollaboration"."ItemUse" ("SpaceID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: vwItemUses
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Item Uses
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  ItemUse
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwItemUses"
AS
SELECT
    i.*,
    MJUser_UserID."Name" AS "User",
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space"
FROM
    "__mj_bizappscollaboration"."ItemUse" AS i
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_UserID
  ON
    "i"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "i"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwItemUses'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwItemUses', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwItemUses'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwItemUses');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwItemUses'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwItemUses'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwItemUses" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwItemUses', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwItemUses'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwItemUses');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwItemUses" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwItemUses" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwItemUses" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwItemUses'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spCreateItemUse
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR ItemUse
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateItemUse'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateItemUse"(
    p_id UUID DEFAULT NULL,
    p_itemid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_usedat TIMESTAMPTZ DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwItemUses" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."ItemUse"
        (
            "ID",
            "ItemID",
                "UserID",
                "UsedAt",
                "Kind",
                "SpaceID"
        )
    VALUES
        (
            v_new_id,
            p_itemid,
                p_userid,
                p_usedat,
                p_kind,
                p_spaceid
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwItemUses"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateItemUse'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spUpdateItemUse
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR ItemUse
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateItemUse'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateItemUse"(
    p_id UUID,
    p_itemid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_usedat TIMESTAMPTZ DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwItemUses" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."ItemUse"
    SET
        "ItemID" = COALESCE(p_itemid, "ItemID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "UsedAt" = COALESCE(p_usedat, "UsedAt"),
        "Kind" = COALESCE(p_kind, "Kind"),
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwItemUses"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateItemUse'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "ItemID", "UserID", "UsedAt", "Kind", "SpaceID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "ItemID", "UserID", "UsedAt", "Kind", "SpaceID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the ItemUse table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_item_use"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_item_use" ON "__mj_bizappscollaboration"."ItemUse";

CREATE TRIGGER "trg_update_item_use"
BEFORE UPDATE ON "__mj_bizappscollaboration"."ItemUse"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_item_use"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spDeleteItemUse
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR ItemUse
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteItemUse'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteItemUse"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."ItemUse"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteItemUse'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'ShareNotice'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_share_notice_space_id"
            ON "__mj_bizappscollaboration"."ShareNotice" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'ShareNotice'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ItemID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_share_notice_item_id"
            ON "__mj_bizappscollaboration"."ShareNotice" ("ItemID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'ShareNotice'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'RecipientUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_share_notice_recipient_user_id"
            ON "__mj_bizappscollaboration"."ShareNotice" ("RecipientUserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: vwShareNotices
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Share Notices
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  ShareNotice
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwShareNotices"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_RecipientUserID."Name" AS "RecipientUser"
FROM
    "__mj_bizappscollaboration"."ShareNotice" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_RecipientUserID
  ON
    "s"."RecipientUserID" = MJUser_RecipientUserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwShareNotices'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwShareNotices', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwShareNotices'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwShareNotices');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwShareNotices'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwShareNotices'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwShareNotices" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwShareNotices', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwShareNotices'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwShareNotices');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwShareNotices" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwShareNotices" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwShareNotices" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwShareNotices'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spCreateShareNotice
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR ShareNotice
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateShareNotice'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_itemid UUID DEFAULT NULL,
    p_recipientuserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwShareNotices" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."ShareNotice"
        (
            "ID",
            "SpaceID",
                "ItemID",
                "RecipientUserID"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_itemid,
                p_recipientuserid
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwShareNotices"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateShareNotice'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spUpdateShareNotice
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR ShareNotice
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateShareNotice'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateShareNotice"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_itemid UUID DEFAULT NULL,
    p_recipientuserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwShareNotices" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."ShareNotice"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "ItemID" = COALESCE(p_itemid, "ItemID"),
        "RecipientUserID" = COALESCE(p_recipientuserid, "RecipientUserID"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwShareNotices"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateShareNotice'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ItemID", "RecipientUserID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ItemID", "RecipientUserID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the ShareNotice table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_share_notice"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_share_notice" ON "__mj_bizappscollaboration"."ShareNotice";

CREATE TRIGGER "trg_update_share_notice"
BEFORE UPDATE ON "__mj_bizappscollaboration"."ShareNotice"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_share_notice"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spDeleteShareNotice
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR ShareNotice
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteShareNotice'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteShareNotice"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."ShareNotice"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteShareNotice'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_space_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceChatID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_space_chat_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("SpaceChatID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ConversationID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_conversation_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("ConversationID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ConversationDetailID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_conversation_detail"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("ConversationDetailID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'AgentRunID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_agent_run_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("AgentRunID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceItemID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_space_item_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("SpaceItemID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ContentSourceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_content_source_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("ContentSourceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAgentSourceReceipt'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetEntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_target_entity_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("TargetEntityID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: vwSpaceAgentSourceReceipts
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Agent Source Receipts
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceAgentSourceReceipt
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    mjbizappscollaborationSpaceChat_SpaceChatID."Name" AS "SpaceChat",
    MJConversation_ConversationID."Name" AS "Conversation",
    MJConversationDetail_ConversationDetailID."ExternalID" AS "ConversationDetail",
    MJAIAgentRun_AgentRunID."RunName" AS "AgentRun",
    MJContentSource_ContentSourceID."Name" AS "ContentSource",
    MJEntity_TargetEntityID."Name" AS "TargetEntity"
FROM
    "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceChat" AS mjbizappscollaborationSpaceChat_SpaceChatID
  ON
    "s"."SpaceChatID" = mjbizappscollaborationSpaceChat_SpaceChatID."ID"
LEFT OUTER JOIN
    "__mj"."Conversation" AS MJConversation_ConversationID
  ON
    "s"."ConversationID" = MJConversation_ConversationID."ID"
LEFT OUTER JOIN
    "__mj"."ConversationDetail" AS MJConversationDetail_ConversationDetailID
  ON
    "s"."ConversationDetailID" = MJConversationDetail_ConversationDetailID."ID"
LEFT OUTER JOIN
    "__mj"."AIAgentRun" AS MJAIAgentRun_AgentRunID
  ON
    "s"."AgentRunID" = MJAIAgentRun_AgentRunID."ID"
LEFT OUTER JOIN
    "__mj"."ContentSource" AS MJContentSource_ContentSourceID
  ON
    "s"."ContentSourceID" = MJContentSource_ContentSourceID."ID"
LEFT OUTER JOIN
    "__mj"."Entity" AS MJEntity_TargetEntityID
  ON
    "s"."TargetEntityID" = MJEntity_TargetEntityID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceAgentSourceReceipts'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceAgentSourceReceipts', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceAgentSourceReceipts'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceAgentSourceReceipts');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceAgentSourceReceipts'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceAgentSourceReceipts'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceAgentSourceReceipts', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceAgentSourceReceipts'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceAgentSourceReceipts');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM "cdp_Integration"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" TO "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" TO "cdp_Integration"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceAgentSourceReceipts'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_UI"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spCreateSpaceAgentSourceReceipt
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceAgentSourceReceipt
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceAgentSourceReceipt'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAgentSourceReceipt"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_spacechatid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_conversationdetailid UUID DEFAULT NULL,
    p_agentrunid_clear boolean DEFAULT false,
    p_agentrunid UUID DEFAULT NULL,
    p_sourcekind varchar(30) DEFAULT NULL,
    p_spaceitemid_clear boolean DEFAULT false,
    p_spaceitemid UUID DEFAULT NULL,
    p_contentsourceid_clear boolean DEFAULT false,
    p_contentsourceid UUID DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_sourcetitle varchar(500) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_wassupplied BOOLEAN DEFAULT NULL,
    p_wascited BOOLEAN DEFAULT NULL,
    p_retrievalrank_clear boolean DEFAULT false,
    p_retrievalrank int DEFAULT NULL,
    p_relevancescore_clear boolean DEFAULT false,
    p_relevancescore decimal(12, 6) DEFAULT NULL,
    p_rankingmode varchar(20) DEFAULT NULL,
    p_citationordinal_clear boolean DEFAULT false,
    p_citationordinal int DEFAULT NULL,
    p_estimatedtokens int DEFAULT NULL,
    p_wastruncated BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_originatingscopeid_clear boolean DEFAULT false,
    p_originatingscopeid UUID DEFAULT NULL,
    p_originatingscopename_clear boolean DEFAULT false,
    p_originatingscopename varchar(200) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceAgentSourceReceipt"
        (
            "ID",
            "SpaceID",
                "SpaceChatID",
                "ConversationID",
                "ConversationDetailID",
                "AgentRunID",
                "SourceKind",
                "SpaceItemID",
                "ContentSourceID",
                "TargetEntityID",
                "TargetRecordID",
                "SourceTitle",
                "Band",
                "WasSupplied",
                "WasCited",
                "RetrievalRank",
                "RelevanceScore",
                "RankingMode",
                "CitationOrdinal",
                "EstimatedTokens",
                "WasTruncated",
                "Sequence",
                "OriginatingScopeID",
                "OriginatingScopeName"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_spacechatid,
                p_conversationid,
                p_conversationdetailid,
                CASE WHEN p_agentrunid_clear = true THEN NULL ELSE COALESCE(p_agentrunid, NULL) END,
                p_sourcekind,
                CASE WHEN p_spaceitemid_clear = true THEN NULL ELSE COALESCE(p_spaceitemid, NULL) END,
                CASE WHEN p_contentsourceid_clear = true THEN NULL ELSE COALESCE(p_contentsourceid, NULL) END,
                CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, NULL) END,
                CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, NULL) END,
                p_sourcetitle,
                p_band,
                COALESCE(p_wassupplied, TRUE),
                COALESCE(p_wascited, FALSE),
                CASE WHEN p_retrievalrank_clear = true THEN NULL ELSE COALESCE(p_retrievalrank, NULL) END,
                CASE WHEN p_relevancescore_clear = true THEN NULL ELSE COALESCE(p_relevancescore, NULL) END,
                COALESCE(p_rankingmode, 'none'),
                CASE WHEN p_citationordinal_clear = true THEN NULL ELSE COALESCE(p_citationordinal, NULL) END,
                COALESCE(p_estimatedtokens, 0),
                COALESCE(p_wastruncated, FALSE),
                COALESCE(p_sequence, 1),
                CASE WHEN p_originatingscopeid_clear = true THEN NULL ELSE COALESCE(p_originatingscopeid, NULL) END,
                CASE WHEN p_originatingscopename_clear = true THEN NULL ELSE COALESCE(p_originatingscopename, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceAgentSourceReceipt'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAgentSourceReceipt" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAgentSourceReceipt" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spUpdateSpaceAgentSourceReceipt
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceAgentSourceReceipt
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceAgentSourceReceipt'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAgentSourceReceipt"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_spacechatid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_conversationdetailid UUID DEFAULT NULL,
    p_agentrunid_clear boolean DEFAULT false,
    p_agentrunid UUID DEFAULT NULL,
    p_sourcekind varchar(30) DEFAULT NULL,
    p_spaceitemid_clear boolean DEFAULT false,
    p_spaceitemid UUID DEFAULT NULL,
    p_contentsourceid_clear boolean DEFAULT false,
    p_contentsourceid UUID DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_sourcetitle varchar(500) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_wassupplied BOOLEAN DEFAULT NULL,
    p_wascited BOOLEAN DEFAULT NULL,
    p_retrievalrank_clear boolean DEFAULT false,
    p_retrievalrank int DEFAULT NULL,
    p_relevancescore_clear boolean DEFAULT false,
    p_relevancescore decimal(12, 6) DEFAULT NULL,
    p_rankingmode varchar(20) DEFAULT NULL,
    p_citationordinal_clear boolean DEFAULT false,
    p_citationordinal int DEFAULT NULL,
    p_estimatedtokens int DEFAULT NULL,
    p_wastruncated BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_originatingscopeid_clear boolean DEFAULT false,
    p_originatingscopeid UUID DEFAULT NULL,
    p_originatingscopename_clear boolean DEFAULT false,
    p_originatingscopename varchar(200) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "SpaceChatID" = COALESCE(p_spacechatid, "SpaceChatID"),
        "ConversationID" = COALESCE(p_conversationid, "ConversationID"),
        "ConversationDetailID" = COALESCE(p_conversationdetailid, "ConversationDetailID"),
        "AgentRunID" = CASE WHEN p_agentrunid_clear = true THEN NULL ELSE COALESCE(p_agentrunid, "AgentRunID") END,
        "SourceKind" = COALESCE(p_sourcekind, "SourceKind"),
        "SpaceItemID" = CASE WHEN p_spaceitemid_clear = true THEN NULL ELSE COALESCE(p_spaceitemid, "SpaceItemID") END,
        "ContentSourceID" = CASE WHEN p_contentsourceid_clear = true THEN NULL ELSE COALESCE(p_contentsourceid, "ContentSourceID") END,
        "TargetEntityID" = CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, "TargetRecordID") END,
        "SourceTitle" = COALESCE(p_sourcetitle, "SourceTitle"),
        "Band" = COALESCE(p_band, "Band"),
        "WasSupplied" = COALESCE(p_wassupplied, "WasSupplied"),
        "WasCited" = COALESCE(p_wascited, "WasCited"),
        "RetrievalRank" = CASE WHEN p_retrievalrank_clear = true THEN NULL ELSE COALESCE(p_retrievalrank, "RetrievalRank") END,
        "RelevanceScore" = CASE WHEN p_relevancescore_clear = true THEN NULL ELSE COALESCE(p_relevancescore, "RelevanceScore") END,
        "RankingMode" = COALESCE(p_rankingmode, "RankingMode"),
        "CitationOrdinal" = CASE WHEN p_citationordinal_clear = true THEN NULL ELSE COALESCE(p_citationordinal, "CitationOrdinal") END,
        "EstimatedTokens" = COALESCE(p_estimatedtokens, "EstimatedTokens"),
        "WasTruncated" = COALESCE(p_wastruncated, "WasTruncated"),
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "OriginatingScopeID" = CASE WHEN p_originatingscopeid_clear = true THEN NULL ELSE COALESCE(p_originatingscopeid, "OriginatingScopeID") END,
        "OriginatingScopeName" = CASE WHEN p_originatingscopename_clear = true THEN NULL ELSE COALESCE(p_originatingscopename, "OriginatingScopeName") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceAgentSourceReceipt'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAgentSourceReceipt" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "SpaceChatID", "ConversationID", "ConversationDetailID", "AgentRunID", "SourceKind", "SpaceItemID", "ContentSourceID", "TargetEntityID", "TargetRecordID", "SourceTitle", "Band", "WasSupplied", "WasCited", "RetrievalRank", "RelevanceScore", "RankingMode", "CitationOrdinal", "EstimatedTokens", "WasTruncated", "Sequence", "OriginatingScopeID", "OriginatingScopeName") ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAgentSourceReceipt" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "SpaceChatID", "ConversationID", "ConversationDetailID", "AgentRunID", "SourceKind", "SpaceItemID", "ContentSourceID", "TargetEntityID", "TargetRecordID", "SourceTitle", "Band", "WasSupplied", "WasCited", "RetrievalRank", "RelevanceScore", "RankingMode", "CitationOrdinal", "EstimatedTokens", "WasTruncated", "Sequence", "OriginatingScopeID", "OriginatingScopeName") ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceAgentSourceReceipt table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_agent_source_receipt"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_agent_source_receipt" ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt";

CREATE TRIGGER "trg_update_space_agent_source_receipt"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_agent_source_receipt"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spDeleteSpaceAgentSourceReceipt
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceAgentSourceReceipt
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceAgentSourceReceipt'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAgentSourceReceipt"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceAgentSourceReceipt"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceAgentSourceReceipt'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAgentSourceReceipt" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAgentSourceReceipt" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAnchor'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_anchor_space_id"
            ON "__mj_bizappscollaboration"."SpaceAnchor" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAnchor'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_anchor_space_type_id"
            ON "__mj_bizappscollaboration"."SpaceAnchor" ("SpaceTypeID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceAnchor'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'EntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_anchor_entity_id"
            ON "__mj_bizappscollaboration"."SpaceAnchor" ("EntityID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: vwSpaceAnchors
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Anchors
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceAnchor
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceAnchors"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    mjbizappscollaborationSpaceType_SpaceTypeID."Name" AS "SpaceType",
    MJEntity_EntityID."Name" AS "Entity"
FROM
    "__mj_bizappscollaboration"."SpaceAnchor" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceType" AS mjbizappscollaborationSpaceType_SpaceTypeID
  ON
    "s"."SpaceTypeID" = mjbizappscollaborationSpaceType_SpaceTypeID."ID"
LEFT OUTER JOIN
    "__mj"."Entity" AS MJEntity_EntityID
  ON
    "s"."EntityID" = MJEntity_EntityID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceAnchors'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceAnchors', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceAnchors'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceAnchors');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceAnchors'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceAnchors'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceAnchors" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceAnchors', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceAnchors'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceAnchors');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAnchors" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAnchors" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAnchors" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAnchors" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAnchors" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAnchors" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAnchors" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceAnchors'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spCreateSpaceAnchor
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceAnchor
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceAnchor'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAnchor"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_role varchar(100) DEFAULT NULL,
    p_isprimary BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAnchors" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceAnchor"
        (
            "ID",
            "SpaceID",
                "SpaceTypeID",
                "EntityID",
                "RecordID",
                "Role",
                "IsPrimary",
                "Sequence"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_spacetypeid,
                p_entityid,
                p_recordid,
                p_role,
                COALESCE(p_isprimary, FALSE),
                COALESCE(p_sequence, 0)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceAnchors"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceAnchor'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAnchor" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAnchor" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spUpdateSpaceAnchor
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceAnchor
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceAnchor'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAnchor"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_role varchar(100) DEFAULT NULL,
    p_isprimary BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAnchors" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceAnchor"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "SpaceTypeID" = COALESCE(p_spacetypeid, "SpaceTypeID"),
        "EntityID" = COALESCE(p_entityid, "EntityID"),
        "RecordID" = COALESCE(p_recordid, "RecordID"),
        "Role" = COALESCE(p_role, "Role"),
        "IsPrimary" = COALESCE(p_isprimary, "IsPrimary"),
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceAnchors"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceAnchor'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAnchor" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "SpaceTypeID", "EntityID", "RecordID", "Role", "IsPrimary", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAnchor" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "SpaceTypeID", "EntityID", "RecordID", "Role", "IsPrimary", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceAnchor table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_anchor"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_anchor" ON "__mj_bizappscollaboration"."SpaceAnchor";

CREATE TRIGGER "trg_update_space_anchor"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceAnchor"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_anchor"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spDeleteSpaceAnchor
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceAnchor
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceAnchor'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAnchor"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceAnchor"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceAnchor'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAnchor" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAnchor" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceChat'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_space_id"
            ON "__mj_bizappscollaboration"."SpaceChat" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceChat'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ConversationID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_conversation_id"
            ON "__mj_bizappscollaboration"."SpaceChat" ("ConversationID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceChat'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'OwnerUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_owner_user_id"
            ON "__mj_bizappscollaboration"."SpaceChat" ("OwnerUserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: vwSpaceChats
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Chats
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceChat
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceChats"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJConversation_ConversationID."Name" AS "Conversation",
    MJUser_OwnerUserID."Name" AS "OwnerUser"
FROM
    "__mj_bizappscollaboration"."SpaceChat" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."Conversation" AS MJConversation_ConversationID
  ON
    "s"."ConversationID" = MJConversation_ConversationID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_OwnerUserID
  ON
    "s"."OwnerUserID" = MJUser_OwnerUserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceChats'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceChats', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceChats'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceChats');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceChats'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceChats'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceChats" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceChats', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceChats'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceChats');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceChats" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceChats" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceChats" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceChats" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceChats'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spCreateSpaceChat
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceChat
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceChat'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_name varchar(255) DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject varchar(500) DEFAULT NULL,
    p_kind varchar(50) DEFAULT NULL,
    p_status varchar(50) DEFAULT NULL,
    p_archivedonspaceclose BOOLEAN DEFAULT NULL,
    p_owneruserid_clear boolean DEFAULT false,
    p_owneruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceChats" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceChat"
        (
            "ID",
            "SpaceID",
                "ConversationID",
                "Name",
                "Subject",
                "Kind",
                "Status",
                "ArchivedOnSpaceClose",
                "OwnerUserID"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_conversationid,
                p_name,
                CASE WHEN p_subject_clear = true THEN NULL ELSE COALESCE(p_subject, NULL) END,
                COALESCE(p_kind, 'General'),
                COALESCE(p_status, 'Active'),
                COALESCE(p_archivedonspaceclose, FALSE),
                CASE WHEN p_owneruserid_clear = true THEN NULL ELSE COALESCE(p_owneruserid, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceChats"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceChat'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spUpdateSpaceChat
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceChat
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceChat'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_name varchar(255) DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject varchar(500) DEFAULT NULL,
    p_kind varchar(50) DEFAULT NULL,
    p_status varchar(50) DEFAULT NULL,
    p_archivedonspaceclose BOOLEAN DEFAULT NULL,
    p_owneruserid_clear boolean DEFAULT false,
    p_owneruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceChats" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceChat"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "ConversationID" = COALESCE(p_conversationid, "ConversationID"),
        "Name" = COALESCE(p_name, "Name"),
        "Subject" = CASE WHEN p_subject_clear = true THEN NULL ELSE COALESCE(p_subject, "Subject") END,
        "Kind" = COALESCE(p_kind, "Kind"),
        "Status" = COALESCE(p_status, "Status"),
        "ArchivedOnSpaceClose" = COALESCE(p_archivedonspaceclose, "ArchivedOnSpaceClose"),
        "OwnerUserID" = CASE WHEN p_owneruserid_clear = true THEN NULL ELSE COALESCE(p_owneruserid, "OwnerUserID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceChats"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceChat'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ConversationID", "Name", "Subject", "Kind", "Status", "ArchivedOnSpaceClose", "OwnerUserID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ConversationID", "Name", "Subject", "Kind", "Status", "ArchivedOnSpaceClose", "OwnerUserID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceChat table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_chat"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_chat" ON "__mj_bizappscollaboration"."SpaceChat";

CREATE TRIGGER "trg_update_space_chat"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceChat"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_chat"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spDeleteSpaceChat
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceChat
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceChat'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceChat"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceChat'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceChat" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceDigestCheckpoint'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_digest_checkpoint_user_id"
            ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint" ("UserID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceDigestCheckpoint'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_digest_checkpoint_space_id"
            ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint" ("SpaceID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: vwSpaceDigestCheckpoints
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Digest Checkpoints
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceDigestCheckpoint
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints"
AS
SELECT
    s.*,
    MJUser_UserID."Name" AS "User",
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space"
FROM
    "__mj_bizappscollaboration"."SpaceDigestCheckpoint" AS s
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceDigestCheckpoints'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceDigestCheckpoints'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceDigestCheckpoints'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceDigestCheckpoints'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceDigestCheckpoints'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM "cdp_Integration"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" TO "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" TO "cdp_Integration"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceDigestCheckpoints'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_UI"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spCreateSpaceDigestCheckpoint
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceDigestCheckpoint
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceDigestCheckpoint'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceDigestCheckpoint"(
    p_id UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_cadence varchar(20) DEFAULT NULL,
    p_lastdeliveredtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastdeliveredrecordid_clear boolean DEFAULT false,
    p_lastdeliveredrecordid UUID DEFAULT NULL,
    p_lastdeliveredat TIMESTAMPTZ DEFAULT NULL,
    p_itemsincludedcount int DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
        (
            "ID",
            "UserID",
                "SpaceID",
                "Cadence",
                "LastDeliveredTimestamp",
                "LastDeliveredRecordID",
                "LastDeliveredAt",
                "ItemsIncludedCount",
                "Status"
        )
    VALUES
        (
            v_new_id,
            p_userid,
                CASE WHEN p_spaceid_clear = true THEN NULL ELSE COALESCE(p_spaceid, NULL) END,
                COALESCE(p_cadence, 'Daily'),
                p_lastdeliveredtimestamp,
                CASE WHEN p_lastdeliveredrecordid_clear = true THEN NULL ELSE COALESCE(p_lastdeliveredrecordid, NULL) END,
                COALESCE(p_lastdeliveredat, NOW()),
                COALESCE(p_itemsincludedcount, 0),
                COALESCE(p_status, 'Active')
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceDigestCheckpoint'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spUpdateSpaceDigestCheckpoint
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceDigestCheckpoint
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceDigestCheckpoint'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceDigestCheckpoint"(
    p_id UUID,
    p_userid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_cadence varchar(20) DEFAULT NULL,
    p_lastdeliveredtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastdeliveredrecordid_clear boolean DEFAULT false,
    p_lastdeliveredrecordid UUID DEFAULT NULL,
    p_lastdeliveredat TIMESTAMPTZ DEFAULT NULL,
    p_itemsincludedcount int DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
    SET
        "UserID" = COALESCE(p_userid, "UserID"),
        "SpaceID" = CASE WHEN p_spaceid_clear = true THEN NULL ELSE COALESCE(p_spaceid, "SpaceID") END,
        "Cadence" = COALESCE(p_cadence, "Cadence"),
        "LastDeliveredTimestamp" = COALESCE(p_lastdeliveredtimestamp, "LastDeliveredTimestamp"),
        "LastDeliveredRecordID" = CASE WHEN p_lastdeliveredrecordid_clear = true THEN NULL ELSE COALESCE(p_lastdeliveredrecordid, "LastDeliveredRecordID") END,
        "LastDeliveredAt" = COALESCE(p_lastdeliveredat, "LastDeliveredAt"),
        "ItemsIncludedCount" = COALESCE(p_itemsincludedcount, "ItemsIncludedCount"),
        "Status" = COALESCE(p_status, "Status"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceDigestCheckpoint'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "UserID", "SpaceID", "Cadence", "LastDeliveredTimestamp", "LastDeliveredRecordID", "LastDeliveredAt", "ItemsIncludedCount", "Status") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "UserID", "SpaceID", "Cadence", "LastDeliveredTimestamp", "LastDeliveredRecordID", "LastDeliveredAt", "ItemsIncludedCount", "Status") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceDigestCheckpoint table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_digest_checkpoint"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_digest_checkpoint" ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint";

CREATE TRIGGER "trg_update_space_digest_checkpoint"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_digest_checkpoint"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spDeleteSpaceDigestCheckpoint
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceDigestCheckpoint
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceDigestCheckpoint'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceDigestCheckpoint"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceDigestCheckpoint'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceGrant'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_grant_space_type_id"
            ON "__mj_bizappscollaboration"."SpaceGrant" ("SpaceTypeID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceGrant'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_grant_space_id"
            ON "__mj_bizappscollaboration"."SpaceGrant" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceGrant'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetEntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_grant_target_entity_id"
            ON "__mj_bizappscollaboration"."SpaceGrant" ("TargetEntityID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: vwSpaceGrants
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Grants
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceGrant
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceGrants"
AS
SELECT
    s.*,
    mjbizappscollaborationSpaceType_SpaceTypeID."Name" AS "SpaceType",
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJEntity_TargetEntityID."Name" AS "TargetEntity"
FROM
    "__mj_bizappscollaboration"."SpaceGrant" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceType" AS mjbizappscollaborationSpaceType_SpaceTypeID
  ON
    "s"."SpaceTypeID" = mjbizappscollaborationSpaceType_SpaceTypeID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."Entity" AS MJEntity_TargetEntityID
  ON
    "s"."TargetEntityID" = MJEntity_TargetEntityID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceGrants'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceGrants', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceGrants'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceGrants');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceGrants'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceGrants'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceGrants" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceGrants', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceGrants'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceGrants');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceGrants" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceGrants" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceGrants" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceGrants" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceGrants" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceGrants" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceGrants" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceGrants'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spCreateSpaceGrant
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceGrant
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceGrant'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceGrant"(
    p_id UUID DEFAULT NULL,
    p_spacetypeid_clear boolean DEFAULT false,
    p_spacetypeid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_kind varchar(30) DEFAULT NULL,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_label_clear boolean DEFAULT false,
    p_label varchar(200) DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings TEXT DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings TEXT DEFAULT NULL,
    p_mode varchar(10) DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceGrants" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceGrant"
        (
            "ID",
            "SpaceTypeID",
                "SpaceID",
                "Kind",
                "TargetEntityID",
                "TargetRecordID",
                "Label",
                "Band",
                "IsDefault",
                "Bindings",
                "Settings",
                "Mode",
                "Sequence"
        )
    VALUES
        (
            v_new_id,
            CASE WHEN p_spacetypeid_clear = true THEN NULL ELSE COALESCE(p_spacetypeid, NULL) END,
                CASE WHEN p_spaceid_clear = true THEN NULL ELSE COALESCE(p_spaceid, NULL) END,
                p_kind,
                p_targetentityid,
                p_targetrecordid,
                CASE WHEN p_label_clear = true THEN NULL ELSE COALESCE(p_label, NULL) END,
                COALESCE(p_band, 'Shared'),
                COALESCE(p_isdefault, FALSE),
                CASE WHEN p_bindings_clear = true THEN NULL ELSE COALESCE(p_bindings, NULL) END,
                CASE WHEN p_settings_clear = true THEN NULL ELSE COALESCE(p_settings, NULL) END,
                COALESCE(p_mode, 'Extend'),
                COALESCE(p_sequence, 0)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceGrants"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceGrant'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceGrant" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceGrant" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spUpdateSpaceGrant
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceGrant
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceGrant'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceGrant"(
    p_id UUID,
    p_spacetypeid_clear boolean DEFAULT false,
    p_spacetypeid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_kind varchar(30) DEFAULT NULL,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_label_clear boolean DEFAULT false,
    p_label varchar(200) DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings TEXT DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings TEXT DEFAULT NULL,
    p_mode varchar(10) DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceGrants" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceGrant"
    SET
        "SpaceTypeID" = CASE WHEN p_spacetypeid_clear = true THEN NULL ELSE COALESCE(p_spacetypeid, "SpaceTypeID") END,
        "SpaceID" = CASE WHEN p_spaceid_clear = true THEN NULL ELSE COALESCE(p_spaceid, "SpaceID") END,
        "Kind" = COALESCE(p_kind, "Kind"),
        "TargetEntityID" = COALESCE(p_targetentityid, "TargetEntityID"),
        "TargetRecordID" = COALESCE(p_targetrecordid, "TargetRecordID"),
        "Label" = CASE WHEN p_label_clear = true THEN NULL ELSE COALESCE(p_label, "Label") END,
        "Band" = COALESCE(p_band, "Band"),
        "IsDefault" = COALESCE(p_isdefault, "IsDefault"),
        "Bindings" = CASE WHEN p_bindings_clear = true THEN NULL ELSE COALESCE(p_bindings, "Bindings") END,
        "Settings" = CASE WHEN p_settings_clear = true THEN NULL ELSE COALESCE(p_settings, "Settings") END,
        "Mode" = COALESCE(p_mode, "Mode"),
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceGrants"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceGrant'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceGrant" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "SpaceID", "Kind", "TargetEntityID", "TargetRecordID", "Label", "Band", "IsDefault", "Bindings", "Settings", "Mode", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceGrant" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "SpaceID", "Kind", "TargetEntityID", "TargetRecordID", "Label", "Band", "IsDefault", "Bindings", "Settings", "Mode", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceGrant table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_grant"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_grant" ON "__mj_bizappscollaboration"."SpaceGrant";

CREATE TRIGGER "trg_update_space_grant"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceGrant"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_grant"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spDeleteSpaceGrant
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceGrant
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceGrant'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceGrant"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceGrant"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceGrant'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceGrant" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceGrant" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Items
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceItem'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_item_space_id"
            ON "__mj_bizappscollaboration"."SpaceItem" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceItem'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'EntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_item_entity_id"
            ON "__mj_bizappscollaboration"."SpaceItem" ("EntityID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceItem'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'PromotedByUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_item_promoted_by_user_id"
            ON "__mj_bizappscollaboration"."SpaceItem" ("PromotedByUserID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceItem'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ArtifactVersionID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_item_artifact_version_id"
            ON "__mj_bizappscollaboration"."SpaceItem" ("ArtifactVersionID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Items
-- Item: vwSpaceItems
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Items
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceItem
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceItems"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJEntity_EntityID."Name" AS "Entity",
    MJUser_PromotedByUserID."Name" AS "PromotedByUser",
    MJArtifactVersion_ArtifactVersionID."Name" AS "ArtifactVersion"
FROM
    "__mj_bizappscollaboration"."SpaceItem" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."Entity" AS MJEntity_EntityID
  ON
    "s"."EntityID" = MJEntity_EntityID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_PromotedByUserID
  ON
    "s"."PromotedByUserID" = MJUser_PromotedByUserID."ID"
LEFT OUTER JOIN
    "__mj"."ArtifactVersion" AS MJArtifactVersion_ArtifactVersionID
  ON
    "s"."ArtifactVersionID" = MJArtifactVersion_ArtifactVersionID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceItems'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceItems', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceItems'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceItems');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceItems'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceItems'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceItems" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceItems', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceItems'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceItems');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceItems" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceItems" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceItems" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceItems" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceItems" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceItems" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceItems" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceItems'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spCreateSpaceItem
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceItem
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceItem'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceItem"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat TIMESTAMPTZ DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid UUID DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder varchar(200) DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceItems" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceItem"
        (
            "ID",
            "SpaceID",
                "EntityID",
                "RecordID",
                "Band",
                "PromotedAt",
                "PromotedByUserID",
                "Folder",
                "ArtifactVersionID"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_entityid,
                p_recordid,
                p_band,
                CASE WHEN p_promotedat_clear = true THEN NULL ELSE COALESCE(p_promotedat, NULL) END,
                CASE WHEN p_promotedbyuserid_clear = true THEN NULL ELSE COALESCE(p_promotedbyuserid, NULL) END,
                CASE WHEN p_folder_clear = true THEN NULL ELSE COALESCE(p_folder, NULL) END,
                CASE WHEN p_artifactversionid_clear = true THEN NULL ELSE COALESCE(p_artifactversionid, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceItems"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceItem'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceItem" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceItem" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spUpdateSpaceItem
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceItem
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceItem'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceItem"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat TIMESTAMPTZ DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid UUID DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder varchar(200) DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceItems" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceItem"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "EntityID" = COALESCE(p_entityid, "EntityID"),
        "RecordID" = COALESCE(p_recordid, "RecordID"),
        "Band" = COALESCE(p_band, "Band"),
        "PromotedAt" = CASE WHEN p_promotedat_clear = true THEN NULL ELSE COALESCE(p_promotedat, "PromotedAt") END,
        "PromotedByUserID" = CASE WHEN p_promotedbyuserid_clear = true THEN NULL ELSE COALESCE(p_promotedbyuserid, "PromotedByUserID") END,
        "Folder" = CASE WHEN p_folder_clear = true THEN NULL ELSE COALESCE(p_folder, "Folder") END,
        "ArtifactVersionID" = CASE WHEN p_artifactversionid_clear = true THEN NULL ELSE COALESCE(p_artifactversionid, "ArtifactVersionID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceItems"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceItem'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceItem" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "EntityID", "RecordID", "Band", "PromotedAt", "PromotedByUserID", "Folder", "ArtifactVersionID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceItem" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "EntityID", "RecordID", "Band", "PromotedAt", "PromotedByUserID", "Folder", "ArtifactVersionID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceItem table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_item"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_item" ON "__mj_bizappscollaboration"."SpaceItem";

CREATE TRIGGER "trg_update_space_item"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceItem"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_item"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spDeleteSpaceItem
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceItem
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceItem'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceItem"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceItem"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceItem'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceItem" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceItem" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMemberPin'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_pin_space_id"
            ON "__mj_bizappscollaboration"."SpaceMemberPin" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMemberPin'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_pin_user_id"
            ON "__mj_bizappscollaboration"."SpaceMemberPin" ("UserID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMemberPin'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetEntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_pin_target_entity_id"
            ON "__mj_bizappscollaboration"."SpaceMemberPin" ("TargetEntityID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMemberPin'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'GrantID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_pin_grant_id"
            ON "__mj_bizappscollaboration"."SpaceMemberPin" ("GrantID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: vwSpaceMemberPins
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Member Pins
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceMemberPin
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceMemberPins"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_UserID."Name" AS "User",
    MJEntity_TargetEntityID."Name" AS "TargetEntity"
FROM
    "__mj_bizappscollaboration"."SpaceMemberPin" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj"."Entity" AS MJEntity_TargetEntityID
  ON
    "s"."TargetEntityID" = MJEntity_TargetEntityID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceMemberPins'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceMemberPins', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceMemberPins'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceMemberPins');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceMemberPins'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceMemberPins'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceMemberPins" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceMemberPins', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceMemberPins'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceMemberPins');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMemberPins" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMemberPins" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMemberPins" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMemberPins" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMemberPins" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMemberPins" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMemberPins" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceMemberPins'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spCreateSpaceMemberPin
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceMemberPin
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceMemberPin'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMemberPin"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_grantid_clear boolean DEFAULT false,
    p_grantid UUID DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMemberPins" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceMemberPin"
        (
            "ID",
            "SpaceID",
                "UserID",
                "Kind",
                "TargetEntityID",
                "TargetRecordID",
                "GrantID",
                "Sequence"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_userid,
                p_kind,
                CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, NULL) END,
                CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, NULL) END,
                CASE WHEN p_grantid_clear = true THEN NULL ELSE COALESCE(p_grantid, NULL) END,
                COALESCE(p_sequence, 0)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceMemberPins"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceMemberPin'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMemberPin" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMemberPin" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spUpdateSpaceMemberPin
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceMemberPin
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceMemberPin'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMemberPin"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_grantid_clear boolean DEFAULT false,
    p_grantid UUID DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMemberPins" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceMemberPin"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "Kind" = COALESCE(p_kind, "Kind"),
        "TargetEntityID" = CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, "TargetRecordID") END,
        "GrantID" = CASE WHEN p_grantid_clear = true THEN NULL ELSE COALESCE(p_grantid, "GrantID") END,
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceMemberPins"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceMemberPin'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMemberPin" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "Kind", "TargetEntityID", "TargetRecordID", "GrantID", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMemberPin" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "Kind", "TargetEntityID", "TargetRecordID", "GrantID", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceMemberPin table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_member_pin"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_member_pin" ON "__mj_bizappscollaboration"."SpaceMemberPin";

CREATE TRIGGER "trg_update_space_member_pin"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceMemberPin"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_member_pin"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spDeleteSpaceMemberPin
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceMemberPin
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceMemberPin'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMemberPin"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceMemberPin"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceMemberPin'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMemberPin" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMemberPin" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_space_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_user_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("UserID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceRoleTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_space_role_type_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("SpaceRoleTypeID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'PersonID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_person_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("PersonID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: vwSpaceMembers
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Members
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceMember
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceMembers"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_UserID."Name" AS "User",
    mjbizappscollaborationSpaceRoleType_SpaceRoleTypeID."Name" AS "SpaceRoleType",
    mjBizAppsCommonPerson_PersonID."DisplayName" AS "Person"
FROM
    "__mj_bizappscollaboration"."SpaceMember" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceRoleType" AS mjbizappscollaborationSpaceRoleType_SpaceRoleTypeID
  ON
    "s"."SpaceRoleTypeID" = mjbizappscollaborationSpaceRoleType_SpaceRoleTypeID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Person" AS mjBizAppsCommonPerson_PersonID
  ON
    "s"."PersonID" = mjBizAppsCommonPerson_PersonID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceMembers'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceMembers', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceMembers'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceMembers');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceMembers'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceMembers'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceMembers" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceMembers', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceMembers'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceMembers');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMembers" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMembers" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMembers" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceMembers'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spCreateSpaceMember
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceMember
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_spaceroletypeid UUID DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL,
    p_syncsource_clear boolean DEFAULT false,
    p_syncsource varchar(100) DEFAULT NULL,
    p_personid_clear boolean DEFAULT false,
    p_personid UUID DEFAULT NULL,
    p_contactprivacymode varchar(20) DEFAULT NULL,
    p_hidecontactemailfromparticipants BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMembers" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceMember"
        (
            "ID",
            "SpaceID",
                "UserID",
                "SpaceRoleTypeID",
                "Band",
                "Status",
                "SyncSource",
                "PersonID",
                "ContactPrivacyMode",
                "HideContactEmailFromParticipants"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_userid,
                p_spaceroletypeid,
                p_band,
                COALESCE(p_status, 'Invited'),
                CASE WHEN p_syncsource_clear = true THEN NULL ELSE COALESCE(p_syncsource, NULL) END,
                CASE WHEN p_personid_clear = true THEN NULL ELSE COALESCE(p_personid, NULL) END,
                COALESCE(p_contactprivacymode, 'Inherit'),
                COALESCE(p_hidecontactemailfromparticipants, FALSE)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceMembers"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceMember'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spUpdateSpaceMember
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceMember
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_spaceroletypeid UUID DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL,
    p_syncsource_clear boolean DEFAULT false,
    p_syncsource varchar(100) DEFAULT NULL,
    p_personid_clear boolean DEFAULT false,
    p_personid UUID DEFAULT NULL,
    p_contactprivacymode varchar(20) DEFAULT NULL,
    p_hidecontactemailfromparticipants BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMembers" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceMember"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "SpaceRoleTypeID" = COALESCE(p_spaceroletypeid, "SpaceRoleTypeID"),
        "Band" = COALESCE(p_band, "Band"),
        "Status" = COALESCE(p_status, "Status"),
        "SyncSource" = CASE WHEN p_syncsource_clear = true THEN NULL ELSE COALESCE(p_syncsource, "SyncSource") END,
        "PersonID" = CASE WHEN p_personid_clear = true THEN NULL ELSE COALESCE(p_personid, "PersonID") END,
        "ContactPrivacyMode" = COALESCE(p_contactprivacymode, "ContactPrivacyMode"),
        "HideContactEmailFromParticipants" = COALESCE(p_hidecontactemailfromparticipants, "HideContactEmailFromParticipants"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceMembers"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceMember'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "SpaceRoleTypeID", "Band", "Status", "SyncSource", "PersonID", "ContactPrivacyMode", "HideContactEmailFromParticipants") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "SpaceRoleTypeID", "Band", "Status", "SyncSource", "PersonID", "ContactPrivacyMode", "HideContactEmailFromParticipants") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceMember table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_member"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_member" ON "__mj_bizappscollaboration"."SpaceMember";

CREATE TRIGGER "trg_update_space_member"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceMember"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_member"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spDeleteSpaceMember
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceMember
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMember"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceMember"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceMember'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNote'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_note_space_id"
            ON "__mj_bizappscollaboration"."SpaceNote" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNote'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'AuthorUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_note_author_user_id"
            ON "__mj_bizappscollaboration"."SpaceNote" ("AuthorUserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: vwSpaceNotes
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notes
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceNote
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceNotes"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_AuthorUserID."Name" AS "AuthorUser"
FROM
    "__mj_bizappscollaboration"."SpaceNote" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_AuthorUserID
  ON
    "s"."AuthorUserID" = MJUser_AuthorUserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceNotes'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNotes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNotes'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNotes');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceNotes'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceNotes'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceNotes" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNotes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNotes'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNotes');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNotes" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNotes" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNotes" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceNotes'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spCreateSpaceNote
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceNote
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceNote'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_title varchar(200) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_visibility varchar(10) DEFAULT NULL,
    p_authoruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNotes" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceNote"
        (
            "ID",
            "SpaceID",
                "Title",
                "Body",
                "Band",
                "Visibility",
                "AuthorUserID"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_title,
                CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, NULL) END,
                COALESCE(p_band, 'Team'),
                COALESCE(p_visibility, 'Space'),
                p_authoruserid
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNotes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceNote'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spUpdateSpaceNote
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceNote
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceNote'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_title varchar(200) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_visibility varchar(10) DEFAULT NULL,
    p_authoruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNotes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceNote"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "Title" = COALESCE(p_title, "Title"),
        "Body" = CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, "Body") END,
        "Band" = COALESCE(p_band, "Band"),
        "Visibility" = COALESCE(p_visibility, "Visibility"),
        "AuthorUserID" = COALESCE(p_authoruserid, "AuthorUserID"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNotes"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceNote'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "Title", "Body", "Band", "Visibility", "AuthorUserID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "Title", "Body", "Band", "Visibility", "AuthorUserID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNote table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_note"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_note" ON "__mj_bizappscollaboration"."SpaceNote";

CREATE TRIGGER "trg_update_space_note"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceNote"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_note"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spDeleteSpaceNote
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceNote
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceNote'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNote"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceNote'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNoticeEvent'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_event_space_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeEvent" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNoticeEvent'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ActorUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_event_actor_user_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeEvent" ("ActorUserID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNoticeEvent'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetEntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_event_target_entity_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeEvent" ("TargetEntityID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: vwSpaceNoticeEvents
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notice Events
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceNoticeEvent
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceNoticeEvents"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_ActorUserID."Name" AS "ActorUser",
    MJEntity_TargetEntityID."Name" AS "TargetEntity"
FROM
    "__mj_bizappscollaboration"."SpaceNoticeEvent" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_ActorUserID
  ON
    "s"."ActorUserID" = MJUser_ActorUserID."ID"
LEFT OUTER JOIN
    "__mj"."Entity" AS MJEntity_TargetEntityID
  ON
    "s"."TargetEntityID" = MJEntity_TargetEntityID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceNoticeEvents'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNoticeEvents', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNoticeEvents'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNoticeEvents');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceNoticeEvents'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceNoticeEvents'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceNoticeEvents" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNoticeEvents', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNoticeEvents'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNoticeEvents');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM "cdp_Integration"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" TO "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" TO "cdp_Integration"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceNoticeEvents'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_UI"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spCreateSpaceNoticeEvent
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceNoticeEvent
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceNoticeEvent'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeEvent"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_actoruserid_clear boolean DEFAULT false,
    p_actoruserid UUID DEFAULT NULL,
    p_eventkind varchar(50) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_metadatajson_clear boolean DEFAULT false,
    p_metadatajson TEXT DEFAULT NULL,
    p_eventtimestamp TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeEvents" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceNoticeEvent"
        (
            "ID",
            "SpaceID",
                "ActorUserID",
                "EventKind",
                "Band",
                "Title",
                "Body",
                "TargetEntityID",
                "TargetRecordID",
                "MetadataJSON",
                "EventTimestamp"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                CASE WHEN p_actoruserid_clear = true THEN NULL ELSE COALESCE(p_actoruserid, NULL) END,
                p_eventkind,
                COALESCE(p_band, 'Shared'),
                p_title,
                CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, NULL) END,
                CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, NULL) END,
                CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, NULL) END,
                CASE WHEN p_metadatajson_clear = true THEN NULL ELSE COALESCE(p_metadatajson, NULL) END,
                COALESCE(p_eventtimestamp, NOW())
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNoticeEvents"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceNoticeEvent'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeEvent" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeEvent" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spUpdateSpaceNoticeEvent
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceNoticeEvent
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceNoticeEvent'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeEvent"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_actoruserid_clear boolean DEFAULT false,
    p_actoruserid UUID DEFAULT NULL,
    p_eventkind varchar(50) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_metadatajson_clear boolean DEFAULT false,
    p_metadatajson TEXT DEFAULT NULL,
    p_eventtimestamp TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeEvents" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceNoticeEvent"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "ActorUserID" = CASE WHEN p_actoruserid_clear = true THEN NULL ELSE COALESCE(p_actoruserid, "ActorUserID") END,
        "EventKind" = COALESCE(p_eventkind, "EventKind"),
        "Band" = COALESCE(p_band, "Band"),
        "Title" = COALESCE(p_title, "Title"),
        "Body" = CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, "Body") END,
        "TargetEntityID" = CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, "TargetRecordID") END,
        "MetadataJSON" = CASE WHEN p_metadatajson_clear = true THEN NULL ELSE COALESCE(p_metadatajson, "MetadataJSON") END,
        "EventTimestamp" = COALESCE(p_eventtimestamp, "EventTimestamp"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNoticeEvents"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceNoticeEvent'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeEvent" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ActorUserID", "EventKind", "Band", "Title", "Body", "TargetEntityID", "TargetRecordID", "MetadataJSON", "EventTimestamp") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeEvent" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ActorUserID", "EventKind", "Band", "Title", "Body", "TargetEntityID", "TargetRecordID", "MetadataJSON", "EventTimestamp") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNoticeEvent table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_notice_event"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_notice_event" ON "__mj_bizappscollaboration"."SpaceNoticeEvent";

CREATE TRIGGER "trg_update_space_notice_event"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceNoticeEvent"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_notice_event"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spDeleteSpaceNoticeEvent
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceNoticeEvent
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceNoticeEvent'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeEvent"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNoticeEvent"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceNoticeEvent'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeEvent" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeEvent" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNoticeWatermark'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_watermark_space_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeWatermark" ("SpaceID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceNoticeWatermark'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_watermark_user_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeWatermark" ("UserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: vwSpaceNoticeWatermarks
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notice Watermarks
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceNoticeWatermark
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_UserID."Name" AS "User"
FROM
    "__mj_bizappscollaboration"."SpaceNoticeWatermark" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceNoticeWatermarks'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNoticeWatermarks'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceNoticeWatermarks'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceNoticeWatermarks'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNoticeWatermarks'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM "cdp_Integration"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" TO "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" TO "cdp_Integration"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceNoticeWatermarks'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_UI"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spCreateSpaceNoticeWatermark
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceNoticeWatermark
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceNoticeWatermark'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeWatermark"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_lastreadeventtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastreadeventid_clear boolean DEFAULT false,
    p_lastreadeventid UUID DEFAULT NULL,
    p_lastreadat TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceNoticeWatermark"
        (
            "ID",
            "SpaceID",
                "UserID",
                "LastReadEventTimestamp",
                "LastReadEventID",
                "LastReadAt"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_userid,
                p_lastreadeventtimestamp,
                CASE WHEN p_lastreadeventid_clear = true THEN NULL ELSE COALESCE(p_lastreadeventid, NULL) END,
                COALESCE(p_lastreadat, NOW())
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceNoticeWatermark'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spUpdateSpaceNoticeWatermark
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceNoticeWatermark
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceNoticeWatermark'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeWatermark"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_lastreadeventtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastreadeventid_clear boolean DEFAULT false,
    p_lastreadeventid UUID DEFAULT NULL,
    p_lastreadat TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceNoticeWatermark"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "LastReadEventTimestamp" = COALESCE(p_lastreadeventtimestamp, "LastReadEventTimestamp"),
        "LastReadEventID" = CASE WHEN p_lastreadeventid_clear = true THEN NULL ELSE COALESCE(p_lastreadeventid, "LastReadEventID") END,
        "LastReadAt" = COALESCE(p_lastreadat, "LastReadAt"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceNoticeWatermark'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "LastReadEventTimestamp", "LastReadEventID", "LastReadAt") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "LastReadEventTimestamp", "LastReadEventID", "LastReadAt") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNoticeWatermark table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_notice_watermark"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_notice_watermark" ON "__mj_bizappscollaboration"."SpaceNoticeWatermark";

CREATE TRIGGER "trg_update_space_notice_watermark"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceNoticeWatermark"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_notice_watermark"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spDeleteSpaceNoticeWatermark
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceNoticeWatermark
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceNoticeWatermark'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeWatermark"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNoticeWatermark"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceNoticeWatermark'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: Index for Foreign Keys
-- ============================================================


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: vwSpaceRoleTypes
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Role Types
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceRoleType
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceRoleTypes"
AS
SELECT
    s.*
FROM
    "__mj_bizappscollaboration"."SpaceRoleType" AS s
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceRoleTypes'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceRoleTypes'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceRoleTypes'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceRoleTypes'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceRoleTypes" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceRoleTypes'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceRoleTypes'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spCreateSpaceRoleType
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceRoleType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceRoleType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceRoleType"(
    p_id UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_level int DEFAULT NULL,
    p_maxgrantablelevel int DEFAULT NULL,
    p_caninvite BOOLEAN DEFAULT NULL,
    p_canpromoteband BOOLEAN DEFAULT NULL,
    p_canseeteamband BOOLEAN DEFAULT NULL,
    p_isownerrole BOOLEAN DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_cancontribute BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceRoleTypes" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceRoleType"
        (
            "ID",
            "Code",
                "Name",
                "Description",
                "Level",
                "MaxGrantableLevel",
                "CanInvite",
                "CanPromoteBand",
                "CanSeeTeamBand",
                "IsOwnerRole",
                "DisplayRank",
                "IsActive",
                "CanContribute"
        )
    VALUES
        (
            v_new_id,
            p_code,
                p_name,
                CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
                p_level,
                p_maxgrantablelevel,
                COALESCE(p_caninvite, FALSE),
                COALESCE(p_canpromoteband, FALSE),
                COALESCE(p_canseeteamband, FALSE),
                COALESCE(p_isownerrole, FALSE),
                COALESCE(p_displayrank, 0),
                COALESCE(p_isactive, TRUE),
                COALESCE(p_cancontribute, FALSE)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceRoleTypes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceRoleType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spUpdateSpaceRoleType
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceRoleType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceRoleType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceRoleType"(
    p_id UUID,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_level int DEFAULT NULL,
    p_maxgrantablelevel int DEFAULT NULL,
    p_caninvite BOOLEAN DEFAULT NULL,
    p_canpromoteband BOOLEAN DEFAULT NULL,
    p_canseeteamband BOOLEAN DEFAULT NULL,
    p_isownerrole BOOLEAN DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_cancontribute BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceRoleTypes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceRoleType"
    SET
        "Code" = COALESCE(p_code, "Code"),
        "Name" = COALESCE(p_name, "Name"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "Level" = COALESCE(p_level, "Level"),
        "MaxGrantableLevel" = COALESCE(p_maxgrantablelevel, "MaxGrantableLevel"),
        "CanInvite" = COALESCE(p_caninvite, "CanInvite"),
        "CanPromoteBand" = COALESCE(p_canpromoteband, "CanPromoteBand"),
        "CanSeeTeamBand" = COALESCE(p_canseeteamband, "CanSeeTeamBand"),
        "IsOwnerRole" = COALESCE(p_isownerrole, "IsOwnerRole"),
        "DisplayRank" = COALESCE(p_displayrank, "DisplayRank"),
        "IsActive" = COALESCE(p_isactive, "IsActive"),
        "CanContribute" = COALESCE(p_cancontribute, "CanContribute"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceRoleTypes"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceRoleType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Level", "MaxGrantableLevel", "CanInvite", "CanPromoteBand", "CanSeeTeamBand", "IsOwnerRole", "DisplayRank", "IsActive", "CanContribute") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Level", "MaxGrantableLevel", "CanInvite", "CanPromoteBand", "CanSeeTeamBand", "IsOwnerRole", "DisplayRank", "IsActive", "CanContribute") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceRoleType table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_role_type"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_role_type" ON "__mj_bizappscollaboration"."SpaceRoleType";

CREATE TRIGGER "trg_update_space_role_type"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceRoleType"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_role_type"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spDeleteSpaceRoleType
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceRoleType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceRoleType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceRoleType"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceRoleType"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceRoleType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceTypeStatus'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_type_status_space_type_id"
            ON "__mj_bizappscollaboration"."SpaceTypeStatus" ("SpaceTypeID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: vwSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Type Status
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceTypeStatus
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceTypeStatus"
AS
SELECT
    s.*,
    mjbizappscollaborationSpaceType_SpaceTypeID."Name" AS "SpaceType"
FROM
    "__mj_bizappscollaboration"."SpaceTypeStatus" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceType" AS mjbizappscollaborationSpaceType_SpaceTypeID
  ON
    "s"."SpaceTypeID" = mjbizappscollaborationSpaceType_SpaceTypeID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceTypeStatus'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypeStatus'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceTypeStatus'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceTypeStatus'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceTypeStatus" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypeStatus'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceTypeStatus'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spCreateSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceTypeStatus
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceTypeStatus'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus"(
    p_id UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(100) DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_readonly BOOLEAN DEFAULT NULL,
    p_visible BOOLEAN DEFAULT NULL,
    p_agentretrieval BOOLEAN DEFAULT NULL,
    p_canchangeafter BOOLEAN DEFAULT NULL,
    p_notifymembersonenter BOOLEAN DEFAULT NULL,
    p_isterminal BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypeStatus" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceTypeStatus"
        (
            "ID",
            "SpaceTypeID",
                "Code",
                "Name",
                "Sequence",
                "IsDefault",
                "ReadOnly",
                "Visible",
                "AgentRetrieval",
                "CanChangeAfter",
                "NotifyMembersOnEnter",
                "IsTerminal"
        )
    VALUES
        (
            v_new_id,
            p_spacetypeid,
                p_code,
                p_name,
                p_sequence,
                COALESCE(p_isdefault, FALSE),
                COALESCE(p_readonly, FALSE),
                COALESCE(p_visible, TRUE),
                COALESCE(p_agentretrieval, TRUE),
                COALESCE(p_canchangeafter, TRUE),
                COALESCE(p_notifymembersonenter, FALSE),
                COALESCE(p_isterminal, FALSE)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypeStatus"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceTypeStatus'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spUpdateSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceTypeStatus
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceTypeStatus'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus"(
    p_id UUID,
    p_spacetypeid UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(100) DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_readonly BOOLEAN DEFAULT NULL,
    p_visible BOOLEAN DEFAULT NULL,
    p_agentretrieval BOOLEAN DEFAULT NULL,
    p_canchangeafter BOOLEAN DEFAULT NULL,
    p_notifymembersonenter BOOLEAN DEFAULT NULL,
    p_isterminal BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypeStatus" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceTypeStatus"
    SET
        "SpaceTypeID" = COALESCE(p_spacetypeid, "SpaceTypeID"),
        "Code" = COALESCE(p_code, "Code"),
        "Name" = COALESCE(p_name, "Name"),
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "IsDefault" = COALESCE(p_isdefault, "IsDefault"),
        "ReadOnly" = COALESCE(p_readonly, "ReadOnly"),
        "Visible" = COALESCE(p_visible, "Visible"),
        "AgentRetrieval" = COALESCE(p_agentretrieval, "AgentRetrieval"),
        "CanChangeAfter" = COALESCE(p_canchangeafter, "CanChangeAfter"),
        "NotifyMembersOnEnter" = COALESCE(p_notifymembersonenter, "NotifyMembersOnEnter"),
        "IsTerminal" = COALESCE(p_isterminal, "IsTerminal"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypeStatus"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceTypeStatus'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "Code", "Name", "Sequence", "IsDefault", "ReadOnly", "Visible", "AgentRetrieval", "CanChangeAfter", "NotifyMembersOnEnter", "IsTerminal") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "Code", "Name", "Sequence", "IsDefault", "ReadOnly", "Visible", "AgentRetrieval", "CanChangeAfter", "NotifyMembersOnEnter", "IsTerminal") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceTypeStatus table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type_status"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_type_status" ON "__mj_bizappscollaboration"."SpaceTypeStatus";

CREATE TRIGGER "trg_update_space_type_status"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceTypeStatus"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type_status"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spDeleteSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceTypeStatus
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceTypeStatus'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceTypeStatus"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceTypeStatus'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceType'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetApplicationID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_type_target_application_id"
            ON "__mj_bizappscollaboration"."SpaceType" ("TargetApplicationID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: vwSpaceTypes
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Types
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceType
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceTypes"
AS
SELECT
    s.*,
    MJApplication_TargetApplicationID."Name" AS "TargetApplication"
FROM
    "__mj_bizappscollaboration"."SpaceType" AS s
LEFT OUTER JOIN
    "__mj"."Application" AS MJApplication_TargetApplicationID
  ON
    "s"."TargetApplicationID" = MJApplication_TargetApplicationID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceTypes'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypes'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypes');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaceTypes'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaceTypes'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceTypes" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypes'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypes');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypes" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypes" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypes" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceTypes'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spCreateSpaceType
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceType"(
    p_id UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_vocabulary varchar(50) DEFAULT NULL,
    p_discoverability varchar(20) DEFAULT NULL,
    p_joinmode varchar(20) DEFAULT NULL,
    p_messagingpanel BOOLEAN DEFAULT NULL,
    p_librarypanel BOOLEAN DEFAULT NULL,
    p_workpanel BOOLEAN DEFAULT NULL,
    p_defaultagentretrieval varchar(30) DEFAULT NULL,
    p_defaultband varchar(20) DEFAULT NULL,
    p_inviteapproval varchar(20) DEFAULT NULL,
    p_membercap_clear boolean DEFAULT false,
    p_membercap int DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_defaultallowparentassignees BOOLEAN DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass varchar(100) DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color varchar(50) DEFAULT NULL,
    p_serverdriverclass_clear boolean DEFAULT false,
    p_serverdriverclass varchar(255) DEFAULT NULL,
    p_uidriverclass_clear boolean DEFAULT false,
    p_uidriverclass varchar(255) DEFAULT NULL,
    p_spaceextensionentity_clear boolean DEFAULT false,
    p_spaceextensionentity varchar(255) DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration TEXT DEFAULT NULL,
    p_targetapplicationid_clear boolean DEFAULT false,
    p_targetapplicationid UUID DEFAULT NULL,
    p_defaultassistantindexingpolicy varchar(20) DEFAULT NULL,
    p_defaultcontactprivacylevel varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypes" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceType"
        (
            "ID",
            "Code",
                "Name",
                "Description",
                "Vocabulary",
                "Discoverability",
                "JoinMode",
                "MessagingPanel",
                "LibraryPanel",
                "WorkPanel",
                "DefaultAgentRetrieval",
                "DefaultBand",
                "InviteApproval",
                "MemberCap",
                "DisplayRank",
                "IsActive",
                "DefaultAllowParentAssignees",
                "IconClass",
                "Color",
                "ServerDriverClass",
                "UIDriverClass",
                "SpaceExtensionEntity",
                "Configuration",
                "TargetApplicationID",
                "DefaultAssistantIndexingPolicy",
                "DefaultContactPrivacyLevel"
        )
    VALUES
        (
            v_new_id,
            p_code,
                p_name,
                CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
                p_vocabulary,
                COALESCE(p_discoverability, 'Hidden'),
                COALESCE(p_joinmode, 'InviteOnly'),
                COALESCE(p_messagingpanel, TRUE),
                COALESCE(p_librarypanel, FALSE),
                COALESCE(p_workpanel, FALSE),
                COALESCE(p_defaultagentretrieval, 'Included'),
                COALESCE(p_defaultband, 'Team'),
                COALESCE(p_inviteapproval, 'Approve'),
                CASE WHEN p_membercap_clear = true THEN NULL ELSE COALESCE(p_membercap, NULL) END,
                COALESCE(p_displayrank, 0),
                COALESCE(p_isactive, TRUE),
                COALESCE(p_defaultallowparentassignees, TRUE),
                CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, NULL) END,
                CASE WHEN p_color_clear = true THEN NULL ELSE COALESCE(p_color, NULL) END,
                CASE WHEN p_serverdriverclass_clear = true THEN NULL ELSE COALESCE(p_serverdriverclass, NULL) END,
                CASE WHEN p_uidriverclass_clear = true THEN NULL ELSE COALESCE(p_uidriverclass, NULL) END,
                CASE WHEN p_spaceextensionentity_clear = true THEN NULL ELSE COALESCE(p_spaceextensionentity, NULL) END,
                CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, NULL) END,
                CASE WHEN p_targetapplicationid_clear = true THEN NULL ELSE COALESCE(p_targetapplicationid, NULL) END,
                COALESCE(p_defaultassistantindexingpolicy, 'Included'),
                COALESCE(p_defaultcontactprivacylevel, 'Standard')
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpaceType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spUpdateSpaceType
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceType"(
    p_id UUID,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_vocabulary varchar(50) DEFAULT NULL,
    p_discoverability varchar(20) DEFAULT NULL,
    p_joinmode varchar(20) DEFAULT NULL,
    p_messagingpanel BOOLEAN DEFAULT NULL,
    p_librarypanel BOOLEAN DEFAULT NULL,
    p_workpanel BOOLEAN DEFAULT NULL,
    p_defaultagentretrieval varchar(30) DEFAULT NULL,
    p_defaultband varchar(20) DEFAULT NULL,
    p_inviteapproval varchar(20) DEFAULT NULL,
    p_membercap_clear boolean DEFAULT false,
    p_membercap int DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_defaultallowparentassignees BOOLEAN DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass varchar(100) DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color varchar(50) DEFAULT NULL,
    p_serverdriverclass_clear boolean DEFAULT false,
    p_serverdriverclass varchar(255) DEFAULT NULL,
    p_uidriverclass_clear boolean DEFAULT false,
    p_uidriverclass varchar(255) DEFAULT NULL,
    p_spaceextensionentity_clear boolean DEFAULT false,
    p_spaceextensionentity varchar(255) DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration TEXT DEFAULT NULL,
    p_targetapplicationid_clear boolean DEFAULT false,
    p_targetapplicationid UUID DEFAULT NULL,
    p_defaultassistantindexingpolicy varchar(20) DEFAULT NULL,
    p_defaultcontactprivacylevel varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceType"
    SET
        "Code" = COALESCE(p_code, "Code"),
        "Name" = COALESCE(p_name, "Name"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "Vocabulary" = COALESCE(p_vocabulary, "Vocabulary"),
        "Discoverability" = COALESCE(p_discoverability, "Discoverability"),
        "JoinMode" = COALESCE(p_joinmode, "JoinMode"),
        "MessagingPanel" = COALESCE(p_messagingpanel, "MessagingPanel"),
        "LibraryPanel" = COALESCE(p_librarypanel, "LibraryPanel"),
        "WorkPanel" = COALESCE(p_workpanel, "WorkPanel"),
        "DefaultAgentRetrieval" = COALESCE(p_defaultagentretrieval, "DefaultAgentRetrieval"),
        "DefaultBand" = COALESCE(p_defaultband, "DefaultBand"),
        "InviteApproval" = COALESCE(p_inviteapproval, "InviteApproval"),
        "MemberCap" = CASE WHEN p_membercap_clear = true THEN NULL ELSE COALESCE(p_membercap, "MemberCap") END,
        "DisplayRank" = COALESCE(p_displayrank, "DisplayRank"),
        "IsActive" = COALESCE(p_isactive, "IsActive"),
        "DefaultAllowParentAssignees" = COALESCE(p_defaultallowparentassignees, "DefaultAllowParentAssignees"),
        "IconClass" = CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, "IconClass") END,
        "Color" = CASE WHEN p_color_clear = true THEN NULL ELSE COALESCE(p_color, "Color") END,
        "ServerDriverClass" = CASE WHEN p_serverdriverclass_clear = true THEN NULL ELSE COALESCE(p_serverdriverclass, "ServerDriverClass") END,
        "UIDriverClass" = CASE WHEN p_uidriverclass_clear = true THEN NULL ELSE COALESCE(p_uidriverclass, "UIDriverClass") END,
        "SpaceExtensionEntity" = CASE WHEN p_spaceextensionentity_clear = true THEN NULL ELSE COALESCE(p_spaceextensionentity, "SpaceExtensionEntity") END,
        "Configuration" = CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, "Configuration") END,
        "TargetApplicationID" = CASE WHEN p_targetapplicationid_clear = true THEN NULL ELSE COALESCE(p_targetapplicationid, "TargetApplicationID") END,
        "DefaultAssistantIndexingPolicy" = COALESCE(p_defaultassistantindexingpolicy, "DefaultAssistantIndexingPolicy"),
        "DefaultContactPrivacyLevel" = COALESCE(p_defaultcontactprivacylevel, "DefaultContactPrivacyLevel"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypes"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpaceType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Vocabulary", "Discoverability", "JoinMode", "MessagingPanel", "LibraryPanel", "WorkPanel", "DefaultAgentRetrieval", "DefaultBand", "InviteApproval", "MemberCap", "DisplayRank", "IsActive", "DefaultAllowParentAssignees", "IconClass", "Color", "ServerDriverClass", "UIDriverClass", "SpaceExtensionEntity", "Configuration", "TargetApplicationID", "DefaultAssistantIndexingPolicy", "DefaultContactPrivacyLevel") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Vocabulary", "Discoverability", "JoinMode", "MessagingPanel", "LibraryPanel", "WorkPanel", "DefaultAgentRetrieval", "DefaultBand", "InviteApproval", "MemberCap", "DisplayRank", "IsActive", "DefaultAllowParentAssignees", "IconClass", "Color", "ServerDriverClass", "UIDriverClass", "SpaceExtensionEntity", "Configuration", "TargetApplicationID", "DefaultAssistantIndexingPolicy", "DefaultContactPrivacyLevel") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceType table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_type" ON "__mj_bizappscollaboration"."SpaceType";

CREATE TRIGGER "trg_update_space_type"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceType"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spDeleteSpaceType
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceType"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceType"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpaceType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: Index for Foreign Keys
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'Space'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_space_type_id"
            ON "__mj_bizappscollaboration"."Space" ("SpaceTypeID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'Space'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ParentID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_parent_id"
            ON "__mj_bizappscollaboration"."Space" ("ParentID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'Space'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'OwnerID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_owner_id"
            ON "__mj_bizappscollaboration"."Space" ("OwnerID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'Space'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'StatusID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_status_id"
            ON "__mj_bizappscollaboration"."Space" ("StatusID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fn_space_parent_id_get_hierarchy_meta
-- ============================================================

------------------------------------------------------------
----- HIERARCHY METADATA FUNCTION FOR: Space.ParentID
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_space_parent_id_get_hierarchy_meta"(
    p_record_id UUID,
    p_parent_id UUID
) RETURNS TABLE (
    "RootID" UUID,
    "Depth" INTEGER,
    "Path" TEXT,
    "IsLeaf" BOOLEAN,
    "ChildCount" INTEGER
) AS $$
    WITH RECURSIVE cte_ancestors AS (
        SELECT
            "ID",
            "ParentID",
            0 AS depth,
            '/' || "ID"::TEXT || '/' AS path
        FROM
            "__mj_bizappscollaboration"."Space"
        WHERE
            "ID" = p_record_id

        UNION ALL

        SELECT
            p."ID",
            p."ParentID",
            c.depth + 1 AS depth,
            '/' || p."ID"::TEXT || c.path AS path
        FROM
            "__mj_bizappscollaboration"."Space" p
        INNER JOIN
            cte_ancestors c ON p."ID" = c."ParentID"
        WHERE
            c.depth < 100
    )
    SELECT
        a."ID" AS "RootID",
        a.depth::INTEGER AS "Depth",
        a.path::TEXT AS "Path",
        (ch.child_count = 0)::BOOLEAN AS "IsLeaf",
        ch.child_count AS "ChildCount"
    FROM
        cte_ancestors a
    CROSS JOIN LATERAL (
        SELECT COUNT(1)::INTEGER AS child_count
        FROM "__mj_bizappscollaboration"."Space"
        WHERE "ParentID" = p_record_id
    ) ch
    WHERE
        a."ParentID" IS NULL OR p_parent_id IS NULL
    ORDER BY
        a.depth DESC
    LIMIT 1;
$$ LANGUAGE sql STABLE;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fn_space_parent_id_get_descendants
-- ============================================================

------------------------------------------------------------
----- DESCENDANTS FUNCTION FOR: Space.ParentID
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_space_parent_id_get_descendants"(
    p_root_id UUID,
    p_max_depth INTEGER DEFAULT NULL
) RETURNS TABLE (
    "ID" UUID,
    "Depth" INTEGER,
    "Path" TEXT,
    "IsLeaf" BOOLEAN,
    "ChildCount" INTEGER
) AS $$
    WITH RECURSIVE cte_descendants AS (
        SELECT
            "ID",
            "ParentID",
            0 AS relative_depth,
            '/' || "ID"::TEXT || '/' AS path
        FROM
            "__mj_bizappscollaboration"."Space"
        WHERE
            "ID" = p_root_id

        UNION ALL

        SELECT
            c."ID",
            c."ParentID",
            p.relative_depth + 1 AS relative_depth,
            p.path || c."ID"::TEXT || '/' AS path
        FROM
            "__mj_bizappscollaboration"."Space" c
        INNER JOIN
            cte_descendants p ON c."ParentID" = p."ID"
        WHERE
            (p_max_depth IS NULL OR p.relative_depth < p_max_depth)
            AND p.relative_depth < 100
    )
    SELECT
        d."ID" AS "ID",
        d.relative_depth AS "Depth",
        d.path AS "Path",
        (NOT EXISTS (SELECT 1 FROM "__mj_bizappscollaboration"."Space" WHERE "ParentID" = d."ID"))::BOOLEAN AS "IsLeaf",
        (SELECT COUNT(1)::INTEGER FROM "__mj_bizappscollaboration"."Space" WHERE "ParentID" = d."ID") AS "ChildCount"
    FROM
        cte_descendants d;
$$ LANGUAGE sql STABLE;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fn_space_parent_id_get_ancestors
-- ============================================================

------------------------------------------------------------
----- ANCESTORS FUNCTION FOR: Space.ParentID
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_space_parent_id_get_ancestors"(
    p_record_id UUID
) RETURNS TABLE (
    "ID" UUID,
    "LevelUp" INTEGER,
    "Path" TEXT
) AS $$
    WITH RECURSIVE cte_ancestors AS (
        SELECT
            "ID",
            "ParentID",
            0 AS level_up,
            '/' || "ID"::TEXT || '/' AS path
        FROM
            "__mj_bizappscollaboration"."Space"
        WHERE
            "ID" = p_record_id

        UNION ALL

        SELECT
            p."ID",
            p."ParentID",
            c.level_up + 1 AS level_up,
            '/' || p."ID"::TEXT || c.path AS path
        FROM
            "__mj_bizappscollaboration"."Space" p
        INNER JOIN
            cte_ancestors c ON p."ID" = c."ParentID"
        WHERE
            c.level_up < 100
    )
    SELECT
        a."ID" AS "ID",
        a.level_up AS "LevelUp",
        a.path AS "Path"
    FROM
        cte_ancestors a;
$$ LANGUAGE sql STABLE;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fn_space_parent_id_get_root_id
-- ============================================================

------------------------------------------------------------
----- ROOT ID FUNCTION FOR: Space.ParentID
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_space_parent_id_get_root_id"(
    p_record_id UUID,
    p_parent_id UUID
) RETURNS UUID AS $$
    WITH RECURSIVE cte_root_parent AS (
        -- Anchor: Start from p_parent_id if not null, otherwise start from p_record_id
        SELECT
            "ID",
            "ParentID",
            "ID" AS root_parent_id,
            0 AS depth
        FROM
            "__mj_bizappscollaboration"."Space"
        WHERE
            "ID" = COALESCE(p_parent_id, p_record_id)

        UNION ALL

        -- Recursive: Keep going up the hierarchy
        SELECT
            c."ID",
            c."ParentID",
            c."ID" AS root_parent_id,
            p.depth + 1 AS depth
        FROM
            "__mj_bizappscollaboration"."Space" c
        INNER JOIN
            cte_root_parent p ON c."ID" = p."ParentID"
        WHERE
            p.depth < 100  -- Prevent infinite loops
    )
    SELECT root_parent_id
    FROM cte_root_parent
    WHERE "ParentID" IS NULL
    ORDER BY root_parent_id
    LIMIT 1;
$$ LANGUAGE sql STABLE;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: vwSpaces
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Spaces
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  Space
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaces"
AS
SELECT
    s.*,
    mjbizappscollaborationSpaceType_SpaceTypeID."Name" AS "SpaceType",
    mjbizappscollaborationSpace_ParentID."Name" AS "Parent",
    MJUser_OwnerID."Name" AS "Owner",
    mjbizappscollaborationSpaceTypeStatus_StatusID."Name" AS "Status",
    hier_ParentID."RootID" AS "RootParentID",
    hier_ParentID."Depth" AS "ParentIDDepth",
    hier_ParentID."Path" AS "ParentIDPath",
    hier_ParentID."IsLeaf" AS "ParentIDIsLeaf",
    hier_ParentID."ChildCount" AS "ParentIDChildCount"
FROM
    "__mj_bizappscollaboration"."Space" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceType" AS mjbizappscollaborationSpaceType_SpaceTypeID
  ON
    "s"."SpaceTypeID" = mjbizappscollaborationSpaceType_SpaceTypeID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_ParentID
  ON
    "s"."ParentID" = mjbizappscollaborationSpace_ParentID."ID"
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_OwnerID
  ON
    "s"."OwnerID" = MJUser_OwnerID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceTypeStatus" AS mjbizappscollaborationSpaceTypeStatus_StatusID
  ON
    "s"."StatusID" = mjbizappscollaborationSpaceTypeStatus_StatusID."ID"

LEFT JOIN LATERAL "__mj_bizappscollaboration"."fn_space_parent_id_get_hierarchy_meta"(s."ID", s."ParentID") AS hier_ParentID ON true
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaces'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaces', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaces'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaces');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappscollaboration'
        AND tc.relname = 'vwSpaces'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappscollaboration'
                           AND tc.relname = 'vwSpaces'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaces" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaces', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaces'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaces');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaces" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaces" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaces" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaces" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaces" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaces" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaces" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."Space" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaces'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spCreateSpace
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR Space
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpace'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpace"(
    p_id UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_parentid_clear boolean DEFAULT false,
    p_parentid UUID DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_ownerid UUID DEFAULT NULL,
    p_inheritsmembership BOOLEAN DEFAULT NULL,
    p_agentretrieval varchar(30) DEFAULT NULL,
    p_startedat_clear boolean DEFAULT false,
    p_startedat TIMESTAMPTZ DEFAULT NULL,
    p_closedat_clear boolean DEFAULT false,
    p_closedat TIMESTAMPTZ DEFAULT NULL,
    p_allowparentassignees BOOLEAN DEFAULT NULL,
    p_plannedcloseat_clear boolean DEFAULT false,
    p_plannedcloseat TIMESTAMPTZ DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass varchar(100) DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color varchar(50) DEFAULT NULL,
    p_backgroundimageurl_clear boolean DEFAULT false,
    p_backgroundimageurl varchar(1000) DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration TEXT DEFAULT NULL,
    p_statusid_clear boolean DEFAULT false,
    p_statusid UUID DEFAULT NULL,
    p_imageurl_clear boolean DEFAULT false,
    p_imageurl TEXT DEFAULT NULL,
    p_prioritylevel varchar(20) DEFAULT NULL,
    p_objectivesummary_clear boolean DEFAULT false,
    p_objectivesummary varchar(500) DEFAULT NULL,
    p_kpitargetsummary_clear boolean DEFAULT false,
    p_kpitargetsummary varchar(500) DEFAULT NULL,
    p_calendarsyncprovider varchar(20) DEFAULT NULL,
    p_calendarsyncbindingid_clear boolean DEFAULT false,
    p_calendarsyncbindingid varchar(450) DEFAULT NULL,
    p_assistantindexingpolicy varchar(20) DEFAULT NULL,
    p_contactprivacylevel varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaces" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."Space"
        (
            "ID",
            "SpaceTypeID",
                "ParentID",
                "Name",
                "Description",
                "OwnerID",
                "InheritsMembership",
                "AgentRetrieval",
                "StartedAt",
                "ClosedAt",
                "AllowParentAssignees",
                "PlannedCloseAt",
                "IconClass",
                "Color",
                "BackgroundImageURL",
                "Configuration",
                "StatusID",
                "ImageURL",
                "PriorityLevel",
                "ObjectiveSummary",
                "KpiTargetSummary",
                "CalendarSyncProvider",
                "CalendarSyncBindingID",
                "AssistantIndexingPolicy",
                "ContactPrivacyLevel"
        )
    VALUES
        (
            v_new_id,
            p_spacetypeid,
                CASE WHEN p_parentid_clear = true THEN NULL ELSE COALESCE(p_parentid, NULL) END,
                p_name,
                CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
                p_ownerid,
                COALESCE(p_inheritsmembership, FALSE),
                COALESCE(p_agentretrieval, 'Included'),
                CASE WHEN p_startedat_clear = true THEN NULL ELSE COALESCE(p_startedat, NULL) END,
                CASE WHEN p_closedat_clear = true THEN NULL ELSE COALESCE(p_closedat, NULL) END,
                COALESCE(p_allowparentassignees, TRUE),
                CASE WHEN p_plannedcloseat_clear = true THEN NULL ELSE COALESCE(p_plannedcloseat, NULL) END,
                CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, NULL) END,
                CASE WHEN p_color_clear = true THEN NULL ELSE COALESCE(p_color, NULL) END,
                CASE WHEN p_backgroundimageurl_clear = true THEN NULL ELSE COALESCE(p_backgroundimageurl, NULL) END,
                CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, NULL) END,
                CASE WHEN p_statusid_clear = true THEN NULL ELSE COALESCE(p_statusid, NULL) END,
                CASE WHEN p_imageurl_clear = true THEN NULL ELSE COALESCE(p_imageurl, NULL) END,
                COALESCE(p_prioritylevel, 'Normal'),
                CASE WHEN p_objectivesummary_clear = true THEN NULL ELSE COALESCE(p_objectivesummary, NULL) END,
                CASE WHEN p_kpitargetsummary_clear = true THEN NULL ELSE COALESCE(p_kpitargetsummary, NULL) END,
                COALESCE(p_calendarsyncprovider, 'None'),
                CASE WHEN p_calendarsyncbindingid_clear = true THEN NULL ELSE COALESCE(p_calendarsyncbindingid, NULL) END,
                COALESCE(p_assistantindexingpolicy, 'Included'),
                COALESCE(p_contactprivacylevel, 'Standard')
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaces"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spCreateSpace'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."Space" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."Space" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpace" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpace" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spUpdateSpace
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR Space
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpace'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpace"(
    p_id UUID,
    p_spacetypeid UUID DEFAULT NULL,
    p_parentid_clear boolean DEFAULT false,
    p_parentid UUID DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_ownerid UUID DEFAULT NULL,
    p_inheritsmembership BOOLEAN DEFAULT NULL,
    p_agentretrieval varchar(30) DEFAULT NULL,
    p_startedat_clear boolean DEFAULT false,
    p_startedat TIMESTAMPTZ DEFAULT NULL,
    p_closedat_clear boolean DEFAULT false,
    p_closedat TIMESTAMPTZ DEFAULT NULL,
    p_allowparentassignees BOOLEAN DEFAULT NULL,
    p_plannedcloseat_clear boolean DEFAULT false,
    p_plannedcloseat TIMESTAMPTZ DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass varchar(100) DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color varchar(50) DEFAULT NULL,
    p_backgroundimageurl_clear boolean DEFAULT false,
    p_backgroundimageurl varchar(1000) DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration TEXT DEFAULT NULL,
    p_statusid_clear boolean DEFAULT false,
    p_statusid UUID DEFAULT NULL,
    p_imageurl_clear boolean DEFAULT false,
    p_imageurl TEXT DEFAULT NULL,
    p_prioritylevel varchar(20) DEFAULT NULL,
    p_objectivesummary_clear boolean DEFAULT false,
    p_objectivesummary varchar(500) DEFAULT NULL,
    p_kpitargetsummary_clear boolean DEFAULT false,
    p_kpitargetsummary varchar(500) DEFAULT NULL,
    p_calendarsyncprovider varchar(20) DEFAULT NULL,
    p_calendarsyncbindingid_clear boolean DEFAULT false,
    p_calendarsyncbindingid varchar(450) DEFAULT NULL,
    p_assistantindexingpolicy varchar(20) DEFAULT NULL,
    p_contactprivacylevel varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaces" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."Space"
    SET
        "SpaceTypeID" = COALESCE(p_spacetypeid, "SpaceTypeID"),
        "ParentID" = CASE WHEN p_parentid_clear = true THEN NULL ELSE COALESCE(p_parentid, "ParentID") END,
        "Name" = COALESCE(p_name, "Name"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "OwnerID" = COALESCE(p_ownerid, "OwnerID"),
        "InheritsMembership" = COALESCE(p_inheritsmembership, "InheritsMembership"),
        "AgentRetrieval" = COALESCE(p_agentretrieval, "AgentRetrieval"),
        "StartedAt" = CASE WHEN p_startedat_clear = true THEN NULL ELSE COALESCE(p_startedat, "StartedAt") END,
        "ClosedAt" = CASE WHEN p_closedat_clear = true THEN NULL ELSE COALESCE(p_closedat, "ClosedAt") END,
        "AllowParentAssignees" = COALESCE(p_allowparentassignees, "AllowParentAssignees"),
        "PlannedCloseAt" = CASE WHEN p_plannedcloseat_clear = true THEN NULL ELSE COALESCE(p_plannedcloseat, "PlannedCloseAt") END,
        "IconClass" = CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, "IconClass") END,
        "Color" = CASE WHEN p_color_clear = true THEN NULL ELSE COALESCE(p_color, "Color") END,
        "BackgroundImageURL" = CASE WHEN p_backgroundimageurl_clear = true THEN NULL ELSE COALESCE(p_backgroundimageurl, "BackgroundImageURL") END,
        "Configuration" = CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, "Configuration") END,
        "StatusID" = CASE WHEN p_statusid_clear = true THEN NULL ELSE COALESCE(p_statusid, "StatusID") END,
        "ImageURL" = CASE WHEN p_imageurl_clear = true THEN NULL ELSE COALESCE(p_imageurl, "ImageURL") END,
        "PriorityLevel" = COALESCE(p_prioritylevel, "PriorityLevel"),
        "ObjectiveSummary" = CASE WHEN p_objectivesummary_clear = true THEN NULL ELSE COALESCE(p_objectivesummary, "ObjectiveSummary") END,
        "KpiTargetSummary" = CASE WHEN p_kpitargetsummary_clear = true THEN NULL ELSE COALESCE(p_kpitargetsummary, "KpiTargetSummary") END,
        "CalendarSyncProvider" = COALESCE(p_calendarsyncprovider, "CalendarSyncProvider"),
        "CalendarSyncBindingID" = CASE WHEN p_calendarsyncbindingid_clear = true THEN NULL ELSE COALESCE(p_calendarsyncbindingid, "CalendarSyncBindingID") END,
        "AssistantIndexingPolicy" = COALESCE(p_assistantindexingpolicy, "AssistantIndexingPolicy"),
        "ContactPrivacyLevel" = COALESCE(p_contactprivacylevel, "ContactPrivacyLevel"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaces"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spUpdateSpace'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."Space" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."Space" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "PriorityLevel", "ObjectiveSummary", "KpiTargetSummary", "CalendarSyncProvider", "CalendarSyncBindingID", "AssistantIndexingPolicy", "ContactPrivacyLevel") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "PriorityLevel", "ObjectiveSummary", "KpiTargetSummary", "CalendarSyncProvider", "CalendarSyncBindingID", "AssistantIndexingPolicy", "ContactPrivacyLevel") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the Space table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space" ON "__mj_bizappscollaboration"."Space";

CREATE TRIGGER "trg_update_space"
BEFORE UPDATE ON "__mj_bizappscollaboration"."Space"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spDeleteSpace
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR Space
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpace'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpace"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."Space"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND p.proname = 'spDeleteSpace'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."Space" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."Space" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpace" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpace" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
    END IF;
END $$;

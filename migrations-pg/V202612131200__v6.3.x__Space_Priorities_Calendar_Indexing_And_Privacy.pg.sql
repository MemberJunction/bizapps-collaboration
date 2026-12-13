-- @mj-pg-provenance: split-bake v1 source=V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql source-sha256=720fd7b6a5c2bd358b4c129d12a304dc2666db054356fd8aae35118455cbd742 mode=baked
-- =============================================================================
-- MemberJunction PostgreSQL Migration
-- Counterpart of migrations/V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql
-- Adds Space/SpaceType/SpaceMember schema support for:
--   1. Priorities, Objectives / OKRs / Key Results, and KPI targets
--   2. Outlook / Teams / Google calendar sync bindings
--   3. Assistant indexing policy ('in' / 'self' / 'off') defaults and overrides
--   4. Contact privacy levels and participant email visibility controls
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;
SET search_path TO __mj_bizappscollaboration, public;
SET standard_conforming_strings = on;

-- 1. Space additions
ALTER TABLE __mj_bizappscollaboration."Space"
    ADD COLUMN IF NOT EXISTS "PriorityLevel" VARCHAR(20) NOT NULL DEFAULT ('Normal'),
    ADD COLUMN IF NOT EXISTS "ObjectiveSummary" VARCHAR(500) NULL,
    ADD COLUMN IF NOT EXISTS "KpiTargetSummary" VARCHAR(500) NULL,
    ADD COLUMN IF NOT EXISTS "CalendarSyncProvider" VARCHAR(20) NOT NULL DEFAULT ('None'),
    ADD COLUMN IF NOT EXISTS "CalendarSyncBindingID" VARCHAR(450) NULL,
    ADD COLUMN IF NOT EXISTS "AssistantIndexingPolicy" VARCHAR(10) NOT NULL DEFAULT ('in'),
    ADD COLUMN IF NOT EXISTS "ContactPrivacyLevel" VARCHAR(20) NOT NULL DEFAULT ('Standard'),
    ADD CONSTRAINT "CK_Space_PriorityLevel" CHECK ("PriorityLevel" = 'Low'
        OR "PriorityLevel" = 'Normal'
        OR "PriorityLevel" = 'High'
        OR "PriorityLevel" = 'Critical'),
    ADD CONSTRAINT "CK_Space_CalendarSyncProvider" CHECK ("CalendarSyncProvider" = 'None'
        OR "CalendarSyncProvider" = 'Outlook'
        OR "CalendarSyncProvider" = 'Teams'
        OR "CalendarSyncProvider" = 'Google'),
    ADD CONSTRAINT "CK_Space_AssistantIndexingPolicy" CHECK ("AssistantIndexingPolicy" = 'in'
        OR "AssistantIndexingPolicy" = 'self'
        OR "AssistantIndexingPolicy" = 'off'),
    ADD CONSTRAINT "CK_Space_ContactPrivacyLevel" CHECK ("ContactPrivacyLevel" = 'Standard'
        OR "ContactPrivacyLevel" = 'TeamOnly'
        OR "ContactPrivacyLevel" = 'Private');

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."PriorityLevel"
    IS 'Execution priority tier for the space (Low, Normal, High, or Critical).';
COMMENT ON COLUMN __mj_bizappscollaboration."Space"."ObjectiveSummary"
    IS 'Summary of top-level objectives and OKRs / Key Results anchored to this space.';
COMMENT ON COLUMN __mj_bizappscollaboration."Space"."KpiTargetSummary"
    IS 'Summary of KPI targets and measurable outcomes tracked for this space.';
COMMENT ON COLUMN __mj_bizappscollaboration."Space"."CalendarSyncProvider"
    IS 'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).';
COMMENT ON COLUMN __mj_bizappscollaboration."Space"."CalendarSyncBindingID"
    IS 'External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.';
COMMENT ON COLUMN __mj_bizappscollaboration."Space"."AssistantIndexingPolicy"
    IS 'Assistant indexing policy governing vector/search scope: in (included across ancestor/peer retrieval), self (indexed only when querying this space directly), or off (excluded from assistant indexing).';
COMMENT ON COLUMN __mj_bizappscollaboration."Space"."ContactPrivacyLevel"
    IS 'Contact privacy visibility policy for members in this space (Standard, TeamOnly, or Private).';

-- 2. SpaceType defaults
ALTER TABLE __mj_bizappscollaboration."SpaceType"
    ADD COLUMN IF NOT EXISTS "DefaultAssistantIndexingPolicy" VARCHAR(10) NOT NULL DEFAULT ('in'),
    ADD COLUMN IF NOT EXISTS "DefaultContactPrivacyLevel" VARCHAR(20) NOT NULL DEFAULT ('Standard'),
    ADD CONSTRAINT "CK_SpaceType_DefaultAssistantIndexingPolicy" CHECK ("DefaultAssistantIndexingPolicy" = 'in'
        OR "DefaultAssistantIndexingPolicy" = 'self'
        OR "DefaultAssistantIndexingPolicy" = 'off'),
    ADD CONSTRAINT "CK_SpaceType_DefaultContactPrivacyLevel" CHECK ("DefaultContactPrivacyLevel" = 'Standard'
        OR "DefaultContactPrivacyLevel" = 'TeamOnly'
        OR "DefaultContactPrivacyLevel" = 'Private');

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."DefaultAssistantIndexingPolicy"
    IS 'Default AssistantIndexingPolicy applied when creating new spaces of this type (in, self, or off).';
COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."DefaultContactPrivacyLevel"
    IS 'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, TeamOnly, or Private).';

-- 3. SpaceMember contact privacy overrides
ALTER TABLE __mj_bizappscollaboration."SpaceMember"
    ADD COLUMN IF NOT EXISTS "ContactPrivacyMode" VARCHAR(20) NOT NULL DEFAULT ('Inherit'),
    ADD COLUMN IF NOT EXISTS "HideContactEmailFromParticipants" BOOLEAN NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT "CK_SpaceMember_ContactPrivacyMode" CHECK ("ContactPrivacyMode" = 'Inherit'
        OR "ContactPrivacyMode" = 'TeamOnly'
        OR "ContactPrivacyMode" = 'Private');

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMember"."ContactPrivacyMode"
    IS 'Member-level contact privacy override within the space (Inherit, TeamOnly, or Private).';
COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMember"."HideContactEmailFromParticipants"
    IS 'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.';

-- CodeGen boundary


























































-- =============================================================================
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

-- ===================== Metadata (EntityField & EntityFieldValue) =====================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = 'D4BFA1DD-6ACF-4244-8020-56257758731D'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'PriorityLevel')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            'D4BFA1DD-6ACF-4244-8020-56257758731D',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'PriorityLevel', 'Priority Level',
            'Execution priority tier for the space (Low, Normal, High, or Critical).',
            'VARCHAR', 40, 0, 0, FALSE, '(''Normal'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = 'AF226004-FCC7-4CE3-A3E4-3A27FFF95521'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ObjectiveSummary')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            'AF226004-FCC7-4CE3-A3E4-3A27FFF95521',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ObjectiveSummary', 'Objective Summary',
            'Summary of top-level objectives and OKRs / Key Results anchored to this space.',
            'VARCHAR', 1000, 0, 0, TRUE, NULL,
            FALSE, 'None', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = '60B8E113-95F5-466D-8608-1934BB325465'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'KpiTargetSummary')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            '60B8E113-95F5-466D-8608-1934BB325465',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'KpiTargetSummary', 'KPI Target Summary',
            'Summary of KPI targets and measurable outcomes tracked for this space.',
            'VARCHAR', 1000, 0, 0, TRUE, NULL,
            FALSE, 'None', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = 'A801A037-EB6B-4BF9-ACC4-84E8E686ED84'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'CalendarSyncProvider')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            'A801A037-EB6B-4BF9-ACC4-84E8E686ED84',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'CalendarSyncProvider', 'Calendar Sync Provider',
            'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).',
            'VARCHAR', 40, 0, 0, FALSE, '(''None'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = 'D3B4E464-BDC8-4C09-9A17-4F5DCD7CC970'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'CalendarSyncBindingID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            'D3B4E464-BDC8-4C09-9A17-4F5DCD7CC970',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'CalendarSyncBindingID', 'Calendar Sync Binding ID',
            'External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.',
            'VARCHAR', 900, 0, 0, TRUE, NULL,
            FALSE, 'None', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = '99AF4B49-7226-4157-BBFD-7273A8AB033D'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'AssistantIndexingPolicy')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            '99AF4B49-7226-4157-BBFD-7273A8AB033D',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'AssistantIndexingPolicy', 'Assistant Indexing Policy',
            'Assistant indexing policy governing vector/search scope: in (included across ancestor/peer retrieval), self (indexed only when querying this space directly), or off (excluded from assistant indexing).',
            'VARCHAR', 20, 0, 0, FALSE, '(''in'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = '5232240B-88E0-4D5E-9DAD-64A0832AAA00'
           OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ContactPrivacyLevel')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            '5232240B-88E0-4D5E-9DAD-64A0832AAA00',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ContactPrivacyLevel', 'Contact Privacy Level',
            'Contact privacy visibility policy for members in this space (Standard, TeamOnly, or Private).',
            'VARCHAR', 40, 0, 0, FALSE, '(''Standard'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = '9FE29B88-6883-495A-9246-A32E6667F649'
           OR ("EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND "Name" = 'DefaultAssistantIndexingPolicy')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            '9FE29B88-6883-495A-9246-A32E6667F649',
            '01596359-EC4B-449C-BA16-316DE4B92A4E',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'),
            'DefaultAssistantIndexingPolicy', 'Default Assistant Indexing Policy',
            'Default AssistantIndexingPolicy applied when creating new spaces of this type (in, self, or off).',
            'VARCHAR', 20, 0, 0, FALSE, '(''in'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = '4F0507E1-A819-4A26-80F3-2D1D07711083'
           OR ("EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND "Name" = 'DefaultContactPrivacyLevel')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            '4F0507E1-A819-4A26-80F3-2D1D07711083',
            '01596359-EC4B-449C-BA16-316DE4B92A4E',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'),
            'DefaultContactPrivacyLevel', 'Default Contact Privacy Level',
            'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, TeamOnly, or Private).',
            'VARCHAR', 40, 0, 0, FALSE, '(''Standard'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = 'B4AAA5D1-555E-4467-A125-05583595D958'
           OR ("EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND "Name" = 'ContactPrivacyMode')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            'B4AAA5D1-555E-4467-A125-05583595D958',
            'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'),
            'ContactPrivacyMode', 'Contact Privacy Mode',
            'Member-level contact privacy override within the space (Inherit, TeamOnly, or Private).',
            'VARCHAR', 40, 0, 0, FALSE, '(''Inherit'')',
            FALSE, 'List', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField"
        WHERE "ID" = '4E249CC1-B2E1-4AF6-9CF4-3BDDAA723DC9'
           OR ("EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND "Name" = 'HideContactEmailFromParticipants')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
            "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
            "AutoIncrement", "ValueListType", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField",
            "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType",
            "__mj_CreatedAt", "__mj_UpdatedAt"
        )
        VALUES (
            '4E249CC1-B2E1-4AF6-9CF4-3BDDAA723DC9',
            'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'),
            'HideContactEmailFromParticipants', 'Hide Contact Email From Participants',
            'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.',
            'BOOLEAN', 1, 1, 0, FALSE, 'false',
            FALSE, 'None', TRUE, FALSE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search',
            NOW(), NOW()
        );
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '6FF92B45-164F-4C10-BD2A-DF74F3AC3735') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('6FF92B45-164F-4C10-BD2A-DF74F3AC3735', 'D4BFA1DD-6ACF-4244-8020-56257758731D', 1, 'Low', 'Low', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '50FE3D32-F998-4943-B67A-09F6F9C3A121') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('50FE3D32-F998-4943-B67A-09F6F9C3A121', 'D4BFA1DD-6ACF-4244-8020-56257758731D', 2, 'Normal', 'Normal', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'ED9E41E5-2893-417B-9A1B-6AC2F93AA6B5') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('ED9E41E5-2893-417B-9A1B-6AC2F93AA6B5', 'D4BFA1DD-6ACF-4244-8020-56257758731D', 3, 'High', 'High', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '232CE269-90CB-4BCD-A2F4-2C38821BCC37') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('232CE269-90CB-4BCD-A2F4-2C38821BCC37', 'D4BFA1DD-6ACF-4244-8020-56257758731D', 4, 'Critical', 'Critical', NULL, NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '4B38D49F-87E4-4923-A0D1-F9BBCFE2E507') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('4B38D49F-87E4-4923-A0D1-F9BBCFE2E507', 'A801A037-EB6B-4BF9-ACC4-84E8E686ED84', 1, 'None', 'None', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'A37E7BE1-E850-4471-B23B-223CF1C56E1D') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('A37E7BE1-E850-4471-B23B-223CF1C56E1D', 'A801A037-EB6B-4BF9-ACC4-84E8E686ED84', 2, 'Outlook', 'Outlook', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'BECFEE17-B9EF-4006-9566-3DEBD9CDBB91') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('BECFEE17-B9EF-4006-9566-3DEBD9CDBB91', 'A801A037-EB6B-4BF9-ACC4-84E8E686ED84', 3, 'Teams', 'Teams', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'BDD97A7C-E0C0-441E-86EC-F1E508B14096') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('BDD97A7C-E0C0-441E-86EC-F1E508B14096', 'A801A037-EB6B-4BF9-ACC4-84E8E686ED84', 4, 'Google', 'Google', NULL, NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '6C9CFEC8-5F7C-409C-A467-FE7A7692BB15') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('6C9CFEC8-5F7C-409C-A467-FE7A7692BB15', '99AF4B49-7226-4157-BBFD-7273A8AB033D', 1, 'in', 'in', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '8D7F0583-BA20-481E-8892-674F1BA1A245') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('8D7F0583-BA20-481E-8892-674F1BA1A245', '99AF4B49-7226-4157-BBFD-7273A8AB033D', 2, 'self', 'self', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'D692094E-2B3B-4857-AEAB-A228477638F9') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('D692094E-2B3B-4857-AEAB-A228477638F9', '99AF4B49-7226-4157-BBFD-7273A8AB033D', 3, 'off', 'off', NULL, NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'A5708439-F6D8-4661-9223-F73005C445BF') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('A5708439-F6D8-4661-9223-F73005C445BF', '5232240B-88E0-4D5E-9DAD-64A0832AAA00', 1, 'Standard', 'Standard', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '2136D3BE-9A20-4A50-A300-2A95ACCB7322') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('2136D3BE-9A20-4A50-A300-2A95ACCB7322', '5232240B-88E0-4D5E-9DAD-64A0832AAA00', 2, 'TeamOnly', 'TeamOnly', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '6FE139F0-9EF9-4241-9420-E9E7C7C8E971') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('6FE139F0-9EF9-4241-9420-E9E7C7C8E971', '5232240B-88E0-4D5E-9DAD-64A0832AAA00', 3, 'Private', 'Private', NULL, NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '44378599-EEE0-46C0-8DB3-5C83E26DB80D') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('44378599-EEE0-46C0-8DB3-5C83E26DB80D', '9FE29B88-6883-495A-9246-A32E6667F649', 1, 'in', 'in', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '1FF600BE-F628-4089-A39C-92082FB72DA6') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('1FF600BE-F628-4089-A39C-92082FB72DA6', '9FE29B88-6883-495A-9246-A32E6667F649', 2, 'self', 'self', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '550C0F69-32D4-4B4F-8F87-D596ADC0FD3E') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('550C0F69-32D4-4B4F-8F87-D596ADC0FD3E', '9FE29B88-6883-495A-9246-A32E6667F649', 3, 'off', 'off', NULL, NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '97FA725C-D1A3-4C4B-B24D-4778B060A44A') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('97FA725C-D1A3-4C4B-B24D-4778B060A44A', '4F0507E1-A819-4A26-80F3-2D1D07711083', 1, 'Standard', 'Standard', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '6ED49846-B08B-4D31-A827-37606B4FA1C7') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('6ED49846-B08B-4D31-A827-37606B4FA1C7', '4F0507E1-A819-4A26-80F3-2D1D07711083', 2, 'TeamOnly', 'TeamOnly', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '231A9AF3-CBF4-4493-AB25-C83D951DCB18') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('231A9AF3-CBF4-4493-AB25-C83D951DCB18', '4F0507E1-A819-4A26-80F3-2D1D07711083', 3, 'Private', 'Private', NULL, NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '2917D0D0-1CD7-4487-AB47-C799E583F7AF') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('2917D0D0-1CD7-4487-AB47-C799E583F7AF', 'B4AAA5D1-555E-4467-A125-05583595D958', 1, 'Inherit', 'Inherit', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = '36674016-8A2A-4D47-83C4-1D899C5CFA09') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('36674016-8A2A-4D47-83C4-1D899C5CFA09', 'B4AAA5D1-555E-4467-A125-05583595D958', 2, 'TeamOnly', 'TeamOnly', NULL, NOW(), NOW());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityFieldValue" WHERE "ID" = 'CA005787-A20A-4F0B-A20E-907826073694') THEN
        INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('CA005787-A20A-4F0B-A20E-907826073694', 'B4AAA5D1-555E-4467-A125-05583595D958', 3, 'Private', 'Private', NULL, NOW(), NOW());
    END IF;
END $$;

-- ===================== Views (vwSpaces, vwSpaceTypes, vwSpaceMembers) =====================

DO $do$
DECLARE
    v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
    v_target_name CONSTANT TEXT := 'vwSpaces';
    vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaces"
WITH (security_invoker = true)
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "mjBizAppsCollaborationSpace_ParentID"."Name" AS "Parent",
    "MJUser_OwnerID"."Name" AS "Owner",
    "mjBizAppsCollaborationSpaceTypeStatus_StatusID"."Name" AS "Status"
FROM
    __mj_bizappscollaboration."Space" AS s
INNER JOIN
    __mj_bizappscollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
LEFT OUTER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_ParentID"
  ON
    s."ParentID" = "mjBizAppsCollaborationSpace_ParentID"."ID"
INNER JOIN
    ${mjSchema}."User" AS "MJUser_OwnerID"
  ON
    s."OwnerID" = "MJUser_OwnerID"."ID"
LEFT OUTER JOIN
    __mj_bizappscollaboration."SpaceTypeStatus" AS "mjBizAppsCollaborationSpaceTypeStatus_StatusID"
  ON
    s."StatusID" = "mjBizAppsCollaborationSpaceTypeStatus_StatusID"."ID"$vsql$;
    v_target_oid OID;
    v_dep RECORD;
    v_captured JSONB[] := ARRAY[]::JSONB[];
    v_n INTEGER;
BEGIN
    EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
    SELECT c.oid INTO v_target_oid
    FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = v_target_schema AND c.relname = v_target_name AND c.relkind = 'v';
    IF v_target_oid IS NOT NULL THEN
        FOR v_dep IN
            WITH RECURSIVE deps AS (
                SELECT c.oid, c.relname AS name, n.nspname AS schema, 1 AS depth
                FROM pg_rewrite r
                JOIN pg_depend d ON d.objid = r.oid
                JOIN pg_class c ON c.oid = r.ev_class
                JOIN pg_namespace n ON c.relnamespace = n.oid
                WHERE d.refobjid = v_target_oid AND d.deptype = 'n'
                  AND c.oid <> v_target_oid AND c.relkind = 'v'
                UNION
                SELECT c.oid, c.relname, n.nspname, p.depth + 1
                FROM deps p
                JOIN pg_rewrite r ON TRUE
                JOIN pg_depend d ON d.objid = r.oid AND d.refobjid = p.oid
                JOIN pg_class c ON c.oid = r.ev_class
                JOIN pg_namespace n ON c.relnamespace = n.oid
                WHERE c.relkind = 'v' AND c.oid <> p.oid
            )
            SELECT oid, name, schema, MAX(depth) AS max_depth,
                   pg_catalog.pg_get_viewdef(oid, true) AS viewdef
            FROM deps GROUP BY oid, name, schema
            ORDER BY MAX(depth) ASC
        LOOP
            v_captured := v_captured || jsonb_build_object(
                'schema', v_dep.schema, 'name', v_dep.name, 'def', v_dep.viewdef);
        END LOOP;
    END IF;
    EXECUTE format('DROP VIEW IF EXISTS %I.%I CASCADE', v_target_schema, v_target_name);
    EXECUTE vsql;
    IF v_captured IS NOT NULL AND array_length(v_captured, 1) > 0 THEN
        FOR v_n IN 1..array_length(v_captured, 1) LOOP
            BEGIN
                EXECUTE format('CREATE VIEW %I.%I WITH (security_invoker = true) AS %s',
                    v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
            EXCEPTION WHEN others THEN
                RAISE WARNING 'Could not restore dependent view %.%: %',
                    v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
            END;
        END LOOP;
    END IF;
END;
$do$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaces" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

DO $do$
DECLARE
    v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
    v_target_name CONSTANT TEXT := 'vwSpaceTypes';
    vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceTypes"
WITH (security_invoker = true)
AS SELECT
    s.*,
    "MJApplication_TargetApplicationID"."Name" AS "TargetApplication"
FROM
    __mj_bizappscollaboration."SpaceType" AS s
LEFT OUTER JOIN
    ${mjSchema}."Application" AS "MJApplication_TargetApplicationID"
  ON
    s."TargetApplicationID" = "MJApplication_TargetApplicationID"."ID"$vsql$;
    v_target_oid OID;
    v_dep RECORD;
    v_captured JSONB[] := ARRAY[]::JSONB[];
    v_n INTEGER;
BEGIN
    EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
    SELECT c.oid INTO v_target_oid
    FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = v_target_schema AND c.relname = v_target_name AND c.relkind = 'v';
    IF v_target_oid IS NOT NULL THEN
        FOR v_dep IN
            WITH RECURSIVE deps AS (
                SELECT c.oid, c.relname AS name, n.nspname AS schema, 1 AS depth
                FROM pg_rewrite r
                JOIN pg_depend d ON d.objid = r.oid
                JOIN pg_class c ON c.oid = r.ev_class
                JOIN pg_namespace n ON c.relnamespace = n.oid
                WHERE d.refobjid = v_target_oid AND d.deptype = 'n'
                  AND c.oid <> v_target_oid AND c.relkind = 'v'
                UNION
                SELECT c.oid, c.relname, n.nspname, p.depth + 1
                FROM deps p
                JOIN pg_rewrite r ON TRUE
                JOIN pg_depend d ON d.objid = r.oid AND d.refobjid = p.oid
                JOIN pg_class c ON c.oid = r.ev_class
                JOIN pg_namespace n ON c.relnamespace = n.oid
                WHERE c.relkind = 'v' AND c.oid <> p.oid
            )
            SELECT oid, name, schema, MAX(depth) AS max_depth,
                   pg_catalog.pg_get_viewdef(oid, true) AS viewdef
            FROM deps GROUP BY oid, name, schema
            ORDER BY MAX(depth) ASC
        LOOP
            v_captured := v_captured || jsonb_build_object(
                'schema', v_dep.schema, 'name', v_dep.name, 'def', v_dep.viewdef);
        END LOOP;
    END IF;
    EXECUTE format('DROP VIEW IF EXISTS %I.%I CASCADE', v_target_schema, v_target_name);
    EXECUTE vsql;
    IF v_captured IS NOT NULL AND array_length(v_captured, 1) > 0 THEN
        FOR v_n IN 1..array_length(v_captured, 1) LOOP
            BEGIN
                EXECUTE format('CREATE VIEW %I.%I WITH (security_invoker = true) AS %s',
                    v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
            EXCEPTION WHEN others THEN
                RAISE WARNING 'Could not restore dependent view %.%: %',
                    v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
            END;
        END LOOP;
    END IF;
END;
$do$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypes" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

DO $do$
DECLARE
    v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
    v_target_name CONSTANT TEXT := 'vwSpaceMembers';
    vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceMembers"
WITH (security_invoker = true)
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_UserID"."Name" AS "User",
    "mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID"."Name" AS "SpaceRoleType",
    "mjBizAppsCommonPerson_PersonID"."DisplayName" AS "Person"
FROM
    __mj_bizappscollaboration."SpaceMember" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    s."UserID" = "MJUser_UserID"."ID"
INNER JOIN
    __mj_bizappscollaboration."SpaceRoleType" AS "mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID"
  ON
    s."SpaceRoleTypeID" = "mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCommon."Person" AS "mjBizAppsCommonPerson_PersonID"
  ON
    s."PersonID" = "mjBizAppsCommonPerson_PersonID"."ID"$vsql$;
    v_target_oid OID;
    v_dep RECORD;
    v_captured JSONB[] := ARRAY[]::JSONB[];
    v_n INTEGER;
BEGIN
    EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
    SELECT c.oid INTO v_target_oid
    FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = v_target_schema AND c.relname = v_target_name AND c.relkind = 'v';
    IF v_target_oid IS NOT NULL THEN
        FOR v_dep IN
            WITH RECURSIVE deps AS (
                SELECT c.oid, c.relname AS name, n.nspname AS schema, 1 AS depth
                FROM pg_rewrite r
                JOIN pg_depend d ON d.objid = r.oid
                JOIN pg_class c ON c.oid = r.ev_class
                JOIN pg_namespace n ON c.relnamespace = n.oid
                WHERE d.refobjid = v_target_oid AND d.deptype = 'n'
                  AND c.oid <> v_target_oid AND c.relkind = 'v'
                UNION
                SELECT c.oid, c.relname, n.nspname, p.depth + 1
                FROM deps p
                JOIN pg_rewrite r ON TRUE
                JOIN pg_depend d ON d.objid = r.oid AND d.refobjid = p.oid
                JOIN pg_class c ON c.oid = r.ev_class
                JOIN pg_namespace n ON c.relnamespace = n.oid
                WHERE c.relkind = 'v' AND c.oid <> p.oid
            )
            SELECT oid, name, schema, MAX(depth) AS max_depth,
                   pg_catalog.pg_get_viewdef(oid, true) AS viewdef
            FROM deps GROUP BY oid, name, schema
            ORDER BY MAX(depth) ASC
        LOOP
            v_captured := v_captured || jsonb_build_object(
                'schema', v_dep.schema, 'name', v_dep.name, 'def', v_dep.viewdef);
        END LOOP;
    END IF;
    EXECUTE format('DROP VIEW IF EXISTS %I.%I CASCADE', v_target_schema, v_target_name);
    EXECUTE vsql;
    IF v_captured IS NOT NULL AND array_length(v_captured, 1) > 0 THEN
        FOR v_n IN 1..array_length(v_captured, 1) LOOP
            BEGIN
                EXECUTE format('CREATE VIEW %I.%I WITH (security_invoker = true) AS %s',
                    v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
            EXCEPTION WHEN others THEN
                RAISE WARNING 'Could not restore dependent view %.%: %',
                    v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
            END;
        END LOOP;
    END IF;
END;
$do$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMembers" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

-- ===================== Stored Procedures & Triggers: Space =====================

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpace'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpace"(
    p_id uuid DEFAULT NULL,
    p_spacetypeid uuid DEFAULT NULL,
    p_parentid_clear boolean DEFAULT false,
    p_parentid uuid DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL,
    p_ownerid uuid DEFAULT NULL,
    p_inheritsmembership boolean DEFAULT NULL,
    p_agentretrieval text DEFAULT NULL,
    p_startedat_clear boolean DEFAULT false,
    p_startedat timestamp with time zone DEFAULT NULL,
    p_closedat_clear boolean DEFAULT false,
    p_closedat timestamp with time zone DEFAULT NULL,
    p_allowparentassignees boolean DEFAULT NULL,
    p_plannedcloseat_clear boolean DEFAULT false,
    p_plannedcloseat timestamp with time zone DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass text DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color text DEFAULT NULL,
    p_backgroundimageurl_clear boolean DEFAULT false,
    p_backgroundimageurl text DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration text DEFAULT NULL,
    p_statusid_clear boolean DEFAULT false,
    p_statusid uuid DEFAULT NULL,
    p_imageurl_clear boolean DEFAULT false,
    p_imageurl text DEFAULT NULL,
    p_prioritylevel text DEFAULT NULL,
    p_objectivesummary_clear boolean DEFAULT false,
    p_objectivesummary text DEFAULT NULL,
    p_kpitargetsummary_clear boolean DEFAULT false,
    p_kpitargetsummary text DEFAULT NULL,
    p_calendarsyncprovider text DEFAULT NULL,
    p_calendarsyncbindingid_clear boolean DEFAULT false,
    p_calendarsyncbindingid text DEFAULT NULL,
    p_assistantindexingpolicy text DEFAULT NULL,
    p_contactprivacylevel text DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaces" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."Space"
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
            CASE WHEN p_parentid_clear = true THEN NULL ELSE p_parentid END,
            p_name,
            CASE WHEN p_description_clear = true THEN NULL ELSE p_description END,
            p_ownerid,
            COALESCE(p_inheritsmembership, false),
            COALESCE(p_agentretrieval, 'Included'::character varying),
            CASE WHEN p_startedat_clear = true THEN NULL ELSE p_startedat END,
            CASE WHEN p_closedat_clear = true THEN NULL ELSE p_closedat END,
            COALESCE(p_allowparentassignees, true),
            CASE WHEN p_plannedcloseat_clear = true THEN NULL ELSE p_plannedcloseat END,
            CASE WHEN p_iconclass_clear = true THEN NULL ELSE p_iconclass END,
            CASE WHEN p_color_clear = true THEN NULL ELSE p_color END,
            CASE WHEN p_backgroundimageurl_clear = true THEN NULL ELSE p_backgroundimageurl END,
            CASE WHEN p_configuration_clear = true THEN NULL ELSE p_configuration END,
            CASE WHEN p_statusid_clear = true THEN NULL ELSE p_statusid END,
            CASE WHEN p_imageurl_clear = true THEN NULL ELSE p_imageurl END,
            COALESCE(p_prioritylevel, 'Normal'::character varying),
            CASE WHEN p_objectivesummary_clear = true THEN NULL ELSE p_objectivesummary END,
            CASE WHEN p_kpitargetsummary_clear = true THEN NULL ELSE p_kpitargetsummary END,
            COALESCE(p_calendarsyncprovider, 'None'::character varying),
            CASE WHEN p_calendarsyncbindingid_clear = true THEN NULL ELSE p_calendarsyncbindingid END,
            COALESCE(p_assistantindexingpolicy, 'in'::character varying),
            COALESCE(p_contactprivacylevel, 'Standard'::character varying)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaces"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpace'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpace"(
    p_id uuid,
    p_spacetypeid uuid DEFAULT NULL,
    p_parentid_clear boolean DEFAULT false,
    p_parentid uuid DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL,
    p_ownerid uuid DEFAULT NULL,
    p_inheritsmembership boolean DEFAULT NULL,
    p_agentretrieval text DEFAULT NULL,
    p_startedat_clear boolean DEFAULT false,
    p_startedat timestamp with time zone DEFAULT NULL,
    p_closedat_clear boolean DEFAULT false,
    p_closedat timestamp with time zone DEFAULT NULL,
    p_allowparentassignees boolean DEFAULT NULL,
    p_plannedcloseat_clear boolean DEFAULT false,
    p_plannedcloseat timestamp with time zone DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass text DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color text DEFAULT NULL,
    p_backgroundimageurl_clear boolean DEFAULT false,
    p_backgroundimageurl text DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration text DEFAULT NULL,
    p_statusid_clear boolean DEFAULT false,
    p_statusid uuid DEFAULT NULL,
    p_imageurl_clear boolean DEFAULT false,
    p_imageurl text DEFAULT NULL,
    p_prioritylevel text DEFAULT NULL,
    p_objectivesummary_clear boolean DEFAULT false,
    p_objectivesummary text DEFAULT NULL,
    p_kpitargetsummary_clear boolean DEFAULT false,
    p_kpitargetsummary text DEFAULT NULL,
    p_calendarsyncprovider text DEFAULT NULL,
    p_calendarsyncbindingid_clear boolean DEFAULT false,
    p_calendarsyncbindingid text DEFAULT NULL,
    p_assistantindexingpolicy text DEFAULT NULL,
    p_contactprivacylevel text DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaces" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."Space"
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
        "ContactPrivacyLevel" = COALESCE(p_contactprivacylevel, "ContactPrivacyLevel")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaces"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS "trg_update_space" ON __mj_bizappscollaboration."Space";
CREATE TRIGGER "trg_update_space"
    BEFORE UPDATE ON __mj_bizappscollaboration."Space"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space"();

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpace'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpace"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."Space"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

-- ===================== Stored Procedures & Triggers: SpaceType =====================

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceType"(
    p_id uuid DEFAULT NULL,
    p_code text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL,
    p_vocabulary text DEFAULT NULL,
    p_discoverability text DEFAULT NULL,
    p_joinmode text DEFAULT NULL,
    p_messagingpanel boolean DEFAULT NULL,
    p_librarypanel boolean DEFAULT NULL,
    p_workpanel boolean DEFAULT NULL,
    p_defaultagentretrieval text DEFAULT NULL,
    p_defaultband text DEFAULT NULL,
    p_inviteapproval text DEFAULT NULL,
    p_membercap_clear boolean DEFAULT false,
    p_membercap integer DEFAULT NULL,
    p_displayrank integer DEFAULT NULL,
    p_isactive boolean DEFAULT NULL,
    p_defaultallowparentassignees boolean DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass text DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color text DEFAULT NULL,
    p_serverdriverclass_clear boolean DEFAULT false,
    p_serverdriverclass text DEFAULT NULL,
    p_uidriverclass_clear boolean DEFAULT false,
    p_uidriverclass text DEFAULT NULL,
    p_spaceextensionentity_clear boolean DEFAULT false,
    p_spaceextensionentity text DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration text DEFAULT NULL,
    p_targetapplicationid_clear boolean DEFAULT false,
    p_targetapplicationid uuid DEFAULT NULL,
    p_defaultassistantindexingpolicy text DEFAULT NULL,
    p_defaultcontactprivacylevel text DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceTypes" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceType"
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
            CASE WHEN p_description_clear = true THEN NULL ELSE p_description END,
            p_vocabulary,
            COALESCE(p_discoverability, 'Hidden'::character varying),
            COALESCE(p_joinmode, 'InviteOnly'::character varying),
            COALESCE(p_messagingpanel, true),
            COALESCE(p_librarypanel, false),
            COALESCE(p_workpanel, false),
            COALESCE(p_defaultagentretrieval, 'Included'::character varying),
            COALESCE(p_defaultband, 'Team'::character varying),
            COALESCE(p_inviteapproval, 'Approve'::character varying),
            CASE WHEN p_membercap_clear = true THEN NULL ELSE p_membercap END,
            COALESCE(p_displayrank, 0),
            COALESCE(p_isactive, true),
            COALESCE(p_defaultallowparentassignees, true),
            CASE WHEN p_iconclass_clear = true THEN NULL ELSE p_iconclass END,
            CASE WHEN p_color_clear = true THEN NULL ELSE p_color END,
            CASE WHEN p_serverdriverclass_clear = true THEN NULL ELSE p_serverdriverclass END,
            CASE WHEN p_uidriverclass_clear = true THEN NULL ELSE p_uidriverclass END,
            CASE WHEN p_spaceextensionentity_clear = true THEN NULL ELSE p_spaceextensionentity END,
            CASE WHEN p_configuration_clear = true THEN NULL ELSE p_configuration END,
            CASE WHEN p_targetapplicationid_clear = true THEN NULL ELSE p_targetapplicationid END,
            COALESCE(p_defaultassistantindexingpolicy, 'in'::character varying),
            COALESCE(p_defaultcontactprivacylevel, 'Standard'::character varying)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceTypes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceType"(
    p_id uuid,
    p_code text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL,
    p_vocabulary text DEFAULT NULL,
    p_discoverability text DEFAULT NULL,
    p_joinmode text DEFAULT NULL,
    p_messagingpanel boolean DEFAULT NULL,
    p_librarypanel boolean DEFAULT NULL,
    p_workpanel boolean DEFAULT NULL,
    p_defaultagentretrieval text DEFAULT NULL,
    p_defaultband text DEFAULT NULL,
    p_inviteapproval text DEFAULT NULL,
    p_membercap_clear boolean DEFAULT false,
    p_membercap integer DEFAULT NULL,
    p_displayrank integer DEFAULT NULL,
    p_isactive boolean DEFAULT NULL,
    p_defaultallowparentassignees boolean DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass text DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color text DEFAULT NULL,
    p_serverdriverclass_clear boolean DEFAULT false,
    p_serverdriverclass text DEFAULT NULL,
    p_uidriverclass_clear boolean DEFAULT false,
    p_uidriverclass text DEFAULT NULL,
    p_spaceextensionentity_clear boolean DEFAULT false,
    p_spaceextensionentity text DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration text DEFAULT NULL,
    p_targetapplicationid_clear boolean DEFAULT false,
    p_targetapplicationid uuid DEFAULT NULL,
    p_defaultassistantindexingpolicy text DEFAULT NULL,
    p_defaultcontactprivacylevel text DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceTypes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceType"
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
        "DefaultContactPrivacyLevel" = COALESCE(p_defaultcontactprivacylevel, "DefaultContactPrivacyLevel")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceTypes"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_type"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS "trg_update_space_type" ON __mj_bizappscollaboration."SpaceType";
CREATE TRIGGER "trg_update_space_type"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceType"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_type"();

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceType"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceType"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

-- ===================== Stored Procedures & Triggers: SpaceMember =====================

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceMember"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_userid uuid DEFAULT NULL,
    p_spaceroletypeid uuid DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_syncsource_clear boolean DEFAULT false,
    p_syncsource text DEFAULT NULL,
    p_personid_clear boolean DEFAULT false,
    p_personid uuid DEFAULT NULL,
    p_contactprivacymode text DEFAULT NULL,
    p_hidecontactemailfromparticipants boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceMembers" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceMember"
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
            COALESCE(p_status, 'Invited'::character varying),
            CASE WHEN p_syncsource_clear = true THEN NULL ELSE p_syncsource END,
            CASE WHEN p_personid_clear = true THEN NULL ELSE p_personid END,
            COALESCE(p_contactprivacymode, 'Inherit'::character varying),
            COALESCE(p_hidecontactemailfromparticipants, false)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceMembers"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMember" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_userid uuid DEFAULT NULL,
    p_spaceroletypeid uuid DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_syncsource_clear boolean DEFAULT false,
    p_syncsource text DEFAULT NULL,
    p_personid_clear boolean DEFAULT false,
    p_personid uuid DEFAULT NULL,
    p_contactprivacymode text DEFAULT NULL,
    p_hidecontactemailfromparticipants boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceMembers" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceMember"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "SpaceRoleTypeID" = COALESCE(p_spaceroletypeid, "SpaceRoleTypeID"),
        "Band" = COALESCE(p_band, "Band"),
        "Status" = COALESCE(p_status, "Status"),
        "SyncSource" = CASE WHEN p_syncsource_clear = true THEN NULL ELSE COALESCE(p_syncsource, "SyncSource") END,
        "PersonID" = CASE WHEN p_personid_clear = true THEN NULL ELSE COALESCE(p_personid, "PersonID") END,
        "ContactPrivacyMode" = COALESCE(p_contactprivacymode, "ContactPrivacyMode"),
        "HideContactEmailFromParticipants" = COALESCE(p_hidecontactemailfromparticipants, "HideContactEmailFromParticipants")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceMembers"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_member"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS "trg_update_space_member" ON __mj_bizappscollaboration."SpaceMember";
CREATE TRIGGER "trg_update_space_member"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceMember"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_member"();

DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig::text || ' CASCADE';
    END LOOP;
END
$do$;
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceMember"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceMember"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMember" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

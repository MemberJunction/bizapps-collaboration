-- @mj-pg-provenance: split-bake v1 source=B202610012101__v0.1.x__Baseline.sql source-sha256=7b60232fd86d2e7c7a5c015620b1d304ef4dc7c53fc59f18bb13a940457370a4 mode=needs-hand-rebaked
-- ============================================================================
-- MemberJunction PostgreSQL Migration
-- Converted from SQL Server using TypeScript conversion pipeline
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Schema
--
-- The schema name is emitted UNQUOTED, so PostgreSQL folds it to lowercase. That is deliberate and
-- self-consistent: everything downstream in a converted migration refers to it unquoted too, so
-- both definition and lookup land on the same folded name.
--
-- DOWNSTREAM NOTE for the build engineer: a PostgreSQL database that was populated by an EARLIER
-- converter — one that emitted a quoted, case-preserved name — already holds that mixed-case
-- schema: for a target named MySchema_Name, the quoted "MySchema_Name". Re-converting against
-- that database creates a SECOND, empty schema myschema_name rather than reusing the existing
-- one, because IF NOT EXISTS compares the folded name and finds no match. The repo's own committed
-- migrations-pg files are unaffected (the only quoted CREATE SCHEMAs there are the four pg_dump
-- baselines, which this path does not produce), so this is an open-app / downstream concern, not
-- one for this repo's Flyway history.
CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;
SET search_path TO __mj_bizappscollaboration, public;

-- Ensure backslashes in string literals are treated literally (not as escape sequences)
SET standard_conforming_strings = on;

-- NOTE: Earlier converter versions made INTEGER to BOOLEAN cast implicit by
-- modifying the system catalog so SS-style INSERT INTO bool_col VALUES (1)
-- would work. That modification required pg_catalog write privileges, which
-- managed PG (RDS, Aurora, Cloud SQL, Azure) does not grant. As of v5.30 all
-- bulk INSERTs are emitted with native TRUE/FALSE values directly, so the
-- cast modification is no longer needed. Removed to support managed-PG
-- installs out of the box.


-- ===================== DDL: Tables, PKs, Indexes =====================

CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;

-- Tables

CREATE TABLE __mj_bizappscollaboration."ItemUse" (
 "ID" UUID NOT NULL,
 "ItemID" UUID NOT NULL,
 "UserID" UUID NOT NULL,
 "UsedAt" TIMESTAMPTZ NOT NULL,
 "Kind" VARCHAR(20) NOT NULL,
 "SpaceID" UUID NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_ItemUse" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."ShareNotice" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "ItemID" UUID NOT NULL,
 "RecipientUserID" UUID NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_ShareNotice" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."Space" (
 "ID" UUID NOT NULL,
 "SpaceTypeID" UUID NOT NULL,
 "ParentID" UUID NULL,
 "Name" VARCHAR(200) NOT NULL,
 "Description" TEXT NULL,
 "OwnerID" UUID NOT NULL,
 "InheritsMembership" BOOLEAN NOT NULL,
 "AgentRetrieval" VARCHAR(30) NOT NULL,
 "StartedAt" TIMESTAMPTZ NULL,
 "ClosedAt" TIMESTAMPTZ NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 "AllowParentAssignees" BOOLEAN NOT NULL,
 "PlannedCloseAt" TIMESTAMPTZ NULL,
 "IconClass" VARCHAR(100) NULL,
 "Color" VARCHAR(50) NULL,
 "BackgroundImageURL" VARCHAR(1000) NULL,
 "Configuration" TEXT NULL,
 "StatusID" UUID NULL,
 CONSTRAINT "PK_Space" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceAnchor" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "SpaceTypeID" UUID NOT NULL,
 "EntityID" UUID NOT NULL,
 "RecordID" VARCHAR(450) NOT NULL,
 "Role" VARCHAR(100) NOT NULL,
 "IsPrimary" BOOLEAN NOT NULL,
 "Sequence" INTEGER NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_SpaceAnchor" PRIMARY KEY ("ID"),
 CONSTRAINT "UQ_SpaceAnchor_Space_Entity_Record_Role" UNIQUE ("SpaceID", "EntityID", "RecordID", "Role")
);

CREATE TABLE __mj_bizappscollaboration."SpaceChat" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "ConversationID" UUID NOT NULL,
 "Name" VARCHAR(255) NOT NULL,
 "Subject" VARCHAR(500) NULL,
 "Kind" VARCHAR(50) NOT NULL,
 "Status" VARCHAR(50) NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 "ArchivedOnSpaceClose" BOOLEAN NOT NULL,
 CONSTRAINT "PK_SpaceChat" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceGrant" (
 "ID" UUID NOT NULL,
 "SpaceTypeID" UUID NULL,
 "SpaceID" UUID NULL,
 "Kind" VARCHAR(30) NOT NULL,
 "TargetEntityID" UUID NOT NULL,
 "TargetRecordID" VARCHAR(450) NOT NULL,
 "Label" VARCHAR(200) NULL,
 "Band" VARCHAR(10) NOT NULL,
 "IsDefault" BOOLEAN NOT NULL,
 "Bindings" TEXT NULL,
 "Settings" TEXT NULL,
 "Mode" VARCHAR(10) NOT NULL,
 "Sequence" INTEGER NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_SpaceGrant" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceItem" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "EntityID" UUID NOT NULL,
 "RecordID" VARCHAR(450) NOT NULL,
 "Band" VARCHAR(20) NOT NULL,
 "PromotedAt" TIMESTAMPTZ NULL,
 "PromotedByUserID" UUID NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 "Folder" VARCHAR(200) NULL,
 "ArtifactVersionID" UUID NULL,
 CONSTRAINT "PK_SpaceItem" PRIMARY KEY ("ID"),
 CONSTRAINT "UQ_SpaceItem_Entity_Record" UNIQUE ("EntityID", "RecordID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceMember" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "UserID" UUID NOT NULL,
 "SpaceRoleTypeID" UUID NOT NULL,
 "Band" VARCHAR(20) NOT NULL,
 "Status" VARCHAR(20) NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 "SyncSource" VARCHAR(100) NULL,
 "PersonID" UUID NULL,
 CONSTRAINT "PK_SpaceMember" PRIMARY KEY ("ID"),
 CONSTRAINT "UQ_SpaceMember_Space_User" UNIQUE ("SpaceID", "UserID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceMemberPin" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "UserID" UUID NOT NULL,
 "Kind" VARCHAR(20) NOT NULL,
 "TargetEntityID" UUID NULL,
 "TargetRecordID" VARCHAR(450) NULL,
 "GrantID" UUID NULL,
 "Sequence" INTEGER NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_SpaceMemberPin" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceNote" (
 "ID" UUID NOT NULL,
 "SpaceID" UUID NOT NULL,
 "Title" VARCHAR(200) NOT NULL,
 "Body" TEXT NULL,
 "Band" VARCHAR(10) NOT NULL,
 "Visibility" VARCHAR(10) NOT NULL,
 "AuthorUserID" UUID NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_SpaceNote" PRIMARY KEY ("ID")
);

CREATE TABLE __mj_bizappscollaboration."SpaceRoleType" (
 "ID" UUID NOT NULL,
 "Code" VARCHAR(40) NOT NULL,
 "Name" VARCHAR(200) NOT NULL,
 "Description" TEXT NULL,
 "Level" INTEGER NOT NULL,
 "MaxGrantableLevel" INTEGER NOT NULL,
 "CanInvite" BOOLEAN NOT NULL,
 "CanPromoteBand" BOOLEAN NOT NULL,
 "CanSeeTeamBand" BOOLEAN NOT NULL,
 "IsOwnerRole" BOOLEAN NOT NULL,
 "DisplayRank" INTEGER NOT NULL,
 "IsActive" BOOLEAN NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 "CanContribute" BOOLEAN NOT NULL,
 CONSTRAINT "PK_SpaceRoleType" PRIMARY KEY ("ID"),
 CONSTRAINT "UQ_SpaceRoleType_Code" UNIQUE ("Code")
);

CREATE TABLE __mj_bizappscollaboration."SpaceType" (
 "ID" UUID NOT NULL,
 "Code" VARCHAR(40) NOT NULL,
 "Name" VARCHAR(200) NOT NULL,
 "Description" TEXT NULL,
 "Vocabulary" VARCHAR(50) NOT NULL,
 "Discoverability" VARCHAR(20) NOT NULL,
 "JoinMode" VARCHAR(20) NOT NULL,
 "MessagingPanel" BOOLEAN NOT NULL,
 "LibraryPanel" BOOLEAN NOT NULL,
 "WorkPanel" BOOLEAN NOT NULL,
 "DefaultAgentRetrieval" VARCHAR(30) NOT NULL,
 "DefaultBand" VARCHAR(20) NOT NULL,
 "InviteApproval" VARCHAR(20) NOT NULL,
 "MemberCap" INTEGER NULL,
 "DisplayRank" INTEGER NOT NULL,
 "IsActive" BOOLEAN NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 "DefaultAllowParentAssignees" BOOLEAN NOT NULL,
 "IconClass" VARCHAR(100) NULL,
 "Color" VARCHAR(50) NULL,
 "ServerDriverClass" VARCHAR(255) NULL,
 "UIDriverClass" VARCHAR(255) NULL,
 "SpaceExtensionEntity" VARCHAR(255) NULL,
 "Configuration" TEXT NULL,
 CONSTRAINT "PK_SpaceType" PRIMARY KEY ("ID"),
 CONSTRAINT "UQ_SpaceType_Code" UNIQUE ("Code")
);

CREATE TABLE __mj_bizappscollaboration."SpaceTypeStatus" (
 "ID" UUID NOT NULL,
 "SpaceTypeID" UUID NOT NULL,
 "Code" VARCHAR(40) NOT NULL,
 "Name" VARCHAR(100) NOT NULL,
 "Sequence" INTEGER NOT NULL,
 "IsDefault" BOOLEAN NOT NULL,
 "ReadOnly" BOOLEAN NOT NULL,
 "Visible" BOOLEAN NOT NULL,
 "AgentRetrieval" BOOLEAN NOT NULL,
 "CanChangeAfter" BOOLEAN NOT NULL,
 "NotifyMembersOnEnter" BOOLEAN NOT NULL,
 "IsTerminal" BOOLEAN NOT NULL,
 "__mj_CreatedAt" TIMESTAMPTZ NOT NULL,
 "__mj_UpdatedAt" TIMESTAMPTZ NOT NULL,
 CONSTRAINT "PK_SpaceTypeStatus" PRIMARY KEY ("ID"),
 CONSTRAINT "UQ_SpaceTypeStatus_Type_Code" UNIQUE ("SpaceTypeID", "Code"),
 CONSTRAINT "UQ_SpaceTypeStatus_Type_Sequence" UNIQUE ("SpaceTypeID", "Sequence")
);

-- Indexes
CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ItemUse_ItemID" ON __mj_bizappscollaboration."ItemUse" ("ItemID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ItemUse_SpaceID" ON __mj_bizappscollaboration."ItemUse" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ItemUse_UserID" ON __mj_bizappscollaboration."ItemUse" ("UserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ShareNotice_ItemID" ON __mj_bizappscollaboration."ShareNotice" ("ItemID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID" ON __mj_bizappscollaboration."ShareNotice" ("RecipientUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID" ON __mj_bizappscollaboration."ShareNotice" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_OwnerID" ON __mj_bizappscollaboration."Space" ("OwnerID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_ParentID" ON __mj_bizappscollaboration."Space" ("ParentID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_SpaceTypeID" ON __mj_bizappscollaboration."Space" ("SpaceTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_StatusID" ON __mj_bizappscollaboration."Space" ("StatusID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID" ON __mj_bizappscollaboration."SpaceAnchor" ("EntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID" ON __mj_bizappscollaboration."SpaceAnchor" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID" ON __mj_bizappscollaboration."SpaceAnchor" ("SpaceTypeID");

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceAnchor_Primary" ON __mj_bizappscollaboration."SpaceAnchor" ("SpaceID") WHERE ("IsPrimary"=TRUE);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceAnchor_PrimaryPerType" ON __mj_bizappscollaboration."SpaceAnchor" ("SpaceTypeID", "EntityID", "RecordID") WHERE ("IsPrimary"=TRUE);

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID" ON __mj_bizappscollaboration."SpaceChat" ("ConversationID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID" ON __mj_bizappscollaboration."SpaceChat" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID" ON __mj_bizappscollaboration."SpaceGrant" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID" ON __mj_bizappscollaboration."SpaceGrant" ("SpaceTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID" ON __mj_bizappscollaboration."SpaceGrant" ("TargetEntityID");

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceGrant_App" ON __mj_bizappscollaboration."SpaceGrant" ("Kind", "TargetEntityID", "TargetRecordID") WHERE ("SpaceTypeID" IS NULL AND "SpaceID" IS NULL);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceGrant_DefaultAgent_App" ON __mj_bizappscollaboration."SpaceGrant" ("Kind") WHERE ("IsDefault"=TRUE AND "SpaceTypeID" IS NULL AND "SpaceID" IS NULL);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceGrant_DefaultAgent_Space" ON __mj_bizappscollaboration."SpaceGrant" ("SpaceID") WHERE ("IsDefault"=TRUE AND "SpaceID" IS NOT NULL);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceGrant_DefaultAgent_Type" ON __mj_bizappscollaboration."SpaceGrant" ("SpaceTypeID") WHERE ("IsDefault"=TRUE AND "SpaceTypeID" IS NOT NULL);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceGrant_Space" ON __mj_bizappscollaboration."SpaceGrant" ("SpaceID", "Kind", "TargetEntityID", "TargetRecordID") WHERE ("SpaceID" IS NOT NULL);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceGrant_Type" ON __mj_bizappscollaboration."SpaceGrant" ("SpaceTypeID", "Kind", "TargetEntityID", "TargetRecordID") WHERE ("SpaceTypeID" IS NOT NULL);

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID" ON __mj_bizappscollaboration."SpaceItem" ("ArtifactVersionID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_EntityID" ON __mj_bizappscollaboration."SpaceItem" ("EntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID" ON __mj_bizappscollaboration."SpaceItem" ("PromotedByUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID" ON __mj_bizappscollaboration."SpaceItem" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_PersonID" ON __mj_bizappscollaboration."SpaceMember" ("PersonID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID" ON __mj_bizappscollaboration."SpaceMember" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID" ON __mj_bizappscollaboration."SpaceMember" ("SpaceRoleTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_UserID" ON __mj_bizappscollaboration."SpaceMember" ("UserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID" ON __mj_bizappscollaboration."SpaceMemberPin" ("GrantID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID" ON __mj_bizappscollaboration."SpaceMemberPin" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID" ON __mj_bizappscollaboration."SpaceMemberPin" ("TargetEntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID" ON __mj_bizappscollaboration."SpaceMemberPin" ("UserID");

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceMemberPin_Grant" ON __mj_bizappscollaboration."SpaceMemberPin" ("SpaceID", "UserID", "GrantID") WHERE ("Kind"=N'Grant');

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceMemberPin_Record" ON __mj_bizappscollaboration."SpaceMemberPin" ("SpaceID", "UserID", "TargetEntityID", "TargetRecordID") WHERE ("Kind"=N'Record');

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID" ON __mj_bizappscollaboration."SpaceNote" ("AuthorUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID" ON __mj_bizappscollaboration."SpaceNote" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID" ON __mj_bizappscollaboration."SpaceTypeStatus" ("SpaceTypeID");

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpaceTypeStatus_Default" ON __mj_bizappscollaboration."SpaceTypeStatus" ("SpaceTypeID") WHERE ("IsDefault"=TRUE);


-- ===================== Helper Functions (fn*) =====================

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationSpaceStatuses"()
RETURNS TABLE (
    "SpaceID" UUID,
    "StatusID" UUID,
    "ReadOnly" BOOLEAN,
    "Visible" BOOLEAN,
    "AgentRetrieval" BOOLEAN,
    "IsTerminal" BOOLEAN
)
LANGUAGE sql
STABLE
AS $$
    SELECT s."ID" AS "SpaceID",
           COALESCE(named."ID", derived."ID") AS "StatusID",
           COALESCE(named."ReadOnly", derived."ReadOnly", (s."ClosedAt" IS NOT NULL)) AS "ReadOnly",
           COALESCE(named."Visible", derived."Visible", TRUE) AS "Visible",
           COALESCE(named."AgentRetrieval", derived."AgentRetrieval", TRUE) AS "AgentRetrieval",
           COALESCE(named."IsTerminal", derived."IsTerminal", (s."ClosedAt" IS NOT NULL)) AS "IsTerminal"
    FROM __mj_bizappscollaboration."Space" AS s
    LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
    LEFT JOIN LATERAL (
        SELECT d."ID", d."ReadOnly", d."Visible", d."AgentRetrieval", d."IsTerminal"
        FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
        WHERE d."SpaceTypeID" = s."SpaceTypeID"
          AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
        ORDER BY d."Sequence"
        LIMIT 1
    ) AS derived ON TRUE;
$$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnSpaceParentID_GetRootID"(
    p_RecordID UUID,
    p_ParentID UUID
)
RETURNS TABLE ("RootID" UUID)
LANGUAGE sql
STABLE
AS $$
    WITH RECURSIVE "CTE_RootParent" AS (
        SELECT
            "ID",
            "ParentID",
            "ID" AS "RootParentID",
            0 AS "Depth"
        FROM __mj_bizappscollaboration."Space"
        WHERE "ID" = COALESCE(p_ParentID, p_RecordID)

        UNION ALL

        SELECT
            c."ID",
            c."ParentID",
            c."ID" AS "RootParentID",
            p."Depth" + 1 AS "Depth"
        FROM __mj_bizappscollaboration."Space" AS c
        INNER JOIN "CTE_RootParent" AS p ON c."ID" = p."ParentID"
        WHERE p."Depth" < 100
    )
    SELECT "RootParentID" AS "RootID"
    FROM "CTE_RootParent"
    WHERE "ParentID" IS NULL
    ORDER BY "RootParentID"
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationAccess"(p_user_id UUID)
RETURNS TABLE (
    "SpaceID" UUID,
    "CanSeeTeam" BOOLEAN,
    "CanInvite" BOOLEAN,
    "CanContribute" BOOLEAN
)
LANGUAGE sql
STABLE
AS $$
    WITH RECURSIVE "Direct" AS (
        SELECT m."SpaceID",
               r."CanSeeTeamBand" AS "CanSeeTeam",
               r."CanInvite" AS "CanInvite",
               r."CanContribute" AS "CanContribute",
               0 AS "Steps",
               m."SpaceID"::TEXT AS "Path",
               st."ReadOnly"
        FROM __mj_bizappscollaboration."SpaceMember" AS m
        INNER JOIN __mj_bizappscollaboration."Space" AS s ON s."ID" = m."SpaceID"
        INNER JOIN __mj_bizappscollaboration."fnCollaborationSpaceStatuses"() AS st ON st."SpaceID" = s."ID"
        INNER JOIN __mj_bizappscollaboration."SpaceRoleType" AS r ON r."ID" = m."SpaceRoleTypeID"
        WHERE m."UserID" = p_user_id
          AND m."Status" = 'Active'
          AND st."Visible" = TRUE
    ),
    "Reachable" AS (
        SELECT "SpaceID",
               "CanSeeTeam",
               CASE WHEN "ReadOnly" THEN FALSE ELSE "CanInvite" END AS "CanInvite",
               CASE WHEN "ReadOnly" THEN FALSE ELSE "CanContribute" END AS "CanContribute",
               "Steps",
               "Path"
        FROM "Direct"

        UNION ALL

        SELECT child."ID",
               parent."CanSeeTeam",
               CASE WHEN cst."ReadOnly" THEN FALSE ELSE parent."CanInvite" END,
               CASE WHEN cst."ReadOnly" THEN FALSE ELSE parent."CanContribute" END,
               parent."Steps" + 1,
               parent."Path" || '/' || child."ID"::TEXT
        FROM __mj_bizappscollaboration."Space" AS child
        INNER JOIN __mj_bizappscollaboration."fnCollaborationSpaceStatuses"() AS cst ON cst."SpaceID" = child."ID"
        INNER JOIN "Reachable" AS parent ON child."ParentID" = parent."SpaceID"
        WHERE child."InheritsMembership" = TRUE
          AND parent."Steps" < 32
          AND POSITION(child."ID"::TEXT IN parent."Path") = 0
          AND cst."Visible" = TRUE
    ),
    "Ranked" AS (
        SELECT "SpaceID", "CanSeeTeam", "CanInvite", "CanContribute",
               ROW_NUMBER() OVER (PARTITION BY "SpaceID" ORDER BY "Steps") AS rn
        FROM "Reachable"
    )
    SELECT "SpaceID", "CanSeeTeam", "CanInvite", "CanContribute"
    FROM "Ranked"
    WHERE rn = 1;
$$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationAncestorMembers"(p_UserID UUID)
RETURNS TABLE (
    "MemberID" UUID,
    "UserID" UUID,
    "SpaceID" UUID
)
LANGUAGE sql
STABLE
AS $$
    WITH RECURSIVE "AncestorWalk" AS (
        SELECT p."ID" AS "AncestorSpaceID",
               1 AS "Steps",
               s."ID"::TEXT || '/' || p."ID"::TEXT AS "Path"
        FROM __mj_bizappscollaboration."Space" AS s
        INNER JOIN __mj_bizappscollaboration."fnCollaborationAccess"(p_UserID) AS a ON a."SpaceID" = s."ID"
        INNER JOIN __mj_bizappscollaboration."fnCollaborationSpaceStatuses"() AS sst ON sst."SpaceID" = s."ID"
        INNER JOIN __mj_bizappscollaboration."Space" AS p ON p."ID" = s."ParentID"
        INNER JOIN __mj_bizappscollaboration."fnCollaborationSpaceStatuses"() AS pst ON pst."SpaceID" = p."ID"
        WHERE s."AllowParentAssignees" = TRUE
          AND s."InheritsMembership" = TRUE
          AND sst."ReadOnly" = FALSE
          AND pst."Visible" = TRUE

        UNION ALL

        SELECT gp."ID",
               w."Steps" + 1,
               w."Path" || '/' || gp."ID"::TEXT
        FROM "AncestorWalk" AS w
        INNER JOIN __mj_bizappscollaboration."Space" AS cur ON cur."ID" = w."AncestorSpaceID"
        INNER JOIN __mj_bizappscollaboration."Space" AS gp ON gp."ID" = cur."ParentID"
        INNER JOIN __mj_bizappscollaboration."fnCollaborationSpaceStatuses"() AS gpst ON gpst."SpaceID" = gp."ID"
        WHERE cur."InheritsMembership" = TRUE
          AND w."Steps" < 32
          AND POSITION(gp."ID"::TEXT IN w."Path") = 0
          AND gpst."Visible" = TRUE
    )
    SELECT DISTINCT m."ID" AS "MemberID", m."UserID", m."SpaceID"
    FROM __mj_bizappscollaboration."SpaceMember" AS m
    INNER JOIN "AncestorWalk" AS w ON w."AncestorSpaceID" = m."SpaceID"
    WHERE m."Status" = 'Active';
$$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationCommonAccess"(p_UserIDs TEXT)
RETURNS TABLE (
    "SpaceID" UUID,
    "CanSeeTeam" BOOLEAN
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_user_count INTEGER;
BEGIN
    IF p_UserIDs IS NULL OR BTRIM(p_UserIDs) = '' THEN
        RETURN;
    END IF;

    -- Fail closed if ANY token in p_UserIDs is not a valid 36-char UUID
    IF EXISTS (
        SELECT 1
        FROM unnest(string_to_array(p_UserIDs, ',')) AS tok
        WHERE BTRIM(tok) = ''
           OR LENGTH(BTRIM(tok)) <> 36
           OR BTRIM(tok) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ) THEN
        RETURN;
    END IF;

    SELECT COUNT(DISTINCT BTRIM(tok)::UUID) INTO v_user_count
    FROM unnest(string_to_array(p_UserIDs, ',')) AS tok;

    IF v_user_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    WITH "UserAccess" AS (
        SELECT u."UserID", a."SpaceID", a."CanSeeTeam"
        FROM (
            SELECT DISTINCT BTRIM(tok)::UUID AS "UserID"
            FROM unnest(string_to_array(p_UserIDs, ',')) AS tok
        ) AS u
        CROSS JOIN LATERAL __mj_bizappscollaboration."fnCollaborationAccess"(u."UserID") AS a
    )
    SELECT ua."SpaceID",
           BOOL_AND(ua."CanSeeTeam") AS "CanSeeTeam"
    FROM "UserAccess" AS ua
    GROUP BY ua."SpaceID"
    HAVING COUNT(DISTINCT ua."UserID") = v_user_count;
END;
$$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationSpaceAndAncestors"(p_UserID UUID)
RETURNS TABLE ("SpaceID" UUID)
LANGUAGE sql
STABLE
AS $$
    WITH RECURSIVE "Chain" AS (
        SELECT a."SpaceID" AS "SpaceID", 0 AS "Steps"
        FROM __mj_bizappscollaboration."fnCollaborationAccess"(p_UserID) AS a

        UNION ALL

        SELECT s."ParentID", c."Steps" + 1
        FROM "Chain" AS c
        INNER JOIN __mj_bizappscollaboration."Space" AS s ON s."ID" = c."SpaceID"
        WHERE s."ParentID" IS NOT NULL
          AND c."Steps" < 32
    )
    SELECT DISTINCT "SpaceID" FROM "Chain";
$$;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationTasks"(p_UserID UUID)
RETURNS TABLE (
    "TaskID" UUID,
    "SpaceID" UUID,
    "CanWrite" BOOLEAN,
    "IsRoot" BOOLEAN
)
LANGUAGE sql
STABLE
AS $$
    WITH RECURSIVE "Roots" AS (
        SELECT
            CASE
                WHEN (CASE WHEN i."RecordID" LIKE 'ID|%' THEN SUBSTRING(i."RecordID" FROM 4 FOR 36) ELSE i."RecordID" END)
                     ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                THEN (CASE WHEN i."RecordID" LIKE 'ID|%' THEN SUBSTRING(i."RecordID" FROM 4 FOR 36) ELSE i."RecordID" END)::UUID
                ELSE NULL
            END AS "TaskID",
            i."SpaceID",
            (a."CanContribute" AND (i."Band" = 'Shared' OR a."CanSeeTeam")) AS "CanWrite"
        FROM __mj_bizappscollaboration."SpaceItem" AS i
        INNER JOIN __mj_bizappscollaboration."fnCollaborationAccess"(p_UserID) AS a ON a."SpaceID" = i."SpaceID"
        WHERE i."EntityID" = 'b348ffa2-b1a7-4ac2-b6fd-f4e0c0697466'::UUID
          AND (i."Band" = 'Shared' OR a."CanSeeTeam")
    ),
    "Walk" AS (
        SELECT "TaskID", "SpaceID", "CanWrite", TRUE AS "IsRoot", 0 AS "Steps",
               "TaskID"::TEXT AS "Path"
        FROM "Roots"
        WHERE "TaskID" IS NOT NULL

        UNION ALL

        SELECT child."ID", parent."SpaceID", parent."CanWrite", FALSE, parent."Steps" + 1,
               parent."Path" || '/' || child."ID"::TEXT
        FROM __mj_bizappstasks."Task" AS child
        INNER JOIN "Walk" AS parent ON child."ParentID" = parent."TaskID"
        WHERE parent."Steps" < 32
          AND POSITION(child."ID"::TEXT IN parent."Path") = 0
    ),
    "Ranked" AS (
        SELECT "TaskID", "SpaceID", "CanWrite", "IsRoot",
               ROW_NUMBER() OVER (PARTITION BY "TaskID" ORDER BY "IsRoot" DESC, "Steps") AS rn
        FROM "Walk"
    )
    SELECT "TaskID", "SpaceID", "CanWrite", "IsRoot"
    FROM "Ranked"
    WHERE rn = 1;
$$;

-- ===================== Views =====================

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwItemUses';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwItemUses"
AS SELECT
    i.*,
    "MJUser_UserID"."Name" AS "User",
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space"
FROM
    __mj_bizappscollaboration."ItemUse" AS i
INNER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    i."UserID" = "MJUser_UserID"."ID"
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    i."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwShareNotices';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwShareNotices"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_RecipientUserID"."Name" AS "RecipientUser"
FROM
    __mj_bizappscollaboration."ShareNotice" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."User" AS "MJUser_RecipientUserID"
  ON
    s."RecipientUserID" = "MJUser_RecipientUserID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceAnchors';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceAnchors"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "MJEntity_EntityID"."Name" AS "Entity"
FROM
    __mj_bizappscollaboration."SpaceAnchor" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    __mj_bizappscollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
INNER JOIN
    ${mjSchema}."Entity" AS "MJEntity_EntityID"
  ON
    s."EntityID" = "MJEntity_EntityID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceChats';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceChats"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJConversation_ConversationID"."Name" AS "Conversation"
FROM
    __mj_bizappscollaboration."SpaceChat" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."Conversation" AS "MJConversation_ConversationID"
  ON
    s."ConversationID" = "MJConversation_ConversationID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceGrants';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceGrants"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJEntity_TargetEntityID"."Name" AS "TargetEntity"
FROM
    __mj_bizappscollaboration."SpaceGrant" AS s
LEFT OUTER JOIN
    __mj_bizappscollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
LEFT OUTER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."Entity" AS "MJEntity_TargetEntityID"
  ON
    s."TargetEntityID" = "MJEntity_TargetEntityID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceItems';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceItems"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJEntity_EntityID"."Name" AS "Entity",
    "MJUser_PromotedByUserID"."Name" AS "PromotedByUser",
    "MJArtifactVersion_ArtifactVersionID"."Name" AS "ArtifactVersion"
FROM
    __mj_bizappscollaboration."SpaceItem" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."Entity" AS "MJEntity_EntityID"
  ON
    s."EntityID" = "MJEntity_EntityID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_PromotedByUserID"
  ON
    s."PromotedByUserID" = "MJUser_PromotedByUserID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."ArtifactVersion" AS "MJArtifactVersion_ArtifactVersionID"
  ON
    s."ArtifactVersionID" = "MJArtifactVersion_ArtifactVersionID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceMemberPins';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceMemberPins"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_UserID"."Name" AS "User",
    "MJEntity_TargetEntityID"."Name" AS "TargetEntity"
FROM
    __mj_bizappscollaboration."SpaceMemberPin" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    s."UserID" = "MJUser_UserID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."Entity" AS "MJEntity_TargetEntityID"
  ON
    s."TargetEntityID" = "MJEntity_TargetEntityID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceMembers';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceMembers"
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
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceNotes';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceNotes"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_AuthorUserID"."Name" AS "AuthorUser"
FROM
    __mj_bizappscollaboration."SpaceNote" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
INNER JOIN
    ${mjSchema}."User" AS "MJUser_AuthorUserID"
  ON
    s."AuthorUserID" = "MJUser_AuthorUserID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceRoleTypes';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceRoleTypes"
AS SELECT
    s.*
FROM
    __mj_bizappscollaboration."SpaceRoleType" AS s$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaces';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaces"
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
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceTypes';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceTypes"
AS SELECT
    s.*
FROM
    __mj_bizappscollaboration."SpaceType" AS s$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceTypeStatus';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpaceTypeStatus"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType"
FROM
    __mj_bizappscollaboration."SpaceTypeStatus" AS s
INNER JOIN
    __mj_bizappscollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"$vsql$;
  v_target_oid OID;
  v_dep RECORD;
  v_captured JSONB[] := ARRAY[]::JSONB[];
  v_n INTEGER;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- Column list changed; need CASCADE. Preserve dependent views first.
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
        EXECUTE format('CREATE VIEW %I.%I AS %s',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', v_captured[v_n]->>'def');
      EXCEPTION WHEN others THEN
        RAISE WARNING 'Could not restore dependent view %.%: %',
          v_captured[v_n]->>'schema', v_captured[v_n]->>'name', SQLERRM;
      END;
    END LOOP;
  END IF;
END;
$do$;


-- ===================== Stored Procedures (sp*) =====================

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Item Uses (ItemUse)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateItemUse"(
    p_id uuid DEFAULT NULL,
    p_itemid uuid DEFAULT NULL,
    p_userid uuid DEFAULT NULL,
    p_usedat timestamp with time zone DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwItemUses" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."ItemUse"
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
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwItemUses"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateItemUse" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateItemUse" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateItemUse"(
    p_id uuid,
    p_itemid uuid DEFAULT NULL,
    p_userid uuid DEFAULT NULL,
    p_usedat timestamp with time zone DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwItemUses" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."ItemUse"
    SET
        "ItemID" = COALESCE(p_itemid, "ItemID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "UsedAt" = COALESCE(p_usedat, "UsedAt"),
        "Kind" = COALESCE(p_kind, "Kind"),
        "SpaceID" = COALESCE(p_spaceid, "SpaceID")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwItemUses"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateItemUse" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateItemUse" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteItemUse"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."ItemUse"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteItemUse" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteItemUse" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Share Notices (ShareNotice)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateShareNotice"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_itemid uuid DEFAULT NULL,
    p_recipientuserid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwShareNotices" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."ShareNotice"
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
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwShareNotices"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateShareNotice" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateShareNotice" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateShareNotice"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_itemid uuid DEFAULT NULL,
    p_recipientuserid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwShareNotices" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."ShareNotice"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "ItemID" = COALESCE(p_itemid, "ItemID"),
        "RecipientUserID" = COALESCE(p_recipientuserid, "RecipientUserID")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwShareNotices"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateShareNotice" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateShareNotice" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteShareNotice"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."ShareNotice"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteShareNotice" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteShareNotice" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Spaces (Space)
-- ============================================================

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
    p_statusid uuid DEFAULT NULL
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
            "StatusID"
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
            CASE WHEN p_statusid_clear = true THEN NULL ELSE p_statusid END
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaces"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpace" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpace" TO "cdp_Integration";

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
    p_statusid uuid DEFAULT NULL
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
        "StatusID" = CASE WHEN p_statusid_clear = true THEN NULL ELSE COALESCE(p_statusid, "StatusID") END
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
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpace" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpace" TO "cdp_Integration";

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
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpace" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpace" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Anchors (SpaceAnchor)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceAnchor"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_spacetypeid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_role text DEFAULT NULL,
    p_isprimary boolean DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceAnchors" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceAnchor"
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
            COALESCE(p_isprimary, false),
            COALESCE(p_sequence, 0)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceAnchors"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceAnchor" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceAnchor" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceAnchor"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_spacetypeid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_role text DEFAULT NULL,
    p_isprimary boolean DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceAnchors" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceAnchor"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "SpaceTypeID" = COALESCE(p_spacetypeid, "SpaceTypeID"),
        "EntityID" = COALESCE(p_entityid, "EntityID"),
        "RecordID" = COALESCE(p_recordid, "RecordID"),
        "Role" = COALESCE(p_role, "Role"),
        "IsPrimary" = COALESCE(p_isprimary, "IsPrimary"),
        "Sequence" = COALESCE(p_sequence, "Sequence")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceAnchors"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceAnchor" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceAnchor" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceAnchor"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceAnchor"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceAnchor" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceAnchor" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Chats (SpaceChat)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceChat"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_conversationid uuid DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject text DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_archivedonspaceclose boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceChats" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceChat"
        (
            "ID",
            "SpaceID",
            "ConversationID",
            "Name",
            "Subject",
            "Kind",
            "Status",
            "ArchivedOnSpaceClose"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
            p_conversationid,
            p_name,
            CASE WHEN p_subject_clear = true THEN NULL ELSE p_subject END,
            COALESCE(p_kind, 'General'::character varying),
            COALESCE(p_status, 'Active'::character varying),
            COALESCE(p_archivedonspaceclose, false)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceChats"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceChat" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceChat"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_conversationid uuid DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject text DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_archivedonspaceclose boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceChats" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceChat"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "ConversationID" = COALESCE(p_conversationid, "ConversationID"),
        "Name" = COALESCE(p_name, "Name"),
        "Subject" = CASE WHEN p_subject_clear = true THEN NULL ELSE COALESCE(p_subject, "Subject") END,
        "Kind" = COALESCE(p_kind, "Kind"),
        "Status" = COALESCE(p_status, "Status"),
        "ArchivedOnSpaceClose" = COALESCE(p_archivedonspaceclose, "ArchivedOnSpaceClose")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceChats"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceChat" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceChat"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceChat"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceChat" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Grants (SpaceGrant)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceGrant"(
    p_id uuid DEFAULT NULL,
    p_spacetypeid_clear boolean DEFAULT false,
    p_spacetypeid uuid DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid uuid DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid text DEFAULT NULL,
    p_label_clear boolean DEFAULT false,
    p_label text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_isdefault boolean DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings text DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings text DEFAULT NULL,
    p_mode text DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceGrants" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceGrant"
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
            CASE WHEN p_spacetypeid_clear = true THEN NULL ELSE p_spacetypeid END,
            CASE WHEN p_spaceid_clear = true THEN NULL ELSE p_spaceid END,
            p_kind,
            p_targetentityid,
            p_targetrecordid,
            CASE WHEN p_label_clear = true THEN NULL ELSE p_label END,
            COALESCE(p_band, 'Shared'::character varying),
            COALESCE(p_isdefault, false),
            CASE WHEN p_bindings_clear = true THEN NULL ELSE p_bindings END,
            CASE WHEN p_settings_clear = true THEN NULL ELSE p_settings END,
            COALESCE(p_mode, 'Extend'::character varying),
            COALESCE(p_sequence, 0)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceGrants"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceGrant" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceGrant" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceGrant"(
    p_id uuid,
    p_spacetypeid_clear boolean DEFAULT false,
    p_spacetypeid uuid DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid uuid DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid text DEFAULT NULL,
    p_label_clear boolean DEFAULT false,
    p_label text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_isdefault boolean DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings text DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings text DEFAULT NULL,
    p_mode text DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceGrants" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceGrant"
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
        "Sequence" = COALESCE(p_sequence, "Sequence")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceGrants"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceGrant" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceGrant" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceGrant"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceGrant"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceGrant" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceGrant" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Items (SpaceItem)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceItem"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat timestamp with time zone DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid uuid DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder text DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceItems" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceItem"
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
            CASE WHEN p_promotedat_clear = true THEN NULL ELSE p_promotedat END,
            CASE WHEN p_promotedbyuserid_clear = true THEN NULL ELSE p_promotedbyuserid END,
            CASE WHEN p_folder_clear = true THEN NULL ELSE p_folder END,
            CASE WHEN p_artifactversionid_clear = true THEN NULL ELSE p_artifactversionid END
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceItems"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceItem" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceItem" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceItem"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat timestamp with time zone DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid uuid DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder text DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceItems" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceItem"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "EntityID" = COALESCE(p_entityid, "EntityID"),
        "RecordID" = COALESCE(p_recordid, "RecordID"),
        "Band" = COALESCE(p_band, "Band"),
        "PromotedAt" = CASE WHEN p_promotedat_clear = true THEN NULL ELSE COALESCE(p_promotedat, "PromotedAt") END,
        "PromotedByUserID" = CASE WHEN p_promotedbyuserid_clear = true THEN NULL ELSE COALESCE(p_promotedbyuserid, "PromotedByUserID") END,
        "Folder" = CASE WHEN p_folder_clear = true THEN NULL ELSE COALESCE(p_folder, "Folder") END,
        "ArtifactVersionID" = CASE WHEN p_artifactversionid_clear = true THEN NULL ELSE COALESCE(p_artifactversionid, "ArtifactVersionID") END
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceItems"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceItem" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceItem" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceItem"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceItem"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceItem" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceItem" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Members (SpaceMember)
-- ============================================================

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
    p_personid uuid DEFAULT NULL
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
            "PersonID"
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
            CASE WHEN p_personid_clear = true THEN NULL ELSE p_personid END
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceMembers"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMember" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMember" TO "cdp_Integration";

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
    p_personid uuid DEFAULT NULL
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
        "PersonID" = CASE WHEN p_personid_clear = true THEN NULL ELSE COALESCE(p_personid, "PersonID") END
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
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember" TO "cdp_Integration";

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
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMember" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMember" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Member Pins (SpaceMemberPin)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceMemberPin"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_userid uuid DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid text DEFAULT NULL,
    p_grantid_clear boolean DEFAULT false,
    p_grantid uuid DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceMemberPins" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceMemberPin"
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
            CASE WHEN p_targetentityid_clear = true THEN NULL ELSE p_targetentityid END,
            CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE p_targetrecordid END,
            CASE WHEN p_grantid_clear = true THEN NULL ELSE p_grantid END,
            COALESCE(p_sequence, 0)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceMemberPins"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMemberPin" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMemberPin" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceMemberPin"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_userid uuid DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid text DEFAULT NULL,
    p_grantid_clear boolean DEFAULT false,
    p_grantid uuid DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceMemberPins" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceMemberPin"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "Kind" = COALESCE(p_kind, "Kind"),
        "TargetEntityID" = CASE WHEN p_targetentityid_clear = true THEN NULL ELSE COALESCE(p_targetentityid, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_targetrecordid_clear = true THEN NULL ELSE COALESCE(p_targetrecordid, "TargetRecordID") END,
        "GrantID" = CASE WHEN p_grantid_clear = true THEN NULL ELSE COALESCE(p_grantid, "GrantID") END,
        "Sequence" = COALESCE(p_sequence, "Sequence")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceMemberPins"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMemberPin" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMemberPin" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceMemberPin"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceMemberPin"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMemberPin" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMemberPin" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Notes (SpaceNote)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceNote"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_title text DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_visibility text DEFAULT NULL,
    p_authoruserid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceNotes" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceNote"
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
            CASE WHEN p_body_clear = true THEN NULL ELSE p_body END,
            COALESCE(p_band, 'Team'::character varying),
            COALESCE(p_visibility, 'Space'::character varying),
            p_authoruserid
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceNotes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceNote" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceNote" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceNote"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_title text DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_visibility text DEFAULT NULL,
    p_authoruserid uuid DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceNotes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceNote"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "Title" = COALESCE(p_title, "Title"),
        "Body" = CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, "Body") END,
        "Band" = COALESCE(p_band, "Band"),
        "Visibility" = COALESCE(p_visibility, "Visibility"),
        "AuthorUserID" = COALESCE(p_authoruserid, "AuthorUserID")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceNotes"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceNote" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceNote" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceNote"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceNote"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceNote" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceNote" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Role Types (SpaceRoleType)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceRoleType"(
    p_id uuid DEFAULT NULL,
    p_code text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL,
    p_level integer DEFAULT NULL,
    p_maxgrantablelevel integer DEFAULT NULL,
    p_caninvite boolean DEFAULT NULL,
    p_canpromoteband boolean DEFAULT NULL,
    p_canseeteamband boolean DEFAULT NULL,
    p_isownerrole boolean DEFAULT NULL,
    p_displayrank integer DEFAULT NULL,
    p_isactive boolean DEFAULT NULL,
    p_cancontribute boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceRoleTypes" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceRoleType"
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
            CASE WHEN p_description_clear = true THEN NULL ELSE p_description END,
            p_level,
            p_maxgrantablelevel,
            COALESCE(p_caninvite, false),
            COALESCE(p_canpromoteband, false),
            COALESCE(p_canseeteamband, false),
            COALESCE(p_isownerrole, false),
            COALESCE(p_displayrank, 0),
            COALESCE(p_isactive, true),
            COALESCE(p_cancontribute, false)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceRoleTypes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceRoleType" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceRoleType" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceRoleType"(
    p_id uuid,
    p_code text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL,
    p_level integer DEFAULT NULL,
    p_maxgrantablelevel integer DEFAULT NULL,
    p_caninvite boolean DEFAULT NULL,
    p_canpromoteband boolean DEFAULT NULL,
    p_canseeteamband boolean DEFAULT NULL,
    p_isownerrole boolean DEFAULT NULL,
    p_displayrank integer DEFAULT NULL,
    p_isactive boolean DEFAULT NULL,
    p_cancontribute boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceRoleTypes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceRoleType"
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
        "CanContribute" = COALESCE(p_cancontribute, "CanContribute")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceRoleTypes"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceRoleType" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceRoleType" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceRoleType"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceRoleType"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceRoleType" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceRoleType" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Types (SpaceType)
-- ============================================================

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
    p_configuration text DEFAULT NULL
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
            "Configuration"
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
            CASE WHEN p_configuration_clear = true THEN NULL ELSE p_configuration END
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceTypes"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceType" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceType" TO "cdp_Integration";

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
    p_configuration text DEFAULT NULL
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
        "Configuration" = CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, "Configuration") END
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
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceType" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceType" TO "cdp_Integration";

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
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceType" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceType" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL CRUD Functions for MJ_BizApps_Collaboration: Space Type Status (SpaceTypeStatus)
-- ============================================================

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spCreateSpaceTypeStatus"(
    p_id uuid DEFAULT NULL,
    p_spacetypeid uuid DEFAULT NULL,
    p_code text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_sequence integer DEFAULT NULL,
    p_isdefault boolean DEFAULT NULL,
    p_readonly boolean DEFAULT NULL,
    p_visible boolean DEFAULT NULL,
    p_agentretrieval boolean DEFAULT NULL,
    p_canchangeafter boolean DEFAULT NULL,
    p_notifymembersonenter boolean DEFAULT NULL,
    p_isterminal boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceTypeStatus" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappscollaboration."SpaceTypeStatus"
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
            COALESCE(p_isdefault, false),
            COALESCE(p_readonly, false),
            COALESCE(p_visible, true),
            COALESCE(p_agentretrieval, true),
            COALESCE(p_canchangeafter, true),
            COALESCE(p_notifymembersonenter, false),
            COALESCE(p_isterminal, false)
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceTypeStatus"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceTypeStatus" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceTypeStatus" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spUpdateSpaceTypeStatus"(
    p_id uuid,
    p_spacetypeid uuid DEFAULT NULL,
    p_code text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_sequence integer DEFAULT NULL,
    p_isdefault boolean DEFAULT NULL,
    p_readonly boolean DEFAULT NULL,
    p_visible boolean DEFAULT NULL,
    p_agentretrieval boolean DEFAULT NULL,
    p_canchangeafter boolean DEFAULT NULL,
    p_notifymembersonenter boolean DEFAULT NULL,
    p_isterminal boolean DEFAULT NULL
) RETURNS SETOF __mj_bizappscollaboration."vwSpaceTypeStatus" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappscollaboration."SpaceTypeStatus"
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
        "IsTerminal" = COALESCE(p_isterminal, "IsTerminal")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappscollaboration."vwSpaceTypeStatus"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceTypeStatus" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceTypeStatus" TO "cdp_Integration";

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
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."spDeleteSpaceTypeStatus"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN
    DELETE FROM __mj_bizappscollaboration."SpaceTypeStatus"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceTypeStatus" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceTypeStatus" TO "cdp_Integration";

-- ===================== Triggers =====================

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_item_use"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_item_use" ON __mj_bizappscollaboration."ItemUse";
CREATE TRIGGER "trg_update_item_use"
    BEFORE UPDATE ON __mj_bizappscollaboration."ItemUse"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_item_use"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_share_notice"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_share_notice" ON __mj_bizappscollaboration."ShareNotice";
CREATE TRIGGER "trg_update_share_notice"
    BEFORE UPDATE ON __mj_bizappscollaboration."ShareNotice"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_share_notice"();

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

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_anchor"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_anchor" ON __mj_bizappscollaboration."SpaceAnchor";
CREATE TRIGGER "trg_update_space_anchor"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceAnchor"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_anchor"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_chat"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_chat" ON __mj_bizappscollaboration."SpaceChat";
CREATE TRIGGER "trg_update_space_chat"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceChat"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_chat"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_grant"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_grant" ON __mj_bizappscollaboration."SpaceGrant";
CREATE TRIGGER "trg_update_space_grant"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceGrant"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_grant"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_item"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_item" ON __mj_bizappscollaboration."SpaceItem";
CREATE TRIGGER "trg_update_space_item"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceItem"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_item"();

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

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_member_pin"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_member_pin" ON __mj_bizappscollaboration."SpaceMemberPin";
CREATE TRIGGER "trg_update_space_member_pin"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceMemberPin"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_member_pin"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_note"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_note" ON __mj_bizappscollaboration."SpaceNote";
CREATE TRIGGER "trg_update_space_note"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceNote"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_note"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_role_type"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_role_type" ON __mj_bizappscollaboration."SpaceRoleType";
CREATE TRIGGER "trg_update_space_role_type"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceRoleType"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_role_type"();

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

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_type_status"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_type_status" ON __mj_bizappscollaboration."SpaceTypeStatus";
CREATE TRIGGER "trg_update_space_type_status"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpaceTypeStatus"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_type_status"();

-- ===================== Data (INSERT/UPDATE/DELETE) =====================

ALTER TABLE __mj_bizappscollaboration."ItemUse"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."ItemUse"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."ItemUse"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."ShareNotice"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."ShareNotice"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."ShareNotice"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."Space"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."Space"
  ALTER COLUMN "InheritsMembership" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."Space"
  ALTER COLUMN "AgentRetrieval" SET DEFAULT 'Included';

ALTER TABLE __mj_bizappscollaboration."Space"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."Space"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."Space"
  ALTER COLUMN "AllowParentAssignees" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
  ALTER COLUMN "IsPrimary" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
  ALTER COLUMN "Sequence" SET DEFAULT 0;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
  ALTER COLUMN "Kind" SET DEFAULT 'General';

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
  ALTER COLUMN "Status" SET DEFAULT 'Active';

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
  ALTER COLUMN "ArchivedOnSpaceClose" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "Band" SET DEFAULT 'Shared';

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "IsDefault" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "Mode" SET DEFAULT 'Extend';

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "Sequence" SET DEFAULT 0;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
  ALTER COLUMN "Status" SET DEFAULT 'Invited';

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
  ALTER COLUMN "Sequence" SET DEFAULT 0;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
  ALTER COLUMN "Band" SET DEFAULT 'Team';

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
  ALTER COLUMN "Visibility" SET DEFAULT 'Space';

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "CanInvite" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "CanPromoteBand" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "CanSeeTeamBand" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "IsOwnerRole" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "DisplayRank" SET DEFAULT 0;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "IsActive" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
  ALTER COLUMN "CanContribute" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "Discoverability" SET DEFAULT 'Hidden';

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "JoinMode" SET DEFAULT 'InviteOnly';

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "MessagingPanel" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "LibraryPanel" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "WorkPanel" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "DefaultAgentRetrieval" SET DEFAULT 'Included';

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "DefaultBand" SET DEFAULT 'Team';

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "InviteApproval" SET DEFAULT 'Approve';

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "DisplayRank" SET DEFAULT 0;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "IsActive" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceType"
  ALTER COLUMN "DefaultAllowParentAssignees" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "ID" SET DEFAULT gen_random_uuid();

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "IsDefault" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "ReadOnly" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "Visible" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "AgentRetrieval" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "CanChangeAfter" SET DEFAULT TRUE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "NotifyMembersOnEnter" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "IsTerminal" SET DEFAULT FALSE;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

INSERT INTO ${mjSchema}."Application" ("ID", "Name", "Description", "Icon", "DefaultForNewUser", "SchemaAutoAddNewEntities", "Color", "DefaultNavItems", "ClassName", "DefaultSequence", "Status", "NavigationStyle", "TopNavLocation", "HideNavBarIconWhenActive", "Path", "AutoUpdatePath", "AgentSettings", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '__mj_bizappscollaboration', 'Generated for schema', NULL, FALSE, '__mj_bizappscollaboration', NULL, NULL, NULL, 100, 'Active', 'App Switcher', NULL, FALSE, 'mjbizappscollaboration', TRUE, NULL, NOW(), NOW());
-- [__mj].[ApplicationRole]: 3 row(s)

INSERT INTO ${mjSchema}."ApplicationRole" ("ID", "ApplicationID", "RoleID", "CanAccess", "CanAdmin", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('CB5F4E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationRole" ("ID", "ApplicationID", "RoleID", "CanAccess", "CanAdmin", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D25F4E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationRole" ("ID", "ApplicationID", "RoleID", "CanAccess", "CanAdmin", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C45F4E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, FALSE, NOW(), NOW());
-- [__mj].[Entity]: 13 row(s)

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', NULL, 'MJ_BizApps_Collaboration: Item Uses', NULL, 'A record that a member opened, uploaded, or promoted an item.', TRUE, 'ItemUse', 'vwItemUses', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Item Uses', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('AEC10B96-8D9E-485A-9AAF-968E3105B506', NULL, 'MJ_BizApps_Collaboration: Share Notices', NULL, 'A notice that an item in this space was shared with a member.', TRUE, 'ShareNotice', 'vwShareNotices', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Share Notices', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', NULL, 'MJ_BizApps_Collaboration: Space Anchors', NULL, 'A record a space is about (D26: a space may have several). The primary anchor is the one EnsureSpaceForRecord finds a space by; one per space, and one space per (type, record) as primary.', TRUE, 'SpaceAnchor', 'vwSpaceAnchors', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Anchors', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('75E3ED25-C46B-45C1-96F7-91578D88DBE2', NULL, 'MJ_BizApps_Collaboration: Space Chats', NULL, NULL, TRUE, 'SpaceChat', 'vwSpaceChats', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Chats', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A7873DEB-9B74-4E27-A95F-D84CA74F7B75', NULL, 'MJ_BizApps_Collaboration: Space Grants', NULL, 'Something the app, a space type or a space offers in its spaces (D27''s seven kinds): an agent, an action, a query, a view, a dashboard, a component or a knowledge source, with the band that may use it, bindings from the space to the target''s parameters, and an agent''s narrowed settings. Replaces SpaceAgent, SpaceAgentSkill and SpaceKnowledgeSource.', TRUE, 'SpaceGrant', 'vwSpaceGrants', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Grants', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('41165FEC-A52B-469A-A880-3B108C39A65E', NULL, 'MJ_BizApps_Collaboration: Space Items', NULL, 'An item in exactly one space: EntityID + RecordID, plus Team or Shared. Unique on (EntityID, RecordID) so an item cannot have two parents.', TRUE, 'SpaceItem', 'vwSpaceItems', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Items', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1DDE95B7-60B7-4A08-A886-57550B425C58', NULL, 'MJ_BizApps_Collaboration: Space Member Pins', NULL, 'Something a member keeps at the top of a space (B22): a record of the space (an item, a note, a task) or one of the space''s grants (a view, a dashboard, a component). The member''s own; Home lists pins from the spaces they still reach.', TRUE, 'SpaceMemberPin', 'vwSpaceMemberPins', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Member Pins', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('BFEB0850-AB22-4DCC-B13C-B82DC998E23C', NULL, 'MJ_BizApps_Collaboration: Space Members', NULL, 'One roster row per user per space. Staff and outsiders are both MJ users. Status Active is the row the membership filter accepts.', TRUE, 'SpaceMember', 'vwSpaceMembers', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Members', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('CB59DEA7-2155-4A33-B836-ADF2B268D2E9', NULL, 'MJ_BizApps_Collaboration: Space Notes', NULL, 'A light note in a space (B21): the space''s own row on a band, not a library item, so the move-and-promote rules do not apply and it needs no ItemUse. Private notes are the author''s alone.', TRUE, 'SpaceNote', 'vwSpaceNotes', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Notes', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', NULL, 'MJ_BizApps_Collaboration: Space Role Types', NULL, 'What a space member is allowed to do. The engine reads Level and the BIT flags. It never compares Code or Name.', TRUE, 'SpaceRoleType', 'vwSpaceRoleTypes', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Role Types', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('106DF2B5-DF08-48EE-A0E1-26C329DC0343', NULL, 'MJ_BizApps_Collaboration: Space Type Status', NULL, 'A status a space type offers its spaces: Active, Paused, Closed and Archived ship for every type; a type may add its own. A space is in exactly one of its type''s statuses (Space.StatusID) and may only choose among them. The attributes say what a space in the status allows; the type''s driver may still refuse a change.', TRUE, 'SpaceTypeStatus', 'vwSpaceTypeStatus', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Type Status', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('01596359-EC4B-449C-BA16-316DE4B92A4E', NULL, 'MJ_BizApps_Collaboration: Space Types', NULL, 'Kind of space: vocabulary, which panels are on, retention and agent defaults, and how outsiders join. Behavior lives in these columns, not in code branched on the name.', TRUE, 'SpaceType', 'vwSpaceTypes', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Space Types', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());

INSERT INTO ${mjSchema}."Entity" ("ID", "ParentID", "Name", "NameSuffix", "Description", "AutoUpdateDescription", "BaseTable", "BaseView", "BaseViewGenerated", "SchemaName", "VirtualEntity", "TrackRecordChanges", "AuditRecordAccess", "AuditViewRuns", "IncludeInAPI", "AllowAllRowsAPI", "AllowUpdateAPI", "AllowCreateAPI", "AllowDeleteAPI", "CustomResolverAPI", "AllowUserSearchAPI", "FullTextSearchEnabled", "FullTextCatalog", "FullTextCatalogGenerated", "FullTextIndex", "FullTextIndexGenerated", "FullTextSearchFunction", "FullTextSearchFunctionGenerated", "UserViewMaxRows", "spCreate", "spUpdate", "spDelete", "spCreateGenerated", "spUpdateGenerated", "spDeleteGenerated", "CascadeDeletes", "DeleteType", "AllowRecordMerge", "spMatch", "RelationshipDefaultDisplayType", "UserFormGenerated", "EntityObjectSubclassName", "EntityObjectSubclassImport", "PreferredCommunicationField", "Icon", "ScopeDefault", "RowsToPackWithSchema", "RowsToPackSampleMethod", "RowsToPackSampleCount", "RowsToPackSampleOrder", "AutoRowCountFrequency", "RowCount", "RowCountRunAt", "Status", "DisplayName", "AllowMultipleSubtypes", "AutoUpdateFullTextSearch", "AutoUpdateAllowUserSearchAPI", "TrustServerCacheCompletely", "SupportsGeoCoding", "AutoUpdateSupportsGeoCoding", "AllowCaching", "DetectExternalChanges", "ExternalDataSourceID", "ExternalObjectName", "GeneratedBaseViewName", "AllowDirectSQLInsert", "AllowDirectSQLUpdate", "AllowDirectSQLDelete", "Configuration", "SubtypeSelector", "EnableFieldLevelSecurity", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', NULL, 'MJ_BizApps_Collaboration: Spaces', NULL, 'The container. Permission boundary and agent retrieval boundary, as a tree: one root per relationship, sub-spaces for the work inside it.', TRUE, 'Space', 'vwSpaces', TRUE, '__mj_bizappscollaboration', FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, NULL, TRUE, NULL, TRUE, NULL, TRUE, 1000, NULL, NULL, NULL, TRUE, TRUE, TRUE, FALSE, 'Hard', FALSE, NULL, 'Search', TRUE, NULL, NULL, NULL, NULL, NULL, 'None', 'random', 0, NULL, NULL, NULL, NULL, 'Active', 'Spaces', FALSE, TRUE, TRUE, TRUE, FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NOW(), NOW());
-- [__mj].[ApplicationEntity]: 13 row(s)

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7A604E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 7, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('66604E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 6, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('49614E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 10, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8B604E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 8, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('59614E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 11, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2D604E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '41165FEC-A52B-469A-A880-3B108C39A65E', 4, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('79614E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '1DDE95B7-60B7-4A08-A886-57550B425C58', 13, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('49604E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 5, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('69614E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 12, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F55F4E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 2, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('39614E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 9, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D95F4E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '01596359-EC4B-449C-BA16-316DE4B92A4E', 1, TRUE, NOW(), NOW());

INSERT INTO ${mjSchema}."ApplicationEntity" ("ID", "ApplicationID", "EntityID", "Sequence", "DefaultForNewUser", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('11604E3E-F36B-1410-89A8-007AA2BDA0B9', '94F5906B-38AB-4A9F-BFCA-3D395BBBC198', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 3, TRUE, NOW(), NOW());
-- [__mj].[EntityField]: 192 row(s)

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('933F62A7-C2E6-430A-B91B-348E77A991D9', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B536E74F-D6BA-481F-B8DE-D2AB2619669B', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 2, 'ItemID', 'Item ID', 'The space item that was used.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '41165FEC-A52B-469A-A880-3B108C39A65E', 'ID', TRUE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E6794A01-1526-40A6-A1AE-BE4940B6A495', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 3, 'UserID', 'User ID', 'The member who opened, uploaded, or promoted the item.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'User', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('146CDEDA-C97C-4BC9-B17C-B1A1417B5EB5', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 4, 'UsedAt', 'Used At', 'When the use happened.', TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 100, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F1850061-8742-4CC6-A6C9-FCCF557D9EB1', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 5, 'Kind', 'Kind', 'open, upload, or promote.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, NULL, FALSE, 'List', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('83607058-BC03-4A4F-8283-064F88A6824E', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 6, 'SpaceID', 'Space ID', 'The space the use happened in. Required so the read filter can keep the row inside spaces the caller reaches.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3B917508-C5FA-4C2D-ABA7-D1E72CFE24FE', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 7, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5852F3A9-E974-4FC0-BD5D-9AA00BF79C8B', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 8, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6504CCA6-5691-4C33-9951-A3082B093048', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 9, 'User', 'User', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('514B7BD8-305F-49B6-87F7-A271FEEA7063', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 10, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7C65C7AB-BD2A-4EF1-B7DD-27DB69C522ED', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C51D518D-D106-4403-857A-9C2F9C59E53F', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 2, 'SpaceID', 'Space ID', 'The space the notice belongs to. The read filter keeps a caller inside spaces they reach.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8D1219C0-03AB-4282-B12D-7F1C9264CC5A', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 3, 'ItemID', 'Item ID', 'The space item that was shared.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '41165FEC-A52B-469A-A880-3B108C39A65E', 'ID', TRUE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C51F17DC-EE2A-44A2-B454-B1E8513F6FB7', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 4, 'RecipientUserID', 'Recipient User ID', 'The member the notice is for.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'RecipientUser', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('9C96F52B-F438-4D1E-90FB-8566722FB847', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 5, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, TRUE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('ABB1DAC4-0D22-4EA2-94A3-279EB30484B7', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 6, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('42FFACCC-9742-4E2E-A648-A37EDDDF366E', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 7, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('926697FF-4689-437D-91A0-9CB965092FBE', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 8, 'RecipientUser', 'Recipient User', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6FC4047C-6D66-4FAC-8D60-D5791524572A', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('817B73B0-FFAC-455D-8893-7E10F469014B', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 2, 'SpaceID', 'Space ID', 'The space.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0DDF6F20-20ED-4C75-B444-73206EB07BAE', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 3, 'SpaceTypeID', 'Space Type ID', 'The space''s type, denormalized so the primary-per-type index can hold; the server keeps it equal to the space''s and rewrites it when the type changes.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '01596359-EC4B-449C-BA16-316DE4B92A4E', 'ID', TRUE, 'SpaceType', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('BFF04097-AE6C-4C41-8D7E-D48642B145D5', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 4, 'EntityID', 'Entity ID', 'The entity of the anchored record.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'Entity', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5C49D87B-ED1D-4FAB-8850-142E50D844F7', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 5, 'RecordID', 'Record ID', 'The record''s key, in the canonical shape SpaceItem.RecordID uses.', TRUE, FALSE, TRUE, NULL, 'TEXT', 900, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E7B101BF-C210-493D-9816-4ED9AD7156D0', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 6, 'Role', 'Role', 'What the record is to the space, in the type''s vocabulary: chapter, sponsor, event. Data reach (D28) names an anchor by this role.', TRUE, FALSE, TRUE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C401F73A-35BC-4683-8E2C-63236208E6CE', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 7, 'IsPrimary', 'Is Primary', 'The one anchor a space is found by. At most one per space.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('13E3B6EA-79EF-4557-AB91-3B80A12D2D9F', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 8, 'Sequence', 'Sequence', 'Display order among the space''s anchors.', TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('01286846-9149-4F89-BA84-D5B543B8A8CE', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 9, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('AC7512D0-7725-4CDE-B701-ECACF0CBD4A9', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 10, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('BE3092CF-636E-4328-A101-5D0485CDDAF6', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 11, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('974DC2C6-6474-4847-A454-C8EE9293B021', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 12, 'SpaceType', 'Space Type', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7F230BC1-9F25-478F-B3EB-1E8804AB6911', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 13, 'Entity', 'Entity', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5C95E84F-EABD-4A47-B67D-3FD86979EC07', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 2, 'SpaceID', 'Space ID', NULL, TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('06F163A0-715A-4648-BD10-E716BDB75B95', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 3, 'ConversationID', 'Conversation ID', NULL, TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '13248F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'Conversation', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6D622643-972E-42B6-A507-76ABD15B38B4', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 4, 'Name', 'Name', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, TRUE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('46EE73DF-2F73-4211-B1EE-240FB8032126', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 5, 'Subject', 'Subject', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 1000, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 6, 'Kind', 'Kind', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 100, 0, 0, FALSE, '(''General'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D3FF7771-EEB6-46D1-A1CF-7D5977142EE1', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 7, 'Status', 'Status', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 100, 0, 0, FALSE, '(''Active'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B397A9D5-E541-4EBA-AC9C-95E65580366F', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 8, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('49744E6E-D2D1-47D4-AD96-1A0D4EDCF97A', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 9, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E2F00C2E-9D8A-46DB-B817-27DC913A2211', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 10, 'ArchivedOnSpaceClose', 'Archived On Space Close', 'Indicates whether this space chat conversation was archived when its space was closed so it can be restored on reopen.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8419B7CE-F8AD-4F4C-9185-9BEC254528CD', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 11, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('95383DC4-B9C3-4549-8104-86289E1DA95B', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 12, 'Conversation', 'Conversation', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E32AEE83-1C7F-4021-9263-4870CC31AFEF', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F67EA75A-DDBB-4329-A306-00F95A0D3827', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 2, 'SpaceTypeID', 'Space Type ID', 'The type the grant belongs to; null with SpaceID null is the app''s own row.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '01596359-EC4B-449C-BA16-316DE4B92A4E', 'ID', TRUE, 'SpaceType', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 3, 'SpaceID', 'Space ID', 'The space the grant belongs to; never set together with SpaceTypeID.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B6D77525-17FC-45C7-8F09-832D53239799', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 4, 'Kind', 'Kind', 'Agent, Action, Query, View, Dashboard, Component or KnowledgeSource. TargetEntityID must be the kind''s entity.', TRUE, FALSE, TRUE, NULL, 'TEXT', 60, 0, 0, FALSE, NULL, FALSE, 'List', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DB82E528-4E7A-45DB-933B-CC7D5523053E', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 5, 'TargetEntityID', 'Target Entity ID', 'The target''s entity: MJ: AI Agents, MJ: Actions, MJ: Queries, MJ: User Views, MJ: Dashboards, MJ: Components or MJ: Content Sources, by Kind.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'TargetEntity', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('060A8C3E-0E88-4DF9-929D-EF02EBA052E0', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 6, 'TargetRecordID', 'Target Record ID', 'The target record''s key.', TRUE, FALSE, TRUE, NULL, 'TEXT', 900, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1A069960-DBCA-4255-96A3-B15E43916698', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 7, 'Label', 'Label', 'What the space calls the target; null uses the target''s own name.', TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'BeginsWith', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('26914BFF-EE45-4659-825C-C8FC1871D1C1', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 8, 'Band', 'Band', 'The band that may use the grant (D31). A Team grant is not offered in a chat where anyone cannot see Team.', TRUE, FALSE, FALSE, NULL, 'TEXT', 20, 0, 0, FALSE, '(''Shared'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('BD9AAAA7-2A0C-438E-BF38-4E7AE0427352', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 9, 'IsDefault', 'Is Default', 'For an Agent grant: the agent a chat at this level starts with. One per level.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0F31358B-BD5E-4305-B125-49B7FDFB1CD1', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 10, 'Bindings', 'Bindings', 'JSON (SpaceGrantBindings): the target''s parameter or property names mapped to where each value comes from: an anchor by role, a column of the space, a configuration key, the user, or a literal (D27).', TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('656F486F-6113-4EF7-8F50-C58204997A04', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 11, 'Settings', 'Settings', 'JSON (AgentGrantSettings) for an Agent grant: skills, plan mode, effort, memory writes and per-run limits, each only narrowing the agent''s own definition (D31). Null for the other kinds.', TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 12, 'Mode', 'Mode', 'Extend adds the target at this level; Remove takes a target granted above out of this level''s list (D30).', TRUE, FALSE, FALSE, NULL, 'TEXT', 20, 0, 0, FALSE, '(''Extend'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('944F76CD-93C3-4C2F-81DA-105444404BCD', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 13, 'Sequence', 'Sequence', 'Display order within the level.', TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2F8725C4-CF06-465A-8FF6-B8F05373C11E', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 14, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('532E5C01-30E3-4A72-B091-BAF379A4AD42', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 15, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DA259578-995C-4A52-B44F-A99D79B1DCA5', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 16, 'SpaceType', 'Space Type', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C4CD652E-85A8-4B76-88C2-578FC0FFB1BF', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 17, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7211F241-2D97-4056-8B09-2C459B2B7DCC', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 18, 'TargetEntity', 'Target Entity', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DA6FF4EB-D3D4-4F9D-9853-0473A63AA885', '41165FEC-A52B-469A-A880-3B108C39A65E', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', '41165FEC-A52B-469A-A880-3B108C39A65E', 2, 'SpaceID', 'Space ID', NULL, TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('40B833D2-7D75-40E6-8405-6020A3238046', '41165FEC-A52B-469A-A880-3B108C39A65E', 3, 'EntityID', 'Entity ID', 'The entity the item points at. Same polymorphic pair TaskLink uses.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'Entity', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('59A6AF00-0046-441A-80CF-4B743BA8A8D1', '41165FEC-A52B-469A-A880-3B108C39A65E', 4, 'RecordID', 'Record ID', 'Primary key of the pointed-at record, as text, matching TaskLink.RecordID.', TRUE, FALSE, TRUE, NULL, 'TEXT', 900, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', '41165FEC-A52B-469A-A880-3B108C39A65E', 5, 'Band', 'Band', 'Team (working material, not in the client-facing agent scope) or Shared (promoted, with an actor and a timestamp).', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, NULL, FALSE, 'List', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6A284D7E-37B3-4A5F-8AAF-E05E9AEF26A0', '41165FEC-A52B-469A-A880-3B108C39A65E', 6, 'PromotedAt', 'Promoted At', 'When a Shared item was promoted. Null on Team items.', TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 100, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('311EF033-BF80-43B2-8BBB-7313D717F872', '41165FEC-A52B-469A-A880-3B108C39A65E', 7, 'PromotedByUserID', 'Promoted By User ID', 'MJ user who promoted a Shared item. Required together with PromotedAt. Null on Team items.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'PromotedByUser', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('288432CC-18B5-49BB-AFCF-9B9C8535BB7F', '41165FEC-A52B-469A-A880-3B108C39A65E', 8, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6545B3FE-8DB0-41DD-A005-A9E0D3898F36', '41165FEC-A52B-469A-A880-3B108C39A65E', 9, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FFB8109C-C1F4-4DF4-97AE-6BACF7E6A095', '41165FEC-A52B-469A-A880-3B108C39A65E', 10, 'Folder', 'Folder', 'Folder label inside the space. Null means Unfiled. Collections cannot say everyone in the space, so the folder lives on the item.', TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0A0C811B-7A58-4B90-B5F9-A67D4D06C706', '41165FEC-A52B-469A-A880-3B108C39A65E', 11, 'ArtifactVersionID', 'Artifact Version ID', 'For a document in the Library: the MJ Artifact Version (ContentMode File) wrapping the MJ: Files row the item points at, so the document has a type, a viewer and versions. NULL for items that are not files. Artifact Permissions are not used by the Library; the roster is the one sharing model.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'AEB408D2-162A-49AE-9DC2-DBE9A21A3C01', 'ID', TRUE, 'ArtifactVersion', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E7BBFA79-CE0C-49B6-A985-E68C65D50B22', '41165FEC-A52B-469A-A880-3B108C39A65E', 12, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2A01BD43-FAB4-426C-B3F3-348343F45121', '41165FEC-A52B-469A-A880-3B108C39A65E', 13, 'Entity', 'Entity', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FA60C05A-A9EA-4754-8725-407478229BB1', '41165FEC-A52B-469A-A880-3B108C39A65E', 14, 'PromotedByUser', 'Promoted By User', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3BF69A67-493D-48BB-95C6-FBA53A5A27CD', '41165FEC-A52B-469A-A880-3B108C39A65E', 15, 'ArtifactVersion', 'Artifact Version', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E556A94C-DC78-47DA-9313-5F299A4B2840', '1DDE95B7-60B7-4A08-A886-57550B425C58', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', '1DDE95B7-60B7-4A08-A886-57550B425C58', 2, 'SpaceID', 'Space ID', 'The space the pin is in.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', '1DDE95B7-60B7-4A08-A886-57550B425C58', 3, 'UserID', 'User ID', 'Whose pin it is: the caller.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'User', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('12BE73D4-06F7-4830-B2CF-4A30F73B74C7', '1DDE95B7-60B7-4A08-A886-57550B425C58', 4, 'Kind', 'Kind', 'Record: a record of the space by entity and key. Grant: one of the space''s grants.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, NULL, FALSE, 'List', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6851483E-7F66-4721-96FA-C929F5A4B360', '1DDE95B7-60B7-4A08-A886-57550B425C58', 5, 'TargetEntityID', 'Target Entity ID', 'For a Record pin: the record''s entity.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'TargetEntity', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A4B6E207-6E4D-4650-8C58-BB70B2804594', '1DDE95B7-60B7-4A08-A886-57550B425C58', 6, 'TargetRecordID', 'Target Record ID', 'For a Record pin: the record''s key.', TRUE, FALSE, TRUE, NULL, 'TEXT', 900, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('174948A1-7C29-4022-A28E-2408F55341BC', '1DDE95B7-60B7-4A08-A886-57550B425C58', 7, 'GrantID', 'Grant ID', 'For a Grant pin: the grant in force for the member''s space and band.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'ID', TRUE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3D22B40B-0123-4D7F-8035-D7C05445C4EC', '1DDE95B7-60B7-4A08-A886-57550B425C58', 8, 'Sequence', 'Sequence', 'The member''s order of pins.', TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('95F3C607-D797-4C8C-B69F-903C722BEAD4', '1DDE95B7-60B7-4A08-A886-57550B425C58', 9, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D6E974D9-6691-4D3F-BC0E-FD5AD5901ED4', '1DDE95B7-60B7-4A08-A886-57550B425C58', 10, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A673D3A5-F8DE-4543-BADA-7DE6F65A9AAA', '1DDE95B7-60B7-4A08-A886-57550B425C58', 11, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('92B7BF80-5057-4D55-A272-F5A0C4BAD464', '1DDE95B7-60B7-4A08-A886-57550B425C58', 12, 'User', 'User', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1BBE87C3-2127-4D11-A636-301A34E1F7FA', '1DDE95B7-60B7-4A08-A886-57550B425C58', 13, 'TargetEntity', 'Target Entity', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4AAFFF81-8843-40B3-BD77-47BD577D1662', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 2, 'SpaceID', 'Space ID', NULL, TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6A25C49E-8466-428C-889D-6FCB7B48ECFE', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 3, 'UserID', 'User ID', NULL, TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'User', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('508D368E-AEF1-4FFA-83DC-962109380754', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 4, 'SpaceRoleTypeID', 'Space Role Type ID', NULL, TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'ID', TRUE, 'SpaceRoleType', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('17968F2E-12CB-4FFE-91A5-CAAD3446A8F6', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 5, 'Band', 'Band', 'Team or Shared. Set by the server from the role: CanSeeTeamBand seats the person on Team, otherwise Shared. The filter reads the role, not this column.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, NULL, FALSE, 'List', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0E14CF05-6787-4C37-88D8-25C8D644436C', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 6, 'Status', 'Status', 'Invited, Active, or Removed. New rows start Invited unless the type auto-approves.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, '(''Invited'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1F20E1FB-18B2-4473-8889-E0E01CDC5FC2', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 7, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E0CFD740-4D68-47FE-9EA5-CBACF8A0DE60', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 8, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7B50FB27-82C2-4F86-B4B2-0A32915ACF23', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 9, 'SyncSource', 'Sync Source', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1522BBFC-D0C2-4E5F-9C71-B2A3459A8A35', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 10, 'PersonID', 'Person ID', NULL, TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F', 'ID', TRUE, 'Person', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6D5375D1-FA11-4951-9360-F4B822B96B02', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 11, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('591DEB1F-E146-43A9-962D-6402C0C45F57', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 12, 'User', 'User', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1E1DB29B-74BC-44BF-A492-0099D98DF8F1', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 13, 'SpaceRoleType', 'Space Role Type', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('92472EEA-8E63-4413-BE93-3109ED25C76B', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 14, 'Person', 'Person', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 402, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('BDCA0BA4-C979-4CC3-B1DD-3582495E0906', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2C525DBC-BFF7-47A5-9619-BC9251DBEFE1', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 2, 'SpaceID', 'Space ID', 'The space the note belongs to.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Space', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DA23B4F8-F051-4396-8BF5-1C893749EFAA', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 3, 'Title', 'Title', 'The note''s title.', TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'BeginsWith', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('EEC0C3FF-1B29-491A-847A-B2EE3D8DC712', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 4, 'Body', 'Body', 'The note''s body, Markdown.', TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('AD6A55D3-8F26-4D9F-A277-3C8E92755BA9', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 5, 'Band', 'Band', 'Team or Shared: who in the space may read it. A Team note moves to Shared only when the plan''s call 15 allows it.', TRUE, FALSE, FALSE, NULL, 'TEXT', 20, 0, 0, FALSE, '(''Team'')', FALSE, 'List', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 6, 'Visibility', 'Visibility', 'Space: the band reads it. Private: the author alone, and then the band is Team.', TRUE, FALSE, FALSE, NULL, 'TEXT', 20, 0, 0, FALSE, '(''Space'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('51C8F841-53DC-4021-95AF-019317D0B7BA', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 7, 'AuthorUserID', 'Author User ID', 'Who wrote the note: the caller on create, and the only one who edits or deletes it.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'AuthorUser', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2A78FF01-77EE-4F81-A04B-C587EF24E345', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 8, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8BCF1254-E7B9-48D0-BF6C-50D8A8F267F7', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 9, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('10967F82-E8F3-429A-9E29-B71C39E736E7', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 10, 'Space', 'Space', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4F3F0FEA-877C-477E-977D-AD7D516C355D', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 11, 'AuthorUser', 'Author User', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3C16BF1B-DAA7-4CDF-9453-F94F75AA471B', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1B1A2DD3-1307-41E3-9990-97E7870B3AD5', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 2, 'Code', 'Code', NULL, TRUE, FALSE, TRUE, NULL, 'TEXT', 80, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7F8901B2-3230-4588-AE73-C8CC42AE4A3A', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 3, 'Name', 'Name', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, TRUE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A1577C7F-DAF5-4A59-AC60-BD0D182183EA', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 4, 'Description', 'Description', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('27B95589-9EE5-4DAB-8B95-431E8B6E4777', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 5, 'Level', 'Level', 'This role''s own authority. A grant must be of a role whose Level is <= the grantor''s MaxGrantableLevel.', TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C4C972A0-F26F-4232-969E-3CEEFC863890', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 6, 'MaxGrantableLevel', 'Max Grantable Level', 'Highest Level this role may grant. Always <= Level.', TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C1845A5F-A347-4B3E-81BC-78CB0778725B', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 7, 'CanInvite', 'Can Invite', 'Holder may invite members into a space they belong to, inside their own subtree, at or below MaxGrantableLevel.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3F72F228-1233-4A6A-9757-F00D2F4CD4DB', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 8, 'CanPromoteBand', 'Can Promote Band', 'Holder may move an item from Team to Shared.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FE35DF41-D4A5-41A0-8FE8-40A46C0D1604', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 9, 'CanSeeTeamBand', 'Can See Team Band', 'Holder may read Team-band items. Shared-band items do not need this flag.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('00B28AA0-7EA1-475F-884E-290C343ED157', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 10, 'IsOwnerRole', 'Is Owner Role', 'The role that defines ownership of a space. The engine reads the flag, not the name.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('01A1DFD4-B646-4FA4-9AA0-AAD95DF9A1EF', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 11, 'DisplayRank', 'Display Rank', NULL, TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8917CECD-EED0-4550-8194-91DB34912ABA', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 12, 'IsActive', 'Is Active', NULL, TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1122AB24-7770-49C7-8E96-59E465938BAE', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 13, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D19BA4BC-C478-41A7-862B-9FCD9FA77829', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 14, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7DDD0E2E-5781-4008-825E-805BA799979E', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 15, 'CanContribute', 'Can Contribute', '1 if the role may contribute content (create, update, or post items, tasks, and messages); 0 for read-only roles.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2748D3DC-84FD-453B-ABAC-0F9EBDD32CEF', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('CF239F2A-ECD3-4025-A1D3-BA2299AF289E', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 2, 'SpaceTypeID', 'Space Type ID', 'The type this status belongs to.', TRUE, FALSE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '01596359-EC4B-449C-BA16-316DE4B92A4E', 'ID', TRUE, 'SpaceType', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FE2FE2A2-B6B4-464D-A325-D9B1AA38AD2E', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 3, 'Code', 'Code', 'The status''s key within its type: active, paused, closed, archived, or a type''s own.', TRUE, FALSE, TRUE, NULL, 'TEXT', 80, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6E2F5E31-BC68-4214-88F3-B46F127D29F8', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 4, 'Name', 'Name', 'What the status is called on screen.', TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, TRUE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5E75EFBA-C997-40EC-A0A5-2836F845780B', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 5, 'Sequence', 'Sequence', 'The definitive order of the type''s statuses, for display and for the rule that a terminal status may only move forward.', TRUE, FALSE, TRUE, NULL, 'INTEGER', 4, 10, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A91DACCB-84CD-42BE-A8A1-5416A3416741', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 6, 'IsDefault', 'Is Default', 'The status a new space of the type starts in; one per type.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('455AF773-9854-4E89-80F1-6CF1D71E4C99', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 7, 'ReadOnly', 'Read Only', 'Members may read but not post, upload, assign or edit while the space is in this status.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('791BCF97-4B92-4C0E-8433-3F04A8E8F070', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 8, 'Visible', 'Visible', 'The space is listed and reachable by its members; off hides it from everyone but its owner and staff.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E4C4890D-6BD6-41B6-8A47-9D84726051DD', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 9, 'AgentRetrieval', 'Agent Retrieval', 'An agent may quote the space''s material while it is in this status.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('75E44ECC-A6C3-459D-8C47-99BA872A781E', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 10, 'CanChangeAfter', 'Can Change After', 'Once a space reaches this status it may still move to another; off freezes it there. A frozen status must be terminal.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A4202261-6735-45A1-ABB5-EC730DEEFF80', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 11, 'NotifyMembersOnEnter', 'Notify Members On Enter', 'Entering this status sends the space''s "status changed" notice, one per member, through MJ''s notification chain.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('22F0885B-FF3F-4CE0-8384-E49363A59EFE', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 12, 'IsTerminal', 'Is Terminal', 'Entering this status stamps Space.ClosedAt; retention and the closed views count from it. From a terminal status a space may move only to a higher Sequence, never back to an open one.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('881B9530-AA4A-40DE-8B6A-BE92BA611313', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 13, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('158680B6-FD22-4AE1-AD2E-EA57338B6A49', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 14, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('9DAF4AF1-CFDD-4B93-8AC1-79AF5294928E', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 15, 'SpaceType', 'Space Type', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3A2EEDB6-3FB0-49A2-AD53-7ABBF5F1BB27', '01596359-EC4B-449C-BA16-316DE4B92A4E', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('255C898B-8CA4-4C6F-950F-46397676F60C', '01596359-EC4B-449C-BA16-316DE4B92A4E', 2, 'Code', 'Code', 'Stable metadata key. The engine does not branch on it.', TRUE, FALSE, TRUE, NULL, 'TEXT', 80, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('57BC4FEE-A9E1-4D23-A11E-85FF6467B73B', '01596359-EC4B-449C-BA16-316DE4B92A4E', 3, 'Name', 'Name', 'Display name of the type.', TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, TRUE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B6B0763B-9BAE-40DF-A8CF-0A11581B2381', '01596359-EC4B-449C-BA16-316DE4B92A4E', 4, 'Description', 'Description', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('94EC3B15-E02D-4ADB-8688-32C101F424AD', '01596359-EC4B-449C-BA16-316DE4B92A4E', 5, 'Vocabulary', 'Vocabulary', 'Human noun for spaces of this type (workspace, committee, cohort, community). Open set.', TRUE, FALSE, FALSE, NULL, 'TEXT', 100, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7045CA4F-EF10-44C4-8F26-3A40537ADE62', '01596359-EC4B-449C-BA16-316DE4B92A4E', 6, 'Discoverability', 'Discoverability', 'Hidden, Listed, or Open. Modelled now; the community surface that uses Listed and Open is a later release.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, '(''Hidden'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D', '01596359-EC4B-449C-BA16-316DE4B92A4E', 7, 'JoinMode', 'Join Mode', 'InviteOnly, RequestToJoin, or SelfServe.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, '(''InviteOnly'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DD81C48E-8571-4540-80B0-7C1B4E14205D', '01596359-EC4B-449C-BA16-316DE4B92A4E', 8, 'MessagingPanel', 'Messaging Panel', 'Conversation panel is on for spaces of this type.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B7D2A463-439E-4BEA-9293-C71B3678FC12', '01596359-EC4B-449C-BA16-316DE4B92A4E', 9, 'LibraryPanel', 'Library Panel', 'File library panel is on.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B600313C-B4FC-46F6-8086-B0E8946BED2B', '01596359-EC4B-449C-BA16-316DE4B92A4E', 10, 'WorkPanel', 'Work Panel', 'Task / work panel is on.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A547E641-F873-405E-8B16-889981DFE331', '01596359-EC4B-449C-BA16-316DE4B92A4E', 11, 'DefaultAgentRetrieval', 'Default Agent Retrieval', 'Default AgentRetrieval for a new space of this type.', TRUE, FALSE, FALSE, NULL, 'TEXT', 60, 0, 0, FALSE, '(''Included'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F8CEF3B6-E595-4B00-848A-0467C4DD4C49', '01596359-EC4B-449C-BA16-316DE4B92A4E', 12, 'DefaultBand', 'Default Band', 'Default Team or Shared band for a new item in a space of this type.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, '(''Team'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5', '01596359-EC4B-449C-BA16-316DE4B92A4E', 13, 'InviteApproval', 'Invite Approval', 'Approve: a new member stays Invited until an owner of the space sets them Active. AutoApprove: the server creates the member Active. The invited person does not activate themselves.', TRUE, FALSE, FALSE, NULL, 'TEXT', 40, 0, 0, FALSE, '(''Approve'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('19FA067B-221A-4655-BA4A-80044BB42A09', '01596359-EC4B-449C-BA16-316DE4B92A4E', 14, 'MemberCap', 'Member Cap', 'Maximum members in one space of this type. Null means no cap.', TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A1D85470-DEE9-400C-923A-613D23F4854B', '01596359-EC4B-449C-BA16-316DE4B92A4E', 15, 'DisplayRank', 'Display Rank', NULL, TRUE, FALSE, FALSE, NULL, 'INTEGER', 4, 10, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 50, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('534741D7-3D2F-4D0D-8DBB-B97CB3E1C887', '01596359-EC4B-449C-BA16-316DE4B92A4E', 16, 'IsActive', 'Is Active', NULL, TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3CD76CF7-79B9-45A9-BA54-A006CC435106', '01596359-EC4B-449C-BA16-316DE4B92A4E', 17, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4ED5C2C3-2B54-453B-AB3D-A179FB7B4F24', '01596359-EC4B-449C-BA16-316DE4B92A4E', 18, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('99115B9C-2F45-4B34-904B-0F1967D2AA9B', '01596359-EC4B-449C-BA16-316DE4B92A4E', 19, 'DefaultAllowParentAssignees', 'Default Allow Parent Assignees', 'Default AllowParentAssignees setting for new spaces of this type.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('89081D51-BC22-4251-94A9-759EF5EBFAB8', '01596359-EC4B-449C-BA16-316DE4B92A4E', 20, 'IconClass', 'Icon Class', 'Font Awesome icon class representing the space type (e.g., fa-solid fa-compass).', TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3D61333B-37E0-4F4D-A130-E34B81AD383E', '01596359-EC4B-449C-BA16-316DE4B92A4E', 21, 'Color', 'Color', 'Hex color code representing the space type (e.g., #0076b6).', TRUE, FALSE, FALSE, NULL, 'TEXT', 100, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('EF99326C-0130-45DA-8972-2CA490A19DAC', '01596359-EC4B-449C-BA16-316DE4B92A4E', 22, 'ServerDriverClass', 'Server Driver Class', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('AFB29E92-8A48-4004-96BE-37510BAF6FFF', '01596359-EC4B-449C-BA16-316DE4B92A4E', 23, 'UIDriverClass', 'UI Driver Class', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F83E6039-BD20-46B6-8E44-39E88AFE84A0', '01596359-EC4B-449C-BA16-316DE4B92A4E', 24, 'SpaceExtensionEntity', 'Space Extension Entity', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 510, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E4C8FC04-6663-4A37-98AB-1F1279931BC0', '01596359-EC4B-449C-BA16-316DE4B92A4E', 25, 'Configuration', 'Configuration', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2B846791-1E9F-4D9A-A270-071F9DA35B86', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 1, 'ID', 'ID', NULL, TRUE, TRUE, TRUE, NULL, 'UUID', 16, 0, 0, FALSE, '(gen_random_uuid())', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('63D37354-8FC7-4262-B12E-3A7929A14519', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 2, 'SpaceTypeID', 'Space Type ID', NULL, TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '01596359-EC4B-449C-BA16-316DE4B92A4E', 'ID', TRUE, 'SpaceType', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5948F19F-70AA-49F4-BB6B-1FB059507477', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 3, 'ParentID', 'Parent ID', 'Parent space. Null on a root. It does not carry the IsHierarchy flag, so CodeGen emits no path columns.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'ID', TRUE, 'Parent', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F3FDC584-1FCB-4938-89D7-94E599227FB8', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 4, 'Name', 'Name', 'Designated name of the space.', TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, TRUE, FALSE, NULL, TRUE, 'Details', FALSE, TRUE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8EDB58B7-9B4B-4437-831A-EE18F11A9BD3', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 5, 'Description', 'Description', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, TRUE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('99904068-14A3-4618-B955-20CA18EE5047', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 6, 'OwnerID', 'Owner ID', 'MJ user who owns the space.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', TRUE, 'Owner', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4038216F-69B6-4A90-BC29-D77515D14210', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 7, 'InheritsMembership', 'Inherits Membership', '1: members of this space are members of its descendants. 0: this sub-space keeps its own roster.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((0))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6ECC450C-640C-4F79-94D9-641AA433D358', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 8, 'AgentRetrieval', 'Agent Retrieval', 'Included, ExcludedFromParentScope, or ExcludedEntirely. A human may read a space that no agent may quote.', TRUE, FALSE, FALSE, NULL, 'TEXT', 60, 0, 0, FALSE, '(''Included'')', FALSE, 'List', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E5152C24-1404-463B-A225-FD0609686658', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 9, 'StartedAt', 'Started At', 'When this space (usually a sub-space) started. The root outlives its children.', TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 100, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B7F653A4-25C5-4B2B-9AB6-7C79AFFA8AC0', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 10, 'ClosedAt', 'Closed At', 'When this space closed. Closure is a timestamp on the sub-space, not a delete of the root.', TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 100, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('067EBB18-4CD5-4F21-9036-EE3A45B00138', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 11, '__mj_CreatedAt', 'Created At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7BC7FEFB-FB4B-4A9D-AD0C-B19BEC58D68E', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 12, '__mj_UpdatedAt', 'Updated At', NULL, TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, FALSE, '(NOW())', FALSE, 'None', NULL, NULL, FALSE, NULL, 100, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('60473939-F7F8-4229-BD85-BB3C139EB2AA', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 13, 'AllowParentAssignees', 'Allow Parent Assignees', '1 if participants in this space may assign people seated on ancestor spaces whose membership reaches this space; 0 to restrict assignment to seats in this space or below. Only staff may change this switch.', TRUE, FALSE, FALSE, NULL, 'bit', 1, 1, 0, FALSE, '((1))', FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2CD61756-C226-4F27-8E6E-E4CC61C7A6ED', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 14, 'PlannedCloseAt', 'Planned Close At', 'Target or planned close date/time for the space. Actual closure is recorded in ClosedAt.', TRUE, FALSE, FALSE, NULL, 'datetimeoffset', 10, 34, 7, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 100, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D826EF6D-6A39-42B9-814F-B69BD5D085B9', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 15, 'IconClass', 'Icon Class', 'Font Awesome icon class representing the space (e.g., fa-solid fa-folder-tree, fa-solid fa-briefcase). Overrides SpaceType.IconClass if set.', TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('9DCCC224-4BFC-4241-B6BF-F11D2083024B', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 16, 'Color', 'Color', 'Hex color code representing the space (e.g., #0076b6, #10b981). Overrides SpaceType.Color if set.', TRUE, FALSE, FALSE, NULL, 'TEXT', 100, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8B513405-1966-4719-B1C3-CE08FA87BF21', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 17, 'BackgroundImageURL', 'Background Image URL', 'URL of an optional hero banner or background image displayed in the space header and overview.', TRUE, FALSE, FALSE, NULL, 'TEXT', 2000, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('265475D6-4092-4555-9AB0-48584F98F3BA', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 18, 'Configuration', 'Configuration', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', -1, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0AF47B63-DA30-4680-8091-E06BE3F2C0B5', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 19, 'StatusID', 'Status ID', 'The status the space is in, one of its type''s (SpaceTypeStatus). NULL until the server stamps it: then the type''s default while ClosedAt is null, and the type''s first terminal status once ClosedAt is set, as fnCollaborationSpaceStatuses derives it.', TRUE, FALSE, FALSE, NULL, 'UUID', 16, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, TRUE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', FALSE, FALSE, '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'ID', TRUE, 'Status', 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D16E1EB2-8851-4515-9601-2FE88E3BAEE4', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 20, 'SpaceType', 'Space Type', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E6B00068-B5C1-430B-A8F5-B78DA1DA5AA5', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 21, 'Parent', 'Parent', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 400, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B4A0D865-66AB-4682-A1B2-161FCC3AF6BF', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 22, 'Owner', 'Owner', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, FALSE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "AutoUpdateDescription", "IsPrimaryKey", "IsUnique", "Category", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "ValueListType", "ExtendedType", "CodeType", "DefaultInView", "ViewCellTemplate", "DefaultColumnWidth", "AllowUpdateAPI", "AllowUpdateInView", "IncludeInUserSearchAPI", "FullTextSearchEnabled", "UserSearchParamFormatAPI", "IncludeInGeneratedForm", "GeneratedFormSection", "IsVirtual", "IsNameField", "RelatedEntityID", "RelatedEntityFieldName", "IncludeRelatedEntityNameFieldInBaseView", "RelatedEntityNameFieldMap", "RelatedEntityDisplayType", "EntityIDFieldName", "ScopeDefault", "AutoUpdateRelatedEntityInfo", "ValuesToPackWithSchema", "Status", "AutoUpdateIsNameField", "AutoUpdateDefaultInView", "AutoUpdateCategory", "AutoUpdateDisplayName", "AutoUpdateIncludeInUserSearchAPI", "Encrypt", "EncryptionKeyID", "AllowDecryptInAPI", "SendEncryptedValue", "IsSoftPrimaryKey", "IsSoftForeignKey", "RelatedEntityJoinFields", "JSONType", "JSONTypeIsArray", "JSONTypeDefinition", "UserSearchPredicateAPI", "AutoUpdateUserSearchPredicate", "AutoUpdateFullTextSearch", "AutoUpdateExtendedType", "IsComputed", "EmbeddedRecord", "Configuration", "RelatedEntityFilter", "RelatedEntityOrderBy", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3EDB6A48-4F1B-48EF-B487-216CB3108CC4', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 23, 'Status', 'Status', NULL, TRUE, FALSE, FALSE, NULL, 'TEXT', 200, 0, 0, TRUE, NULL, FALSE, 'None', NULL, NULL, FALSE, NULL, 150, FALSE, TRUE, FALSE, FALSE, NULL, TRUE, 'Details', TRUE, FALSE, NULL, NULL, FALSE, NULL, 'Search', NULL, NULL, TRUE, 'Auto', 'Active', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL, FALSE, FALSE, FALSE, FALSE, NULL, NULL, FALSE, NULL, 'Contains', TRUE, TRUE, TRUE, FALSE, NULL, NULL, NULL, NULL, NOW(), NOW());
-- [__mj].[EntityFieldValue]: 48 row(s)

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C42A8810-91E1-427E-B822-7ADCC0F3C6BE', 'F1850061-8742-4CC6-A6C9-FCCF557D9EB1', 1, 'open', 'open', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F6016A18-9615-475F-9924-E10E8B188CCA', 'F1850061-8742-4CC6-A6C9-FCCF557D9EB1', 2, 'promote', 'promote', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3CB0DA6E-EAE7-4B2F-9228-C9B9DB1C0A22', 'F1850061-8742-4CC6-A6C9-FCCF557D9EB1', 3, 'upload', 'upload', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('34425842-E27B-4BC1-B6A7-8920D4AE03BA', 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C', 1, 'General', 'General', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('49D4845C-3432-48D8-8B53-760A7B468D7E', 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C', 2, 'Private', 'Private', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D40C8FF6-EC0B-488A-9CC7-2464A132601D', 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C', 3, 'Topic', 'Topic', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8B2F8EAB-1940-49C9-ACFE-A33B6DEF2571', 'D3FF7771-EEB6-46D1-A1CF-7D5977142EE1', 1, 'Active', 'Active', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('C2663101-D5A7-4570-BCFD-C03F6F7AA6FB', 'D3FF7771-EEB6-46D1-A1CF-7D5977142EE1', 2, 'Archived', 'Archived', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('838771A4-ED8B-4161-9A69-FEE13F1A9AD0', '26914BFF-EE45-4659-825C-C8FC1871D1C1', 1, 'Shared', 'Shared', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E7B830BF-0340-4F0E-A839-DCC7E30B2460', '26914BFF-EE45-4659-825C-C8FC1871D1C1', 2, 'Team', 'Team', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('202341D4-9094-4C1C-9527-855E9B40E3DE', 'B6D77525-17FC-45C7-8F09-832D53239799', 1, 'Action', 'Action', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B443309A-84AE-427E-AC8B-6206142FF490', 'B6D77525-17FC-45C7-8F09-832D53239799', 2, 'Agent', 'Agent', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D82DAB23-A5A7-49D1-A79B-B07BB943E215', 'B6D77525-17FC-45C7-8F09-832D53239799', 3, 'Component', 'Component', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6AC4D86E-6597-4CF8-8974-3298DCD21DFD', 'B6D77525-17FC-45C7-8F09-832D53239799', 4, 'Dashboard', 'Dashboard', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1DE03D24-7456-4F28-890C-B25221ED8E5D', 'B6D77525-17FC-45C7-8F09-832D53239799', 5, 'KnowledgeSource', 'KnowledgeSource', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('757236CF-1F09-47CB-976B-736DF03157A3', 'B6D77525-17FC-45C7-8F09-832D53239799', 6, 'Query', 'Query', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F21F075F-1DDB-4C87-8C4B-6016ED56255E', 'B6D77525-17FC-45C7-8F09-832D53239799', 7, 'View', 'View', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('73F66846-7CEE-43E3-98F9-B03DF7516D54', '304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C', 1, 'Extend', 'Extend', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7F501955-6A94-44F9-9B18-BBD91B67EBAA', '304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C', 2, 'Remove', 'Remove', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D1069379-1134-4120-B478-3E17F1CDDE26', 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', 1, 'Shared', 'Shared', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('89B90D19-E3E0-4796-905D-60B63371C474', 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', 2, 'Team', 'Team', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FFB095F7-0CA9-4866-9722-D5894510CAA5', '12BE73D4-06F7-4830-B2CF-4A30F73B74C7', 1, 'Grant', 'Grant', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E64AB2CE-62E4-41A6-B7D8-D1D164F4CE7C', '12BE73D4-06F7-4830-B2CF-4A30F73B74C7', 2, 'Record', 'Record', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('BE024823-010F-4513-851F-B25954B79067', '17968F2E-12CB-4FFE-91A5-CAAD3446A8F6', 1, 'Shared', 'Shared', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('97F7F262-104A-4089-830E-5A56DA505751', '17968F2E-12CB-4FFE-91A5-CAAD3446A8F6', 2, 'Team', 'Team', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DD2DCED3-D1E3-45AC-B4D8-7EAE7B4E28C7', '0E14CF05-6787-4C37-88D8-25C8D644436C', 1, 'Active', 'Active', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4F93C090-E122-4983-B84E-EF6AABDCEFD7', '0E14CF05-6787-4C37-88D8-25C8D644436C', 2, 'Invited', 'Invited', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('46AB90E4-8034-4DAA-B4A2-D8CFAAFC0C2A', '0E14CF05-6787-4C37-88D8-25C8D644436C', 3, 'Removed', 'Removed', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('19E0604E-7013-4157-BC7C-F0D7FA1684E1', 'AD6A55D3-8F26-4D9F-A277-3C8E92755BA9', 1, 'Shared', 'Shared', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A62336B0-CF07-4F19-9C1F-84DF920EA648', 'AD6A55D3-8F26-4D9F-A277-3C8E92755BA9', 2, 'Team', 'Team', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E2BE5CAA-D037-44CA-8223-AF7A10A06C22', '8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9', 1, 'Private', 'Private', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3C6B9EB2-4193-495C-9A0A-08D718A1509D', '8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9', 2, 'Space', 'Space', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('42CEAB23-C947-4112-9B4A-D7E70B45A591', 'A547E641-F873-405E-8B16-889981DFE331', 1, 'ExcludedEntirely', 'ExcludedEntirely', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A67D88AC-5B9A-4FFF-91C3-5A984BAB3040', 'A547E641-F873-405E-8B16-889981DFE331', 2, 'ExcludedFromParentScope', 'ExcludedFromParentScope', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A6D206E6-69F3-4D42-A420-B2EF35C7733E', 'A547E641-F873-405E-8B16-889981DFE331', 3, 'Included', 'Included', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('211465B8-9586-44B6-BF49-C70A1703D4ED', 'F8CEF3B6-E595-4B00-848A-0467C4DD4C49', 1, 'Shared', 'Shared', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('26E7B763-87FE-4C44-A45D-03A609B4582D', 'F8CEF3B6-E595-4B00-848A-0467C4DD4C49', 2, 'Team', 'Team', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('20BAD76A-ED31-4549-8A0C-F2CE6C7FCF23', '7045CA4F-EF10-44C4-8F26-3A40537ADE62', 1, 'Hidden', 'Hidden', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('CF89F66A-1074-4F4D-91CD-036DD5C952C4', '7045CA4F-EF10-44C4-8F26-3A40537ADE62', 2, 'Listed', 'Listed', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('903FF30B-3218-499F-9D98-E75626FA3426', '7045CA4F-EF10-44C4-8F26-3A40537ADE62', 3, 'Open', 'Open', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A5058DD6-83A3-4AC1-8C45-57E91A75480F', '1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5', 1, 'Approve', 'Approve', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3724B52E-D4BB-4533-8B63-9B99F4E2570B', '1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5', 2, 'AutoApprove', 'AutoApprove', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('B1E149BA-553B-4AAE-9CDA-98C4E98927E3', '4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D', 1, 'InviteOnly', 'InviteOnly', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4D3CD44A-ADF4-4067-A777-9921A839D7D0', '4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D', 2, 'RequestToJoin', 'RequestToJoin', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0AE5193E-3223-40F5-A825-CD837AC68EA6', '4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D', 3, 'SelfServe', 'SelfServe', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('05ACCD79-D34A-44EE-AC5A-F2FAD89175FA', '6ECC450C-640C-4F79-94D9-641AA433D358', 1, 'ExcludedEntirely', 'ExcludedEntirely', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('49D441F6-3828-44FF-B389-51933BFB7FA4', '6ECC450C-640C-4F79-94D9-641AA433D358', 2, 'ExcludedFromParentScope', 'ExcludedFromParentScope', NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Description", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DE02FFFD-5847-4641-A3B2-1312D6DEC043', '6ECC450C-640C-4F79-94D9-641AA433D358', 3, 'Included', 'Included', NULL, NOW(), NOW());
-- [__mj].[EntityRelationship]: 33 row(s)

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8326EF38-089D-4BFC-B3F0-EDAF47BF74B8', 'AEB408D2-162A-49AE-9DC2-DBE9A21A3C01', 7, '41165FEC-A52B-469A-A880-3B108C39A65E', TRUE, FALSE, 'One To Many         ', NULL, 'ArtifactVersionID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('EDC5AF66-EA3B-4F8E-BCE3-7AE2650EEE95', '13248F34-2837-EF11-86D4-6045BDEE16E6', 10, '75E3ED25-C46B-45C1-96F7-91578D88DBE2', TRUE, FALSE, 'One To Many         ', NULL, 'ConversationID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('79AFC009-BEFE-43BE-85C2-5D5B5B647DB6', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 86, '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', TRUE, FALSE, 'One To Many         ', NULL, 'EntityID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('659406AD-E775-46CD-856F-C7B59F6C5443', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 88, 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', TRUE, FALSE, 'One To Many         ', NULL, 'TargetEntityID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('782FF87D-1042-4A08-BEEF-85C9C19FA6B9', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 96, '41165FEC-A52B-469A-A880-3B108C39A65E', TRUE, FALSE, 'One To Many         ', NULL, 'EntityID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DBBAD564-4C48-4F2E-AEE9-B002889C5F81', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 87, '1DDE95B7-60B7-4A08-A886-57550B425C58', TRUE, FALSE, 'One To Many         ', NULL, 'TargetEntityID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('30AFA998-D738-4003-A04B-AD11520F4011', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 124, '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', TRUE, FALSE, 'One To Many         ', NULL, 'UserID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('330D4906-CE10-453E-A9D6-AEECABA6D70F', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 125, 'AEC10B96-8D9E-485A-9AAF-968E3105B506', TRUE, FALSE, 'One To Many         ', NULL, 'RecipientUserID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('ABBC54B5-939E-45FF-BD43-28B063E91168', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 121, '41165FEC-A52B-469A-A880-3B108C39A65E', TRUE, FALSE, 'One To Many         ', NULL, 'PromotedByUserID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('05C9D60D-27AF-409E-9F73-CF609F548C68', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 117, '1DDE95B7-60B7-4A08-A886-57550B425C58', TRUE, FALSE, 'One To Many         ', NULL, 'UserID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DE5BB078-299A-4B13-95E8-7A3CEAD6E0AA', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 123, 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', TRUE, FALSE, 'One To Many         ', NULL, 'UserID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6F2E2E36-F1B1-4719-8C33-E1E35E2EC06D', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 118, 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', TRUE, FALSE, 'One To Many         ', NULL, 'AuthorUserID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('35BD12E3-6E2F-48F3-B04D-FE69DE208311', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 122, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', TRUE, FALSE, 'One To Many         ', NULL, 'OwnerID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('A20C2B6C-6803-4A14-9FD5-86AC05380A7F', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 1, '1DDE95B7-60B7-4A08-A886-57550B425C58', TRUE, FALSE, 'One To Many         ', NULL, 'GrantID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E61FBB1A-C900-4D7E-83C7-31CC8C92F18F', '41165FEC-A52B-469A-A880-3B108C39A65E', 1, '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', TRUE, FALSE, 'One To Many         ', NULL, 'ItemID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6BB84812-9924-43F1-8670-CD1684673945', '41165FEC-A52B-469A-A880-3B108C39A65E', 2, 'AEC10B96-8D9E-485A-9AAF-968E3105B506', TRUE, FALSE, 'One To Many         ', NULL, 'ItemID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('EA35ECAA-DBAE-4AE6-9E55-2E3DF1D640CF', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 1, 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceRoleTypeID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FF1A837E-DDA9-4648-8E60-A432895D1D19', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 1, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', TRUE, FALSE, 'One To Many         ', NULL, 'StatusID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('CA823ED3-22DB-41DE-85AF-16C4BCF7D49C', '01596359-EC4B-449C-BA16-316DE4B92A4E', 2, '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceTypeID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('80D1D4CF-91AB-4E9E-BBB7-A2E26FFBAA8A', '01596359-EC4B-449C-BA16-316DE4B92A4E', 4, 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceTypeID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('D38C78BC-0BE9-4263-8A8B-9147DC64A21B', '01596359-EC4B-449C-BA16-316DE4B92A4E', 3, '106DF2B5-DF08-48EE-A0E1-26C329DC0343', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceTypeID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('9DA4261F-E0AA-47A5-8DBB-D89DE2FD939C', '01596359-EC4B-449C-BA16-316DE4B92A4E', 1, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceTypeID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2A138611-5A86-48BA-9D19-96E5B0CAE4FA', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 4, '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('81A26308-C7B8-4979-ADF2-F4218FE28DA2', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 5, 'AEC10B96-8D9E-485A-9AAF-968E3105B506', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7FBB5EB4-25FB-4156-9D3F-EAB125E98159', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 7, '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('F69018A9-DB96-4126-8B90-5FE2ADBAF5C1', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 8, '75E3ED25-C46B-45C1-96F7-91578D88DBE2', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('DBC6807A-C089-45D4-82EF-28221ACBB213', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 10, 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('319A7FBB-DCF5-4491-B08E-3EB9BEF3569B', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 1, '41165FEC-A52B-469A-A880-3B108C39A65E', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('34DB92CD-E313-490C-86B5-798D71841766', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 8, '1DDE95B7-60B7-4A08-A886-57550B425C58', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('9C37DBBA-D86F-4CE0-8C1C-AEC1D45B1AE7', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 3, 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1919C03B-E33C-4053-B110-AC6731F4C4F2', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 9, 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', TRUE, FALSE, 'One To Many         ', NULL, 'SpaceID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8D0B863F-7F69-4887-A692-93A66D9FB0B2', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 2, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', TRUE, FALSE, 'One To Many         ', NULL, 'ParentID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());

INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "Sequence", "RelatedEntityID", "BundleInAPI", "IncludeInParentAllQuery", "Type", "EntityKeyField", "RelatedEntityJoinField", "JoinView", "JoinEntityJoinField", "JoinEntityInverseJoinField", "DisplayInForm", "DisplayLocation", "DisplayName", "DisplayIconType", "DisplayIcon", "DisplayUserViewID", "DisplayComponentID", "DisplayComponentConfiguration", "AutoUpdateFromSchema", "AdditionalFieldsToInclude", "AutoUpdateAdditionalFieldsToInclude", "RelatedRecordCollection", "Configuration", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('20595A1F-F9B0-4BF5-B52C-5A07F19FC187', '7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F', 44, 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', TRUE, FALSE, 'One To Many         ', NULL, 'PersonID', NULL, NULL, NULL, TRUE, 'After Field Tabs', NULL, 'Related Entity Icon', NULL, NULL, NULL, NULL, TRUE, NULL, TRUE, NULL, NULL, NOW(), NOW());
-- [__mj].[EntityPermission]: 39 row(s)

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('84604E3E-F36B-1410-89A8-007AA2BDA0B9', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('89604E3E-F36B-1410-89A8-007AA2BDA0B9', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7F604E3E-F36B-1410-89A8-007AA2BDA0B9', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('70604E3E-F36B-1410-89A8-007AA2BDA0B9', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('75604E3E-F36B-1410-89A8-007AA2BDA0B9', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6B604E3E-F36B-1410-89A8-007AA2BDA0B9', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('51614E3E-F36B-1410-89A8-007AA2BDA0B9', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('55614E3E-F36B-1410-89A8-007AA2BDA0B9', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('4D614E3E-F36B-1410-89A8-007AA2BDA0B9', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8F604E3E-F36B-1410-89A8-007AA2BDA0B9', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('91604E3E-F36B-1410-89A8-007AA2BDA0B9', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('8D604E3E-F36B-1410-89A8-007AA2BDA0B9', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('61614E3E-F36B-1410-89A8-007AA2BDA0B9', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('65614E3E-F36B-1410-89A8-007AA2BDA0B9', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5D614E3E-F36B-1410-89A8-007AA2BDA0B9', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3B604E3E-F36B-1410-89A8-007AA2BDA0B9', '41165FEC-A52B-469A-A880-3B108C39A65E', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('42604E3E-F36B-1410-89A8-007AA2BDA0B9', '41165FEC-A52B-469A-A880-3B108C39A65E', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('34604E3E-F36B-1410-89A8-007AA2BDA0B9', '41165FEC-A52B-469A-A880-3B108C39A65E', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('81614E3E-F36B-1410-89A8-007AA2BDA0B9', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('85614E3E-F36B-1410-89A8-007AA2BDA0B9', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('7D614E3E-F36B-1410-89A8-007AA2BDA0B9', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('57604E3E-F36B-1410-89A8-007AA2BDA0B9', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('5E604E3E-F36B-1410-89A8-007AA2BDA0B9', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('50604E3E-F36B-1410-89A8-007AA2BDA0B9', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('71614E3E-F36B-1410-89A8-007AA2BDA0B9', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('75614E3E-F36B-1410-89A8-007AA2BDA0B9', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6D614E3E-F36B-1410-89A8-007AA2BDA0B9', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('03604E3E-F36B-1410-89A8-007AA2BDA0B9', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0A604E3E-F36B-1410-89A8-007AA2BDA0B9', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('FC5F4E3E-F36B-1410-89A8-007AA2BDA0B9', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('41614E3E-F36B-1410-89A8-007AA2BDA0B9', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('45614E3E-F36B-1410-89A8-007AA2BDA0B9', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3D614E3E-F36B-1410-89A8-007AA2BDA0B9', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E75F4E3E-F36B-1410-89A8-007AA2BDA0B9', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('EE5F4E3E-F36B-1410-89A8-007AA2BDA0B9', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('E05F4E3E-F36B-1410-89A8-007AA2BDA0B9', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('1F604E3E-F36B-1410-89A8-007AA2BDA0B9', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'DEAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('26604E3E-F36B-1410-89A8-007AA2BDA0B9', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'DFAFCCEC-6A37-EF11-86D4-000D3A4E707E', TRUE, TRUE, TRUE, TRUE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());

INSERT INTO ${mjSchema}."EntityPermission" ("ID", "EntityID", "RoleID", "CanCreate", "CanRead", "CanUpdate", "CanDelete", "ReadRLSFilterID", "CreateRLSFilterID", "UpdateRLSFilterID", "DeleteRLSFilterID", "Type", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('18604E3E-F36B-1410-89A8-007AA2BDA0B9', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E', FALSE, TRUE, FALSE, FALSE, NULL, NULL, NULL, NULL, 'Allow', NOW(), NOW());


-- ===================== FK & CHECK Constraints =====================


-- Flush any pending deferred trigger events from prior DML so DDL below can proceed.
SET CONSTRAINTS ALL IMMEDIATE;

-- Check constraints
ALTER TABLE __mj_bizappscollaboration."ItemUse"
 ADD CONSTRAINT "CK_ItemUse_Kind" CHECK ("Kind"='promote' OR "Kind"='upload' OR "Kind"='open') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "CK_Space_AgentRetrieval" CHECK ("AgentRetrieval"='ExcludedEntirely' OR "AgentRetrieval"='ExcludedFromParentScope' OR "AgentRetrieval"='Included') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "CK_Space_ClosedAfterStart" CHECK ("StartedAt" IS NULL OR "ClosedAt" IS NULL OR "ClosedAt">="StartedAt") NOT VALID;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "CK_Space_NoSelfParent" CHECK ("ParentID" IS NULL OR "ParentID"<>"ID") NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
 ADD CONSTRAINT "CK_SpaceAnchor_Role" CHECK (LENGTH(ltrim(rtrim("Role")))>(0)) NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
 ADD CONSTRAINT "CK_SpaceChat_Kind" CHECK ("Kind"='Topic' OR "Kind"='Private' OR "Kind"='General') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
 ADD CONSTRAINT "CK_SpaceChat_Status" CHECK ("Status"='Archived' OR "Status"='Active') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "CK_SpaceGrant_Band" CHECK ("Band"='Shared' OR "Band"='Team') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "CK_SpaceGrant_DefaultIsAgent" CHECK ("IsDefault"=FALSE OR "Kind"='Agent') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "CK_SpaceGrant_Kind" CHECK ("Kind"='KnowledgeSource' OR "Kind"='Component' OR "Kind"='Dashboard' OR "Kind"='View' OR "Kind"='Query' OR "Kind"='Action' OR "Kind"='Agent') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "CK_SpaceGrant_Mode" CHECK ("Mode"='Remove' OR "Mode"='Extend') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "CK_SpaceGrant_Scope" CHECK (NOT ("SpaceTypeID" IS NOT NULL AND "SpaceID" IS NOT NULL)) NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
 ADD CONSTRAINT "CK_SpaceItem_Band" CHECK ("Band"='Shared' OR "Band"='Team') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
 ADD CONSTRAINT "CK_SpaceItem_Promotion" CHECK ("Band"='Team' AND "PromotedAt" IS NULL AND "PromotedByUserID" IS NULL OR "Band"='Shared' AND "PromotedAt" IS NOT NULL AND "PromotedByUserID" IS NOT NULL) NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
 ADD CONSTRAINT "CK_SpaceMember_Band" CHECK ("Band"='Shared' OR "Band"='Team') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
 ADD CONSTRAINT "CK_SpaceMember_Status" CHECK ("Status"='Removed' OR "Status"='Active' OR "Status"='Invited') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
 ADD CONSTRAINT "CK_SpaceMemberPin_Kind" CHECK ("Kind"='Grant' OR "Kind"='Record') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
 ADD CONSTRAINT "CK_SpaceMemberPin_Target" CHECK ("Kind"='Record' AND "TargetEntityID" IS NOT NULL AND "TargetRecordID" IS NOT NULL AND "GrantID" IS NULL OR "Kind"='Grant' AND "GrantID" IS NOT NULL AND "TargetEntityID" IS NULL AND "TargetRecordID" IS NULL) NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
 ADD CONSTRAINT "CK_SpaceNote_Band" CHECK ("Band"='Shared' OR "Band"='Team') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
 ADD CONSTRAINT "CK_SpaceNote_PrivateIsTeam" CHECK ("Visibility"='Space' OR "Band"='Team') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
 ADD CONSTRAINT "CK_SpaceNote_Visibility" CHECK ("Visibility"='Private' OR "Visibility"='Space') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceRoleType"
 ADD CONSTRAINT "CK_SpaceRoleType_Level" CHECK ("Level">=(0) AND "MaxGrantableLevel">=(0) AND "MaxGrantableLevel"<="Level") NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
 ADD CONSTRAINT "CK_SpaceType_DefaultAgentRetrieval" CHECK ("DefaultAgentRetrieval"='ExcludedEntirely' OR "DefaultAgentRetrieval"='ExcludedFromParentScope' OR "DefaultAgentRetrieval"='Included') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
 ADD CONSTRAINT "CK_SpaceType_DefaultBand" CHECK ("DefaultBand"='Shared' OR "DefaultBand"='Team') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
 ADD CONSTRAINT "CK_SpaceType_Discoverability" CHECK ("Discoverability"='Open' OR "Discoverability"='Listed' OR "Discoverability"='Hidden') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
 ADD CONSTRAINT "CK_SpaceType_InviteApproval" CHECK ("InviteApproval"='AutoApprove' OR "InviteApproval"='Approve') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
 ADD CONSTRAINT "CK_SpaceType_JoinMode" CHECK ("JoinMode"='SelfServe' OR "JoinMode"='RequestToJoin' OR "JoinMode"='InviteOnly') NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceType"
 ADD CONSTRAINT "CK_SpaceType_MemberCap" CHECK ("MemberCap" IS NULL OR "MemberCap">(0)) NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
 ADD CONSTRAINT "CK_SpaceTypeStatus_Code" CHECK (LENGTH(ltrim(rtrim("Code")))>(0)) NOT VALID;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
 ADD CONSTRAINT "CK_SpaceTypeStatus_FrozenIsTerminal" CHECK ("IsTerminal"=TRUE OR "CanChangeAfter"=TRUE) NOT VALID;

-- Foreign keys
ALTER TABLE __mj_bizappscollaboration."ItemUse"
 ADD CONSTRAINT "FK_ItemUse_Item" FOREIGN KEY ("ItemID") REFERENCES __mj_bizappscollaboration."SpaceItem" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."ItemUse"
 ADD CONSTRAINT "FK_ItemUse_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."ItemUse"
 ADD CONSTRAINT "FK_ItemUse_User" FOREIGN KEY ("UserID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."ShareNotice"
 ADD CONSTRAINT "FK_ShareNotice_Item" FOREIGN KEY ("ItemID") REFERENCES __mj_bizappscollaboration."SpaceItem" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."ShareNotice"
 ADD CONSTRAINT "FK_ShareNotice_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."ShareNotice"
 ADD CONSTRAINT "FK_ShareNotice_User" FOREIGN KEY ("RecipientUserID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "FK_Space_Owner" FOREIGN KEY ("OwnerID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "FK_Space_Parent" FOREIGN KEY ("ParentID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "FK_Space_SpaceType" FOREIGN KEY ("SpaceTypeID") REFERENCES __mj_bizappscollaboration."SpaceType" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."Space"
 ADD CONSTRAINT "FK_Space_Status" FOREIGN KEY ("StatusID") REFERENCES __mj_bizappscollaboration."SpaceTypeStatus" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
 ADD CONSTRAINT "FK_SpaceAnchor_Entity" FOREIGN KEY ("EntityID") REFERENCES ${mjSchema}."Entity" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
 ADD CONSTRAINT "FK_SpaceAnchor_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceAnchor"
 ADD CONSTRAINT "FK_SpaceAnchor_SpaceType" FOREIGN KEY ("SpaceTypeID") REFERENCES __mj_bizappscollaboration."SpaceType" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
 ADD CONSTRAINT "FK_SpaceChat_Conversation" FOREIGN KEY ("ConversationID") REFERENCES ${mjSchema}."Conversation" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
 ADD CONSTRAINT "FK_SpaceChat_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "FK_SpaceGrant_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "FK_SpaceGrant_SpaceType" FOREIGN KEY ("SpaceTypeID") REFERENCES __mj_bizappscollaboration."SpaceType" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceGrant"
 ADD CONSTRAINT "FK_SpaceGrant_TargetEntity" FOREIGN KEY ("TargetEntityID") REFERENCES ${mjSchema}."Entity" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
 ADD CONSTRAINT "FK_SpaceItem_ArtifactVersion" FOREIGN KEY ("ArtifactVersionID") REFERENCES ${mjSchema}."ArtifactVersion" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
 ADD CONSTRAINT "FK_SpaceItem_Entity" FOREIGN KEY ("EntityID") REFERENCES ${mjSchema}."Entity" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
 ADD CONSTRAINT "FK_SpaceItem_PromotedBy" FOREIGN KEY ("PromotedByUserID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
 ADD CONSTRAINT "FK_SpaceItem_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
 ADD CONSTRAINT "FK_SpaceMember_Person" FOREIGN KEY ("PersonID") REFERENCES __mj_BizAppsCommon."Person" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
 ADD CONSTRAINT "FK_SpaceMember_Role" FOREIGN KEY ("SpaceRoleTypeID") REFERENCES __mj_bizappscollaboration."SpaceRoleType" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
 ADD CONSTRAINT "FK_SpaceMember_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMember"
 ADD CONSTRAINT "FK_SpaceMember_User" FOREIGN KEY ("UserID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
 ADD CONSTRAINT "FK_SpaceMemberPin_Grant" FOREIGN KEY ("GrantID") REFERENCES __mj_bizappscollaboration."SpaceGrant" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
 ADD CONSTRAINT "FK_SpaceMemberPin_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
 ADD CONSTRAINT "FK_SpaceMemberPin_TargetEntity" FOREIGN KEY ("TargetEntityID") REFERENCES ${mjSchema}."Entity" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceMemberPin"
 ADD CONSTRAINT "FK_SpaceMemberPin_User" FOREIGN KEY ("UserID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
 ADD CONSTRAINT "FK_SpaceNote_Author" FOREIGN KEY ("AuthorUserID") REFERENCES ${mjSchema}."User" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceNote"
 ADD CONSTRAINT "FK_SpaceNote_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE __mj_bizappscollaboration."SpaceTypeStatus"
 ADD CONSTRAINT "FK_SpaceTypeStatus_SpaceType" FOREIGN KEY ("SpaceTypeID") REFERENCES __mj_bizappscollaboration."SpaceType" ("ID") DEFERRABLE INITIALLY DEFERRED;


-- ===================== Grants =====================

DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateItemUse" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateShareNotice" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceAnchor" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceChat" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceGrant" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceItem" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMemberPin" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMember" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceNote" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceRoleType" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceTypeStatus" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceType" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpace" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteItemUse" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteShareNotice" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceAnchor" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceChat" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceGrant" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceItem" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMemberPin" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMember" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceNote" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceRoleType" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceTypeStatus" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceType" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpace" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateItemUse" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateShareNotice" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceAnchor" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceChat" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceGrant" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceItem" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMemberPin" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceNote" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceRoleType" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceTypeStatus" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceType" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpace" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwItemUses" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwShareNotices" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceAnchors" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceChats" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceGrants" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceItems" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMemberPins" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMembers" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceNotes" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceRoleTypes" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaces" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypeStatus" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypes" TO "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateItemUse" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateShareNotice" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceAnchor" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceChat" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceGrant" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceItem" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMemberPin" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMember" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceNote" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceRoleType" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceTypeStatus" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceType" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpace" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteItemUse" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteShareNotice" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceAnchor" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceChat" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceGrant" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceItem" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMemberPin" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceMember" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceNote" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceRoleType" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceTypeStatus" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpaceType" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spDeleteSpace" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateItemUse" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateShareNotice" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceAnchor" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceChat" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceGrant" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceItem" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMemberPin" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceNote" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceRoleType" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceTypeStatus" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceType" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpace" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwItemUses" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwShareNotices" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceAnchors" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceChats" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceGrants" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceItems" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMemberPins" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMembers" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceNotes" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceRoleTypes" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaces" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypeStatus" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypes" TO "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spCreateSpaceMember" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappscollaboration."spUpdateSpaceMember" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwItemUses" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwShareNotices" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceAnchors" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceChats" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceGrants" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceItems" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMemberPins" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceMembers" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceNotes" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceRoleTypes" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaces" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypeStatus" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_bizappscollaboration."vwSpaceTypes" TO "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
-- ===================== Comments =====================

-- COMMENT ON FUNCTION __mj_bizappscollaboration."fnCollaborationSpaceAndAncestors" (procedure-level comment skipped)

COMMENT ON COLUMN __mj_bizappscollaboration."ItemUse"."ItemID" IS 'The space item that was used.';

COMMENT ON COLUMN __mj_bizappscollaboration."ItemUse"."Kind" IS 'open, upload, or promote.';

COMMENT ON COLUMN __mj_bizappscollaboration."ItemUse"."SpaceID" IS 'The space the use happened in. Required so the read filter can keep the row inside spaces the caller reaches.';

COMMENT ON COLUMN __mj_bizappscollaboration."ItemUse"."UsedAt" IS 'When the use happened.';

COMMENT ON COLUMN __mj_bizappscollaboration."ItemUse"."UserID" IS 'The member who opened, uploaded, or promoted the item.';

COMMENT ON TABLE __mj_bizappscollaboration."ItemUse" IS 'A record that a member opened, uploaded, or promoted an item.';

COMMENT ON COLUMN __mj_bizappscollaboration."ShareNotice"."ItemID" IS 'The space item that was shared.';

COMMENT ON COLUMN __mj_bizappscollaboration."ShareNotice"."RecipientUserID" IS 'The member the notice is for.';

COMMENT ON COLUMN __mj_bizappscollaboration."ShareNotice"."SpaceID" IS 'The space the notice belongs to. The read filter keeps a caller inside spaces they reach.';

COMMENT ON TABLE __mj_bizappscollaboration."ShareNotice" IS 'A notice that an item in this space was shared with a member.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."EntityID" IS 'The entity of the anchored record.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."IsPrimary" IS 'The one anchor a space is found by. At most one per space.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."RecordID" IS 'The record''s key, in the canonical shape SpaceItem.RecordID uses.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."Role" IS 'What the record is to the space, in the type''s vocabulary: chapter, sponsor, event. Data reach (D28) names an anchor by this role.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."Sequence" IS 'Display order among the space''s anchors.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."SpaceID" IS 'The space.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceAnchor"."SpaceTypeID" IS 'The space''s type, denormalized so the primary-per-type index can hold; the server keeps it equal to the space''s and rewrites it when the type changes.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceAnchor" IS 'A record a space is about (D26: a space may have several). The primary anchor is the one EnsureSpaceForRecord finds a space by; one per space, and one space per (type, record) as primary.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceChat"."ArchivedOnSpaceClose" IS 'Indicates whether this space chat conversation was archived when its space was closed so it can be restored on reopen.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Band" IS 'The band that may use the grant (D31). A Team grant is not offered in a chat where anyone cannot see Team.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Bindings" IS 'JSON (SpaceGrantBindings): the target''s parameter or property names mapped to where each value comes from: an anchor by role, a column of the space, a configuration key, the user, or a literal (D27).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."IsDefault" IS 'For an Agent grant: the agent a chat at this level starts with. One per level.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Kind" IS 'Agent, Action, Query, View, Dashboard, Component or KnowledgeSource. TargetEntityID must be the kind''s entity.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Label" IS 'What the space calls the target; null uses the target''s own name.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Mode" IS 'Extend adds the target at this level; Remove takes a target granted above out of this level''s list (D30).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Sequence" IS 'Display order within the level.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."Settings" IS 'JSON (AgentGrantSettings) for an Agent grant: skills, plan mode, effort, memory writes and per-run limits, each only narrowing the agent''s own definition (D31). Null for the other kinds.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."SpaceID" IS 'The space the grant belongs to; never set together with SpaceTypeID.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."SpaceTypeID" IS 'The type the grant belongs to; null with SpaceID null is the app''s own row.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."TargetEntityID" IS 'The target''s entity: MJ: AI Agents, MJ: Actions, MJ: Queries, MJ: User Views, MJ: Dashboards, MJ: Components or MJ: Content Sources, by Kind.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceGrant"."TargetRecordID" IS 'The target record''s key.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceGrant" IS 'Something the app, a space type or a space offers in its spaces (D27''s seven kinds): an agent, an action, a query, a view, a dashboard, a component or a knowledge source, with the band that may use it, bindings from the space to the target''s parameters, and an agent''s narrowed settings. Replaces SpaceAgent, SpaceAgentSkill and SpaceKnowledgeSource.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."ArtifactVersionID" IS 'For a document in the Library: the MJ Artifact Version (ContentMode File) wrapping the MJ: Files row the item points at, so the document has a type, a viewer and versions. NULL for items that are not files. Artifact Permissions are not used by the Library; the roster is the one sharing model.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."Band" IS 'Team (working material, not in the client-facing agent scope) or Shared (promoted, with an actor and a timestamp).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."EntityID" IS 'The entity the item points at. Same polymorphic pair TaskLink uses.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."Folder" IS 'Folder label inside the space. Null means Unfiled. Collections cannot say everyone in the space, so the folder lives on the item.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."PromotedAt" IS 'When a Shared item was promoted. Null on Team items.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."PromotedByUserID" IS 'MJ user who promoted a Shared item. Required together with PromotedAt. Null on Team items.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."RecordID" IS 'Primary key of the pointed-at record, as text, matching TaskLink.RecordID.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceItem" IS 'An item in exactly one space: EntityID + RecordID, plus Team or Shared. Unique on (EntityID, RecordID) so an item cannot have two parents.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."GrantID" IS 'For a Grant pin: the grant in force for the member''s space and band.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."Kind" IS 'Record: a record of the space by entity and key. Grant: one of the space''s grants.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."Sequence" IS 'The member''s order of pins.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."SpaceID" IS 'The space the pin is in.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."TargetEntityID" IS 'For a Record pin: the record''s entity.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."TargetRecordID" IS 'For a Record pin: the record''s key.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMemberPin"."UserID" IS 'Whose pin it is: the caller.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceMemberPin" IS 'Something a member keeps at the top of a space (B22): a record of the space (an item, a note, a task) or one of the space''s grants (a view, a dashboard, a component). The member''s own; Home lists pins from the spaces they still reach.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMember"."Band" IS 'Team or Shared. Set by the server from the role: CanSeeTeamBand seats the person on Team, otherwise Shared. The filter reads the role, not this column.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceMember"."Status" IS 'Invited, Active, or Removed. New rows start Invited unless the type auto-approves.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceMember" IS 'One roster row per user per space. Staff and outsiders are both MJ users. Status Active is the row the membership filter accepts.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceNote"."AuthorUserID" IS 'Who wrote the note: the caller on create, and the only one who edits or deletes it.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceNote"."Band" IS 'Team or Shared: who in the space may read it. A Team note moves to Shared only when the plan''s call 15 allows it.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceNote"."Body" IS 'The note''s body, Markdown.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceNote"."SpaceID" IS 'The space the note belongs to.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceNote"."Title" IS 'The note''s title.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceNote"."Visibility" IS 'Space: the band reads it. Private: the author alone, and then the band is Team.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceNote" IS 'A light note in a space (B21): the space''s own row on a band, not a library item, so the move-and-promote rules do not apply and it needs no ItemUse. Private notes are the author''s alone.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."CanContribute" IS '1 if the role may contribute content (create, update, or post items, tasks, and messages); 0 for read-only roles.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."CanInvite" IS 'Holder may invite members into a space they belong to, inside their own subtree, at or below MaxGrantableLevel.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."CanPromoteBand" IS 'Holder may move an item from Team to Shared.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."CanSeeTeamBand" IS 'Holder may read Team-band items. Shared-band items do not need this flag.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."IsOwnerRole" IS 'The role that defines ownership of a space. The engine reads the flag, not the name.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."Level" IS 'This role''s own authority. A grant must be of a role whose Level is <= the grantor''s MaxGrantableLevel.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceRoleType"."MaxGrantableLevel" IS 'Highest Level this role may grant. Always <= Level.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceRoleType" IS 'What a space member is allowed to do. The engine reads Level and the BIT flags. It never compares Code or Name.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."AgentRetrieval" IS 'An agent may quote the space''s material while it is in this status.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."CanChangeAfter" IS 'Once a space reaches this status it may still move to another; off freezes it there. A frozen status must be terminal.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."Code" IS 'The status''s key within its type: active, paused, closed, archived, or a type''s own.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."IsDefault" IS 'The status a new space of the type starts in; one per type.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."IsTerminal" IS 'Entering this status stamps Space.ClosedAt; retention and the closed views count from it. From a terminal status a space may move only to a higher Sequence, never back to an open one.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."Name" IS 'What the status is called on screen.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."NotifyMembersOnEnter" IS 'Entering this status sends the space''s "status changed" notice, one per member, through MJ''s notification chain.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."ReadOnly" IS 'Members may read but not post, upload, assign or edit while the space is in this status.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."Sequence" IS 'The definitive order of the type''s statuses, for display and for the rule that a terminal status may only move forward.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."SpaceTypeID" IS 'The type this status belongs to.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceTypeStatus"."Visible" IS 'The space is listed and reachable by its members; off hides it from everyone but its owner and staff.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceTypeStatus" IS 'A status a space type offers its spaces: Active, Paused, Closed and Archived ship for every type; a type may add its own. A space is in exactly one of its type''s statuses (Space.StatusID) and may only choose among them. The attributes say what a space in the status allows; the type''s driver may still refuse a change.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."Code" IS 'Stable metadata key. The engine does not branch on it.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."Color" IS 'Hex color code representing the space type (e.g., #0076b6).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."DefaultAgentRetrieval" IS 'Default AgentRetrieval for a new space of this type.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."DefaultAllowParentAssignees" IS 'Default AllowParentAssignees setting for new spaces of this type.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."DefaultBand" IS 'Default Team or Shared band for a new item in a space of this type.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."Discoverability" IS 'Hidden, Listed, or Open. Modelled now; the community surface that uses Listed and Open is a later release.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."IconClass" IS 'Font Awesome icon class representing the space type (e.g., fa-solid fa-compass).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."InviteApproval" IS 'Approve: a new member stays Invited until an owner of the space sets them Active. AutoApprove: the server creates the member Active. The invited person does not activate themselves.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."JoinMode" IS 'InviteOnly, RequestToJoin, or SelfServe.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."LibraryPanel" IS 'File library panel is on.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."MemberCap" IS 'Maximum members in one space of this type. Null means no cap.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."MessagingPanel" IS 'Conversation panel is on for spaces of this type.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."Name" IS 'Display name of the type.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."Vocabulary" IS 'Human noun for spaces of this type (workspace, committee, cohort, community). Open set.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceType"."WorkPanel" IS 'Task / work panel is on.';

COMMENT ON TABLE __mj_bizappscollaboration."SpaceType" IS 'Kind of space: vocabulary, which panels are on, retention and agent defaults, and how outsiders join. Behavior lives in these columns, not in code branched on the name.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."AgentRetrieval" IS 'Included, ExcludedFromParentScope, or ExcludedEntirely. A human may read a space that no agent may quote.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."AllowParentAssignees" IS '1 if participants in this space may assign people seated on ancestor spaces whose membership reaches this space; 0 to restrict assignment to seats in this space or below. Only staff may change this switch.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."BackgroundImageURL" IS 'URL of an optional hero banner or background image displayed in the space header and overview.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."ClosedAt" IS 'When this space closed. Closure is a timestamp on the sub-space, not a delete of the root.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."Color" IS 'Hex color code representing the space (e.g., #0076b6, #10b981). Overrides SpaceType.Color if set.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."IconClass" IS 'Font Awesome icon class representing the space (e.g., fa-solid fa-folder-tree, fa-solid fa-briefcase). Overrides SpaceType.IconClass if set.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."InheritsMembership" IS '1: members of this space are members of its descendants. 0: this sub-space keeps its own roster.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."Name" IS 'Designated name of the space.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."OwnerID" IS 'MJ user who owns the space.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."ParentID" IS 'Parent space. Null on a root. It does not carry the IsHierarchy flag, so CodeGen emits no path columns.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."PlannedCloseAt" IS 'Target or planned close date/time for the space. Actual closure is recorded in ClosedAt.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."StartedAt" IS 'When this space (usually a sub-space) started. The root outlives its children.';

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."StatusID" IS 'The status the space is in, one of its type''s (SpaceTypeStatus). NULL until the server stamps it: then the type''s default while ClosedAt is null, and the type''s first terminal status once ClosedAt is set, as fnCollaborationSpaceStatuses derives it.';

COMMENT ON TABLE __mj_bizappscollaboration."Space" IS 'The container. Permission boundary and agent retrieval boundary, as a tree: one root per relationship, sub-spaces for the work inside it.';

-- Extended property (could not parse)
-- EXEC sp_addextendedproperty @name = N'MS_Description', @value = N'MemberJunction: BizApps Collaboration. Spaces are the permission and retrieval boundary. Conversations, tasks, and files compose in through SpaceItem.', @level0type = N'SCHEMA', @level0name = N'__mj_bizappscollaboration';


-- ===================== Other =====================

-- Functions

-- Views

-- Procedures

-- Triggers

-- Permissions

-- =============================================================================
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================
-- CodeGen's capture, as the rows the migration stack left in MemberJunction's metadata tables on COLLAB_S1_STACK
-- (13 entities in __mj_BizAppsCollaboration), dumped by scripts/build-baseline.mjs. Role permissions here are the
-- defaults CodeGen writes for a new entity; the filters on them, the JSON types and the other roles come from metadata/.

-- [__mj].[Application]: 1 row(s)

-- End of baseline.

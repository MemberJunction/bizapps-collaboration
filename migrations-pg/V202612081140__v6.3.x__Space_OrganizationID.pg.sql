-- ============================================================================
-- MemberJunction PostgreSQL Migration
-- Converted from SQL Server using TypeScript conversion pipeline
-- ============================================================================

-- Extensions
-- None required: UUID defaults use the built-in gen_random_uuid() (PostgreSQL 13+).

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
CREATE SCHEMA IF NOT EXISTS __mj_BizAppsCollaboration;
SET search_path TO __mj_BizAppsCollaboration, public;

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

-- =============================================================================
-- Migration: V202612081140__v6.3.x__Space_OrganizationID.sql
--
-- An organization boundary on spaces. A host that serves more than one organization (an accreditor's accrediting
-- organizations, a federation's chapters) names the organization a space belongs to in Space.OrganizationID, a
-- MJ_BizApps_Common: Organizations row. Collaboration already depends on bizapps-common (mj-app.json), and SpaceMember
-- already refers to its People the same way.
--
-- A space's tree is one organization. The server refuses a sub-space of another organization (created or moved in),
-- a change of organization on a saved space, and an item moved to another organization's space.
--
-- THE BOUNDARY IS ENFORCED BY THE SERVER, NOT BY THE DATABASE. Record Access (V202612080930) maintains the
-- Membership closure from Space.ParentID and Space.InheritsMembership and never reads OrganizationID, and this
-- migration does not change that trigger or its backfill. The closure stays inside one organization only because
-- the server keeps every tree inside one. A row written around the server (direct SQL, a migration) that puts a
-- space of one organization under a space of another is still reached through the closure. Whoever stamps an
-- existing root with an organization in SQL must stamp its descendants in the same migration: the server reads a
-- space with no organization under a space with one as a boundary, and it refuses to change a saved space's value.
--
-- A space that names no organization behaves as before. Additive only.
-- =============================================================================

ALTER TABLE __mj_BizAppsCollaboration."Space"
 ADD COLUMN IF NOT EXISTS "OrganizationID" UUID NULL;

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ItemUse_ItemID" ON __mj_BizAppsCollaboration."ItemUse" ("ItemID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ItemUse_UserID" ON __mj_BizAppsCollaboration."ItemUse" ("UserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_ItemUse_SpaceID" ON __mj_BizAppsCollaboration."ItemUse" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("SpaceChatID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("ConversationID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("ConversationDetailID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("AgentRunID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("SpaceItemID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("ContentSourceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("TargetEntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" ("TargetRecordID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID" ON __mj_BizAppsCollaboration."SpaceChat" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID" ON __mj_BizAppsCollaboration."SpaceChat" ("ConversationID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID" ON __mj_BizAppsCollaboration."SpaceChat" ("OwnerUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID" ON __mj_BizAppsCollaboration."SpaceDigestCheckpoint" ("UserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID" ON __mj_BizAppsCollaboration."SpaceDigestCheckpoint" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID" ON __mj_BizAppsCollaboration."SpaceGrant" ("SpaceTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID" ON __mj_BizAppsCollaboration."SpaceGrant" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID" ON __mj_BizAppsCollaboration."SpaceGrant" ("TargetEntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID" ON __mj_BizAppsCollaboration."SpaceGrant" ("TargetRecordID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID" ON __mj_BizAppsCollaboration."SpaceItem" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_EntityID" ON __mj_BizAppsCollaboration."SpaceItem" ("EntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_RecordID" ON __mj_BizAppsCollaboration."SpaceItem" ("RecordID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID" ON __mj_BizAppsCollaboration."SpaceItem" ("PromotedByUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID" ON __mj_BizAppsCollaboration."SpaceItem" ("ArtifactVersionID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID" ON __mj_BizAppsCollaboration."SpaceMemberPin" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID" ON __mj_BizAppsCollaboration."SpaceMemberPin" ("UserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID" ON __mj_BizAppsCollaboration."SpaceMemberPin" ("TargetEntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID" ON __mj_BizAppsCollaboration."SpaceMemberPin" ("TargetRecordID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID" ON __mj_BizAppsCollaboration."SpaceMemberPin" ("GrantID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID" ON __mj_BizAppsCollaboration."SpaceMember" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_UserID" ON __mj_BizAppsCollaboration."SpaceMember" ("UserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID" ON __mj_BizAppsCollaboration."SpaceMember" ("SpaceRoleTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceMember_PersonID" ON __mj_BizAppsCollaboration."SpaceMember" ("PersonID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID" ON __mj_BizAppsCollaboration."SpaceNote" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID" ON __mj_BizAppsCollaboration."SpaceNote" ("AuthorUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID" ON __mj_BizAppsCollaboration."SpaceNoticeEvent" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID" ON __mj_BizAppsCollaboration."SpaceNoticeEvent" ("ActorUserID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID" ON __mj_BizAppsCollaboration."SpaceNoticeEvent" ("TargetEntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID" ON __mj_BizAppsCollaboration."SpaceNoticeEvent" ("TargetRecordID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID" ON __mj_BizAppsCollaboration."SpaceType" ("TargetApplicationID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_SpaceTypeID" ON __mj_BizAppsCollaboration."Space" ("SpaceTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_ParentID" ON __mj_BizAppsCollaboration."Space" ("ParentID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_OwnerID" ON __mj_BizAppsCollaboration."Space" ("OwnerID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_StatusID" ON __mj_BizAppsCollaboration."Space" ("StatusID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_Space_OrganizationID" ON __mj_BizAppsCollaboration."Space" ("OrganizationID");


-- ===================== Helper Functions (fn*) =====================

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'fnSpaceParentID_GetHierarchyMeta'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."fnSpaceParentID_GetHierarchyMeta"(
    p_RecordID UUID,
    p_ParentID UUID
)
RETURNS TABLE("RootID" UUID, "Depth" INTEGER, "Path" TEXT, "IsLeaf" BOOLEAN, "ChildCount" INTEGER) AS $$
WITH RECURSIVE CTE_Ancestors AS (
        SELECT
            "ID",
            "ParentID",
            0 AS "Depth",
            CAST('/' || CAST("ID" AS VARCHAR(36)) || '/' AS TEXT) AS "Path"
        FROM
            __mj_BizAppsCollaboration."Space"
        WHERE
            "ID" = p_RecordID

        UNION ALL

        SELECT
            p."ID",
            p."ParentID",
            c."Depth" + 1 AS "Depth",
            CAST('/' || CAST(p."ID" AS VARCHAR(36)) || c."Path" AS TEXT) AS "Path"
        FROM
            __mj_BizAppsCollaboration."Space" p
        INNER JOIN
            CTE_Ancestors c ON p."ID" = c."ParentID"
        WHERE
            c."Depth" < 100
    )
    SELECT         a."ID" AS "RootID",
        a."Depth" AS "Depth",
        a."Path" AS "Path",
        CAST(CASE WHEN ch."ChildCount" > 0 THEN 0 ELSE 1 END AS BOOLEAN) AS "IsLeaf",
        ch."ChildCount" AS "ChildCount"
    FROM
        CTE_Ancestors a
    LEFT JOIN LATERAL (
        SELECT COUNT(1) AS "ChildCount"
        FROM __mj_BizAppsCollaboration."Space"
        WHERE "ParentID" = p_RecordID
    ) ch
    ON TRUE
    WHERE
        a."ParentID" IS NULL OR p_ParentID IS NULL
    ORDER BY
        a."Depth" DESC

LIMIT 1
$$ LANGUAGE sql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'fnSpaceParentID_GetDescendants'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."fnSpaceParentID_GetDescendants"(
    p_RootID UUID,
    p_MaxDepth INTEGER = NULL
)
RETURNS TABLE("ID" UUID, "Depth" INTEGER, "Path" TEXT, "IsLeaf" BOOLEAN, "ChildCount" INTEGER) AS $$
WITH RECURSIVE CTE_Descendants AS (
        SELECT
            "ID",
            "ParentID",
            0 AS "RelativeDepth",
            CAST('/' || CAST("ID" AS VARCHAR(36)) || '/' AS TEXT) AS "Path"
        FROM
            __mj_BizAppsCollaboration."Space"
        WHERE
            "ID" = p_RootID

        UNION ALL

        SELECT
            c."ID",
            c."ParentID",
            p."RelativeDepth" + 1 AS "RelativeDepth",
            CAST(p."Path" || CAST(c."ID" AS VARCHAR(36)) || '/' AS TEXT) AS "Path"
        FROM
            __mj_BizAppsCollaboration."Space" c
        INNER JOIN
            CTE_Descendants p ON c."ParentID" = p."ID"
        WHERE
            (p_MaxDepth IS NULL OR p."RelativeDepth" < p_MaxDepth)
            AND p."RelativeDepth" < 100
    )
    SELECT
        d."ID" AS "ID",
        d."RelativeDepth" AS "Depth",
        d."Path",
        CAST(CASE WHEN EXISTS (SELECT 1 FROM __mj_BizAppsCollaboration."Space" WHERE "ParentID" = d."ID") THEN 0 ELSE 1 END AS BOOLEAN) AS "IsLeaf",
        (SELECT COUNT(1) FROM __mj_BizAppsCollaboration."Space" WHERE "ParentID" = d."ID") AS "ChildCount"
    FROM
        CTE_Descendants d
$$ LANGUAGE sql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'fnSpaceParentID_GetAncestors'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."fnSpaceParentID_GetAncestors"(
    p_RecordID UUID
)
RETURNS TABLE("ID" UUID, "LevelUp" INTEGER, "Path" TEXT) AS $$
WITH RECURSIVE CTE_Ancestors AS (
        SELECT
            "ID",
            "ParentID",
            0 AS "LevelUp",
            CAST('/' || CAST("ID" AS VARCHAR(36)) || '/' AS TEXT) AS "Path"
        FROM
            __mj_BizAppsCollaboration."Space"
        WHERE
            "ID" = p_RecordID

        UNION ALL

        SELECT
            p."ID",
            p."ParentID",
            c."LevelUp" + 1 AS "LevelUp",
            CAST('/' || CAST(p."ID" AS VARCHAR(36)) || c."Path" AS TEXT) AS "Path"
        FROM
            __mj_BizAppsCollaboration."Space" p
        INNER JOIN
            CTE_Ancestors c ON p."ID" = c."ParentID"
        WHERE
            c."LevelUp" < 100
    )
    SELECT
        a."ID" AS "ID",
        a."LevelUp",
        a."Path"
    FROM
        CTE_Ancestors a
$$ LANGUAGE sql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'fnSpaceParentID_GetRootID'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."fnSpaceParentID_GetRootID"(
    p_RecordID UUID,
    p_ParentID UUID
)
RETURNS TABLE("RootID" UUID) AS $$
WITH RECURSIVE CTE_RootParent AS (
        SELECT
            "ID",
            "ParentID",
            "ID" AS "RootParentID",
            0 AS "Depth"
        FROM
            __mj_BizAppsCollaboration."Space"
        WHERE
            "ID" = COALESCE(p_ParentID, p_RecordID)

        UNION ALL

        SELECT
            c."ID",
            c."ParentID",
            c."ID" AS "RootParentID",
            p."Depth" + 1 AS "Depth"
        FROM
            __mj_BizAppsCollaboration."Space" c
        INNER JOIN
            CTE_RootParent p ON c."ID" = p."ParentID"
        WHERE
            p."Depth" < 100
    )
    SELECT         "RootParentID" AS RootID
    FROM
        CTE_RootParent
    WHERE
        "ParentID" IS NULL
    ORDER BY
        "RootParentID"

LIMIT 1
$$ LANGUAGE sql;


-- ===================== Views =====================

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwItemUses';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwItemUses"
AS SELECT
    i.*,
    "MJUser_UserID"."Name" AS "User",
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space"
FROM
    __mj_BizAppsCollaboration."ItemUse" AS i
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    i."UserID" = "MJUser_UserID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwShareNotices';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwShareNotices"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_RecipientUserID"."Name" AS "RecipientUser"
FROM
    __mj_BizAppsCollaboration."ShareNotice" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceAgentSourceReceipts';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "mjBizAppsCollaborationSpaceChat_SpaceChatID"."Name" AS "SpaceChat",
    "MJConversation_ConversationID"."Name" AS "Conversation",
    "MJConversationDetail_ConversationDetailID"."ExternalID" AS "ConversationDetail",
    "MJAIAgentRun_AgentRunID"."RunName" AS "AgentRun",
    "MJContentSource_ContentSourceID"."Name" AS "ContentSource",
    "MJEntity_TargetEntityID"."Name" AS "TargetEntity"
FROM
    __mj_BizAppsCollaboration."SpaceAgentSourceReceipt" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceChat" AS "mjBizAppsCollaborationSpaceChat_SpaceChatID"
  ON
    s."SpaceChatID" = "mjBizAppsCollaborationSpaceChat_SpaceChatID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."Conversation" AS "MJConversation_ConversationID"
  ON
    s."ConversationID" = "MJConversation_ConversationID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."ConversationDetail" AS "MJConversationDetail_ConversationDetailID"
  ON
    s."ConversationDetailID" = "MJConversationDetail_ConversationDetailID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."AIAgentRun" AS "MJAIAgentRun_AgentRunID"
  ON
    s."AgentRunID" = "MJAIAgentRun_AgentRunID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."ContentSource" AS "MJContentSource_ContentSourceID"
  ON
    s."ContentSourceID" = "MJContentSource_ContentSourceID"."ID"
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceAnchors';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceAnchors"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "MJEntity_EntityID"."Name" AS "Entity"
FROM
    __mj_BizAppsCollaboration."SpaceAnchor" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
LEFT OUTER JOIN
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceChats';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceChats"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJConversation_ConversationID"."Name" AS "Conversation",
    "MJUser_OwnerUserID"."Name" AS "OwnerUser"
FROM
    __mj_BizAppsCollaboration."SpaceChat" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."Conversation" AS "MJConversation_ConversationID"
  ON
    s."ConversationID" = "MJConversation_ConversationID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_OwnerUserID"
  ON
    s."OwnerUserID" = "MJUser_OwnerUserID"."ID"$vsql$;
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceDigestCheckpoints';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints"
AS SELECT
    s.*,
    "MJUser_UserID"."Name" AS "User",
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space"
FROM
    __mj_BizAppsCollaboration."SpaceDigestCheckpoint" AS s
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    s."UserID" = "MJUser_UserID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"$vsql$;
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceGrants';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceGrants"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJEntity_TargetEntityID"."Name" AS "TargetEntity"
FROM
    __mj_BizAppsCollaboration."SpaceGrant" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceItems';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceItems"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJEntity_EntityID"."Name" AS "Entity",
    "MJUser_PromotedByUserID"."Name" AS "PromotedByUser",
    "MJArtifactVersion_ArtifactVersionID"."Name" AS "ArtifactVersion"
FROM
    __mj_BizAppsCollaboration."SpaceItem" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceMemberPins';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceMemberPins"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_UserID"."Name" AS "User",
    "MJEntity_TargetEntityID"."Name" AS "TargetEntity"
FROM
    __mj_BizAppsCollaboration."SpaceMemberPin" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceMembers';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceMembers"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_UserID"."Name" AS "User",
    "mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID"."Name" AS "SpaceRoleType",
    "mjBizAppsCommonPerson_PersonID"."DisplayName" AS "Person"
FROM
    __mj_BizAppsCollaboration."SpaceMember" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    s."UserID" = "MJUser_UserID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceRoleType" AS "mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID"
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceNotes';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceNotes"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_AuthorUserID"."Name" AS "AuthorUser"
FROM
    __mj_BizAppsCollaboration."SpaceNote" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceNoticeEvents';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceNoticeEvents"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_ActorUserID"."Name" AS "ActorUser",
    "MJEntity_TargetEntityID"."Name" AS "TargetEntity"
FROM
    __mj_BizAppsCollaboration."SpaceNoticeEvent" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_ActorUserID"
  ON
    s."ActorUserID" = "MJUser_ActorUserID"."ID"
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceNoticeWatermarks';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_UserID"."Name" AS "User"
FROM
    __mj_BizAppsCollaboration."SpaceNoticeWatermark" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_UserID"
  ON
    s."UserID" = "MJUser_UserID"."ID"$vsql$;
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceTypeStatus';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceTypeStatus"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType"
FROM
    __mj_BizAppsCollaboration."SpaceTypeStatus" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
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

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaceTypes';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaceTypes"
AS SELECT
    s.*,
    "MJApplication_TargetApplicationID"."Name" AS "TargetApplication"
FROM
    __mj_BizAppsCollaboration."SpaceType" AS s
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
  v_target_schema CONSTANT TEXT := '__mj_BizAppsCollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaces';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaces"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "mjBizAppsCollaborationSpace_ParentID"."Name" AS "Parent",
    "MJUser_OwnerID"."Name" AS "Owner",
    "mjBizAppsCollaborationSpaceTypeStatus_StatusID"."Name" AS "Status",
    "mjBizAppsCommonOrganization_OrganizationID"."Name" AS "Organization",
    "hier_ParentID"."RootID" AS "RootParentID",
    "hier_ParentID"."Depth" AS "ParentIDDepth",
    "hier_ParentID"."Path" AS "ParentIDPath",
    "hier_ParentID"."IsLeaf" AS "ParentIDIsLeaf",
    "hier_ParentID"."ChildCount" AS "ParentIDChildCount"
FROM
    __mj_BizAppsCollaboration."Space" AS s
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_ParentID"
  ON
    s."ParentID" = "mjBizAppsCollaborationSpace_ParentID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_OwnerID"
  ON
    s."OwnerID" = "MJUser_OwnerID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceTypeStatus" AS "mjBizAppsCollaborationSpaceTypeStatus_StatusID"
  ON
    s."StatusID" = "mjBizAppsCollaborationSpaceTypeStatus_StatusID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCommon."Organization" AS "mjBizAppsCommonOrganization_OrganizationID"
  ON
    s."OrganizationID" = "mjBizAppsCommonOrganization_OrganizationID"."ID"
LEFT JOIN LATERAL (SELECT * FROM __mj_BizAppsCollaboration."fnSpaceParentID_GetHierarchyMeta"(s."ID", s."ParentID")) AS "hier_ParentID"
    ON TRUE$vsql$;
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

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateItemUse'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateItemUse"(
    IN p_ID UUID DEFAULT NULL,
    IN p_ItemID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_UsedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_Kind VARCHAR(20) DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwItemUses" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."ItemUse"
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
                p_ID,
                p_ItemID,
                p_UserID,
                p_UsedAt,
                p_Kind,
                p_SpaceID
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."ItemUse"
            (
                "ItemID",
                "UserID",
                "UsedAt",
                "Kind",
                "SpaceID"
            )
        VALUES
            (
                p_ItemID,
                p_UserID,
                p_UsedAt,
                p_Kind,
                p_SpaceID
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwItemUses" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateItemUse'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse"(
    IN p_ID UUID,
    IN p_ItemID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_UsedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_Kind VARCHAR(20) DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwItemUses" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."ItemUse"
    SET
        "ItemID" = COALESCE(p_ItemID, "ItemID"),
        "UserID" = COALESCE(p_UserID, "UserID"),
        "UsedAt" = COALESCE(p_UsedAt, "UsedAt"),
        "Kind" = COALESCE(p_Kind, "Kind"),
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwItemUses" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwItemUses" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteItemUse'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."ItemUse"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateShareNotice'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_ItemID UUID DEFAULT NULL,
    IN p_RecipientUserID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwShareNotices" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."ShareNotice"
            (
                "ID",
                "SpaceID",
                "ItemID",
                "RecipientUserID"
            )
        VALUES
            (
                p_ID,
                p_SpaceID,
                p_ItemID,
                p_RecipientUserID
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."ShareNotice"
            (
                "SpaceID",
                "ItemID",
                "RecipientUserID"
            )
        VALUES
            (
                p_SpaceID,
                p_ItemID,
                p_RecipientUserID
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwShareNotices" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateShareNotice'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_ItemID UUID DEFAULT NULL,
    IN p_RecipientUserID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwShareNotices" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."ShareNotice"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "ItemID" = COALESCE(p_ItemID, "ItemID"),
        "RecipientUserID" = COALESCE(p_RecipientUserID, "RecipientUserID"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwShareNotices" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwShareNotices" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteShareNotice'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."ShareNotice"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceAgentSourceReceipt'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_SpaceChatID UUID DEFAULT NULL,
    IN p_ConversationID UUID DEFAULT NULL,
    IN p_ConversationDetailID UUID DEFAULT NULL,
    IN p_AgentRunID_Clear BOOLEAN DEFAULT FALSE,
    IN p_AgentRunID UUID DEFAULT NULL,
    IN p_SourceKind VARCHAR(30) DEFAULT NULL,
    IN p_SpaceItemID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceItemID UUID DEFAULT NULL,
    IN p_ContentSourceID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ContentSourceID UUID DEFAULT NULL,
    IN p_TargetEntityID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_SourceTitle VARCHAR(500) DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_WasSupplied BOOLEAN DEFAULT NULL,
    IN p_WasCited BOOLEAN DEFAULT NULL,
    IN p_RetrievalRank_Clear BOOLEAN DEFAULT FALSE,
    IN p_RetrievalRank INTEGER DEFAULT NULL,
    IN p_RelevanceScore_Clear BOOLEAN DEFAULT FALSE,
    IN p_RelevanceScore NUMERIC(12,6) DEFAULT NULL,
    IN p_RankingMode VARCHAR(20) DEFAULT NULL,
    IN p_CitationOrdinal_Clear BOOLEAN DEFAULT FALSE,
    IN p_CitationOrdinal INTEGER DEFAULT NULL,
    IN p_EstimatedTokens INTEGER DEFAULT NULL,
    IN p_WasTruncated BOOLEAN DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL,
    IN p_OriginatingScopeID_Clear BOOLEAN DEFAULT FALSE,
    IN p_OriginatingScopeID UUID DEFAULT NULL,
    IN p_OriginatingScopeName_Clear BOOLEAN DEFAULT FALSE,
    IN p_OriginatingScopeName VARCHAR(200) DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceAgentSourceReceipt"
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
                p_ID,
                p_SpaceID,
                p_SpaceChatID,
                p_ConversationID,
                p_ConversationDetailID,
                CASE WHEN p_AgentRunID_Clear = TRUE THEN NULL ELSE COALESCE(p_AgentRunID, NULL) END,
                p_SourceKind,
                CASE WHEN p_SpaceItemID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceItemID, NULL) END,
                CASE WHEN p_ContentSourceID_Clear = TRUE THEN NULL ELSE COALESCE(p_ContentSourceID, NULL) END,
                CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, NULL) END,
                CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, NULL) END,
                p_SourceTitle,
                p_Band,
                COALESCE(p_WasSupplied, TRUE),
                COALESCE(p_WasCited, FALSE),
                CASE WHEN p_RetrievalRank_Clear = TRUE THEN NULL ELSE COALESCE(p_RetrievalRank, NULL) END,
                CASE WHEN p_RelevanceScore_Clear = TRUE THEN NULL ELSE COALESCE(p_RelevanceScore, NULL) END,
                COALESCE(p_RankingMode, 'none'),
                CASE WHEN p_CitationOrdinal_Clear = TRUE THEN NULL ELSE COALESCE(p_CitationOrdinal, NULL) END,
                COALESCE(p_EstimatedTokens, 0),
                COALESCE(p_WasTruncated, FALSE),
                COALESCE(p_Sequence, 1),
                CASE WHEN p_OriginatingScopeID_Clear = TRUE THEN NULL ELSE COALESCE(p_OriginatingScopeID, NULL) END,
                CASE WHEN p_OriginatingScopeName_Clear = TRUE THEN NULL ELSE COALESCE(p_OriginatingScopeName, NULL) END
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceAgentSourceReceipt"
            (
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
                p_SpaceID,
                p_SpaceChatID,
                p_ConversationID,
                p_ConversationDetailID,
                CASE WHEN p_AgentRunID_Clear = TRUE THEN NULL ELSE COALESCE(p_AgentRunID, NULL) END,
                p_SourceKind,
                CASE WHEN p_SpaceItemID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceItemID, NULL) END,
                CASE WHEN p_ContentSourceID_Clear = TRUE THEN NULL ELSE COALESCE(p_ContentSourceID, NULL) END,
                CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, NULL) END,
                CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, NULL) END,
                p_SourceTitle,
                p_Band,
                COALESCE(p_WasSupplied, TRUE),
                COALESCE(p_WasCited, FALSE),
                CASE WHEN p_RetrievalRank_Clear = TRUE THEN NULL ELSE COALESCE(p_RetrievalRank, NULL) END,
                CASE WHEN p_RelevanceScore_Clear = TRUE THEN NULL ELSE COALESCE(p_RelevanceScore, NULL) END,
                COALESCE(p_RankingMode, 'none'),
                CASE WHEN p_CitationOrdinal_Clear = TRUE THEN NULL ELSE COALESCE(p_CitationOrdinal, NULL) END,
                COALESCE(p_EstimatedTokens, 0),
                COALESCE(p_WasTruncated, FALSE),
                COALESCE(p_Sequence, 1),
                CASE WHEN p_OriginatingScopeID_Clear = TRUE THEN NULL ELSE COALESCE(p_OriginatingScopeID, NULL) END,
                CASE WHEN p_OriginatingScopeName_Clear = TRUE THEN NULL ELSE COALESCE(p_OriginatingScopeName, NULL) END
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceAgentSourceReceipt'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_SpaceChatID UUID DEFAULT NULL,
    IN p_ConversationID UUID DEFAULT NULL,
    IN p_ConversationDetailID UUID DEFAULT NULL,
    IN p_AgentRunID_Clear BOOLEAN DEFAULT FALSE,
    IN p_AgentRunID UUID DEFAULT NULL,
    IN p_SourceKind VARCHAR(30) DEFAULT NULL,
    IN p_SpaceItemID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceItemID UUID DEFAULT NULL,
    IN p_ContentSourceID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ContentSourceID UUID DEFAULT NULL,
    IN p_TargetEntityID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_SourceTitle VARCHAR(500) DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_WasSupplied BOOLEAN DEFAULT NULL,
    IN p_WasCited BOOLEAN DEFAULT NULL,
    IN p_RetrievalRank_Clear BOOLEAN DEFAULT FALSE,
    IN p_RetrievalRank INTEGER DEFAULT NULL,
    IN p_RelevanceScore_Clear BOOLEAN DEFAULT FALSE,
    IN p_RelevanceScore NUMERIC(12,6) DEFAULT NULL,
    IN p_RankingMode VARCHAR(20) DEFAULT NULL,
    IN p_CitationOrdinal_Clear BOOLEAN DEFAULT FALSE,
    IN p_CitationOrdinal INTEGER DEFAULT NULL,
    IN p_EstimatedTokens INTEGER DEFAULT NULL,
    IN p_WasTruncated BOOLEAN DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL,
    IN p_OriginatingScopeID_Clear BOOLEAN DEFAULT FALSE,
    IN p_OriginatingScopeID UUID DEFAULT NULL,
    IN p_OriginatingScopeName_Clear BOOLEAN DEFAULT FALSE,
    IN p_OriginatingScopeName VARCHAR(200) DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceAgentSourceReceipt"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "SpaceChatID" = COALESCE(p_SpaceChatID, "SpaceChatID"),
        "ConversationID" = COALESCE(p_ConversationID, "ConversationID"),
        "ConversationDetailID" = COALESCE(p_ConversationDetailID, "ConversationDetailID"),
        "AgentRunID" = CASE WHEN p_AgentRunID_Clear = TRUE THEN NULL ELSE COALESCE(p_AgentRunID, "AgentRunID") END,
        "SourceKind" = COALESCE(p_SourceKind, "SourceKind"),
        "SpaceItemID" = CASE WHEN p_SpaceItemID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceItemID, "SpaceItemID") END,
        "ContentSourceID" = CASE WHEN p_ContentSourceID_Clear = TRUE THEN NULL ELSE COALESCE(p_ContentSourceID, "ContentSourceID") END,
        "TargetEntityID" = CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, "TargetRecordID") END,
        "SourceTitle" = COALESCE(p_SourceTitle, "SourceTitle"),
        "Band" = COALESCE(p_Band, "Band"),
        "WasSupplied" = COALESCE(p_WasSupplied, "WasSupplied"),
        "WasCited" = COALESCE(p_WasCited, "WasCited"),
        "RetrievalRank" = CASE WHEN p_RetrievalRank_Clear = TRUE THEN NULL ELSE COALESCE(p_RetrievalRank, "RetrievalRank") END,
        "RelevanceScore" = CASE WHEN p_RelevanceScore_Clear = TRUE THEN NULL ELSE COALESCE(p_RelevanceScore, "RelevanceScore") END,
        "RankingMode" = COALESCE(p_RankingMode, "RankingMode"),
        "CitationOrdinal" = CASE WHEN p_CitationOrdinal_Clear = TRUE THEN NULL ELSE COALESCE(p_CitationOrdinal, "CitationOrdinal") END,
        "EstimatedTokens" = COALESCE(p_EstimatedTokens, "EstimatedTokens"),
        "WasTruncated" = COALESCE(p_WasTruncated, "WasTruncated"),
        "Sequence" = COALESCE(p_Sequence, "Sequence"),
        "OriginatingScopeID" = CASE WHEN p_OriginatingScopeID_Clear = TRUE THEN NULL ELSE COALESCE(p_OriginatingScopeID, "OriginatingScopeID") END,
        "OriginatingScopeName" = CASE WHEN p_OriginatingScopeName_Clear = TRUE THEN NULL ELSE COALESCE(p_OriginatingScopeName, "OriginatingScopeName") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceAgentSourceReceipt'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceAgentSourceReceipt"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceAnchor'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_EntityID UUID DEFAULT NULL,
    IN p_RecordID VARCHAR(450) DEFAULT NULL,
    IN p_Role VARCHAR(100) DEFAULT NULL,
    IN p_IsPrimary BOOLEAN DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceAnchors" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceAnchor"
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
                p_ID,
                p_SpaceID,
                p_SpaceTypeID,
                p_EntityID,
                p_RecordID,
                p_Role,
                COALESCE(p_IsPrimary, FALSE),
                COALESCE(p_Sequence, 0)
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceAnchor"
            (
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
                p_SpaceID,
                p_SpaceTypeID,
                p_EntityID,
                p_RecordID,
                p_Role,
                COALESCE(p_IsPrimary, FALSE),
                COALESCE(p_Sequence, 0)
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAnchors" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceAnchor'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_EntityID UUID DEFAULT NULL,
    IN p_RecordID VARCHAR(450) DEFAULT NULL,
    IN p_Role VARCHAR(100) DEFAULT NULL,
    IN p_IsPrimary BOOLEAN DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceAnchors" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceAnchor"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "SpaceTypeID" = COALESCE(p_SpaceTypeID, "SpaceTypeID"),
        "EntityID" = COALESCE(p_EntityID, "EntityID"),
        "RecordID" = COALESCE(p_RecordID, "RecordID"),
        "Role" = COALESCE(p_Role, "Role"),
        "IsPrimary" = COALESCE(p_IsPrimary, "IsPrimary"),
        "Sequence" = COALESCE(p_Sequence, "Sequence"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAnchors" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAnchors" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceAnchor'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceAnchor"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceChat'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_ConversationID UUID DEFAULT NULL,
    IN p_Name VARCHAR(255) DEFAULT NULL,
    IN p_Subject_Clear BOOLEAN DEFAULT FALSE,
    IN p_Subject VARCHAR(500) DEFAULT NULL,
    IN p_Kind VARCHAR(50) DEFAULT NULL,
    IN p_Status VARCHAR(50) DEFAULT NULL,
    IN p_ArchivedOnSpaceClose BOOLEAN DEFAULT NULL,
    IN p_OwnerUserID_Clear BOOLEAN DEFAULT FALSE,
    IN p_OwnerUserID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceChats" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceChat"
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
                p_ID,
                p_SpaceID,
                p_ConversationID,
                p_Name,
                CASE WHEN p_Subject_Clear = TRUE THEN NULL ELSE COALESCE(p_Subject, NULL) END,
                COALESCE(p_Kind, 'General'),
                COALESCE(p_Status, 'Active'),
                COALESCE(p_ArchivedOnSpaceClose, FALSE),
                CASE WHEN p_OwnerUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_OwnerUserID, NULL) END
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceChat"
            (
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
                p_SpaceID,
                p_ConversationID,
                p_Name,
                CASE WHEN p_Subject_Clear = TRUE THEN NULL ELSE COALESCE(p_Subject, NULL) END,
                COALESCE(p_Kind, 'General'),
                COALESCE(p_Status, 'Active'),
                COALESCE(p_ArchivedOnSpaceClose, FALSE),
                CASE WHEN p_OwnerUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_OwnerUserID, NULL) END
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceChats" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceChat'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_ConversationID UUID DEFAULT NULL,
    IN p_Name VARCHAR(255) DEFAULT NULL,
    IN p_Subject_Clear BOOLEAN DEFAULT FALSE,
    IN p_Subject VARCHAR(500) DEFAULT NULL,
    IN p_Kind VARCHAR(50) DEFAULT NULL,
    IN p_Status VARCHAR(50) DEFAULT NULL,
    IN p_ArchivedOnSpaceClose BOOLEAN DEFAULT NULL,
    IN p_OwnerUserID_Clear BOOLEAN DEFAULT FALSE,
    IN p_OwnerUserID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceChats" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceChat"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "ConversationID" = COALESCE(p_ConversationID, "ConversationID"),
        "Name" = COALESCE(p_Name, "Name"),
        "Subject" = CASE WHEN p_Subject_Clear = TRUE THEN NULL ELSE COALESCE(p_Subject, "Subject") END,
        "Kind" = COALESCE(p_Kind, "Kind"),
        "Status" = COALESCE(p_Status, "Status"),
        "ArchivedOnSpaceClose" = COALESCE(p_ArchivedOnSpaceClose, "ArchivedOnSpaceClose"),
        "OwnerUserID" = CASE WHEN p_OwnerUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_OwnerUserID, "OwnerUserID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceChats" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceChats" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceChat'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceChat"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceDigestCheckpoint'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint"(
    IN p_ID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_SpaceID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_Cadence VARCHAR(20) DEFAULT NULL,
    IN p_LastDeliveredTimestamp TIMESTAMPTZ DEFAULT NULL,
    IN p_LastDeliveredRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_LastDeliveredRecordID UUID DEFAULT NULL,
    IN p_LastDeliveredAt TIMESTAMPTZ DEFAULT NULL,
    IN p_ItemsIncludedCount INTEGER DEFAULT NULL,
    IN p_Status VARCHAR(20) DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceDigestCheckpoint"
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
                p_ID,
                p_UserID,
                CASE WHEN p_SpaceID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceID, NULL) END,
                COALESCE(p_Cadence, 'Daily'),
                p_LastDeliveredTimestamp,
                CASE WHEN p_LastDeliveredRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_LastDeliveredRecordID, NULL) END,
                COALESCE(p_LastDeliveredAt, NOW()),
                COALESCE(p_ItemsIncludedCount, 0),
                COALESCE(p_Status, 'Active')
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceDigestCheckpoint"
            (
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
                p_UserID,
                CASE WHEN p_SpaceID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceID, NULL) END,
                COALESCE(p_Cadence, 'Daily'),
                p_LastDeliveredTimestamp,
                CASE WHEN p_LastDeliveredRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_LastDeliveredRecordID, NULL) END,
                COALESCE(p_LastDeliveredAt, NOW()),
                COALESCE(p_ItemsIncludedCount, 0),
                COALESCE(p_Status, 'Active')
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceDigestCheckpoint'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint"(
    IN p_ID UUID,
    IN p_UserID UUID DEFAULT NULL,
    IN p_SpaceID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_Cadence VARCHAR(20) DEFAULT NULL,
    IN p_LastDeliveredTimestamp TIMESTAMPTZ DEFAULT NULL,
    IN p_LastDeliveredRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_LastDeliveredRecordID UUID DEFAULT NULL,
    IN p_LastDeliveredAt TIMESTAMPTZ DEFAULT NULL,
    IN p_ItemsIncludedCount INTEGER DEFAULT NULL,
    IN p_Status VARCHAR(20) DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceDigestCheckpoint"
    SET
        "UserID" = COALESCE(p_UserID, "UserID"),
        "SpaceID" = CASE WHEN p_SpaceID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceID, "SpaceID") END,
        "Cadence" = COALESCE(p_Cadence, "Cadence"),
        "LastDeliveredTimestamp" = COALESCE(p_LastDeliveredTimestamp, "LastDeliveredTimestamp"),
        "LastDeliveredRecordID" = CASE WHEN p_LastDeliveredRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_LastDeliveredRecordID, "LastDeliveredRecordID") END,
        "LastDeliveredAt" = COALESCE(p_LastDeliveredAt, "LastDeliveredAt"),
        "ItemsIncludedCount" = COALESCE(p_ItemsIncludedCount, "ItemsIncludedCount"),
        "Status" = COALESCE(p_Status, "Status"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceDigestCheckpoint'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceDigestCheckpoint"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceGrant'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceTypeID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_SpaceID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_Kind VARCHAR(30) DEFAULT NULL,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_Label_Clear BOOLEAN DEFAULT FALSE,
    IN p_Label VARCHAR(200) DEFAULT NULL,
    IN p_Band VARCHAR(10) DEFAULT NULL,
    IN p_IsDefault BOOLEAN DEFAULT NULL,
    IN p_Bindings_Clear BOOLEAN DEFAULT FALSE,
    IN p_Bindings TEXT DEFAULT NULL,
    IN p_Settings_Clear BOOLEAN DEFAULT FALSE,
    IN p_Settings TEXT DEFAULT NULL,
    IN p_Mode VARCHAR(10) DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceGrants" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceGrant"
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
                p_ID,
                CASE WHEN p_SpaceTypeID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceTypeID, NULL) END,
                CASE WHEN p_SpaceID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceID, NULL) END,
                p_Kind,
                p_TargetEntityID,
                p_TargetRecordID,
                CASE WHEN p_Label_Clear = TRUE THEN NULL ELSE COALESCE(p_Label, NULL) END,
                COALESCE(p_Band, 'Shared'),
                COALESCE(p_IsDefault, FALSE),
                CASE WHEN p_Bindings_Clear = TRUE THEN NULL ELSE COALESCE(p_Bindings, NULL) END,
                CASE WHEN p_Settings_Clear = TRUE THEN NULL ELSE COALESCE(p_Settings, NULL) END,
                COALESCE(p_Mode, 'Extend'),
                COALESCE(p_Sequence, 0)
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceGrant"
            (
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
                CASE WHEN p_SpaceTypeID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceTypeID, NULL) END,
                CASE WHEN p_SpaceID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceID, NULL) END,
                p_Kind,
                p_TargetEntityID,
                p_TargetRecordID,
                CASE WHEN p_Label_Clear = TRUE THEN NULL ELSE COALESCE(p_Label, NULL) END,
                COALESCE(p_Band, 'Shared'),
                COALESCE(p_IsDefault, FALSE),
                CASE WHEN p_Bindings_Clear = TRUE THEN NULL ELSE COALESCE(p_Bindings, NULL) END,
                CASE WHEN p_Settings_Clear = TRUE THEN NULL ELSE COALESCE(p_Settings, NULL) END,
                COALESCE(p_Mode, 'Extend'),
                COALESCE(p_Sequence, 0)
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceGrants" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceGrant'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant"(
    IN p_ID UUID,
    IN p_SpaceTypeID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_SpaceID_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_Kind VARCHAR(30) DEFAULT NULL,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_Label_Clear BOOLEAN DEFAULT FALSE,
    IN p_Label VARCHAR(200) DEFAULT NULL,
    IN p_Band VARCHAR(10) DEFAULT NULL,
    IN p_IsDefault BOOLEAN DEFAULT NULL,
    IN p_Bindings_Clear BOOLEAN DEFAULT FALSE,
    IN p_Bindings TEXT DEFAULT NULL,
    IN p_Settings_Clear BOOLEAN DEFAULT FALSE,
    IN p_Settings TEXT DEFAULT NULL,
    IN p_Mode VARCHAR(10) DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceGrants" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceGrant"
    SET
        "SpaceTypeID" = CASE WHEN p_SpaceTypeID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceTypeID, "SpaceTypeID") END,
        "SpaceID" = CASE WHEN p_SpaceID_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceID, "SpaceID") END,
        "Kind" = COALESCE(p_Kind, "Kind"),
        "TargetEntityID" = COALESCE(p_TargetEntityID, "TargetEntityID"),
        "TargetRecordID" = COALESCE(p_TargetRecordID, "TargetRecordID"),
        "Label" = CASE WHEN p_Label_Clear = TRUE THEN NULL ELSE COALESCE(p_Label, "Label") END,
        "Band" = COALESCE(p_Band, "Band"),
        "IsDefault" = COALESCE(p_IsDefault, "IsDefault"),
        "Bindings" = CASE WHEN p_Bindings_Clear = TRUE THEN NULL ELSE COALESCE(p_Bindings, "Bindings") END,
        "Settings" = CASE WHEN p_Settings_Clear = TRUE THEN NULL ELSE COALESCE(p_Settings, "Settings") END,
        "Mode" = COALESCE(p_Mode, "Mode"),
        "Sequence" = COALESCE(p_Sequence, "Sequence"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceGrants" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceGrants" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceGrant'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceGrant"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceItem'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_EntityID UUID DEFAULT NULL,
    IN p_RecordID VARCHAR(450) DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_PromotedAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_PromotedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_PromotedByUserID_Clear BOOLEAN DEFAULT FALSE,
    IN p_PromotedByUserID UUID DEFAULT NULL,
    IN p_Folder_Clear BOOLEAN DEFAULT FALSE,
    IN p_Folder VARCHAR(200) DEFAULT NULL,
    IN p_ArtifactVersionID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ArtifactVersionID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceItems" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceItem"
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
                p_ID,
                p_SpaceID,
                p_EntityID,
                p_RecordID,
                p_Band,
                CASE WHEN p_PromotedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_PromotedAt, NULL) END,
                CASE WHEN p_PromotedByUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_PromotedByUserID, NULL) END,
                CASE WHEN p_Folder_Clear = TRUE THEN NULL ELSE COALESCE(p_Folder, NULL) END,
                CASE WHEN p_ArtifactVersionID_Clear = TRUE THEN NULL ELSE COALESCE(p_ArtifactVersionID, NULL) END
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceItem"
            (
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
                p_SpaceID,
                p_EntityID,
                p_RecordID,
                p_Band,
                CASE WHEN p_PromotedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_PromotedAt, NULL) END,
                CASE WHEN p_PromotedByUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_PromotedByUserID, NULL) END,
                CASE WHEN p_Folder_Clear = TRUE THEN NULL ELSE COALESCE(p_Folder, NULL) END,
                CASE WHEN p_ArtifactVersionID_Clear = TRUE THEN NULL ELSE COALESCE(p_ArtifactVersionID, NULL) END
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceItems" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceItem'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_EntityID UUID DEFAULT NULL,
    IN p_RecordID VARCHAR(450) DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_PromotedAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_PromotedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_PromotedByUserID_Clear BOOLEAN DEFAULT FALSE,
    IN p_PromotedByUserID UUID DEFAULT NULL,
    IN p_Folder_Clear BOOLEAN DEFAULT FALSE,
    IN p_Folder VARCHAR(200) DEFAULT NULL,
    IN p_ArtifactVersionID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ArtifactVersionID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceItems" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceItem"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "EntityID" = COALESCE(p_EntityID, "EntityID"),
        "RecordID" = COALESCE(p_RecordID, "RecordID"),
        "Band" = COALESCE(p_Band, "Band"),
        "PromotedAt" = CASE WHEN p_PromotedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_PromotedAt, "PromotedAt") END,
        "PromotedByUserID" = CASE WHEN p_PromotedByUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_PromotedByUserID, "PromotedByUserID") END,
        "Folder" = CASE WHEN p_Folder_Clear = TRUE THEN NULL ELSE COALESCE(p_Folder, "Folder") END,
        "ArtifactVersionID" = CASE WHEN p_ArtifactVersionID_Clear = TRUE THEN NULL ELSE COALESCE(p_ArtifactVersionID, "ArtifactVersionID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceItems" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceItems" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceItem'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceItem"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceMemberPin'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_Kind VARCHAR(20) DEFAULT NULL,
    IN p_TargetEntityID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_GrantID_Clear BOOLEAN DEFAULT FALSE,
    IN p_GrantID UUID DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceMemberPins" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceMemberPin"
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
                p_ID,
                p_SpaceID,
                p_UserID,
                p_Kind,
                CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, NULL) END,
                CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, NULL) END,
                CASE WHEN p_GrantID_Clear = TRUE THEN NULL ELSE COALESCE(p_GrantID, NULL) END,
                COALESCE(p_Sequence, 0)
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceMemberPin"
            (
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
                p_SpaceID,
                p_UserID,
                p_Kind,
                CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, NULL) END,
                CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, NULL) END,
                CASE WHEN p_GrantID_Clear = TRUE THEN NULL ELSE COALESCE(p_GrantID, NULL) END,
                COALESCE(p_Sequence, 0)
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMemberPins" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceMemberPin'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_Kind VARCHAR(20) DEFAULT NULL,
    IN p_TargetEntityID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_GrantID_Clear BOOLEAN DEFAULT FALSE,
    IN p_GrantID UUID DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceMemberPins" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceMemberPin"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "UserID" = COALESCE(p_UserID, "UserID"),
        "Kind" = COALESCE(p_Kind, "Kind"),
        "TargetEntityID" = CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, "TargetRecordID") END,
        "GrantID" = CASE WHEN p_GrantID_Clear = TRUE THEN NULL ELSE COALESCE(p_GrantID, "GrantID") END,
        "Sequence" = COALESCE(p_Sequence, "Sequence"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMemberPins" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMemberPins" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceMemberPin'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceMemberPin"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceMember'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_SpaceRoleTypeID UUID DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_Status VARCHAR(20) DEFAULT NULL,
    IN p_SyncSource_Clear BOOLEAN DEFAULT FALSE,
    IN p_SyncSource VARCHAR(100) DEFAULT NULL,
    IN p_PersonID_Clear BOOLEAN DEFAULT FALSE,
    IN p_PersonID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceMembers" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceMember"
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
                p_ID,
                p_SpaceID,
                p_UserID,
                p_SpaceRoleTypeID,
                p_Band,
                COALESCE(p_Status, 'Invited'),
                CASE WHEN p_SyncSource_Clear = TRUE THEN NULL ELSE COALESCE(p_SyncSource, NULL) END,
                CASE WHEN p_PersonID_Clear = TRUE THEN NULL ELSE COALESCE(p_PersonID, NULL) END
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceMember"
            (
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
                p_SpaceID,
                p_UserID,
                p_SpaceRoleTypeID,
                p_Band,
                COALESCE(p_Status, 'Invited'),
                CASE WHEN p_SyncSource_Clear = TRUE THEN NULL ELSE COALESCE(p_SyncSource, NULL) END,
                CASE WHEN p_PersonID_Clear = TRUE THEN NULL ELSE COALESCE(p_PersonID, NULL) END
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMembers" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceMember'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_SpaceRoleTypeID UUID DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_Status VARCHAR(20) DEFAULT NULL,
    IN p_SyncSource_Clear BOOLEAN DEFAULT FALSE,
    IN p_SyncSource VARCHAR(100) DEFAULT NULL,
    IN p_PersonID_Clear BOOLEAN DEFAULT FALSE,
    IN p_PersonID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceMembers" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceMember"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "UserID" = COALESCE(p_UserID, "UserID"),
        "SpaceRoleTypeID" = COALESCE(p_SpaceRoleTypeID, "SpaceRoleTypeID"),
        "Band" = COALESCE(p_Band, "Band"),
        "Status" = COALESCE(p_Status, "Status"),
        "SyncSource" = CASE WHEN p_SyncSource_Clear = TRUE THEN NULL ELSE COALESCE(p_SyncSource, "SyncSource") END,
        "PersonID" = CASE WHEN p_PersonID_Clear = TRUE THEN NULL ELSE COALESCE(p_PersonID, "PersonID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMembers" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMembers" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceMember'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceMember"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceNote'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_Title VARCHAR(200) DEFAULT NULL,
    IN p_Body_Clear BOOLEAN DEFAULT FALSE,
    IN p_Body TEXT DEFAULT NULL,
    IN p_Band VARCHAR(10) DEFAULT NULL,
    IN p_Visibility VARCHAR(10) DEFAULT NULL,
    IN p_AuthorUserID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceNotes" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceNote"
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
                p_ID,
                p_SpaceID,
                p_Title,
                CASE WHEN p_Body_Clear = TRUE THEN NULL ELSE COALESCE(p_Body, NULL) END,
                COALESCE(p_Band, 'Team'),
                COALESCE(p_Visibility, 'Space'),
                p_AuthorUserID
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceNote"
            (
                "SpaceID",
                "Title",
                "Body",
                "Band",
                "Visibility",
                "AuthorUserID"
            )
        VALUES
            (
                p_SpaceID,
                p_Title,
                CASE WHEN p_Body_Clear = TRUE THEN NULL ELSE COALESCE(p_Body, NULL) END,
                COALESCE(p_Band, 'Team'),
                COALESCE(p_Visibility, 'Space'),
                p_AuthorUserID
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNotes" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceNote'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_Title VARCHAR(200) DEFAULT NULL,
    IN p_Body_Clear BOOLEAN DEFAULT FALSE,
    IN p_Body TEXT DEFAULT NULL,
    IN p_Band VARCHAR(10) DEFAULT NULL,
    IN p_Visibility VARCHAR(10) DEFAULT NULL,
    IN p_AuthorUserID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceNotes" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceNote"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "Title" = COALESCE(p_Title, "Title"),
        "Body" = CASE WHEN p_Body_Clear = TRUE THEN NULL ELSE COALESCE(p_Body, "Body") END,
        "Band" = COALESCE(p_Band, "Band"),
        "Visibility" = COALESCE(p_Visibility, "Visibility"),
        "AuthorUserID" = COALESCE(p_AuthorUserID, "AuthorUserID"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNotes" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNotes" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceNote'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceNote"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceNoticeEvent'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_ActorUserID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ActorUserID UUID DEFAULT NULL,
    IN p_EventKind VARCHAR(50) DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_Title VARCHAR(500) DEFAULT NULL,
    IN p_Body_Clear BOOLEAN DEFAULT FALSE,
    IN p_Body TEXT DEFAULT NULL,
    IN p_TargetEntityID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_MetadataJSON_Clear BOOLEAN DEFAULT FALSE,
    IN p_MetadataJSON TEXT DEFAULT NULL,
    IN p_EventTimestamp TIMESTAMPTZ DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceNoticeEvents" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceNoticeEvent"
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
                p_ID,
                p_SpaceID,
                CASE WHEN p_ActorUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_ActorUserID, NULL) END,
                p_EventKind,
                COALESCE(p_Band, 'Shared'),
                p_Title,
                CASE WHEN p_Body_Clear = TRUE THEN NULL ELSE COALESCE(p_Body, NULL) END,
                CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, NULL) END,
                CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, NULL) END,
                CASE WHEN p_MetadataJSON_Clear = TRUE THEN NULL ELSE COALESCE(p_MetadataJSON, NULL) END,
                COALESCE(p_EventTimestamp, NOW())
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceNoticeEvent"
            (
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
                p_SpaceID,
                CASE WHEN p_ActorUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_ActorUserID, NULL) END,
                p_EventKind,
                COALESCE(p_Band, 'Shared'),
                p_Title,
                CASE WHEN p_Body_Clear = TRUE THEN NULL ELSE COALESCE(p_Body, NULL) END,
                CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, NULL) END,
                CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, NULL) END,
                CASE WHEN p_MetadataJSON_Clear = TRUE THEN NULL ELSE COALESCE(p_MetadataJSON, NULL) END,
                COALESCE(p_EventTimestamp, NOW())
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeEvents" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceNoticeEvent'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_ActorUserID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ActorUserID UUID DEFAULT NULL,
    IN p_EventKind VARCHAR(50) DEFAULT NULL,
    IN p_Band VARCHAR(20) DEFAULT NULL,
    IN p_Title VARCHAR(500) DEFAULT NULL,
    IN p_Body_Clear BOOLEAN DEFAULT FALSE,
    IN p_Body TEXT DEFAULT NULL,
    IN p_TargetEntityID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetEntityID UUID DEFAULT NULL,
    IN p_TargetRecordID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetRecordID VARCHAR(450) DEFAULT NULL,
    IN p_MetadataJSON_Clear BOOLEAN DEFAULT FALSE,
    IN p_MetadataJSON TEXT DEFAULT NULL,
    IN p_EventTimestamp TIMESTAMPTZ DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceNoticeEvents" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceNoticeEvent"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "ActorUserID" = CASE WHEN p_ActorUserID_Clear = TRUE THEN NULL ELSE COALESCE(p_ActorUserID, "ActorUserID") END,
        "EventKind" = COALESCE(p_EventKind, "EventKind"),
        "Band" = COALESCE(p_Band, "Band"),
        "Title" = COALESCE(p_Title, "Title"),
        "Body" = CASE WHEN p_Body_Clear = TRUE THEN NULL ELSE COALESCE(p_Body, "Body") END,
        "TargetEntityID" = CASE WHEN p_TargetEntityID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetEntityID, "TargetEntityID") END,
        "TargetRecordID" = CASE WHEN p_TargetRecordID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetRecordID, "TargetRecordID") END,
        "MetadataJSON" = CASE WHEN p_MetadataJSON_Clear = TRUE THEN NULL ELSE COALESCE(p_MetadataJSON, "MetadataJSON") END,
        "EventTimestamp" = COALESCE(p_EventTimestamp, "EventTimestamp"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeEvents" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeEvents" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceNoticeEvent'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceNoticeEvent"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceNoticeWatermark'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_LastReadEventTimestamp TIMESTAMPTZ DEFAULT NULL,
    IN p_LastReadEventID_Clear BOOLEAN DEFAULT FALSE,
    IN p_LastReadEventID UUID DEFAULT NULL,
    IN p_LastReadAt TIMESTAMPTZ DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceNoticeWatermark"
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
                p_ID,
                p_SpaceID,
                p_UserID,
                p_LastReadEventTimestamp,
                CASE WHEN p_LastReadEventID_Clear = TRUE THEN NULL ELSE COALESCE(p_LastReadEventID, NULL) END,
                COALESCE(p_LastReadAt, NOW())
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceNoticeWatermark"
            (
                "SpaceID",
                "UserID",
                "LastReadEventTimestamp",
                "LastReadEventID",
                "LastReadAt"
            )
        VALUES
            (
                p_SpaceID,
                p_UserID,
                p_LastReadEventTimestamp,
                CASE WHEN p_LastReadEventID_Clear = TRUE THEN NULL ELSE COALESCE(p_LastReadEventID, NULL) END,
                COALESCE(p_LastReadAt, NOW())
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceNoticeWatermark'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark"(
    IN p_ID UUID,
    IN p_SpaceID UUID DEFAULT NULL,
    IN p_UserID UUID DEFAULT NULL,
    IN p_LastReadEventTimestamp TIMESTAMPTZ DEFAULT NULL,
    IN p_LastReadEventID_Clear BOOLEAN DEFAULT FALSE,
    IN p_LastReadEventID UUID DEFAULT NULL,
    IN p_LastReadAt TIMESTAMPTZ DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceNoticeWatermark"
    SET
        "SpaceID" = COALESCE(p_SpaceID, "SpaceID"),
        "UserID" = COALESCE(p_UserID, "UserID"),
        "LastReadEventTimestamp" = COALESCE(p_LastReadEventTimestamp, "LastReadEventTimestamp"),
        "LastReadEventID" = CASE WHEN p_LastReadEventID_Clear = TRUE THEN NULL ELSE COALESCE(p_LastReadEventID, "LastReadEventID") END,
        "LastReadAt" = COALESCE(p_LastReadAt, "LastReadAt"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceNoticeWatermark'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceNoticeWatermark"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceRoleType'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType"(
    IN p_ID UUID,
    IN p_Code VARCHAR(40) DEFAULT NULL,
    IN p_Name VARCHAR(200) DEFAULT NULL,
    IN p_Description_Clear BOOLEAN DEFAULT FALSE,
    IN p_Description TEXT DEFAULT NULL,
    IN p_Level INTEGER DEFAULT NULL,
    IN p_MaxGrantableLevel INTEGER DEFAULT NULL,
    IN p_CanInvite BOOLEAN DEFAULT NULL,
    IN p_CanPromoteBand BOOLEAN DEFAULT NULL,
    IN p_CanSeeTeamBand BOOLEAN DEFAULT NULL,
    IN p_IsOwnerRole BOOLEAN DEFAULT NULL,
    IN p_DisplayRank INTEGER DEFAULT NULL,
    IN p_IsActive BOOLEAN DEFAULT NULL,
    IN p_CanContribute BOOLEAN DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceRoleTypes" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceRoleType"
    SET
        "Code" = COALESCE(p_Code, "Code"),
        "Name" = COALESCE(p_Name, "Name"),
        "Description" = CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, "Description") END,
        "Level" = COALESCE(p_Level, "Level"),
        "MaxGrantableLevel" = COALESCE(p_MaxGrantableLevel, "MaxGrantableLevel"),
        "CanInvite" = COALESCE(p_CanInvite, "CanInvite"),
        "CanPromoteBand" = COALESCE(p_CanPromoteBand, "CanPromoteBand"),
        "CanSeeTeamBand" = COALESCE(p_CanSeeTeamBand, "CanSeeTeamBand"),
        "IsOwnerRole" = COALESCE(p_IsOwnerRole, "IsOwnerRole"),
        "DisplayRank" = COALESCE(p_DisplayRank, "DisplayRank"),
        "IsActive" = COALESCE(p_IsActive, "IsActive"),
        "CanContribute" = COALESCE(p_CanContribute, "CanContribute"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceRoleTypes" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceRoleTypes" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceTypeStatus'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_Code VARCHAR(40) DEFAULT NULL,
    IN p_Name VARCHAR(100) DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL,
    IN p_IsDefault BOOLEAN DEFAULT NULL,
    IN p_ReadOnly BOOLEAN DEFAULT NULL,
    IN p_Visible BOOLEAN DEFAULT NULL,
    IN p_AgentRetrieval BOOLEAN DEFAULT NULL,
    IN p_CanChangeAfter BOOLEAN DEFAULT NULL,
    IN p_NotifyMembersOnEnter BOOLEAN DEFAULT NULL,
    IN p_IsTerminal BOOLEAN DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceTypeStatus" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceTypeStatus"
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
                p_ID,
                p_SpaceTypeID,
                p_Code,
                p_Name,
                p_Sequence,
                COALESCE(p_IsDefault, FALSE),
                COALESCE(p_ReadOnly, FALSE),
                COALESCE(p_Visible, TRUE),
                COALESCE(p_AgentRetrieval, TRUE),
                COALESCE(p_CanChangeAfter, TRUE),
                COALESCE(p_NotifyMembersOnEnter, FALSE),
                COALESCE(p_IsTerminal, FALSE)
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceTypeStatus"
            (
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
                p_SpaceTypeID,
                p_Code,
                p_Name,
                p_Sequence,
                COALESCE(p_IsDefault, FALSE),
                COALESCE(p_ReadOnly, FALSE),
                COALESCE(p_Visible, TRUE),
                COALESCE(p_AgentRetrieval, TRUE),
                COALESCE(p_CanChangeAfter, TRUE),
                COALESCE(p_NotifyMembersOnEnter, FALSE),
                COALESCE(p_IsTerminal, FALSE)
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypeStatus" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceTypeStatus'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus"(
    IN p_ID UUID,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_Code VARCHAR(40) DEFAULT NULL,
    IN p_Name VARCHAR(100) DEFAULT NULL,
    IN p_Sequence INTEGER DEFAULT NULL,
    IN p_IsDefault BOOLEAN DEFAULT NULL,
    IN p_ReadOnly BOOLEAN DEFAULT NULL,
    IN p_Visible BOOLEAN DEFAULT NULL,
    IN p_AgentRetrieval BOOLEAN DEFAULT NULL,
    IN p_CanChangeAfter BOOLEAN DEFAULT NULL,
    IN p_NotifyMembersOnEnter BOOLEAN DEFAULT NULL,
    IN p_IsTerminal BOOLEAN DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceTypeStatus" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceTypeStatus"
    SET
        "SpaceTypeID" = COALESCE(p_SpaceTypeID, "SpaceTypeID"),
        "Code" = COALESCE(p_Code, "Code"),
        "Name" = COALESCE(p_Name, "Name"),
        "Sequence" = COALESCE(p_Sequence, "Sequence"),
        "IsDefault" = COALESCE(p_IsDefault, "IsDefault"),
        "ReadOnly" = COALESCE(p_ReadOnly, "ReadOnly"),
        "Visible" = COALESCE(p_Visible, "Visible"),
        "AgentRetrieval" = COALESCE(p_AgentRetrieval, "AgentRetrieval"),
        "CanChangeAfter" = COALESCE(p_CanChangeAfter, "CanChangeAfter"),
        "NotifyMembersOnEnter" = COALESCE(p_NotifyMembersOnEnter, "NotifyMembersOnEnter"),
        "IsTerminal" = COALESCE(p_IsTerminal, "IsTerminal"),
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypeStatus" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypeStatus" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceTypeStatus'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceTypeStatus"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpaceType'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType"(
    IN p_ID UUID DEFAULT NULL,
    IN p_Code VARCHAR(40) DEFAULT NULL,
    IN p_Name VARCHAR(200) DEFAULT NULL,
    IN p_Description_Clear BOOLEAN DEFAULT FALSE,
    IN p_Description TEXT DEFAULT NULL,
    IN p_Vocabulary VARCHAR(50) DEFAULT NULL,
    IN p_Discoverability VARCHAR(20) DEFAULT NULL,
    IN p_JoinMode VARCHAR(20) DEFAULT NULL,
    IN p_MessagingPanel BOOLEAN DEFAULT NULL,
    IN p_LibraryPanel BOOLEAN DEFAULT NULL,
    IN p_WorkPanel BOOLEAN DEFAULT NULL,
    IN p_DefaultAgentRetrieval VARCHAR(30) DEFAULT NULL,
    IN p_DefaultBand VARCHAR(20) DEFAULT NULL,
    IN p_InviteApproval VARCHAR(20) DEFAULT NULL,
    IN p_MemberCap_Clear BOOLEAN DEFAULT FALSE,
    IN p_MemberCap INTEGER DEFAULT NULL,
    IN p_DisplayRank INTEGER DEFAULT NULL,
    IN p_IsActive BOOLEAN DEFAULT NULL,
    IN p_DefaultAllowParentAssignees BOOLEAN DEFAULT NULL,
    IN p_IconClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_IconClass VARCHAR(100) DEFAULT NULL,
    IN p_Color_Clear BOOLEAN DEFAULT FALSE,
    IN p_Color VARCHAR(50) DEFAULT NULL,
    IN p_ServerDriverClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_ServerDriverClass VARCHAR(255) DEFAULT NULL,
    IN p_UIDriverClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_UIDriverClass VARCHAR(255) DEFAULT NULL,
    IN p_SpaceExtensionEntity_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceExtensionEntity VARCHAR(255) DEFAULT NULL,
    IN p_Configuration_Clear BOOLEAN DEFAULT FALSE,
    IN p_Configuration TEXT DEFAULT NULL,
    IN p_TargetApplicationID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetApplicationID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceTypes" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceType"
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
                "TargetApplicationID"
            )
        VALUES
            (
                p_ID,
                p_Code,
                p_Name,
                CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, NULL) END,
                p_Vocabulary,
                COALESCE(p_Discoverability, 'Hidden'),
                COALESCE(p_JoinMode, 'InviteOnly'),
                COALESCE(p_MessagingPanel, TRUE),
                COALESCE(p_LibraryPanel, FALSE),
                COALESCE(p_WorkPanel, FALSE),
                COALESCE(p_DefaultAgentRetrieval, 'Included'),
                COALESCE(p_DefaultBand, 'Team'),
                COALESCE(p_InviteApproval, 'Approve'),
                CASE WHEN p_MemberCap_Clear = TRUE THEN NULL ELSE COALESCE(p_MemberCap, NULL) END,
                COALESCE(p_DisplayRank, 0),
                COALESCE(p_IsActive, TRUE),
                COALESCE(p_DefaultAllowParentAssignees, TRUE),
                CASE WHEN p_IconClass_Clear = TRUE THEN NULL ELSE COALESCE(p_IconClass, NULL) END,
                CASE WHEN p_Color_Clear = TRUE THEN NULL ELSE COALESCE(p_Color, NULL) END,
                CASE WHEN p_ServerDriverClass_Clear = TRUE THEN NULL ELSE COALESCE(p_ServerDriverClass, NULL) END,
                CASE WHEN p_UIDriverClass_Clear = TRUE THEN NULL ELSE COALESCE(p_UIDriverClass, NULL) END,
                CASE WHEN p_SpaceExtensionEntity_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceExtensionEntity, NULL) END,
                CASE WHEN p_Configuration_Clear = TRUE THEN NULL ELSE COALESCE(p_Configuration, NULL) END,
                CASE WHEN p_TargetApplicationID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetApplicationID, NULL) END
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceType"
            (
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
                "TargetApplicationID"
            )
        VALUES
            (
                p_Code,
                p_Name,
                CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, NULL) END,
                p_Vocabulary,
                COALESCE(p_Discoverability, 'Hidden'),
                COALESCE(p_JoinMode, 'InviteOnly'),
                COALESCE(p_MessagingPanel, TRUE),
                COALESCE(p_LibraryPanel, FALSE),
                COALESCE(p_WorkPanel, FALSE),
                COALESCE(p_DefaultAgentRetrieval, 'Included'),
                COALESCE(p_DefaultBand, 'Team'),
                COALESCE(p_InviteApproval, 'Approve'),
                CASE WHEN p_MemberCap_Clear = TRUE THEN NULL ELSE COALESCE(p_MemberCap, NULL) END,
                COALESCE(p_DisplayRank, 0),
                COALESCE(p_IsActive, TRUE),
                COALESCE(p_DefaultAllowParentAssignees, TRUE),
                CASE WHEN p_IconClass_Clear = TRUE THEN NULL ELSE COALESCE(p_IconClass, NULL) END,
                CASE WHEN p_Color_Clear = TRUE THEN NULL ELSE COALESCE(p_Color, NULL) END,
                CASE WHEN p_ServerDriverClass_Clear = TRUE THEN NULL ELSE COALESCE(p_ServerDriverClass, NULL) END,
                CASE WHEN p_UIDriverClass_Clear = TRUE THEN NULL ELSE COALESCE(p_UIDriverClass, NULL) END,
                CASE WHEN p_SpaceExtensionEntity_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceExtensionEntity, NULL) END,
                CASE WHEN p_Configuration_Clear = TRUE THEN NULL ELSE COALESCE(p_Configuration, NULL) END,
                CASE WHEN p_TargetApplicationID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetApplicationID, NULL) END
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypes" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpaceType'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType"(
    IN p_ID UUID,
    IN p_Code VARCHAR(40) DEFAULT NULL,
    IN p_Name VARCHAR(200) DEFAULT NULL,
    IN p_Description_Clear BOOLEAN DEFAULT FALSE,
    IN p_Description TEXT DEFAULT NULL,
    IN p_Vocabulary VARCHAR(50) DEFAULT NULL,
    IN p_Discoverability VARCHAR(20) DEFAULT NULL,
    IN p_JoinMode VARCHAR(20) DEFAULT NULL,
    IN p_MessagingPanel BOOLEAN DEFAULT NULL,
    IN p_LibraryPanel BOOLEAN DEFAULT NULL,
    IN p_WorkPanel BOOLEAN DEFAULT NULL,
    IN p_DefaultAgentRetrieval VARCHAR(30) DEFAULT NULL,
    IN p_DefaultBand VARCHAR(20) DEFAULT NULL,
    IN p_InviteApproval VARCHAR(20) DEFAULT NULL,
    IN p_MemberCap_Clear BOOLEAN DEFAULT FALSE,
    IN p_MemberCap INTEGER DEFAULT NULL,
    IN p_DisplayRank INTEGER DEFAULT NULL,
    IN p_IsActive BOOLEAN DEFAULT NULL,
    IN p_DefaultAllowParentAssignees BOOLEAN DEFAULT NULL,
    IN p_IconClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_IconClass VARCHAR(100) DEFAULT NULL,
    IN p_Color_Clear BOOLEAN DEFAULT FALSE,
    IN p_Color VARCHAR(50) DEFAULT NULL,
    IN p_ServerDriverClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_ServerDriverClass VARCHAR(255) DEFAULT NULL,
    IN p_UIDriverClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_UIDriverClass VARCHAR(255) DEFAULT NULL,
    IN p_SpaceExtensionEntity_Clear BOOLEAN DEFAULT FALSE,
    IN p_SpaceExtensionEntity VARCHAR(255) DEFAULT NULL,
    IN p_Configuration_Clear BOOLEAN DEFAULT FALSE,
    IN p_Configuration TEXT DEFAULT NULL,
    IN p_TargetApplicationID_Clear BOOLEAN DEFAULT FALSE,
    IN p_TargetApplicationID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaceTypes" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."SpaceType"
    SET
        "Code" = COALESCE(p_Code, "Code"),
        "Name" = COALESCE(p_Name, "Name"),
        "Description" = CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, "Description") END,
        "Vocabulary" = COALESCE(p_Vocabulary, "Vocabulary"),
        "Discoverability" = COALESCE(p_Discoverability, "Discoverability"),
        "JoinMode" = COALESCE(p_JoinMode, "JoinMode"),
        "MessagingPanel" = COALESCE(p_MessagingPanel, "MessagingPanel"),
        "LibraryPanel" = COALESCE(p_LibraryPanel, "LibraryPanel"),
        "WorkPanel" = COALESCE(p_WorkPanel, "WorkPanel"),
        "DefaultAgentRetrieval" = COALESCE(p_DefaultAgentRetrieval, "DefaultAgentRetrieval"),
        "DefaultBand" = COALESCE(p_DefaultBand, "DefaultBand"),
        "InviteApproval" = COALESCE(p_InviteApproval, "InviteApproval"),
        "MemberCap" = CASE WHEN p_MemberCap_Clear = TRUE THEN NULL ELSE COALESCE(p_MemberCap, "MemberCap") END,
        "DisplayRank" = COALESCE(p_DisplayRank, "DisplayRank"),
        "IsActive" = COALESCE(p_IsActive, "IsActive"),
        "DefaultAllowParentAssignees" = COALESCE(p_DefaultAllowParentAssignees, "DefaultAllowParentAssignees"),
        "IconClass" = CASE WHEN p_IconClass_Clear = TRUE THEN NULL ELSE COALESCE(p_IconClass, "IconClass") END,
        "Color" = CASE WHEN p_Color_Clear = TRUE THEN NULL ELSE COALESCE(p_Color, "Color") END,
        "ServerDriverClass" = CASE WHEN p_ServerDriverClass_Clear = TRUE THEN NULL ELSE COALESCE(p_ServerDriverClass, "ServerDriverClass") END,
        "UIDriverClass" = CASE WHEN p_UIDriverClass_Clear = TRUE THEN NULL ELSE COALESCE(p_UIDriverClass, "UIDriverClass") END,
        "SpaceExtensionEntity" = CASE WHEN p_SpaceExtensionEntity_Clear = TRUE THEN NULL ELSE COALESCE(p_SpaceExtensionEntity, "SpaceExtensionEntity") END,
        "Configuration" = CASE WHEN p_Configuration_Clear = TRUE THEN NULL ELSE COALESCE(p_Configuration, "Configuration") END,
        "TargetApplicationID" = CASE WHEN p_TargetApplicationID_Clear = TRUE THEN NULL ELSE COALESCE(p_TargetApplicationID, "TargetApplicationID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypes" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypes" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpaceType'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."SpaceType"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spCreateSpace'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpace"(
    IN p_ID UUID DEFAULT NULL,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_ParentID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ParentID UUID DEFAULT NULL,
    IN p_Name VARCHAR(200) DEFAULT NULL,
    IN p_Description_Clear BOOLEAN DEFAULT FALSE,
    IN p_Description TEXT DEFAULT NULL,
    IN p_OwnerID UUID DEFAULT NULL,
    IN p_InheritsMembership BOOLEAN DEFAULT NULL,
    IN p_AgentRetrieval VARCHAR(30) DEFAULT NULL,
    IN p_StartedAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_StartedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_ClosedAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_ClosedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_AllowParentAssignees BOOLEAN DEFAULT NULL,
    IN p_PlannedCloseAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_PlannedCloseAt TIMESTAMPTZ DEFAULT NULL,
    IN p_IconClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_IconClass VARCHAR(100) DEFAULT NULL,
    IN p_Color_Clear BOOLEAN DEFAULT FALSE,
    IN p_Color VARCHAR(50) DEFAULT NULL,
    IN p_BackgroundImageURL_Clear BOOLEAN DEFAULT FALSE,
    IN p_BackgroundImageURL VARCHAR(1000) DEFAULT NULL,
    IN p_Configuration_Clear BOOLEAN DEFAULT FALSE,
    IN p_Configuration TEXT DEFAULT NULL,
    IN p_StatusID_Clear BOOLEAN DEFAULT FALSE,
    IN p_StatusID UUID DEFAULT NULL,
    IN p_ImageURL_Clear BOOLEAN DEFAULT FALSE,
    IN p_ImageURL TEXT DEFAULT NULL,
    IN p_OrganizationID_Clear BOOLEAN DEFAULT FALSE,
    IN p_OrganizationID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaces" AS
$$
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."Space"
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
                "OrganizationID"
            )
        VALUES
            (
                p_ID,
                p_SpaceTypeID,
                CASE WHEN p_ParentID_Clear = TRUE THEN NULL ELSE COALESCE(p_ParentID, NULL) END,
                p_Name,
                CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, NULL) END,
                p_OwnerID,
                COALESCE(p_InheritsMembership, FALSE),
                COALESCE(p_AgentRetrieval, 'Included'),
                CASE WHEN p_StartedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_StartedAt, NULL) END,
                CASE WHEN p_ClosedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_ClosedAt, NULL) END,
                COALESCE(p_AllowParentAssignees, TRUE),
                CASE WHEN p_PlannedCloseAt_Clear = TRUE THEN NULL ELSE COALESCE(p_PlannedCloseAt, NULL) END,
                CASE WHEN p_IconClass_Clear = TRUE THEN NULL ELSE COALESCE(p_IconClass, NULL) END,
                CASE WHEN p_Color_Clear = TRUE THEN NULL ELSE COALESCE(p_Color, NULL) END,
                CASE WHEN p_BackgroundImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_BackgroundImageURL, NULL) END,
                CASE WHEN p_Configuration_Clear = TRUE THEN NULL ELSE COALESCE(p_Configuration, NULL) END,
                CASE WHEN p_StatusID_Clear = TRUE THEN NULL ELSE COALESCE(p_StatusID, NULL) END,
                CASE WHEN p_ImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_ImageURL, NULL) END,
                CASE WHEN p_OrganizationID_Clear = TRUE THEN NULL ELSE COALESCE(p_OrganizationID, NULL) END
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."Space"
            (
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
                "OrganizationID"
            )
        VALUES
            (
                p_SpaceTypeID,
                CASE WHEN p_ParentID_Clear = TRUE THEN NULL ELSE COALESCE(p_ParentID, NULL) END,
                p_Name,
                CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, NULL) END,
                p_OwnerID,
                COALESCE(p_InheritsMembership, FALSE),
                COALESCE(p_AgentRetrieval, 'Included'),
                CASE WHEN p_StartedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_StartedAt, NULL) END,
                CASE WHEN p_ClosedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_ClosedAt, NULL) END,
                COALESCE(p_AllowParentAssignees, TRUE),
                CASE WHEN p_PlannedCloseAt_Clear = TRUE THEN NULL ELSE COALESCE(p_PlannedCloseAt, NULL) END,
                CASE WHEN p_IconClass_Clear = TRUE THEN NULL ELSE COALESCE(p_IconClass, NULL) END,
                CASE WHEN p_Color_Clear = TRUE THEN NULL ELSE COALESCE(p_Color, NULL) END,
                CASE WHEN p_BackgroundImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_BackgroundImageURL, NULL) END,
                CASE WHEN p_Configuration_Clear = TRUE THEN NULL ELSE COALESCE(p_Configuration, NULL) END,
                CASE WHEN p_StatusID_Clear = TRUE THEN NULL ELSE COALESCE(p_StatusID, NULL) END,
                CASE WHEN p_ImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_ImageURL, NULL) END,
                CASE WHEN p_OrganizationID_Clear = TRUE THEN NULL ELSE COALESCE(p_OrganizationID, NULL) END
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaces" WHERE "ID" = p_ID;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spUpdateSpace'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spUpdateSpace"(
    IN p_ID UUID,
    IN p_SpaceTypeID UUID DEFAULT NULL,
    IN p_ParentID_Clear BOOLEAN DEFAULT FALSE,
    IN p_ParentID UUID DEFAULT NULL,
    IN p_Name VARCHAR(200) DEFAULT NULL,
    IN p_Description_Clear BOOLEAN DEFAULT FALSE,
    IN p_Description TEXT DEFAULT NULL,
    IN p_OwnerID UUID DEFAULT NULL,
    IN p_InheritsMembership BOOLEAN DEFAULT NULL,
    IN p_AgentRetrieval VARCHAR(30) DEFAULT NULL,
    IN p_StartedAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_StartedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_ClosedAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_ClosedAt TIMESTAMPTZ DEFAULT NULL,
    IN p_AllowParentAssignees BOOLEAN DEFAULT NULL,
    IN p_PlannedCloseAt_Clear BOOLEAN DEFAULT FALSE,
    IN p_PlannedCloseAt TIMESTAMPTZ DEFAULT NULL,
    IN p_IconClass_Clear BOOLEAN DEFAULT FALSE,
    IN p_IconClass VARCHAR(100) DEFAULT NULL,
    IN p_Color_Clear BOOLEAN DEFAULT FALSE,
    IN p_Color VARCHAR(50) DEFAULT NULL,
    IN p_BackgroundImageURL_Clear BOOLEAN DEFAULT FALSE,
    IN p_BackgroundImageURL VARCHAR(1000) DEFAULT NULL,
    IN p_Configuration_Clear BOOLEAN DEFAULT FALSE,
    IN p_Configuration TEXT DEFAULT NULL,
    IN p_StatusID_Clear BOOLEAN DEFAULT FALSE,
    IN p_StatusID UUID DEFAULT NULL,
    IN p_ImageURL_Clear BOOLEAN DEFAULT FALSE,
    IN p_ImageURL TEXT DEFAULT NULL,
    IN p_OrganizationID_Clear BOOLEAN DEFAULT FALSE,
    IN p_OrganizationID UUID DEFAULT NULL
)
RETURNS SETOF __mj_BizAppsCollaboration."vwSpaces" AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
UPDATE
        __mj_BizAppsCollaboration."Space"
    SET
        "SpaceTypeID" = COALESCE(p_SpaceTypeID, "SpaceTypeID"),
        "ParentID" = CASE WHEN p_ParentID_Clear = TRUE THEN NULL ELSE COALESCE(p_ParentID, "ParentID") END,
        "Name" = COALESCE(p_Name, "Name"),
        "Description" = CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, "Description") END,
        "OwnerID" = COALESCE(p_OwnerID, "OwnerID"),
        "InheritsMembership" = COALESCE(p_InheritsMembership, "InheritsMembership"),
        "AgentRetrieval" = COALESCE(p_AgentRetrieval, "AgentRetrieval"),
        "StartedAt" = CASE WHEN p_StartedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_StartedAt, "StartedAt") END,
        "ClosedAt" = CASE WHEN p_ClosedAt_Clear = TRUE THEN NULL ELSE COALESCE(p_ClosedAt, "ClosedAt") END,
        "AllowParentAssignees" = COALESCE(p_AllowParentAssignees, "AllowParentAssignees"),
        "PlannedCloseAt" = CASE WHEN p_PlannedCloseAt_Clear = TRUE THEN NULL ELSE COALESCE(p_PlannedCloseAt, "PlannedCloseAt") END,
        "IconClass" = CASE WHEN p_IconClass_Clear = TRUE THEN NULL ELSE COALESCE(p_IconClass, "IconClass") END,
        "Color" = CASE WHEN p_Color_Clear = TRUE THEN NULL ELSE COALESCE(p_Color, "Color") END,
        "BackgroundImageURL" = CASE WHEN p_BackgroundImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_BackgroundImageURL, "BackgroundImageURL") END,
        "Configuration" = CASE WHEN p_Configuration_Clear = TRUE THEN NULL ELSE COALESCE(p_Configuration, "Configuration") END,
        "StatusID" = CASE WHEN p_StatusID_Clear = TRUE THEN NULL ELSE COALESCE(p_StatusID, "StatusID") END,
        "ImageURL" = CASE WHEN p_ImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_ImageURL, "ImageURL") END,
        "OrganizationID" = CASE WHEN p_OrganizationID_Clear = TRUE THEN NULL ELSE COALESCE(p_OrganizationID, "OrganizationID") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaces" WHERE 1=0;
    ELSE
        RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaces" WHERE "ID" = p_ID;
    END IF;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE r record;
BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc
           WHERE proname = 'spDeleteSpace'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spDeleteSpace"(
    IN p_ID UUID
)
RETURNS TABLE("_result_id" UUID) AS
$$
DECLARE
    _v_row_count INTEGER;
BEGIN
DELETE FROM
        __mj_BizAppsCollaboration."Space"
    WHERE
        "ID" = p_ID;

    GET DIAGNOSTICS _v_row_count = ROW_COUNT;

    IF _v_row_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "_result_id";
    ELSE
        RETURN QUERY SELECT p_ID::UUID AS "_result_id";
    END IF;
END;
$$ LANGUAGE plpgsql;


-- ===================== Triggers =====================

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateItemUse_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateItemUse" ON __mj_BizAppsCollaboration."ItemUse";
CREATE TRIGGER "trgUpdateItemUse"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."ItemUse"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateItemUse_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateShareNotice_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateShareNotice" ON __mj_BizAppsCollaboration."ShareNotice";
CREATE TRIGGER "trgUpdateShareNotice"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."ShareNotice"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateShareNotice_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceAgentSourceReceipt_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceAgentSourceReceipt" ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt";
CREATE TRIGGER "trgUpdateSpaceAgentSourceReceipt"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceAgentSourceReceipt"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceAgentSourceReceipt_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceAnchor_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceAnchor" ON __mj_BizAppsCollaboration."SpaceAnchor";
CREATE TRIGGER "trgUpdateSpaceAnchor"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceAnchor"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceAnchor_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceChat_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceChat" ON __mj_BizAppsCollaboration."SpaceChat";
CREATE TRIGGER "trgUpdateSpaceChat"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceChat"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceChat_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceDigestCheckpoint_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceDigestCheckpoint" ON __mj_BizAppsCollaboration."SpaceDigestCheckpoint";
CREATE TRIGGER "trgUpdateSpaceDigestCheckpoint"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceDigestCheckpoint"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceDigestCheckpoint_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceGrant_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceGrant" ON __mj_BizAppsCollaboration."SpaceGrant";
CREATE TRIGGER "trgUpdateSpaceGrant"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceGrant"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceGrant_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceItem_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceItem" ON __mj_BizAppsCollaboration."SpaceItem";
CREATE TRIGGER "trgUpdateSpaceItem"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceItem"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceItem_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceMemberPin_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceMemberPin" ON __mj_BizAppsCollaboration."SpaceMemberPin";
CREATE TRIGGER "trgUpdateSpaceMemberPin"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceMemberPin"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceMemberPin_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceMember_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceMember" ON __mj_BizAppsCollaboration."SpaceMember";
CREATE TRIGGER "trgUpdateSpaceMember"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceMember"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceMember_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceNote_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceNote" ON __mj_BizAppsCollaboration."SpaceNote";
CREATE TRIGGER "trgUpdateSpaceNote"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceNote"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceNote_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceNoticeEvent_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceNoticeEvent" ON __mj_BizAppsCollaboration."SpaceNoticeEvent";
CREATE TRIGGER "trgUpdateSpaceNoticeEvent"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceNoticeEvent"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceNoticeEvent_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceNoticeWatermark_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceNoticeWatermark" ON __mj_BizAppsCollaboration."SpaceNoticeWatermark";
CREATE TRIGGER "trgUpdateSpaceNoticeWatermark"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceNoticeWatermark"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceNoticeWatermark_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceRoleType_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceRoleType" ON __mj_BizAppsCollaboration."SpaceRoleType";
CREATE TRIGGER "trgUpdateSpaceRoleType"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceRoleType"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceRoleType_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceTypeStatus_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceTypeStatus" ON __mj_BizAppsCollaboration."SpaceTypeStatus";
CREATE TRIGGER "trgUpdateSpaceTypeStatus"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceTypeStatus"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceTypeStatus_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceType_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpaceType" ON __mj_BizAppsCollaboration."SpaceType";
CREATE TRIGGER "trgUpdateSpaceType"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."SpaceType"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpaceType_func"();

CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpace_func"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trgUpdateSpace" ON __mj_BizAppsCollaboration."Space";
CREATE TRIGGER "trgUpdateSpace"
    BEFORE UPDATE ON __mj_BizAppsCollaboration."Space"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_BizAppsCollaboration."trgUpdateSpace_func"();


-- ===================== Data (INSERT/UPDATE/DELETE) =====================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '811116ba-e5ab-4efe-bb22-c0b365ae1467' OR ("EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND "Name" = 'RecordUUID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        '811116ba-e5ab-4efe-bb22-c0b365ae1467',
        '41165FEC-A52B-469A-A880-3B108C39A65E', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Items"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'),
        'RecordUUID',
        'Record UUID',
        'Persisted computed UUID extracted deterministically from RecordID (raw UUID or ''ID|<uuid>'' CompositeKey format) for indexed RecordAccessGrant projections and lookups.',
        'UUID',
        16,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        TRUE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '26ab62a0-1ec2-4664-a9c6-1de58253bbfe' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'OrganizationID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        '26ab62a0-1ec2-4664-a9c6-1de58253bbfe',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'OrganizationID',
        'Organization ID',
        'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, and the value does not change once the space is saved.',
        'UUID',
        16,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        TRUE,
        FALSE,
        FALSE,
        'C70448F9-9792-41D7-A82C-784B66429D54',
        'ID',
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('e8443f13-5da6-43eb-81ab-3c01268b7ad1', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'UQ_SpaceType_Code', 'Code', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('20129992-75a6-41ab-8d24-b96114b3f8a5', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Default', 'SpaceTypeID', '([IsDefault]=TRUE)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('3ab616a8-df16-4fa6-8b4b-f6d41bcffa24', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Code', 'SpaceTypeID,Code', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('4180429a-e933-43ab-8a46-f3ade0e93fff', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Sequence', 'SpaceTypeID,Sequence', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('4b819a4d-afc0-464f-894f-c8f4386029a7', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Grant', 'SpaceID,UserID,GrantID', '([Kind]=N''Grant'')');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('6d582d4d-9ece-4e94-8639-c9523783c2de', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Record', 'SpaceID,UserID,TargetEntityID,TargetRecordID', '([Kind]=N''Record'')');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('5a5c937a-4633-4f1a-8af0-cdb788dab35a', '41165FEC-A52B-469A-A880-3B108C39A65E', 'UQ_SpaceItem_Space_Entity_Record', 'SpaceID,EntityID,RecordID', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('4746d207-1abb-4a82-a1c0-c806cfc9f53f', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Primary', 'SpaceID', '([IsPrimary]=TRUE)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('26fefcfe-758e-419a-8c1d-9e76dabe8e5b', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_PrimaryPerType', 'SpaceTypeID,EntityID,RecordID', '([IsPrimary]=TRUE)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('d3a4587a-71c6-4b84-9e75-aa5857e92af1', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Space_Entity_Record_Role', 'SpaceID,EntityID,RecordID,Role', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('5859cf0d-6555-4336-ac8b-a189abbe7644', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_App', 'Kind,TargetEntityID,TargetRecordID', '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('9bf33bc2-db21-4fde-9192-b729e9bfd981', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_App', 'Kind', '([IsDefault]=TRUE AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('8864fd1b-394f-4738-a858-add6a633da83', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Space', 'SpaceID', '([IsDefault]=TRUE AND [SpaceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('58f2ce42-7aff-4d5b-9598-969b6f475895', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Type', 'SpaceTypeID', '([IsDefault]=TRUE AND [SpaceTypeID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('7fdc49e1-20d8-4de6-ae65-d1b6fb9bd16c', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Space', 'SpaceID,Kind,TargetEntityID,TargetRecordID', '([SpaceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('1782bff1-eceb-4e6f-bde8-fcd9de543967', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Type', 'SpaceTypeID,Kind,TargetEntityID,TargetRecordID', '([SpaceTypeID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('676f12ec-d4c8-438f-b09f-751fd117c2bf', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource', 'ConversationDetailID,ContentSourceID', '([ContentSourceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('ef7a5a2b-c25d-4c9d-aca4-4c2ca877e458', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem', 'ConversationDetailID,SpaceItemID', '([SpaceItemID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('7217e29d-8e90-482f-8f63-9f1fab4e91ef', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'UQ_SpaceMember_Space_User', 'SpaceID,UserID', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('1fed22bf-f9cf-43e7-a710-7e2f7326d140', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'UQ_SpaceNoticeWatermark_Space_User', 'SpaceID,UserID', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('e4981377-e3c7-4ce0-9483-e512cbe9bfd7', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Global_Cadence', 'UserID,Cadence', '([SpaceID] IS NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('9cda4a3e-f4af-4ea8-9883-205b52472ef3', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Space_Cadence', 'UserID,SpaceID,Cadence', '([SpaceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('102bedfd-7e3c-4bb3-800b-d00b88fdbc07', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'UQ_SpaceRoleType_Code', 'Code', NULL);

/* SQL text to sync entity indexes (100 added, 0 updated, 0 removed) */

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1ea7f95c-17fd-4448-83e0-de8d9e24e7db', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '29c909e4-290e-4aa5-8efc-a9f2a7f1c233', ei."ID", '0C007C4F-3020-465B-A756-05565FBBADC0', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '3505ea5f-4076-4477-836b-78daa216a06e', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'PK_SpaceType', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing."Name" = 'PK_SpaceType');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '62d9c130-0f4f-4b09-8a2c-9a8842979e8c', ei."ID", '3A2EEDB6-3FB0-49A2-AD53-7ABBF5F1BB27', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei."Name" = 'PK_SpaceType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'bcc06d73-5118-4ceb-9942-b6a60d74d995', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'UQ_SpaceType_Code', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing."Name" = 'UQ_SpaceType_Code');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'fd2bd614-161f-489f-a558-74723a83f8f9', ei."ID", '255C898B-8CA4-4C6F-950F-46397676F60C', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei."Name" = 'UQ_SpaceType_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0045cfb2-ed63-42a6-92f6-ad5f3397e4e4', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2e4ccab6-e9df-4a31-81c7-2d53e5a15eaf', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1a2a8d32-0dea-48a8-b52e-172bc0d03072', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'PK_SpaceTypeStatus', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'PK_SpaceTypeStatus');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3ccb6e58-4aaa-4f86-ad8d-004237433c20', ei."ID", '2748D3DC-84FD-453B-ABAC-0F9EBDD32CEF', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'PK_SpaceTypeStatus' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9c224733-7da7-4540-af6c-ddc44260d034', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Default', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'UQ_SpaceTypeStatus_Default');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '228cb468-fa52-4a86-8888-d92737bf9f99', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Default' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5eea1e2b-8e33-4f81-a21b-40cda41db0f0', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Code', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'UQ_SpaceTypeStatus_Type_Code');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '19b1af16-6689-4a1c-bb99-ea2b0ad80f3b', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e589e3b3-3810-46de-8a6d-3c090cb87c0f', ei."ID", 'FE2FE2A2-B6B4-464D-A325-D9B1AA38AD2E', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '821b6fd7-cc17-4f41-8bbb-279730ab2a31', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Sequence', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'UQ_SpaceTypeStatus_Type_Sequence');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c14d3d3e-d1be-4627-8664-4f598e9fe5d9', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Sequence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6e6c54c4-370d-4277-8748-3360a6f0d3d2', ei."ID", '5E75EFBA-C997-40EC-A0A5-2836F845780B', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Sequence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5bb503ba-8712-4294-85f6-5796c1d06e7d', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6129cdcb-6715-4cc2-89d1-a69bbc571d41', ei."ID", '174948A1-7C29-4022-A28E-2408F55341BC', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '52929d4a-eb5e-469e-aa7d-69ca42e0bef7', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'da678457-42da-47e1-8135-a1f2aea8aa5f', ei."ID", '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e1f2f8ef-e692-445b-b1d5-aefef9c3ea14', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7028da96-8dd1-401b-b48c-ed759ba2d1d6', ei."ID", '6851483E-7F66-4721-96FA-C929F5A4B360', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c16c094b-cf02-4e48-bc83-20daba596ab5', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd05abd1c-7175-4733-9ae8-dea655a0c7af', ei."ID", '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0b060f50-b81f-408e-a65c-97f820b68dae', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'PK_SpaceMemberPin', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'PK_SpaceMemberPin');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e1a8ec7d-31bc-45b4-bcab-381d8849e6a8', ei."ID", 'E556A94C-DC78-47DA-9313-5F299A4B2840', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'PK_SpaceMemberPin' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e42c9e18-f4ea-428a-9d86-6e06d93bc3eb', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Grant', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([Kind]=N''Grant'')', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'UQ_SpaceMemberPin_Grant');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5c9d2acc-d78e-41f2-901f-6494359d625d', ei."ID", '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Grant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '93493075-7f07-45ec-88aa-5231ed27847c', ei."ID", '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Grant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4179d315-e555-40bb-972c-d9bee7b89f26', ei."ID", '174948A1-7C29-4022-A28E-2408F55341BC', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Grant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a5b4d70c-5dcb-43d7-b641-a57adf7c37c3', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Record', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([Kind]=N''Record'')', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'UQ_SpaceMemberPin_Record');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '82ae2f2f-c2c1-4649-ae79-2a3a3f4af28c', ei."ID", '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1580bbf1-9eac-4ba3-9c9b-ae8a3f0f9ce6', ei."ID", '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1fa35b66-a525-4ffe-a082-1953e46e1903', ei."ID", '6851483E-7F66-4721-96FA-C929F5A4B360', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2eaf58e1-e515-4258-88ec-8fc186adc103', ei."ID", 'A4B6E207-6E4D-4650-8C58-BB70B2804594', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'd2dd7c61-8893-47ec-9f51-c30e92892449', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4a7b3256-be02-4712-89e2-7adb2dd20f7a', ei."ID", 'B536E74F-D6BA-481F-B8DE-D2AB2619669B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a6eb04cb-3186-4f1b-88a3-cacfec5046e4', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ab704df8-bdb3-4771-ab12-0f09455b61c7', ei."ID", '83607058-BC03-4A4F-8283-064F88A6824E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9b7bd394-92c0-4755-a01c-c721ab55b0ed', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '20b6c55f-4c42-4a76-b4ad-5ebf8d3bef91', ei."ID", 'E6794A01-1526-40A6-A1AE-BE4940B6A495', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c5fd9caf-74bb-42ce-8454-c07a26cade29', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'PK_ItemUse', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'PK_ItemUse');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '30ee0e1c-746b-46fa-9e58-8b4b9acb4a31', ei."ID", '933F62A7-C2E6-430A-B91B-348E77A991D9', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'PK_ItemUse' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7ecf57da-e042-4c3f-bea6-426188078abf', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_OwnerID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_OwnerID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '371d7034-2efa-4283-9680-f1481d782aea', ei."ID", '99904068-14A3-4618-B955-20CA18EE5047', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_OwnerID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c9446742-a72e-44ff-acf5-52a37e2db502', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_ParentID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_ParentID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '36f95f21-82f3-4006-b01d-715546366604', ei."ID", '5948F19F-70AA-49F4-BB6B-1FB059507477', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_ParentID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '27d20572-d6e1-4289-9fac-0ea83bf08075', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c7734846-6194-4d3a-9b7f-a897e10e87eb', ei."ID", '63D37354-8FC7-4262-B12E-3A7929A14519', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '39ca9c63-693f-4c51-8bfe-a26a1fa8bd4e', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_StatusID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_StatusID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1fb05566-9ec1-44a3-b6fa-fe3defa615c4', ei."ID", '0AF47B63-DA30-4680-8091-E06BE3F2C0B5', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_StatusID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '33a5da4a-15d8-4a0c-80f4-027dd39bb303', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'PK_Space', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'PK_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '69661dc8-341e-42af-aad2-1a70f4fbfb53', ei."ID", '2B846791-1E9F-4D9A-A270-071F9DA35B86', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'PK_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9bd869a6-aaab-4aff-980b-0bec3e2af405', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd3619d09-9bca-47ef-97c2-fa1c311c828b', ei."ID", '0A0C811B-7A58-4B90-B5F9-A67D4D06C706', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8f919a57-a9e6-4eb8-b2eb-dac69226aa8f', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '95ebe310-5dd9-4992-ada6-ce7b410b62b6', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'd5a158b2-4f3c-4e8f-8ac3-7026e7f15e36', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4f10289c-8c64-45c0-9c3e-ca4cce25ebc3', ei."ID", '311EF033-BF80-43B2-8BBB-7313D717F872', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '13cfbf95-5153-4e8d-867c-929ee986a024', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4c47e1f1-1765-494a-bb73-a729a5ecbbd5', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '3d72dce9-5c93-4f1c-a24e-fa2341220883', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_SpaceItem_EntityID_RecordUUID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_SpaceItem_EntityID_RecordUUID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '0e12afb6-aa22-4bd7-af10-8111b4601fb9', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3f1952d6-3c03-40af-b167-37797e3813c8', ei."ID", '811116BA-E5AB-4EFE-BB22-C0B365AE1467', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '24fc9e33-6985-4638-8646-3865aa7d0537', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 3, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2e1ab0ea-f3e1-4bfa-a2f0-ead8eaf042f8', ei."ID", 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', NULL, 4, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '317ce011-d1a1-4393-bc44-709687fc681b', ei."ID", '0A0C811B-7A58-4B90-B5F9-A67D4D06C706', NULL, 5, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 5);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'f5394f9d-338a-4a5f-8a99-ba4cfacfc206', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IX_SpaceItem_Entity_Record', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IX_SpaceItem_Entity_Record');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '18bb7b88-94cd-4904-b059-7e2d47180cc3', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5134f601-19e1-4222-9bfb-66d71469a6cb', ei."ID", '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '349a17aa-f198-46a5-951a-dc123b766849', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 3, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2630d3e8-a1fc-40f8-bb7b-97ef316ec554', ei."ID", 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', NULL, 4, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4909a1df-7eab-4e67-bcae-fd1678c2967d', '41165FEC-A52B-469A-A880-3B108C39A65E', 'PK_SpaceItem', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'PK_SpaceItem');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1c863fe3-5741-4c35-9e79-83dc2958982d', ei."ID", 'DA6FF4EB-D3D4-4F9D-9853-0473A63AA885', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'PK_SpaceItem' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '38d2f7c1-d31a-4fd4-a1ec-71dc83532502', '41165FEC-A52B-469A-A880-3B108C39A65E', 'UQ_SpaceItem_Space_Entity_Record', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'UQ_SpaceItem_Space_Entity_Record');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8c65dc6f-6367-4251-9792-4cd57156363e', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'UQ_SpaceItem_Space_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '51a708e8-6fd5-4c00-a88c-0e19b9d0debc', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'UQ_SpaceItem_Space_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd6e35c07-f892-4268-8cc3-773f1ab840b6', ei."ID", '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'UQ_SpaceItem_Space_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'fbf6ff81-fc7a-4f7d-b493-c899377ba2ba', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9c2c53b3-f410-4add-b01c-244a4b19ac04', ei."ID", '06F163A0-715A-4648-BD10-E716BDB75B95', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '19976cac-7b6e-476f-9621-33408d5c9fb1', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd2652481-d8c3-4221-9329-ec1c780d5646', ei."ID", '8C38B0D4-537D-427F-84C9-E79917F11B72', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'acf127ee-9044-41aa-a2c2-1a59219e92fc', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5b3211c2-45ac-4144-b612-4279c820ecb2', ei."ID", '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '39d685b0-69ee-4c0c-b4bc-14d2d8fb1ca3', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'PK_SpaceChat', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'PK_SpaceChat');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ada0515a-f2ab-40c3-a471-bd5d40ec371f', ei."ID", '5C95E84F-EABD-4A47-B67D-3FD86979EC07', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'PK_SpaceChat' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'd45a1e44-46fb-45b7-a375-175dc3276f1c', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '97d56bb8-e24a-457e-a5e2-85937ac210f7', ei."ID", 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'aa75daf2-6a9a-45d1-ad62-c9c5bca096fe', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '79862e30-b8ec-4cf4-b294-cf6d5a97548d', ei."ID", '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '2485845a-8f6e-4480-9177-aad6393c702b', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2a290203-4087-45bc-b552-deb9b3bc951c', ei."ID", '0DDF6F20-20ED-4C75-B444-73206EB07BAE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ad03377d-bd53-4f20-8b92-d35953b96531', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'PK_SpaceAnchor', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'PK_SpaceAnchor');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '587abebb-6793-477b-bdfc-ef810f62f923', ei."ID", '6FC4047C-6D66-4FAC-8D60-D5791524572A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'PK_SpaceAnchor' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5ef0429a-a704-4d3b-8a75-2eefd3e58b6c', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Primary', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsPrimary]=TRUE)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'UQ_SpaceAnchor_Primary');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6f2e4b7e-866e-4839-a49b-bbaba84f43d1', ei."ID", '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Primary' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '851f7ed0-8b92-4eef-b148-a50b0bf65fa6', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_PrimaryPerType', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsPrimary]=TRUE)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'UQ_SpaceAnchor_PrimaryPerType');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9791e37e-665e-42d0-8e52-4b35334d4e50', ei."ID", '0DDF6F20-20ED-4C75-B444-73206EB07BAE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_PrimaryPerType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'fa497a27-828b-48df-842f-4025c1f6bf2b', ei."ID", 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_PrimaryPerType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2c56228d-6835-4952-867d-76cb6c4c1e04', ei."ID", '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_PrimaryPerType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b22e1f4e-d04c-4f40-8107-a4b3c3c67d73', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Space_Entity_Record_Role', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '0ff7210f-d95a-4739-ad66-2db88d817acb', ei."ID", '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9fe32e8a-d206-4fd3-a459-f51960783d22', ei."ID", 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '43b6ef29-097a-4519-9cd6-08e02530f6a8', ei."ID", '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5bf8e5ef-9a86-4df0-99a5-ccbfb4431c01', ei."ID", 'E7B101BF-C210-493D-9816-4ED9AD7156D0', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9735d58a-92a1-4a80-bc7d-b999d703ca43', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'af0a0e85-ed69-446c-b29a-72627720d9ac', ei."ID", '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '53a1e533-730a-4022-ace0-435855aa9743', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ed1e8010-9704-4423-94cf-9ec1f87616fd', ei."ID", 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '2bf14ad7-c70b-4748-bb6d-e29952d04878', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '08eed9ce-d99c-4c94-a9f6-b5a34d6e8fbc', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '624b5adc-4aa8-4557-9c88-48347a56f20e', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'PK_SpaceGrant', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'PK_SpaceGrant');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8a0153a8-8bff-4fb4-9b17-9f3bee10812a', ei."ID", 'E32AEE83-1C7F-4021-9263-4870CC31AFEF', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'PK_SpaceGrant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '55bcd48b-c038-436c-87a7-15397b83779a', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_App', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_App');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '94ada50f-e22c-4c32-a90f-19ee79b4dd1b', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '95d9a1d4-14d4-4e1a-a2fc-ecd66740200a', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd4c6bb92-e1f2-4ed6-bad5-583e95072fca', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '45f7915a-b2b1-47aa-9913-66c0e250f23b', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_App', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_DefaultAgent_App');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8e199ecd-4580-4b6d-a162-5e0dea48e4e8', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_DefaultAgent_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c2dfe188-60ba-46a0-a9b9-104d5c5127d0', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Space', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE AND [SpaceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_DefaultAgent_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6f6b5e8c-d9a4-44d5-9ed8-db327b6cf66a', ei."ID", '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_DefaultAgent_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5fc7f181-c978-4210-8e26-ccbd3f33f3b0', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Type', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE AND [SpaceTypeID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_DefaultAgent_Type');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f7cb8b80-1710-4aff-aacd-f5f6ed90e7b5', ei."ID", 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_DefaultAgent_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9283eb90-7009-444f-b97c-9b0661699599', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Space', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'fbe0e67c-f05f-4dfc-9400-5db6a0a93705', ei."ID", '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '79fdd30d-add4-4323-9b45-4e712c220682', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e9ed3871-56e0-4bc7-83e6-2c3904a2ffba', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5ac2d470-67d1-446f-8a93-af02c15b2f3a', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '834aef9c-9aa7-4b0a-b2df-167860486394', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Type', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceTypeID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_Type');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4e45842b-a77b-467f-b377-7b4346d31293', ei."ID", 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e147cd49-a626-4c68-beb6-a7705d9381c2', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4c8e529c-baf1-469a-b36f-535550b1100c', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b141d2c0-366e-4413-b49a-380227a51246', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '3b5750a2-240f-4082-a663-6963044596a8', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5c6883fd-ad87-4f9e-95eb-ca9d9420be5e', ei."ID", 'B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '842890c5-6a40-4c14-bb7e-db3d1539b26f', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3bda8c19-fd6e-46ba-8cfc-0af34bf75ec9', ei."ID", 'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '92a2173a-dd56-4c4a-899c-a27aad8756e5', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '60ddc613-df22-4d1e-b29d-8978a14a4635', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'afb64a08-aae4-43c2-88c4-2a326811b3ed', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '50842fec-39ad-4428-8401-5959dff288c2', ei."ID", 'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '35379cbc-08c8-436b-a822-f88437e6cd1d', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '45de7301-0e3d-47a2-bc51-e290e34179df', ei."ID", 'B1000003-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6e742e31-c26e-42cc-bd1b-b64b44cd2ba9', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b89449c0-9682-4d2b-baf1-dcd8aab30da8', ei."ID", 'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '80fab071-3149-4c54-b334-610ff96921c4', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '65e0eae6-bb6a-4888-96cd-363163bd18e6', ei."ID", 'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c7ed86ea-4270-422f-8c44-2df6db7b45db', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '42ff5023-9c57-4f52-abec-5d397c31bc64', ei."ID", 'B1000010-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6145ddc2-8dde-41b4-8c66-e36c833b80c0', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_ConversationDetail', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd01313ed-315b-43cb-b5e3-a16bcd7578c2', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '37cf2fa9-db5f-4c8e-bb0c-82d030e95569', ei."ID", 'B1000015-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ac8c878d-fb25-43d8-a8fd-48ae72ca1ae5', ei."ID", 'B1000022-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '192ddfe2-f1df-4e7c-b3b7-a044c14cc611', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_OriginatingScope', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4af19639-7df3-4006-87dd-f5d74d634a51', ei."ID", 'B1000030-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2e586b0c-2e78-4f8b-a403-23c5d17cf65b', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5d282bdf-dd2a-4835-80a8-3e90d59e05b0', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_Space_Band', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'cdfd1ef6-2f36-4abb-a196-e6ba7f10255f', ei."ID", 'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b0258d25-e134-4ce2-a285-5fbf43b6d41f', ei."ID", 'B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9fd23fd8-c0bf-4908-8a7c-da72574ea2df', ei."ID", 'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '094ef0b3-022c-4dc9-89ad-e45d6b1bcb55', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'PK_SpaceAgentSourceReceipt', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'PK_SpaceAgentSourceReceipt');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '07310949-48a0-4772-9271-ec749d541e91', ei."ID", 'B1000001-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'PK_SpaceAgentSourceReceipt' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'd8aae9a9-061e-4518-aaf4-e944416be60f', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([ContentSourceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '20d48dc1-cacf-4b68-bb47-528ef3658076', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2fc6eb80-b70d-47b9-a847-65f91829e654', ei."ID", 'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ec8bf486-3a69-422b-8dce-f59cf456e547', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceItemID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'bb714f63-4e1f-4ed0-9de6-c541c1ef452f', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f1eead2d-30aa-4b67-92e9-e3a271f80337', ei."ID", 'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'fc65856d-326b-405b-b544-d2aa8d8f6716', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5d5825dd-ed12-411a-9b0b-89bb3ad8b319', ei."ID", '8D1219C0-03AB-4282-B12D-7F1C9264CC5A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '095ec8cb-7815-4a47-ae20-0cdb69a95c0d', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'acc5a046-57ad-4ca4-931f-a56c39e82bb1', ei."ID", 'C51F17DC-EE2A-44A2-B454-B1E8513F6FB7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4eae8829-119c-4790-b579-59b9a07aee42', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6a7d6690-45c0-4012-9ec6-ee98fa81a0cc', ei."ID", 'C51D518D-D106-4403-857A-9C2F9C59E53F', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e7f0dac7-dbf4-4ee5-a250-386d807e3fca', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'PK_ShareNotice', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'PK_ShareNotice');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2b9621b1-f5c2-48d0-b837-9ea82a11074e', ei."ID", '7C65C7AB-BD2A-4EF1-B7DD-27DB69C522ED', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'PK_ShareNotice' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '844a884f-339d-4555-bb4b-b60f7c4391e3', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '00ebbd34-8bda-401e-8406-02e09f1cd88c', ei."ID", '1522BBFC-D0C2-4E5F-9C71-B2A3459A8A35', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '087bd1f0-30c1-4706-98bb-35d0e7f93805', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '409ae4f9-4e3a-40f5-8afa-db5aaa59fe28', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'abe8979a-2113-4bf4-bb15-726bd64cf63f', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'adf2fdc2-b830-48de-879b-fdef7fd65b7d', ei."ID", '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '29f3b3a2-1016-4971-9e37-b2f58fe36a99', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'fc59034f-a85d-4a4c-ab7d-1651fa12c1fe', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'bbbd18ec-01fa-44a8-9be4-74f2df14d3ac', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IX_SpaceMember_UserID_Status_Cover', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, '([Status]=N''Active'')', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IX_SpaceMember_UserID_Status_Cover');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9db2811c-d1bb-4301-8252-345437fa6b76', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ec9bc4f7-46fc-4ebf-8f43-2f7a1de0da0b', ei."ID", '0E14CF05-6787-4C37-88D8-25C8D644436C', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '02e99e9c-3846-43b3-8fc6-edace8a30def', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 3, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '794aa488-d224-442b-9ba0-87fe04515b44', ei."ID", '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 4, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '03037b90-a9b6-4845-b746-d4a8426087ff', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'PK_SpaceMember', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'PK_SpaceMember');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '132e660d-3843-413b-9012-c67e32fd34bd', ei."ID", '4AAFFF81-8843-40B3-BD77-47BD577D1662', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'PK_SpaceMember' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7b309441-9b69-44e5-b67c-f107e52150ea', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'UQ_SpaceMember_Space_User', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'UQ_SpaceMember_Space_User');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '08dcb182-d3c9-434c-b229-c23aa932b282', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'UQ_SpaceMember_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1cae530d-3dc2-4066-887e-16dcac2a9ff2', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'UQ_SpaceMember_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '58baf778-d795-4dbf-9e8c-9b7c2c0273dc', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2017ee9a-713e-4645-8a7f-59b157a3c445', ei."ID", '51C8F841-53DC-4021-95AF-019317D0B7BA', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ba9d138d-401b-45e9-8dc5-215bf54ad768', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'bc9a8ec4-6b09-4c41-8303-47861d6bd357', ei."ID", '2C525DBC-BFF7-47A5-9619-BC9251DBEFE1', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ac2535a6-5ce9-45ee-a01a-e4d49c0a2670', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'PK_SpaceNote', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing."Name" = 'PK_SpaceNote');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8ae16c18-078a-459d-9653-f3294c608839', ei."ID", 'BDCA0BA4-C979-4CC3-B1DD-3582495E0906', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei."Name" = 'PK_SpaceNote' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4b80cd37-68e4-4668-ad38-b870264bdd5c', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'be6e09ad-21c5-41f6-99ce-278ebb97d272', ei."ID", 'E8A10003-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ddff4223-e3ad-4075-89ec-e9e42801fd3d', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '91c239c8-19c8-46ed-89c0-ac2f9f7e8754', ei."ID", 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0a57b066-d82e-49da-8f9d-000b7e3d9ada', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3d3c2c40-4da5-457e-8e32-b772efcbfba6', ei."ID", 'E8A10008-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '80a19210-12ba-4f22-a4c9-b54fc1edda2d', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7cf473f4-330f-4a90-aeb7-e7a1e387566d', ei."ID", 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '298fa9db-29a1-4ac4-ab77-eda70cceb0cb', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '43fa01ce-9dee-4458-ad93-917dab339feb', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '877de3eb-b3eb-483e-b959-a62838840339', ei."ID", 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ea0b734b-8e1e-46f9-b578-029b102191d1', ei."ID", 'E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8c52d67b-035f-4702-9ba3-fd701830d299', ei."ID", 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'da711466-bcea-4ef3-83ef-5f3a0ba5dc12', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ea224d95-a3c6-4755-9836-06b019640e5e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '188d8916-fc7a-4b64-9df7-09374056f34c', ei."ID", 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '34d9758a-001a-4e09-ab87-3b5feb066be3', ei."ID", 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '149943bc-1a32-4b5b-b0cd-8656dd26aff0', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '45c788f8-10c7-4478-a5e2-76593ea1e10b', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'PK_SpaceNoticeEvent', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'PK_SpaceNoticeEvent');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '119b54a0-1953-497a-9a07-25e326034738', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'PK_SpaceNoticeEvent' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5ec94dbd-33d8-49c7-b069-015b16a2ee86', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4567f252-84a2-4c44-9eca-3a82e854f4b4', ei."ID", 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ba446ea6-e11c-4495-af53-76eb0c6fdf66', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'fc1ef271-5a3e-44f6-bc79-1ca7099a5a39', ei."ID", 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0e9fae22-8ee6-4de4-8112-7938fe169ba3', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IX_SpaceNoticeWatermark_User_Space', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'IX_SpaceNoticeWatermark_User_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b2173e01-0fa6-44ac-aa75-0bb2e79d4fae', ei."ID", 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IX_SpaceNoticeWatermark_User_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '62063474-248a-4b34-994d-b7a81f606cff', ei."ID", 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IX_SpaceNoticeWatermark_User_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '837b516b-ad3d-4ef1-a849-973da163a555', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'PK_SpaceNoticeWatermark', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'PK_SpaceNoticeWatermark');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e041ca0f-42a4-4b90-a5dd-04f7a7839131', ei."ID", 'E8A20001-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'PK_SpaceNoticeWatermark' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0ebdf715-79a3-4b65-90b1-45808c30cc0f', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'UQ_SpaceNoticeWatermark_Space_User', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'UQ_SpaceNoticeWatermark_Space_User');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd8ed046a-d9db-4eba-a8d7-7ba9b7c6624d', ei."ID", 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'UQ_SpaceNoticeWatermark_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '776b1ab3-fd8a-4d9f-bcbb-2c62efa1f3b3', ei."ID", 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'UQ_SpaceNoticeWatermark_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'f66be40f-6d19-4f39-b091-741fadfacdd3', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'defb0e9f-fba8-47dc-af35-fc614073a47a', ei."ID", 'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '063afd57-6fa0-4bb8-a030-b36c6a3b94c7', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5989c6a9-76d5-49e3-a1e0-68c94ac327bd', ei."ID", 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1d108913-8c38-434d-9ffb-fdb4fa221c23', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'PK_SpaceDigestCheckpoint', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'PK_SpaceDigestCheckpoint');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1111604b-467f-4476-89e4-c457b82a1727', ei."ID", 'E8A30001-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'PK_SpaceDigestCheckpoint' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7e9f4ec2-f10c-48f4-a494-9cd89405b12f', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Global_Cadence', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceID] IS NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '751a78d3-2135-42e4-b54e-31c50364f4fe', ei."ID", 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9b1ac9a3-6374-46dc-b821-c07b17814fa5', ei."ID", 'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'da167cbd-4f44-4a72-89a6-ad2925d13878', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Space_Cadence', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'a72f134e-7035-4f2d-b393-819fcf9c1b77', ei."ID", 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6549b02c-957b-4cad-9797-b8b801e6d430', ei."ID", 'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '97bd3c95-2636-4efa-9be9-609409532deb', ei."ID", 'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '03ab2738-a5ae-4f44-a23b-c1cbbb265864', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'PK_SpaceRoleType', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing."Name" = 'PK_SpaceRoleType');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f64b0000-5ada-4e09-9e5c-1b989a56a5e1', ei."ID", '3C16BF1B-DAA7-4CDF-9453-F94F75AA471B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei."Name" = 'PK_SpaceRoleType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6ed64add-d079-4c6c-b318-2acadecfab97', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'UQ_SpaceRoleType_Code', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing."Name" = 'UQ_SpaceRoleType_Code');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e04b0b8f-0c88-4f5e-bd9a-13f4a546e7c2', ei."ID", '1B1A2DD3-1307-41E3-9990-97E7870B3AD5', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei."Name" = 'UQ_SpaceRoleType_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

/* SQL text to set default column width where needed */

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=1, "Source"='Check' WHERE "ID"='F9E10007-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=2, "Source"='Check' WHERE "ID"='F9E10006-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E10003-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E10004-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=5, "Source"='Check' WHERE "ID"='F9E10001-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=6, "Source"='Check' WHERE "ID"='F9E10002-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=7, "Source"='Check' WHERE "ID"='F9E10008-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=8, "Source"='Check' WHERE "ID"='F9E10005-4F50-4A6B-8C9D-0E1F2A3B4C51';

/* SQL text to sync 2 entity field value row(s) for entity field ID E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E10009-4F50-4A6B-8C9D-0E1F2A3B4C51';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E10010-4F50-4A6B-8C9D-0E1F2A3B4C51';

/* SQL text to sync 4 entity field value row(s) for entity field ID E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=1, "Source"='Check' WHERE "ID"='F9E30004-4F50-4A6B-8C9D-0E1F2A3B4C53';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=2, "Source"='Check' WHERE "ID"='F9E30001-4F50-4A6B-8C9D-0E1F2A3B4C53';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E30003-4F50-4A6B-8C9D-0E1F2A3B4C53';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=4, "Source"='Check' WHERE "ID"='F9E30002-4F50-4A6B-8C9D-0E1F2A3B4C53';

/* SQL text to sync 2 entity field value row(s) for entity field ID E8A30009-4F50-4A6B-8C9D-0E1F2A3B4C53 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E30005-4F50-4A6B-8C9D-0E1F2A3B4C53';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F9E30006-4F50-4A6B-8C9D-0E1F2A3B4C53';

/* SQL text to sync 3 entity field value row(s) for entity field ID A547E641-F873-405E-8B16-889981DFE331 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='42CEAB23-C947-4112-9B4A-D7E70B45A591';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='A67D88AC-5B9A-4FFF-91C3-5A984BAB3040';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='A6D206E6-69F3-4D42-A420-B2EF35C7733E';

/* SQL text to sync 2 entity field value row(s) for entity field ID F8CEF3B6-E595-4B00-848A-0467C4DD4C49 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='211465B8-9586-44B6-BF49-C70A1703D4ED';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='26E7B763-87FE-4C44-A45D-03A609B4582D';

/* SQL text to sync 3 entity field value row(s) for entity field ID 7045CA4F-EF10-44C4-8F26-3A40537ADE62 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='20BAD76A-ED31-4549-8A0C-F2CE6C7FCF23';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='CF89F66A-1074-4F4D-91CD-036DD5C952C4';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='903FF30B-3218-499F-9D98-E75626FA3426';

/* SQL text to sync 2 entity field value row(s) for entity field ID 1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='A5058DD6-83A3-4AC1-8C45-57E91A75480F';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='3724B52E-D4BB-4533-8B63-9B99F4E2570B';

/* SQL text to sync 3 entity field value row(s) for entity field ID 4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='B1E149BA-553B-4AAE-9CDA-98C4E98927E3';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='4D3CD44A-ADF4-4067-A777-9921A839D7D0';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='0AE5193E-3223-40F5-A825-CD837AC68EA6';

/* SQL text to sync 2 entity field value row(s) for entity field ID D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='D1069379-1134-4120-B478-3E17F1CDDE26';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='89B90D19-E3E0-4796-905D-60B63371C474';

/* SQL text to sync 2 entity field value row(s) for entity field ID B1000007-7D3F-4E8A-9B12-4C6D8E0F2A31 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=1, "Source"='Check' WHERE "ID"='C1000002-7D3F-4E8A-9B12-4C6D8E0F2A31';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=2, "Source"='Check' WHERE "ID"='C1000001-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 2 entity field value row(s) for entity field ID B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='C1000003-7D3F-4E8A-9B12-4C6D8E0F2A31';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='C1000004-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 4 entity field value row(s) for entity field ID B1000018-7D3F-4E8A-9B12-4C6D8E0F2A31 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=1, "Source"='Check' WHERE "ID"='C1000007-7D3F-4E8A-9B12-4C6D8E0F2A31';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='C1000006-7D3F-4E8A-9B12-4C6D8E0F2A31';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=3, "Source"='Check' WHERE "ID"='C1000008-7D3F-4E8A-9B12-4C6D8E0F2A31';

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence"=4, "Source"='Check' WHERE "ID"='C1000005-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 2 entity field value row(s) for entity field ID 12BE73D4-06F7-4830-B2CF-4A30F73B74C7 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='FFB095F7-0CA9-4866-9722-D5894510CAA5';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='E64AB2CE-62E4-41A6-B7D8-D1D164F4CE7C';

/* SQL text to sync 3 entity field value row(s) for entity field ID F1850061-8742-4CC6-A6C9-FCCF557D9EB1 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='C42A8810-91E1-427E-B822-7ADCC0F3C6BE';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F6016A18-9615-475F-9924-E10E8B188CCA';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='3CB0DA6E-EAE7-4B2F-9228-C9B9DB1C0A22';

/* SQL text to sync 3 entity field value row(s) for entity field ID 6ECC450C-640C-4F79-94D9-641AA433D358 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='05ACCD79-D34A-44EE-AC5A-F2FAD89175FA';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='49D441F6-3828-44FF-B389-51933BFB7FA4';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='DE02FFFD-5847-4641-A3B2-1312D6DEC043';

/* SQL text to sync 4 entity field value row(s) for entity field ID A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='14A8A02A-D14B-4902-B841-E476BBF478B1';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='34425842-E27B-4BC1-B6A7-8920D4AE03BA';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='49D4845C-3432-48D8-8B53-760A7B468D7E';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='D40C8FF6-EC0B-488A-9CC7-2464A132601D';

/* SQL text to sync 2 entity field value row(s) for entity field ID D3FF7771-EEB6-46D1-A1CF-7D5977142EE1 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='8B2F8EAB-1940-49C9-ACFE-A33B6DEF2571';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='C2663101-D5A7-4570-BCFD-C03F6F7AA6FB';

/* SQL text to sync 2 entity field value row(s) for entity field ID AD6A55D3-8F26-4D9F-A277-3C8E92755BA9 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='19E0604E-7013-4157-BC7C-F0D7FA1684E1';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='A62336B0-CF07-4F19-9C1F-84DF920EA648';

/* SQL text to sync 2 entity field value row(s) for entity field ID 8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='E2BE5CAA-D037-44CA-8223-AF7A10A06C22';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='3C6B9EB2-4193-495C-9A0A-08D718A1509D';

/* SQL text to sync 2 entity field value row(s) for entity field ID 17968F2E-12CB-4FFE-91A5-CAAD3446A8F6 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='BE024823-010F-4513-851F-B25954B79067';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='97F7F262-104A-4089-830E-5A56DA505751';

/* SQL text to sync 3 entity field value row(s) for entity field ID 0E14CF05-6787-4C37-88D8-25C8D644436C */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='DD2DCED3-D1E3-45AC-B4D8-7EAE7B4E28C7';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='4F93C090-E122-4983-B84E-EF6AABDCEFD7';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='46AB90E4-8034-4DAA-B4A2-D8CFAAFC0C2A';

/* SQL text to sync 2 entity field value row(s) for entity field ID 26914BFF-EE45-4659-825C-C8FC1871D1C1 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='838771A4-ED8B-4161-9A69-FEE13F1A9AD0';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='E7B830BF-0340-4F0E-A839-DCC7E30B2460';

/* SQL text to sync 7 entity field value row(s) for entity field ID B6D77525-17FC-45C7-8F09-832D53239799 */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='202341D4-9094-4C1C-9527-855E9B40E3DE';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='B443309A-84AE-427E-AC8B-6206142FF490';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='D82DAB23-A5A7-49D1-A79B-B07BB943E215';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='6AC4D86E-6597-4CF8-8974-3298DCD21DFD';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='1DE03D24-7456-4F28-890C-B25221ED8E5D';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='757236CF-1F09-47CB-976B-736DF03157A3';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='F21F075F-1DDB-4C87-8C4B-6016ED56255E';

/* SQL text to sync 2 entity field value row(s) for entity field ID 304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C */

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='73F66846-7CEE-43E3-98F9-B03DF7516D54';

UPDATE ${mjSchema}."EntityFieldValue" SET "Source"='Check' WHERE "ID"='7F501955-6A94-44F9-9B18-BBD91B67EBAA';

/* Deterministic search-flag hygiene — clear AllowUserSearchAPI */

UPDATE ${mjSchema}."Entity"
         SET "AllowUserSearchAPI" = FALSE
         WHERE "ID" IN (
            SELECT e."ID"
            FROM ${mjSchema}."Entity" e
            WHERE e."AllowUserSearchAPI" = TRUE
              AND e."AutoUpdateAllowUserSearchAPI" = TRUE
              AND e."VirtualEntity" = FALSE
              AND COALESCE(e."FullTextSearchEnabled", 0) = 0
              AND e."SchemaName" IN ('__mj_BizAppsCollaboration')
                 AND e."SchemaName" NOT IN ('sys','staging','dbo','${mjSchema}')
              AND NOT EXISTS (
               SELECT 1 FROM ${mjSchema}."EntityField" f2
               WHERE f2."EntityID" = e."ID"
                 AND f2."IncludeInUserSearchAPI" = TRUE
            )
         );


/* Create Entity Relationship: MJ: Entities -> MJ_BizApps_Collaboration: Space Notice Events (One To Many via TargetEntityID) */

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = '279c37d9-e393-45fe-9529-dca1eb49a10c' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND "RelatedEntityJoinField" = 'TargetEntityID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('279c37d9-e393-45fe-9529-dca1eb49a10c', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'TargetEntityID', 'One To Many', TRUE, TRUE, 142, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = '9eefdda0-d53b-4227-9b6d-65ffc919a3d1' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "RelatedEntityJoinField" = 'TargetEntityID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('9eefdda0-d53b-4227-9b6d-65ffc919a3d1', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'TargetEntityID', 'One To Many', TRUE, TRUE, 143, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = 'e82b7a29-9f90-45a9-8aaa-20085f18e818' OR ("EntityID" = 'C70448F9-9792-41D7-A82C-784B66429D54' AND "RelatedEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "RelatedEntityJoinField" = 'OrganizationID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('e82b7a29-9f90-45a9-8aaa-20085f18e818', 'C70448F9-9792-41D7-A82C-784B66429D54', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'OrganizationID', 'One To Many', TRUE, TRUE, 10, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'e11d5bf9-44d0-4d80-a056-7fcae6fb2c48' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'ConversationDetail')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        'e11d5bf9-44d0-4d80-a056-7fcae6fb2c48',
        'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Agent" "Source" "Receipts"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'),
        'ConversationDetail',
        'Conversation Detail',
        NULL,
        'nvarchar',
        200,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'ea802465-5f5a-4dc0-ade7-a9f7fe196154' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'AgentRun')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        'ea802465-5f5a-4dc0-ade7-a9f7fe196154',
        'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Agent" "Source" "Receipts"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'),
        'AgentRun',
        'Agent Run',
        NULL,
        'nvarchar',
        510,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '874ed005-3777-4aae-a500-a24968f1568c' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'Organization')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        '874ed005-3777-4aae-a500-a24968f1568c',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'Organization',
        'Organization',
        NULL,
        'nvarchar',
        510,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '8b2546e6-3d75-4e4d-8bc4-2b98a48bc76e' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'RootParentID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        '8b2546e6-3d75-4e4d-8bc4-2b98a48bc76e',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'RootParentID',
        'Root Parent ID',
        NULL,
        'UUID',
        16,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'fa056a47-dbde-4a46-8332-cc813dd8f344' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDDepth')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        'fa056a47-dbde-4a46-8332-cc813dd8f344',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'ParentIDDepth',
        'Parent ID Depth',
        NULL,
        'int',
        4,
        10,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '1bf1b0bc-3bc0-4309-b644-460342d7e65c' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDPath')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        '1bf1b0bc-3bc0-4309-b644-460342d7e65c',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'ParentIDPath',
        'Parent ID Path',
        NULL,
        'nvarchar',
        -1,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '5aa981f9-0895-4863-b07d-b0d13b31598a' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDIsLeaf')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        '5aa981f9-0895-4863-b07d-b0d13b31598a',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'ParentIDIsLeaf',
        'Parent ID Is Leaf',
        NULL,
        'BOOLEAN',
        1,
        1,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'af57b33e-11d0-41b0-8b15-5c4fedad511c' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDChildCount')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
        (
        "ID",
        "EntityID",
        "Sequence",
        "Name",
        "DisplayName",
        "Description",
        "Type",
        "Length",
        "Precision",
        "Scale",
        "AllowsNull",
        "DefaultValue",
        "AutoIncrement",
        "AllowUpdateAPI",
        "IsVirtual",
        "IsComputed",
        "RelatedEntityID",
        "RelatedEntityFieldName",
        "IsNameField",
        "IncludeInUserSearchAPI",
        "IncludeRelatedEntityNameFieldInBaseView",
        "DefaultInView",
        "IsPrimaryKey",
        "IsUnique",
        "RelatedEntityDisplayType",
        "__mj_CreatedAt",
        "__mj_UpdatedAt"
        )
        VALUES
        (
        'af57b33e-11d0-41b0-8b15-5c4fedad511c',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'ParentIDChildCount',
        'Parent ID Child Count',
        NULL,
        'int',
        4,
        10,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1ec89992-da1a-4d38-9d1c-47ea53f2b3b4', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '00f4b36d-919d-48e9-ac9a-65e7bf5d3cf2', ei."ID", 'A4B6E207-6E4D-4650-8C58-BB70B2804594', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '48cda66f-dc71-491d-bc74-7365d7f0122a', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_OrganizationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_OrganizationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '05685335-d0c8-4149-bb5b-7d5d3be027e9', ei."ID", '26AB62A0-1EC2-4664-A9C6-1DE58253BBFE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_OrganizationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c7f70342-8091-45af-86cd-c1624c58d4f5', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9b460e2a-bff5-43a3-8a8e-828963f6007a', ei."ID", '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '78654c0c-c1ee-4474-a520-02596f52c447', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5d2fb14f-9d70-4048-8967-849937f0f8bb', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '84f462c1-3db8-4b7e-8c0a-0ac3f1d3fa1e', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'bea3d500-e1d5-4e47-9422-2402e386e178', ei."ID", 'B1000011-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e33ea775-9ea0-4b7e-a3aa-457f6a40849f', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '639d0bd6-625c-4cde-838d-9bc5a2a4c5eb', ei."ID", 'E8A10009-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

/* SQL text to set default column width where needed */

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '68ac6501-5bdd-4ef5-a7f9-a12978694b84', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '40fba433-1092-48fd-ae00-539bbd6cd86a', ei."ID", '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);


-- ===================== FK & CHECK Constraints =====================


-- Flush any pending deferred trigger events from prior DML so DDL below can proceed.
SET CONSTRAINTS ALL IMMEDIATE;

ALTER TABLE __mj_BizAppsCollaboration."Space"
 ADD CONSTRAINT "FK_Space_Organization"
    FOREIGN KEY ("OrganizationID") REFERENCES __mj_BizAppsCommon."Organization" ("ID") DEFERRABLE INITIALLY DEFERRED;


-- ===================== Grants =====================

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwItemUses" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwItemUses" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwItemUses" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwItemUses" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: Permissions for vwItemUses
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwItemUses" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwItemUses" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwItemUses" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwItemUses" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spCreateItemUse
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR ItemUse
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateItemUse" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateItemUse" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateItemUse" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Item Uses */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateItemUse" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateItemUse" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateItemUse" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spUpdateItemUse
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR ItemUse
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateItemUse" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spDeleteItemUse
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR ItemUse
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Item Uses */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteItemUse" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: vwShareNotices
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Share Notices
-----               SCHEMA:      __mj_BizAppsCollaboration
-----               BASE TABLE:  ShareNotice
-----               PRIMARY KEY: ID
------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwShareNotices" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwShareNotices" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwShareNotices" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwShareNotices" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: Permissions for vwShareNotices
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwShareNotices" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwShareNotices" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwShareNotices" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwShareNotices" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spCreateShareNotice
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR ShareNotice
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Share Notices */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateShareNotice" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spUpdateShareNotice
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR ShareNotice
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateShareNotice" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spDeleteShareNotice
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR ShareNotice
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Share Notices */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteShareNotice" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceAgentSourceReceipt */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: Permissions for vwSpaceAgentSourceReceipts
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spCreateSpaceAgentSourceReceipt
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceAgentSourceReceipt
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Agent Source Receipts */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAgentSourceReceipt" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spUpdateSpaceAgentSourceReceipt
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceAgentSourceReceipt
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAgentSourceReceipt" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spDeleteSpaceAgentSourceReceipt
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceAgentSourceReceipt
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Agent Source Receipts */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAgentSourceReceipt" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: vwSpaceAnchors
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Anchors
-----               SCHEMA:      __mj_BizAppsCollaboration
-----               BASE TABLE:  SpaceAnchor
-----               PRIMARY KEY: ID
------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: Permissions for vwSpaceAnchors
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceAnchors" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spCreateSpaceAnchor
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceAnchor
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Anchors */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceAnchor" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spUpdateSpaceAnchor
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceAnchor
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceAnchor" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spDeleteSpaceAnchor
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceAnchor
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Anchors */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceAnchor" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceChat */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceChat
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: Permissions for vwSpaceChats
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceChats" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spCreateSpaceChat
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceChat
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Chats */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceChat" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spUpdateSpaceChat
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceChat
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceChat" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spDeleteSpaceChat
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceChat
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Chats */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceChat" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceDigestCheckpoint */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key UserID in table SpaceDigestCheckpoint
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: Permissions for vwSpaceDigestCheckpoints
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spCreateSpaceDigestCheckpoint
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceDigestCheckpoint
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Digest Checkpoints */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceDigestCheckpoint" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spUpdateSpaceDigestCheckpoint
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceDigestCheckpoint
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceDigestCheckpoint" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spDeleteSpaceDigestCheckpoint
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceDigestCheckpoint
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Digest Checkpoints */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceDigestCheckpoint" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceGrant */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceTypeID in table SpaceGrant
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: Permissions for vwSpaceGrants
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceGrants" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spCreateSpaceGrant
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceGrant
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Grants */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceGrant" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spUpdateSpaceGrant
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceGrant
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceGrant" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spDeleteSpaceGrant
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceGrant
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Grants */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceGrant" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceItem */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceItem
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: Permissions for vwSpaceItems
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceItems" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spCreateSpaceItem
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceItem
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Items */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceItem" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spUpdateSpaceItem
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceItem
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceItem" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spDeleteSpaceItem
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceItem
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Items */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceItem" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceMemberPin */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceMemberPin
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: Permissions for vwSpaceMemberPins
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceMemberPins" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spCreateSpaceMemberPin
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceMemberPin
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Member Pins */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMemberPin" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spUpdateSpaceMemberPin
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceMemberPin
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMemberPin" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spDeleteSpaceMemberPin
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceMemberPin
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Member Pins */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMemberPin" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceMember */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceMember
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: Permissions for vwSpaceMembers
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceMembers" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spCreateSpaceMember
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceMember
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Members */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceMember" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spUpdateSpaceMember
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceMember
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceMember" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spDeleteSpaceMember
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceMember
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Members */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceMember" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceNote */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceNote
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: Permissions for vwSpaceNotes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceNotes" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spCreateSpaceNote
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceNote
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Notes */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNote" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spUpdateSpaceNote
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceNote
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNote" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spDeleteSpaceNote
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceNote
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Notes */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNote" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceNoticeEvent */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceNoticeEvent
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: Permissions for vwSpaceNoticeEvents
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeEvents" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spCreateSpaceNoticeEvent
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceNoticeEvent
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Notice Events */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeEvent" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spUpdateSpaceNoticeEvent
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceNoticeEvent
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeEvent" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spDeleteSpaceNoticeEvent
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceNoticeEvent
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Notice Events */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeEvent" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: vwSpaceNoticeWatermarks
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notice Watermarks
-----               SCHEMA:      __mj_BizAppsCollaboration
-----               BASE TABLE:  SpaceNoticeWatermark
-----               PRIMARY KEY: ID
------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: Permissions for vwSpaceNoticeWatermarks
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spCreateSpaceNoticeWatermark
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceNoticeWatermark
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Notice Watermarks */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceNoticeWatermark" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spUpdateSpaceNoticeWatermark
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceNoticeWatermark
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceNoticeWatermark" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spDeleteSpaceNoticeWatermark
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceNoticeWatermark
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Notice Watermarks */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceNoticeWatermark" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Role Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spUpdateSpaceRoleType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceRoleType
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceRoleType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: vwSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Type Status
-----               SCHEMA:      __mj_BizAppsCollaboration
-----               BASE TABLE:  SpaceTypeStatus
-----               PRIMARY KEY: ID
------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: Permissions for vwSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spCreateSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceTypeStatus
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Type Status */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spUpdateSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceTypeStatus
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spDeleteSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceTypeStatus
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Type Status */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceTypeStatus" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for SpaceType */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key TargetApplicationID in table SpaceType
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: Permissions for vwSpaceTypes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaceTypes" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spCreateSpaceType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceType
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Types */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spUpdateSpaceType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceType
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spDeleteSpaceType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceType
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Space Types */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpaceType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Index for Foreign Keys for Space */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceTypeID in table Space
-- Skipped when the index exists or another unfiltered index already leads with the column.;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaces" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaces" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaces" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaces" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* Base View Permissions SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: Permissions for vwSpaces
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------;

DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaces" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaces" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE SELECT ON __mj_BizAppsCollaboration."vwSpaces" FROM "cdp_UI"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT SELECT ON __mj_BizAppsCollaboration."vwSpaces" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spCreateSpace
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR Space
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Spaces */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spUpdate SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spUpdateSpace
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR Space
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spDeleteSpace
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR Space
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spDelete Permissions for MJ_BizApps_Collaboration: Spaces */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spDeleteSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* SQL text to insert 8 new entity field(s) */


-- ===================== Comments =====================

COMMENT ON COLUMN __mj_BizAppsCollaboration."Space"."OrganizationID" IS 'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, and the value does not change once the space is saved.';


-- ===================== Other =====================

-- =============================================================================
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

/* SQL text to update existing entities from schema */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Item Uses */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Share Notices */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Agent Source Receipts */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Anchors */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Chats */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Digest Checkpoints */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Grants */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Items */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Member Pins */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Members */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Notes */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Notice Events */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Notice Watermarks */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Role Types */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Type Status */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Types */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Spaces */

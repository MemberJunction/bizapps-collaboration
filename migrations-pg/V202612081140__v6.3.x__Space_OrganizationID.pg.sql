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
-- FK_Space_Organization keeps the default NO ACTION on purpose. An organization that still owns spaces cannot be
-- deleted: its spaces are deleted or closed out first. A cascade would delete whole trees of spaces, seats and items
-- with the organization, and SET NULL would silently move them outside every organization boundary.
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

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID" ON __mj_BizAppsCollaboration."SpaceAnchor" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID" ON __mj_BizAppsCollaboration."SpaceAnchor" ("SpaceTypeID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID" ON __mj_BizAppsCollaboration."SpaceAnchor" ("EntityID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID" ON __mj_BizAppsCollaboration."SpaceAnchor" ("RecordID");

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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwItemUses" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwShareNotices" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAgentSourceReceipts" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceAnchors" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceChats" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceDigestCheckpoints" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceGrants" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceItems" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMemberPins" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceMembers" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNotes" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeEvents" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceNoticeWatermarks" WHERE "ID" = p___mj_InsertedID;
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
           WHERE proname = 'spCreateSpaceRoleType'
             AND pronamespace = '__mj_BizAppsCollaboration'::regnamespace
  LOOP EXECUTE 'DROP FUNCTION IF EXISTS ' || r.sig || ' CASCADE';
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType"(
    IN p_ID UUID DEFAULT NULL,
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
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
BEGIN
IF p_ID IS NOT NULL THEN
        -- User provided a value, use it
        INSERT INTO __mj_BizAppsCollaboration."SpaceRoleType"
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
                p_ID,
                p_Code,
                p_Name,
                CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, NULL) END,
                p_Level,
                p_MaxGrantableLevel,
                COALESCE(p_CanInvite, FALSE),
                COALESCE(p_CanPromoteBand, FALSE),
                COALESCE(p_CanSeeTeamBand, FALSE),
                COALESCE(p_IsOwnerRole, FALSE),
                COALESCE(p_DisplayRank, 0),
                COALESCE(p_IsActive, TRUE),
                COALESCE(p_CanContribute, FALSE)
            );
    ELSE
        -- No value provided, let database use its default (e.g., gen_random_uuid())
        INSERT INTO __mj_BizAppsCollaboration."SpaceRoleType"
            (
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
                p_Code,
                p_Name,
                CASE WHEN p_Description_Clear = TRUE THEN NULL ELSE COALESCE(p_Description, NULL) END,
                p_Level,
                p_MaxGrantableLevel,
                COALESCE(p_CanInvite, FALSE),
                COALESCE(p_CanPromoteBand, FALSE),
                COALESCE(p_CanSeeTeamBand, FALSE),
                COALESCE(p_IsOwnerRole, FALSE),
                COALESCE(p_DisplayRank, 0),
                COALESCE(p_IsActive, TRUE),
                COALESCE(p_CanContribute, FALSE)
            );
    END IF;
    -- return the new record from the base view, which might have some calculated fields
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceRoleTypes" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypeStatus" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaceTypes" WHERE "ID" = p___mj_InsertedID;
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
DECLARE
    p___mj_InsertedID UUID := SELECT TOP (1) "ID" FROM p_InsertedRow;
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
    
    RETURN QUERY SELECT * FROM __mj_BizAppsCollaboration."vwSpaces" WHERE "ID" = p___mj_InsertedID;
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '0357ceba-f3c7-46b3-bc1d-921e8ea65da2' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'OrganizationID')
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
        '0357ceba-f3c7-46b3-bc1d-921e8ea65da2',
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

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('0618d195-45d0-41f0-94ec-1a9c17585be4', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'UQ_SpaceType_Code', 'Code', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('d39bd7c1-fca1-4122-ac64-ac098c263e3e', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Default', 'SpaceTypeID', '([IsDefault]=TRUE)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('8639f414-26c5-4497-a5a1-79624a0ee219', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Code', 'SpaceTypeID,Code', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('afe33b49-84c2-41e9-b008-dbf00a8b291d', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Sequence', 'SpaceTypeID,Sequence', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('f16a3766-c2ef-451b-9522-13cd696becee', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Grant', 'SpaceID,UserID,GrantID', '([Kind]=N''Grant'')');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('687cb801-78ee-4759-ad59-98f62085cc8c', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Record', 'SpaceID,UserID,TargetEntityID,TargetRecordID', '([Kind]=N''Record'')');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('c38a2fe8-ee77-4d4b-8d68-04982a40cf0d', '41165FEC-A52B-469A-A880-3B108C39A65E', 'UQ_SpaceItem_Space_Entity_Record', 'SpaceID,EntityID,RecordID', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('afa9f891-0c1a-493b-b7f2-da6749603ced', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Primary', 'SpaceID', '([IsPrimary]=TRUE)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('9b4a04e2-4b28-4e82-9f00-80cf9826dd1b', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_PrimaryPerType', 'SpaceTypeID,EntityID,RecordID', '([IsPrimary]=TRUE)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('d8d1524d-8c2d-448b-abfa-0b7ab97296d6', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Space_Entity_Record_Role', 'SpaceID,EntityID,RecordID,Role', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('60fab497-8a87-4779-b234-72738b5b9460', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_App', 'Kind,TargetEntityID,TargetRecordID', '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('0cc4364b-c5a8-4f49-9cdf-ca681e6aef0b', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_App', 'Kind', '([IsDefault]=TRUE AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('b6d32757-9ddb-4d9a-976c-8d81017f6e9a', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Space', 'SpaceID', '([IsDefault]=TRUE AND [SpaceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('e01d82fa-ae0d-4024-b596-cf701619dd3f', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Type', 'SpaceTypeID', '([IsDefault]=TRUE AND [SpaceTypeID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('5b4e81bf-817e-4b64-854c-7ef96d0aea2e', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Space', 'SpaceID,Kind,TargetEntityID,TargetRecordID', '([SpaceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('e7092dbf-c411-4e7f-b1cb-5f6b988678b8', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Type', 'SpaceTypeID,Kind,TargetEntityID,TargetRecordID', '([SpaceTypeID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('ae21c740-bbef-4575-b49c-6737593ea080', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource', 'ConversationDetailID,ContentSourceID', '([ContentSourceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('77354075-65cd-4398-801e-fe3a6954b05d', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem', 'ConversationDetailID,SpaceItemID', '([SpaceItemID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('cbe446a6-81dd-44ca-b590-d597e1dfe193', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'UQ_SpaceMember_Space_User', 'SpaceID,UserID', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('ecb1a38f-9344-4fd9-9787-578cffdbaec6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'UQ_SpaceNoticeWatermark_Space_User', 'SpaceID,UserID', NULL);

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('45ba72fc-872c-4bf3-8234-ad34f6782622', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Global_Cadence', 'UserID,Cadence', '([SpaceID] IS NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('c2b7bae5-a8bb-45f5-9871-d9bb8c0f5ff3', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Space_Cadence', 'UserID,SpaceID,Cadence', '([SpaceID] IS NOT NULL)');

INSERT INTO ${mjSchema}."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('c26ba573-c1c5-43f1-ba6f-cc8e9376963f', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'UQ_SpaceRoleType_Code', 'Code', NULL);

/* SQL text to sync entity indexes (100 added, 0 updated, 0 removed) */

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '3886f696-e856-45b5-884c-6a8c6fcf1d44', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5264bdc6-4c3e-49c8-93f5-f4a141ae7082', ei."ID", '0C007C4F-3020-465B-A756-05565FBBADC0', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '08426e4f-7dd3-4264-93c9-2b259c94fb29', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'PK_SpaceType', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing."Name" = 'PK_SpaceType');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e1eccdb8-0ad6-4fd4-a4dd-2d591472b0b7', ei."ID", '3A2EEDB6-3FB0-49A2-AD53-7ABBF5F1BB27', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei."Name" = 'PK_SpaceType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c4d6078b-b692-4291-92bd-1ac8fca24130', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'UQ_SpaceType_Code', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing."Name" = 'UQ_SpaceType_Code');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3eb4a74a-7f19-493e-b5fe-876ebd17753c', ei."ID", '255C898B-8CA4-4C6F-950F-46397676F60C', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei."Name" = 'UQ_SpaceType_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '37198989-df7b-4423-affb-6a47e721fe15', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '95e148b9-08aa-4c31-8f9a-b3e30db4625f', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '680cbe1a-70e2-4bac-9268-da308065f2f7', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'PK_SpaceTypeStatus', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'PK_SpaceTypeStatus');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '26f7778b-7d9f-436b-a467-6997b7a8aa7e', ei."ID", '2748D3DC-84FD-453B-ABAC-0F9EBDD32CEF', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'PK_SpaceTypeStatus' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1e8b429e-f473-4c01-b402-60f5b8a77c1c', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Default', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'UQ_SpaceTypeStatus_Default');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '46ab609c-8ae0-4300-aa00-3bf19a4b39c2', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Default' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'bd2fc09a-0e7d-4566-982f-1dbd485f269e', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Code', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'UQ_SpaceTypeStatus_Type_Code');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'a7311bc7-652b-4ff3-a3ce-e759cc52b21d', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '739bc004-cb44-4576-be98-359ce313613c', ei."ID", 'FE2FE2A2-B6B4-464D-A325-D9B1AA38AD2E', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'cbdd1399-cc47-4436-8651-a3aaec336784', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Sequence', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing."Name" = 'UQ_SpaceTypeStatus_Type_Sequence');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b1ae82d7-5af3-4ebe-b062-d52fe967ea26', ei."ID", 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Sequence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd3e65be9-b204-49de-bd86-19c235c3c071', ei."ID", '5E75EFBA-C997-40EC-A0A5-2836F845780B', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei."Name" = 'UQ_SpaceTypeStatus_Type_Sequence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '55b9c5cd-8497-4f9f-ae22-ca312834696e', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '745dd10d-a9c8-4a50-8dd4-f2f0fe946b13', ei."ID", '174948A1-7C29-4022-A28E-2408F55341BC', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '63524f48-5170-4e21-816a-e7cd3b907669', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3bc2ac7a-480c-4f7b-a5f3-6b28ab4c56e9', ei."ID", '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1603d069-1a45-499e-ae8c-d28d55126f1e', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c7c1962b-a170-40c3-a939-08c1640d6f2f', ei."ID", '6851483E-7F66-4721-96FA-C929F5A4B360', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '3e61e7bc-8dec-46be-88d9-b30ffc91f3d3', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b0748152-5258-420d-9cee-09294fc2f60c', ei."ID", '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '86ca30e0-095d-4932-8a78-ce295fe9eccb', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'PK_SpaceMemberPin', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'PK_SpaceMemberPin');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '890c902b-991e-4bf5-a4f2-0ab3d40d1465', ei."ID", 'E556A94C-DC78-47DA-9313-5F299A4B2840', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'PK_SpaceMemberPin' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c7de97f5-ecf5-4659-90d8-941770ba1117', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Grant', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([Kind]=N''Grant'')', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'UQ_SpaceMemberPin_Grant');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1113af0c-1886-4320-bbcc-a139c9130710', ei."ID", '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Grant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd82ef471-2a1d-4946-9f98-af332705710b', ei."ID", '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Grant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '43422f15-a79f-481c-8043-4d7fac750a5c', ei."ID", '174948A1-7C29-4022-A28E-2408F55341BC', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Grant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '797630b2-bada-4f92-a595-9b56c7ce09e5', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Record', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([Kind]=N''Record'')', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'UQ_SpaceMemberPin_Record');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '181a8055-f33e-4acc-9081-5c8db36cf44f', ei."ID", '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e0eeb622-0206-4804-83ac-862ff5c1b323', ei."ID", '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '99219655-4435-4a7a-9fc1-0695da189b85', ei."ID", '6851483E-7F66-4721-96FA-C929F5A4B360', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8ff04d4d-517a-4296-9166-91b7304128d7', ei."ID", 'A4B6E207-6E4D-4650-8C58-BB70B2804594', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'UQ_SpaceMemberPin_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8a0df23f-c48a-473b-b2d6-5a560ddeb121', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c46d2b34-832e-4b9a-b9f2-1d592500f930', ei."ID", 'B536E74F-D6BA-481F-B8DE-D2AB2619669B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'f511e9d0-43d1-4241-a14a-970476c7a562', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '841e4cfa-d5aa-463a-9da9-9b9b4812d60b', ei."ID", '83607058-BC03-4A4F-8283-064F88A6824E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c95270fa-51b6-4e00-a717-93c316dde92f', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '35dcb5c1-4bdf-410d-be89-e705880e9d11', ei."ID", 'E6794A01-1526-40A6-A1AE-BE4940B6A495', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c0ff44b7-c74b-4837-9d1f-175eedab539c', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'PK_ItemUse', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing."Name" = 'PK_ItemUse');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3a04513f-e8bc-439a-a25f-2c8bdf089a6b', ei."ID", '933F62A7-C2E6-430A-B91B-348E77A991D9', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei."Name" = 'PK_ItemUse' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5d5ac2d5-1a1d-466d-b515-bb3a43b59269', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_OwnerID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_OwnerID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7e558503-0e5c-4832-b0ee-28eb90d7b86c', ei."ID", '99904068-14A3-4618-B955-20CA18EE5047', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_OwnerID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8758f180-ec46-41ac-ac07-513e3dc15d0b', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_ParentID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_ParentID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '71c18384-249a-4296-8f7a-d6f088c813e4', ei."ID", '5948F19F-70AA-49F4-BB6B-1FB059507477', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_ParentID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7bce01d8-43ed-47e1-a893-6cf0a0770597', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'fccad6ec-fddb-40d9-bd38-14f6566758eb', ei."ID", '63D37354-8FC7-4262-B12E-3A7929A14519', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '778a1abb-18ef-48c1-a479-0d411314cbb9', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_StatusID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_StatusID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ea8be20b-9161-41b9-9862-c748542094f2', ei."ID", '0AF47B63-DA30-4680-8091-E06BE3F2C0B5', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_StatusID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6c6f3a79-aa9b-4ab4-b70c-5d5baf3b7d29', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'PK_Space', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'PK_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e0bf6921-8f2a-4d98-929c-4bbe0bf3f50e', ei."ID", '2B846791-1E9F-4D9A-A270-071F9DA35B86', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'PK_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '022dfb0f-802a-4335-91e5-02e762e318c4', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e057ad27-252c-4374-918e-6f3971e9c266', ei."ID", '0A0C811B-7A58-4B90-B5F9-A67D4D06C706', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '56d2c6b2-2feb-4e1c-a286-608f82ee3c09', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '601493f4-1327-4c77-b1f6-503f18aa808a', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b6d7350b-3d32-4ba8-bbce-b57f84a03420', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '315224e9-7025-4ca8-97ad-3c90583783e7', ei."ID", '311EF033-BF80-43B2-8BBB-7313D717F872', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '00790699-e12e-4561-9878-aaed7e089bcd', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5ab0d277-898f-48af-80f1-141b589a942c', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9113c14f-02d2-4846-86ed-b37d717a0338', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_SpaceItem_EntityID_RecordUUID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_SpaceItem_EntityID_RecordUUID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1df501fa-4af1-4826-b3a5-e500a6c0c73d', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f25a5f86-9b08-4ea9-9c8b-1562bd1a4cc9', ei."ID", '27884D1B-F49D-4B8D-A714-1507FB2EA16A', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b71fc892-cc9f-4aca-b3e9-f3c466b65372', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 3, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9449f376-8722-4cdc-8345-00a94f68b4c8', ei."ID", 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', NULL, 4, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '703d52da-30ad-4942-8d62-8a67354a487e', ei."ID", '0A0C811B-7A58-4B90-B5F9-A67D4D06C706', NULL, 5, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 5);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'aa1db54b-913d-40a7-b3d2-53f66ac1b41a', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IX_SpaceItem_Entity_Record', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IX_SpaceItem_Entity_Record');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '22c8b8f5-d318-4a13-8d70-ea293e48c283', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5ff1be37-8318-4846-a4f1-edf4bedaa368', ei."ID", '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7fc8eee4-3dda-4fd6-b653-6c001bd04ef0', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 3, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '83e2cfb9-c2ed-4055-b447-7266737d2396', ei."ID", 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', NULL, 4, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IX_SpaceItem_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '38ee338c-ced5-45d7-915d-d15c0bdea66a', '41165FEC-A52B-469A-A880-3B108C39A65E', 'PK_SpaceItem', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'PK_SpaceItem');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c8117ae5-fe3a-43a0-af84-bc203ec38955', ei."ID", 'DA6FF4EB-D3D4-4F9D-9853-0473A63AA885', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'PK_SpaceItem' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a5f46fd3-a696-4bb8-bc57-4a7cca99f1a4', '41165FEC-A52B-469A-A880-3B108C39A65E', 'UQ_SpaceItem_Space_Entity_Record', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'UQ_SpaceItem_Space_Entity_Record');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4696b769-fe2e-4a3d-8100-ab771b07b517', ei."ID", 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'UQ_SpaceItem_Space_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '850d5c31-bf5e-415c-b723-23cd07cb4ff2', ei."ID", '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'UQ_SpaceItem_Space_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c355ae6d-9204-4cd9-ac6d-66f6d69e0031', ei."ID", '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'UQ_SpaceItem_Space_Entity_Record' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '785448d5-7ef9-4ab7-ae00-af0312268af0', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9b3ef7ff-2976-4152-86f5-3ec7340ff848', ei."ID", '06F163A0-715A-4648-BD10-E716BDB75B95', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1d5a41c2-2b3f-4aed-92bc-32819d89564d', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '931c0967-4996-4de2-b274-331159d80c8b', ei."ID", '8C38B0D4-537D-427F-84C9-E79917F11B72', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4bc78148-b322-4096-b263-30617e10db7a', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'dbf89f11-8d1f-4bfc-9387-eeda09b73223', ei."ID", '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ccba2215-d798-48da-b5e7-75119a2aefd2', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'PK_SpaceChat', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'PK_SpaceChat');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '77e5f8e6-6f28-4181-a03d-85301f91c6c1', ei."ID", '5C95E84F-EABD-4A47-B67D-3FD86979EC07', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'PK_SpaceChat' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'dfbb7400-f348-4604-93e1-00ecd884674d', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd7e2ff8f-5208-49b2-9a24-4dd669fbea26', ei."ID", 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '419e9bf1-8a5d-42e8-b860-c0c5816a769a', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '74cd6c0f-974a-4b58-b5e4-23f5ff2f1879', ei."ID", '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0db47b8a-52de-4e3b-9d62-5473b7f0a061', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5d045678-72bc-4c81-8a4c-86adc0c3dbbc', ei."ID", '0DDF6F20-20ED-4C75-B444-73206EB07BAE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5e7a6006-1bdb-4de6-b12c-dba94e71357a', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'PK_SpaceAnchor', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'PK_SpaceAnchor');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '661506b9-c7ad-4146-bd07-5add794199e8', ei."ID", '6FC4047C-6D66-4FAC-8D60-D5791524572A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'PK_SpaceAnchor' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c5c5a2d8-c3f2-4a8c-a9b3-70bbb31643c3', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Primary', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsPrimary]=TRUE)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'UQ_SpaceAnchor_Primary');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8caa3bc1-1996-4a38-a3c6-17f17a8cdf08', ei."ID", '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Primary' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a9515f3d-6953-4c66-8af4-ae680df3f43e', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_PrimaryPerType', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsPrimary]=TRUE)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'UQ_SpaceAnchor_PrimaryPerType');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '71ba21d8-118b-403b-ba59-406758a5cd57', ei."ID", '0DDF6F20-20ED-4C75-B444-73206EB07BAE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_PrimaryPerType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '0eaa0a2d-2439-41e4-8b3f-df65360cf080', ei."ID", 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_PrimaryPerType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '204c316c-46e3-4808-bbbf-0ec449410fd4', ei."ID", '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_PrimaryPerType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0e7288d8-1919-459c-85b6-4e9d1be4208b', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Space_Entity_Record_Role', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f8543c1f-425b-45a5-bff5-9291fc8c3cee', ei."ID", '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'a3d6b59f-1650-4e82-b24e-a3ab1be84525', ei."ID", 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '255d2767-e10d-40c8-9414-732d4e349eed', ei."ID", '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '42ebe24e-b347-439f-996e-d412d05a9821', ei."ID", 'E7B101BF-C210-493D-9816-4ED9AD7156D0', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6fc76ed5-c8ee-4612-a511-281cd214d90d', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e3e75531-f539-4581-8b03-27aa71de304c', ei."ID", '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4cb14249-cf0f-44b5-91e9-8802f68f5f83', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '42efce46-6a0d-4ce8-9ef4-d4292d3352dd', ei."ID", 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b4ce186f-a295-46ec-ad90-ebf6d005debb', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '47873d4f-5d8a-447a-b693-0a8f3a1cd117', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '78c1dbbb-78fd-46d7-8934-9ecb09c38c4c', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'PK_SpaceGrant', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'PK_SpaceGrant');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '219c9ee3-43be-49f2-80e3-f932a3cf6239', ei."ID", 'E32AEE83-1C7F-4021-9263-4870CC31AFEF', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'PK_SpaceGrant' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '68b3cf3d-344e-461d-8718-2df4f5bb94ce', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_App', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_App');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'da969b68-478c-4874-8b20-bca736035ee8', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '888de751-9bec-4177-b4d4-fb9c5136751f', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6112a526-2d7e-4413-b543-e51efc0f508b', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '87e894bc-5159-48a5-a2ac-704194d2db30', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_App', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_DefaultAgent_App');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '421538b7-8bd8-4e4d-8d58-6f540b7bb1cd', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_DefaultAgent_App' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7ffe55b2-fff7-4b5d-a099-a47dbd73b996', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Space', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE AND [SpaceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_DefaultAgent_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6e4d3f16-0855-446b-8055-46d4f2c940b6', ei."ID", '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_DefaultAgent_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1f8db010-7216-4d9e-97e7-6a55833a87f8', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Type', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([IsDefault]=TRUE AND [SpaceTypeID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_DefaultAgent_Type');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ff55e906-169d-4d3a-9921-73586a98af95', ei."ID", 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_DefaultAgent_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '41026ad9-a178-46ad-a334-da098789de22', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Space', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'dda6d8f8-1efc-43c8-a969-a6b259642a0c', ei."ID", '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '47e5e0a8-0a95-47a8-aee9-f328e6ea3d58', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'bf1846e3-8a95-4484-b531-9c1fcd84cf15', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c2de592d-1a78-4844-b06a-23dfd9211f37', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '67230a74-ec90-4bb3-9c0c-01a1a005a541', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Type', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceTypeID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'UQ_SpaceGrant_Type');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '380e5a8b-adda-4883-bd38-13ea72af7e63', ei."ID", 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '14b3322b-65d5-4921-ba79-af24dbe1bbea', ei."ID", 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'a66d5f59-ca21-4a84-bdc3-a31c1d85f160', ei."ID", 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9b1883fb-966a-452a-bb95-e74ccf19c4bc', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'UQ_SpaceGrant_Type' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'f6fe4edb-46c0-4461-92aa-e18651ffe0f8', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '65d31e3a-b769-4b5f-987e-0bf7639d56d2', ei."ID", 'B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4c2b5ec5-78fa-4442-98e8-52b0350e390d', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7cffa1f8-f685-4212-9379-cb3ef9fadcff', ei."ID", 'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1271d1ba-7432-43c3-958e-9c1d84f95441', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1a19f608-4b7f-47b2-9969-b62fb53b3f1a', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9f3b9364-5b41-4116-922d-d507a2bec809', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '40b01882-3020-44c0-a4b4-494c18a8949f', ei."ID", 'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b85f41ab-3e2e-4632-acac-fd80e818aa15', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7f3caee0-5f9e-478f-b147-2272d2541672', ei."ID", 'B1000003-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '2dbc164a-b573-40ef-b97a-5531813f13e1', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3bf00fb1-13fd-46f3-bf9f-bbe81e23dec2', ei."ID", 'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'f64aefa7-a09e-4e4a-b3db-3580a5fcbce2', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8c008f0d-6428-490e-a9d8-4ae040155389', ei."ID", 'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '339e93ca-0440-49c7-93a5-123df8872801', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'acb4a7c2-b263-416c-bed9-acd5f806fbb7', ei."ID", 'B1000010-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4d0a6ed4-9b24-4620-be08-71c2205b09c8', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_ConversationDetail', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '02827dca-5d7e-43b8-9b5f-0e6fbe1a9990', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '974d437a-1c4d-45c9-a099-ffcb5d988179', ei."ID", 'B1000015-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c01e5448-d1e2-4c75-9aeb-f75890ac6aed', ei."ID", 'B1000022-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7a00a4f6-f299-4e84-a97b-b2e7c8110294', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_OriginatingScope', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1ded7c02-e492-4840-b016-73a4efe14cd7', ei."ID", 'B1000030-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '68933c6e-8a11-40aa-88a1-b627ee0d83bf', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '364a96b2-0ee8-4a64-9802-9244ed2da86c', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_Space_Band', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '73af1ec3-ef4f-4694-a616-c4140a850392', ei."ID", 'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '57b76da0-f1d8-481e-b1ca-8ebca3bb62ca', ei."ID", 'B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'dfb8dc20-5454-4ac1-8081-e5d71dcfa2e6', ei."ID", 'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '20e66fdd-41c7-4c61-8b95-209c4daa97c8', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'PK_SpaceAgentSourceReceipt', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'PK_SpaceAgentSourceReceipt');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9bfde48a-b8ad-4ad3-9666-de539471bb10', ei."ID", 'B1000001-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'PK_SpaceAgentSourceReceipt' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8643b995-6d40-4960-926d-5cbf0f7705c4', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([ContentSourceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5da27207-3f70-4fea-a6da-d20bd2360203', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4bc92b09-0e6a-4ffc-9044-b04ef305b146', ei."ID", 'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '30a02c40-1807-42df-8d47-27840f8f7982', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceItemID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '04f58dfd-eee9-4c6e-b33b-6be08f17367c', ei."ID", 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '158827d2-c7ac-4abd-ae65-ea5f5b7c05c9', ei."ID", 'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8649f0de-0921-4d20-a566-da8e36d9303b', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '29c33e81-20eb-4ce7-bf71-f235647e8808', ei."ID", '8D1219C0-03AB-4282-B12D-7F1C9264CC5A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'bccaf982-f6ea-4ce7-84fd-950edad9f7ac', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'a656aa11-452b-4d2b-9333-5a023d22c0e0', ei."ID", 'C51F17DC-EE2A-44A2-B454-B1E8513F6FB7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a2d99aa8-2a37-4587-8540-6065cc8af7ca', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2d87d624-2698-4374-9c94-a71c61e32269', ei."ID", 'C51D518D-D106-4403-857A-9C2F9C59E53F', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a709788b-e669-415b-ad3a-f8bfb696cf51', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'PK_ShareNotice', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing."Name" = 'PK_ShareNotice');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c7a46a76-fa31-42ee-a6bd-39c028a624ea', ei."ID", '7C65C7AB-BD2A-4EF1-B7DD-27DB69C522ED', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei."Name" = 'PK_ShareNotice' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e919274a-1d77-494c-9974-b82f52207335', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ff924b75-55c9-4efb-83ba-60d654b90d64', ei."ID", '1522BBFC-D0C2-4E5F-9C71-B2A3459A8A35', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b56e72ba-fb7c-4236-8a04-34447508cf81', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '371f98f3-2aff-4c7d-a638-29db1f513f3d', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '56651353-8d57-4349-a7de-a2d37b0a8846', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '23e9bc95-bcc8-4e97-8ff4-d250e2493559', ei."ID", '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'fe74d021-cc02-43f3-bcf8-e08a321ce7ee', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '051a5051-1ab4-4244-9f17-ef26d5598431', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8e818f23-3032-45b0-86ac-c8ce7e59b804', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IX_SpaceMember_UserID_Status_Cover', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, '([Status]=N''Active'')', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IX_SpaceMember_UserID_Status_Cover');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5ed60b60-4f4b-4d0d-afb9-310ce26ea700', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4635b5f9-4630-4a29-a60d-658664c4f777', ei."ID", '0E14CF05-6787-4C37-88D8-25C8D644436C', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b1019282-cde8-4b31-80b0-137ec470069f', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 3, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c39437ff-4124-47a1-8248-225a821ee8b1', ei."ID", '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 4, 'Include', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IX_SpaceMember_UserID_Status_Cover' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '8ef812e7-2b5a-4637-a19b-f3d3a2450950', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'PK_SpaceMember', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'PK_SpaceMember');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '47998fa1-9e61-4990-850e-22511446446f', ei."ID", '4AAFFF81-8843-40B3-BD77-47BD577D1662', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'PK_SpaceMember' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b7023c61-f0bd-4e0a-b554-0a8f766af698', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'UQ_SpaceMember_Space_User', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'UQ_SpaceMember_Space_User');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '11324a42-11a7-4dbd-a6ee-df9ec44423d6', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'UQ_SpaceMember_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '543465e7-1414-45ab-b72f-5c21c927fe71', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'UQ_SpaceMember_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '66cb84ab-815c-4bbe-8f12-685e83805305', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '7254f4fd-6eef-4cc7-a128-f7813c4b3f1c', ei."ID", '51C8F841-53DC-4021-95AF-019317D0B7BA', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '2cfa8df8-92cd-4140-ae2c-2057b5f9b916', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd7ad659a-6b0d-4654-9621-b47cf6d3b0e8', ei."ID", '2C525DBC-BFF7-47A5-9619-BC9251DBEFE1', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0a1ac736-1a41-448d-ba17-4aa7e75d2b45', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'PK_SpaceNote', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing."Name" = 'PK_SpaceNote');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '098fe1e5-6098-4d56-9e13-eda5fb7c6f53', ei."ID", 'BDCA0BA4-C979-4CC3-B1DD-3582495E0906', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei."Name" = 'PK_SpaceNote' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '76ec8a2b-235d-4dec-85d4-353c5e9c4810', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '484b9885-66e2-4302-a581-02ec30cb95f5', ei."ID", 'E8A10003-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c8c6551b-ba77-496d-96dc-a88956d81a49', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f49e12a6-a84a-4f9c-9184-bf707cbc3408', ei."ID", 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '2ad48ef4-a732-4569-a15b-76a99a12614c', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'babcf969-8e83-49b3-9b74-ac6e0202fb68', ei."ID", 'E8A10008-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'aab63f0c-02a4-4e2f-bc02-290501f08e4e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3a111118-d63e-4a90-a5d2-34e4f0589cc6', ei."ID", 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f8b87b8e-8cc6-4802-a1a0-e4a7674c3c26', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'bcc58d98-4f82-4339-b914-c907d8024fb5', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'df78cf8d-d718-4517-8d98-3565c76b3241', ei."ID", 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '23e7cccd-9547-4b8b-85ea-ec41f83e4d05', ei."ID", 'E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9a2ce688-783a-4cb6-b858-6ab70b99ca51', ei."ID", 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3f433bc0-acfc-4995-a93b-77c371f22a93', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0205aa2c-da2d-4183-820c-efa97719568c', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '310dcfad-7839-4693-b1c9-1b493c7a5732', ei."ID", 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e46d721e-67c0-4668-82d0-5b5641c25ce4', ei."ID", 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1dd706f5-26e1-4984-b1bf-916099bad0c9', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7c29084e-b8b7-4108-ab97-88f88a24045e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'PK_SpaceNoticeEvent', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'PK_SpaceNoticeEvent');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '51399aaa-d573-4349-9f1f-4819278b1b4c', ei."ID", 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'PK_SpaceNoticeEvent' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b4ae8260-1a84-4034-84ef-5a06360bd846', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '94691916-85c0-4430-a069-b76aec323a63', ei."ID", 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0a327331-d75c-44c7-9a8a-70b8318c8d9e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8048d7e6-c7a3-4a5e-99e6-21fd89ea21ab', ei."ID", 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '22bc5e30-4406-48d4-8631-c6a3e25867a6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IX_SpaceNoticeWatermark_User_Space', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'IX_SpaceNoticeWatermark_User_Space');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '98adda33-20d5-44ff-ad56-b0589f4ea91b', ei."ID", 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IX_SpaceNoticeWatermark_User_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'ad304ff9-f295-49f4-b1f8-ab3071b6d8df', ei."ID", 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'IX_SpaceNoticeWatermark_User_Space' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0369ff9e-1356-4df4-bf80-194007f2ab5e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'PK_SpaceNoticeWatermark', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'PK_SpaceNoticeWatermark');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3758e48d-5d82-4e31-85aa-14b03f5dc05b', ei."ID", 'E8A20001-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'PK_SpaceNoticeWatermark' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '72d8277e-f32a-4579-9adb-b21897cb0418', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'UQ_SpaceNoticeWatermark_Space_User', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing."Name" = 'UQ_SpaceNoticeWatermark_Space_User');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '78ea3e8e-d0df-4f52-a241-4210a0afad7c', ei."ID", 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'UQ_SpaceNoticeWatermark_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'a26920af-928f-4690-83d1-3a44937854a8', ei."ID", 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei."Name" = 'UQ_SpaceNoticeWatermark_Space_User' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e185ffd2-71f0-46c6-b01b-5881cb94c898', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '144557cd-2ef4-453f-8f0f-3e58b55d0b0e', ei."ID", 'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0044717d-6506-4fe4-bd4a-67ad036ba956', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'dc6ee9d5-84b4-463e-b3dc-98a54f9d6326', ei."ID", 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '48d48a7a-2de4-49eb-a6e7-f6f01deb3413', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'PK_SpaceDigestCheckpoint', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'PK_SpaceDigestCheckpoint');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd4cab20d-4776-4054-98b7-722131fbd923', ei."ID", 'E8A30001-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'PK_SpaceDigestCheckpoint' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '5de21bbe-4f20-4f30-bfce-024c40b0114e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Global_Cadence', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceID] IS NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3ca0e343-6391-4f64-90a2-95d9008b5add', ei."ID", 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '6a5dc73b-fdad-469a-a2ed-022616d00db5', ei."ID", 'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '65fd5ff7-ca3f-425d-8ee7-4307cbad4c7c', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Space_Cadence', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([SpaceID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '622c3e00-54b1-4aa3-b588-3c0ab7d76ea1', ei."ID", 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '127e7833-2aa8-4fd2-8178-e2da15b718ea', ei."ID", 'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '802d3601-4632-46f7-8d7c-73794a2205af', ei."ID", 'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '13659949-92fe-4d45-8de6-035457d0722f', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'PK_SpaceRoleType', 'BTree', 'CLUSTERED', TRUE, TRUE, TRUE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing."Name" = 'PK_SpaceRoleType');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '70b4f6a7-db47-4780-9478-a5bbd0a0d1a2', ei."ID", '3C16BF1B-DAA7-4CDF-9453-F94F75AA471B', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei."Name" = 'PK_SpaceRoleType' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a67b1739-97ac-4e47-b4aa-4b6c0caa11a0', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'UQ_SpaceRoleType_Code', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing."Name" = 'UQ_SpaceRoleType_Code');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '4d43af86-11be-425b-a7fc-04f2398bb3a9', ei."ID", '1B1A2DD3-1307-41E3-9990-97E7870B3AD5', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei."Name" = 'UQ_SpaceRoleType_Code' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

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
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = '0a02181d-aa3e-4a18-9510-5fa0cc27dd8e' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND "RelatedEntityJoinField" = 'TargetEntityID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('0a02181d-aa3e-4a18-9510-5fa0cc27dd8e', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'TargetEntityID', 'One To Many', TRUE, TRUE, 142, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = '53d7e022-dd93-4b6a-9bc4-703b4aa90737' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "RelatedEntityJoinField" = 'TargetEntityID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('53d7e022-dd93-4b6a-9bc4-703b4aa90737', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'TargetEntityID', 'One To Many', TRUE, TRUE, 143, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = 'cfcfecc9-34f0-4c5d-9458-9905e93034aa' OR ("EntityID" = 'C70448F9-9792-41D7-A82C-784B66429D54' AND "RelatedEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "RelatedEntityJoinField" = 'OrganizationID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('cfcfecc9-34f0-4c5d-9458-9905e93034aa', 'C70448F9-9792-41D7-A82C-784B66429D54', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'OrganizationID', 'One To Many', TRUE, TRUE, 10, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '70f65a5e-5bb4-4add-b687-3f555d1ba2f2' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'ConversationDetail')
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
        '70f65a5e-5bb4-4add-b687-3f555d1ba2f2',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '39aeac76-c882-4e24-8cfb-7d6fb15bbf27' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'AgentRun')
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
        '39aeac76-c882-4e24-8cfb-7d6fb15bbf27',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'b9afd817-71fa-419e-b81c-469619b6346e' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'Organization')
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
        'b9afd817-71fa-419e-b81c-469619b6346e',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'e72019fa-16dd-416a-8bb4-16c2aad60fb3' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'RootParentID')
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
        'e72019fa-16dd-416a-8bb4-16c2aad60fb3',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'db115e60-69af-4208-af71-e698ab615af8' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDDepth')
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
        'db115e60-69af-4208-af71-e698ab615af8',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '6372ee8b-8071-4d9c-966f-660af3ac7c8b' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDPath')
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
        '6372ee8b-8071-4d9c-966f-660af3ac7c8b',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '29a5bbce-f1e5-4d2f-88c1-26cdfd4c9472' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDIsLeaf')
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
        '29a5bbce-f1e5-4d2f-88c1-26cdfd4c9472',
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '2fe322da-e5a3-4838-a13c-3aeaa22a9bec' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDChildCount')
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
        '2fe322da-e5a3-4838-a13c-3aeaa22a9bec',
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

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '043d0658-0770-498d-909b-1fe5e30ce1ff', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5fcbe248-963a-4f47-a6b3-84a897a9245a', ei."ID", 'A4B6E207-6E4D-4650-8C58-BB70B2804594', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4aa56d41-7a33-4cc1-b7ee-54adca3dacf3', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_OrganizationID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Space_OrganizationID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'cf1aa5a2-3844-413a-be32-8feb2476d2eb', ei."ID", '0357CEBA-F3C7-46B3-BC1D-921E8EA65DA2', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Space_OrganizationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0ab522c3-b6ad-4e2b-b7c2-97c1be0a7a63', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c99563ba-9424-4774-b2b6-8bb2f157da7a', ei."ID", '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'cbbc14de-d544-4b55-b2d6-5d45d769ef12', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'edb2e0f1-9f84-46f6-bf7d-c73016d1ad9e', ei."ID", '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '2fddb193-a65e-47f8-a2eb-0b9861c264c3', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5a422b95-367c-46c4-9bd6-9b3cac88a8ba', ei."ID", '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'd9f0f846-e7a3-492c-93af-7e12400cfe84', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c6e5a7ca-dd9c-4b86-9beb-828559bce6b0', ei."ID", 'B1000011-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '99637368-b7ec-486e-b1d8-d5d51583d312', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'eaf06995-934c-40ec-90b8-26f113d4be70', ei."ID", 'E8A10009-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

/* SQL text to set default column width where needed */

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1a752d43-7e6d-4d6b-bb2e-ccff5fb4608c', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8919b317-2786-435b-9596-4472056a30ce', ei."ID", '06F163A0-715A-4648-BD10-E716BDB75B95', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3ebf5383-8ffc-497f-92fb-62c8831d4f2e', ei."ID", '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2f0e511f-00c4-49f1-b113-bcf388c1446c', ei."ID", 'D3FF7771-EEB6-46D1-A1CF-7D5977142EE1', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '23cce819-e9e4-4610-a56d-d12589ca3ae4', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '28b0ffa7-3f44-4241-9f4b-5bda5a055730', ei."ID", '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9e7665c2-3b23-4df8-ab6b-5090c60204ed', ei."ID", '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1fb34515-41c3-4a04-8813-bd35f51e707d', ei."ID", '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 3, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 3);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f95fb7bd-c268-4624-bcc4-940885a62e7b', ei."ID", '0E14CF05-6787-4C37-88D8-25C8D644436C', NULL, 4, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 4);

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b858a67c-52e8-4cc8-90a5-b5c222e1e969', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'IDX_RLS_SpaceRoleType_CanContribute', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, NULL, FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing."Name" = 'IDX_RLS_SpaceRoleType_CanContribute');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '84f2825a-6b19-41d9-be76-d8c50fa2e1c9', ei."ID", '7DDD0E2E-5781-4008-825E-805BA799979E', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei."Name" = 'IDX_RLS_SpaceRoleType_CanContribute' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);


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
/* Index for Foreign Keys for SpaceAnchor */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceAnchor
-- Skipped when the index exists or another unfiltered index already leads with the column.;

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
/* spCreate SQL for MJ_BizApps_Collaboration: Space Role Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spCreateSpaceRoleType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceRoleType
------------------------------------------------------------;

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Space Role Types */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpaceRoleType" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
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

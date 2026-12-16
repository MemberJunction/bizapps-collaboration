-- @mj-pg-provenance: split-bake v1 source=V202612160415__v6.3.x__Space_OrganizationID.sql source-sha256=ea735fb382377b0e01ea4c324f2634fd3367c5976fc2221f02f204c3b9ad68f4 mode=needs-hand-rebaked
-- ============================================================================
-- MemberJunction PostgreSQL Migration — V202612160415__v6.3.x__Space_OrganizationID.sql
-- Split-and-regenerate with INLINE NATIVE CodeGen baking: hand-written DDL transpiled
-- (AST dialect), hand-finished statements marked below, metadata DML inline,
-- and CodeGen objects (views/sprocs/triggers/grants) baked natively from `mj codegen`.
-- Applies standalone via `mj migrate` — no deploy codegen.
-- ============================================================================

-- None required: UUID defaults use the built-in gen_random_uuid() (PostgreSQL 13+).
CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;
SET search_path TO __mj_bizappscollaboration, public;
SET standard_conforming_strings = on;

-- =============================================================================
-- Migration: V202612160415__v6.3.x__Space_OrganizationID.sql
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

ALTER TABLE __mj_bizappscollaboration."Space"
  ADD COLUMN "OrganizationID" UUID NULL;

ALTER TABLE __mj_bizappscollaboration."Space"
  ADD CONSTRAINT "FK_Space_Organization" FOREIGN KEY ("OrganizationID") REFERENCES __mj_bizappscommon."Organization" (
    "ID"
  );

COMMENT ON COLUMN __mj_bizappscollaboration."Space"."OrganizationID" IS 'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, and the value does not change once the space is saved.';

/* Not carried over from the SQL Server migration: its schema-sync calls (spUpdateExistingEntitiesFromSchema,
   spUpdateExistingEntityFieldsFromSchema, spSetDefaultColumnWidthWhereNeeded, spUpdateSchemaInfoFromDatabase, and
   the entity-scoped field sync and second column-width pass after the generated objects). The other counterparts
   in this chain carry none of them: on PostgreSQL the Open App metadata refresh that follows every `mj migrate`
   and `mj app install` runs them for this schema. Inside a migration the field sync stops the install on
   MemberJunction 6.3.0-edge.4, which writes a stored generated column's expression into EntityField.DefaultValue
   (255 characters; SpaceChat.DirectPairUserLowID, SpaceChat.DirectPairUserHighID and SpaceItem.RecordUUID are
   longer). MemberJunction 6.3.0-edge.5 no longer does.
   Also not carried over: the EntityIndex / EntityIndexField rows for IDX_AUTO_MJ_FKEY_Space_OrganizationID. CodeGen
   names the index idx_auto_mj_fkey_space_organization_id on PostgreSQL (created below), and this chain carries no
   CodeGen index rows on PostgreSQL. */

/* SQL text to insert 1 new entity field(s) */

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '9b941df9-86bf-48db-8c60-20e0a004a790' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'OrganizationID')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('9b941df9-86bf-48db-8c60-20e0a004a790', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'OrganizationID', 'Organization ID', 'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, and the value does not change once the space is saved.', 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, 'C70448F9-9792-41D7-A82C-784B66429D54', 'ID', FALSE, FALSE, TRUE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

/* Create Entity Relationship: MJ_BizApps_Common: Organizations -> MJ_BizApps_Collaboration: Spaces (One To Many via OrganizationID) */

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityRelationship" WHERE "ID" = 'c4cfe98a-84c6-4755-81fe-5fe6c533244c' OR ("EntityID" = 'C70448F9-9792-41D7-A82C-784B66429D54' AND "RelatedEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "RelatedEntityJoinField" = 'OrganizationID')) THEN
    INSERT INTO "${mjSchema}"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('c4cfe98a-84c6-4755-81fe-5fe6c533244c', 'C70448F9-9792-41D7-A82C-784B66429D54', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'OrganizationID', 'One To Many', TRUE, TRUE, 9, NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '3e97f95d-0c12-4aff-9819-6fadde3e6d11' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'Organization')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('3e97f95d-0c12-4aff-9819-6fadde3e6d11', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'Organization', 'Organization', NULL, 'nvarchar', 510, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

/* Hand-finished: related entity name field map for Space.OrganizationID (the SQL Server migration calls
   spUpdateEntityFieldRelatedEntityNameFieldMap; the converter does not emit the call) */
SELECT "${mjSchema}"."spUpdateEntityFieldRelatedEntityNameFieldMap"('9B941DF9-86BF-48DB-8C60-20E0A004A790'::uuid, 'Organization');

-- ===================== CodeGen (native PG, baked) =====================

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
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'OrganizationID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_organization_id"
            ON "__mj_bizappscollaboration"."Space" ("OrganizationID");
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
    mjBizAppsCommonOrganization_OrganizationID."Name" AS "Organization",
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
    "${mjSchema}"."User" AS MJUser_OwnerID
  ON
    "s"."OwnerID" = MJUser_OwnerID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceTypeStatus" AS mjbizappscollaborationSpaceTypeStatus_StatusID
  ON
    "s"."StatusID" = mjbizappscollaborationSpaceTypeStatus_StatusID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Organization" AS mjBizAppsCommonOrganization_OrganizationID
  ON
    "s"."OrganizationID" = mjBizAppsCommonOrganization_OrganizationID."ID"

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
    p_contactprivacylevel varchar(20) DEFAULT NULL,
    p_organizationid_clear boolean DEFAULT false,
    p_organizationid UUID DEFAULT NULL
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
                "ContactPrivacyLevel",
                "OrganizationID"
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
                COALESCE(p_contactprivacylevel, 'Standard'),
                CASE WHEN p_organizationid_clear = true THEN NULL ELSE COALESCE(p_organizationid, NULL) END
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
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."Space" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpace" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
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
    p_contactprivacylevel varchar(20) DEFAULT NULL,
    p_organizationid_clear boolean DEFAULT false,
    p_organizationid UUID DEFAULT NULL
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
        "OrganizationID" = CASE WHEN p_organizationid_clear = true THEN NULL ELSE COALESCE(p_organizationid, "OrganizationID") END,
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
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."Space" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "PriorityLevel", "ObjectiveSummary", "KpiTargetSummary", "CalendarSyncProvider", "CalendarSyncBindingID", "AssistantIndexingPolicy", "ContactPrivacyLevel", "OrganizationID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "PriorityLevel", "ObjectiveSummary", "KpiTargetSummary", "CalendarSyncProvider", "CalendarSyncBindingID", "AssistantIndexingPolicy", "ContactPrivacyLevel", "OrganizationID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "PriorityLevel", "ObjectiveSummary", "KpiTargetSummary", "CalendarSyncProvider", "CalendarSyncBindingID", "AssistantIndexingPolicy", "ContactPrivacyLevel", "OrganizationID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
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

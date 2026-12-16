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
-- Migration: V202611252359__v0.2.x__Space_ImageURL.sql
-- Adds optional ImageURL column on Space for square space avatars/logos
-- (URL or 128x128 WebP data URI).
-- =============================================================================

ALTER TABLE __mj_BizAppsCollaboration."Space"
 ADD COLUMN IF NOT EXISTS "ImageURL" TEXT NULL;


-- ===================== Views =====================

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpaces';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_BizAppsCollaboration."vwSpaces"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpaceType_SpaceTypeID"."Name" AS "SpaceType",
    "mjBizAppsCollaborationSpace_ParentID"."Name" AS "Parent",
    "MJUser_OwnerID"."Name" AS "Owner",
    "mjBizAppsCollaborationSpaceTypeStatus_StatusID"."Name" AS "Status"
FROM
    __mj_BizAppsCollaboration."Space" AS s
INNER JOIN
    __mj_BizAppsCollaboration."SpaceType" AS "mjBizAppsCollaborationSpaceType_SpaceTypeID"
  ON
    s."SpaceTypeID" = "mjBizAppsCollaborationSpaceType_SpaceTypeID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."Space" AS "mjBizAppsCollaborationSpace_ParentID"
  ON
    s."ParentID" = "mjBizAppsCollaborationSpace_ParentID"."ID"
INNER JOIN
    ${mjSchema}."User" AS "MJUser_OwnerID"
  ON
    s."OwnerID" = "MJUser_OwnerID"."ID"
LEFT OUTER JOIN
    __mj_BizAppsCollaboration."SpaceTypeStatus" AS "mjBizAppsCollaborationSpaceTypeStatus_StatusID"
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


-- ===================== Stored Procedures (sp*) =====================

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
    IN p_ImageURL TEXT DEFAULT NULL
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
                "ImageURL"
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
                CASE WHEN p_ImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_ImageURL, NULL) END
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
                "ImageURL"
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
                CASE WHEN p_ImageURL_Clear = TRUE THEN NULL ELSE COALESCE(p_ImageURL, NULL) END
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
    IN p_ImageURL TEXT DEFAULT NULL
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '5a604436-9f95-472a-89ba-42f5af8316c8' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ImageURL')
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
        '5a604436-9f95-472a-89ba-42f5af8316c8',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- "Entity": "MJ_BizApps_Collaboration": "Spaces"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'ImageURL',
        'Image URL',
        'Optional square avatar/logo URL or 128x128 WebP data URI for the Space.',
        'nvarchar',
        -1,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        TRUE,
        FALSE,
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


-- ===================== Grants =====================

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

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
/* spCreate Permissions for MJ_BizApps_Collaboration: Spaces */

DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spCreateSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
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
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" FROM "cdp_Developer"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN REVOKE EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" FROM "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_BizAppsCollaboration."spUpdateSpace" TO "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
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
/* SQL text to update existing entity fields from schema (1 scoped entity) */


-- ===================== Comments =====================

COMMENT ON COLUMN __mj_BizAppsCollaboration."Space"."ImageURL" IS 'Optional square avatar/logo URL or 128x128 WebP data URI for the Space.';


-- ===================== Other =====================

-- =============================================================================
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

/* SQL text to update existing entities from schema */

/* spUpdate Permissions for MJ_BizApps_Collaboration: Spaces */

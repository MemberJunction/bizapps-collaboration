-- @mj-pg-provenance: split-bake v1 source=V202610310432__v0.1.x__Space_Pages.sql source-sha256=2ab43fddf89053dc837e64d118f2b256427f40377c991d0d3222168dde98da66 mode=baked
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

-- ============================================================================
-- BizApps Collaboration: SpacePage table for built-in tab layouts & custom pages
-- ============================================================================

CREATE TABLE __mj_bizappscollaboration."SpacePage" (
 "ID" UUID NOT NULL DEFAULT gen_random_uuid(),
 "SpaceID" UUID NOT NULL,
 "BuiltInTab" VARCHAR(30) NULL,
 "Title" VARCHAR(200) NOT NULL,
 "IconClass" VARCHAR(100) NULL,
 "Band" VARCHAR(10) NOT NULL DEFAULT 'Team',
 "Status" VARCHAR(20) NOT NULL DEFAULT 'Published',
 "Sequence" INTEGER NOT NULL DEFAULT 0,
 "PublishedBlocks" TEXT NULL,
 "DraftBlocks" TEXT NULL,
 "DraftTitle" VARCHAR(200) NULL,
 "PublishedByUserID" UUID NULL,
 "PublishedAt" TIMESTAMPTZ NULL,
 CONSTRAINT "PK_SpacePage" PRIMARY KEY ("ID"),
 CONSTRAINT "FK_SpacePage_Space" FOREIGN KEY ("SpaceID") REFERENCES __mj_bizappscollaboration."Space" ("ID"),
 CONSTRAINT "FK_SpacePage_PublishedByUser" FOREIGN KEY ("PublishedByUserID") REFERENCES ${mjSchema}."User" ("ID"),
 CONSTRAINT "CK_SpacePage_Band" CHECK ("Band"='Shared' OR "Band"='Team'),
 CONSTRAINT "CK_SpacePage_Status" CHECK ("Status"='Draft' OR "Status"='Published')
);

CREATE UNIQUE  INDEX IF NOT EXISTS "UQ_SpacePage_Space_BuiltInTab"
ON __mj_bizappscollaboration."SpacePage" ("SpaceID", "BuiltInTab")
WHERE ("BuiltInTab" IS NOT NULL);

ALTER TABLE __mj_bizappscollaboration."SpacePage"
 ADD COLUMN IF NOT EXISTS "__mj_CreatedAt" TIMESTAMPTZ NULL;

/* SQL text to add special date field __mj_UpdatedAt to entity __mj_bizappscollaboration.SpacePage */
ALTER TABLE __mj_bizappscollaboration."SpacePage"
 ADD COLUMN IF NOT EXISTS "__mj_UpdatedAt" TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpacePage_SpaceID" ON __mj_bizappscollaboration."SpacePage" ("SpaceID");

CREATE INDEX IF NOT EXISTS "IDX_AUTO_MJ_FKEY_SpacePage_PublishedByUserID" ON __mj_bizappscollaboration."SpacePage" ("PublishedByUserID");


-- ===================== Views =====================

DO $do$
DECLARE
  v_target_schema CONSTANT TEXT := '__mj_bizappscollaboration';
  v_target_name CONSTANT TEXT := 'vwSpacePages';
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW __mj_bizappscollaboration."vwSpacePages"
AS SELECT
    s.*,
    "mjBizAppsCollaborationSpace_SpaceID"."Name" AS "Space",
    "MJUser_PublishedByUserID"."Name" AS "PublishedByUser"
FROM
    __mj_bizappscollaboration."SpacePage" AS s
INNER JOIN
    __mj_bizappscollaboration."Space" AS "mjBizAppsCollaborationSpace_SpaceID"
  ON
    s."SpaceID" = "mjBizAppsCollaborationSpace_SpaceID"."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS "MJUser_PublishedByUserID"
  ON
    s."PublishedByUserID" = "MJUser_PublishedByUserID"."ID"$vsql$;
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


-- ===================== Triggers =====================

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_page"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_update_space_page" ON __mj_bizappscollaboration."SpacePage";
CREATE TRIGGER "trg_update_space_page"
    BEFORE UPDATE ON __mj_bizappscollaboration."SpacePage"
    FOR EACH ROW
    EXECUTE FUNCTION __mj_bizappscollaboration."fn_trg_update_space_page"();

-- ===================== Data (INSERT/UPDATE/DELETE) =====================

INSERT INTO ${mjSchema}."Entity" (
         "ID",
         "Name",
         "DisplayName",
         "Description",
         "NameSuffix",
         "BaseTable",
         "BaseView",
         "SchemaName",
         "IncludeInAPI",
         "AllowUserSearchAPI",
         "AllowCaching",
         "TrackRecordChanges",
         "AuditRecordAccess",
         "AuditViewRuns",
         "AllowAllRowsAPI",
         "AllowCreateAPI",
         "AllowUpdateAPI",
         "AllowDeleteAPI",
         "UserViewMaxRows"
         , "__mj_CreatedAt"
         , "__mj_UpdatedAt"
      )
      VALUES (
         'efe52365-941e-4a5a-b6e3-6733013ec9e3',
         'MJ_BizApps_Collaboration: Space Pages',
         'Space Pages',
         'A customizable block-canvas page in a space: either the saved block layout for a tab (BuiltInTab set) or a custom page in the space''s Pages tab (BuiltInTab null).',
         NULL,
         'SpacePage',
         'vwSpacePages',
         '__mj_bizappscollaboration',
         TRUE,
         TRUE,
         FALSE,
         TRUE,
         FALSE,
         FALSE,
         FALSE,
         TRUE,
         TRUE,
         TRUE,
         1000
         , NOW()
         , NOW()
      );

/* SQL generated to add entity MJ_BizApps_Collaboration: Space Pages to application ID: '94F5906B-38AB-4A9F-BFCA-3D395BBBC198' */

INSERT INTO ${mjSchema}."ApplicationEntity"
                                    ("ApplicationID", "EntityID", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES
                                    ('94F5906B-38AB-4A9F-BFCA-3D395BBBC198', 'efe52365-941e-4a5a-b6e3-6733013ec9e3', (SELECT COALESCE(MAX("Sequence"),0)+1 FROM ${mjSchema}."ApplicationEntity" WHERE "ApplicationID" = '94F5906B-38AB-4A9F-BFCA-3D395BBBC198'), NOW(), NOW());

/* SQL generated to add new permission for entity MJ_BizApps_Collaboration: Space Pages for role UI */

INSERT INTO ${mjSchema}."EntityPermission"
                ("EntityID", "RoleID", "Type", "CanRead", "CanCreate", "CanUpdate", "CanDelete", "__mj_CreatedAt", "__mj_UpdatedAt")
              SELECT CAST('efe52365-941e-4a5a-b6e3-6733013ec9e3' AS UUID), CAST('E0AFCCEC-6A37-EF11-86D4-000D3A4E707E' AS UUID), 'Allow', TRUE, FALSE, FALSE, FALSE, NOW(), NOW()
              WHERE NOT EXISTS (
                SELECT 1 FROM ${mjSchema}."EntityPermission"
                WHERE "EntityID" = CAST('efe52365-941e-4a5a-b6e3-6733013ec9e3' AS UUID) AND "RoleID" = CAST('E0AFCCEC-6A37-EF11-86D4-000D3A4E707E' AS UUID) AND "Type" = 'Allow'
              );

/* SQL generated to add new permission for entity MJ_BizApps_Collaboration: Space Pages for role Developer */

INSERT INTO ${mjSchema}."EntityPermission"
                ("EntityID", "RoleID", "Type", "CanRead", "CanCreate", "CanUpdate", "CanDelete", "__mj_CreatedAt", "__mj_UpdatedAt")
              SELECT CAST('efe52365-941e-4a5a-b6e3-6733013ec9e3' AS UUID), CAST('DEAFCCEC-6A37-EF11-86D4-000D3A4E707E' AS UUID), 'Allow', TRUE, TRUE, TRUE, TRUE, NOW(), NOW()
              WHERE NOT EXISTS (
                SELECT 1 FROM ${mjSchema}."EntityPermission"
                WHERE "EntityID" = CAST('efe52365-941e-4a5a-b6e3-6733013ec9e3' AS UUID) AND "RoleID" = CAST('DEAFCCEC-6A37-EF11-86D4-000D3A4E707E' AS UUID) AND "Type" = 'Allow'
              );

/* SQL generated to add new permission for entity MJ_BizApps_Collaboration: Space Pages for role Integration */

INSERT INTO ${mjSchema}."EntityPermission"
                ("EntityID", "RoleID", "Type", "CanRead", "CanCreate", "CanUpdate", "CanDelete", "__mj_CreatedAt", "__mj_UpdatedAt")
              SELECT CAST('efe52365-941e-4a5a-b6e3-6733013ec9e3' AS UUID), CAST('DFAFCCEC-6A37-EF11-86D4-000D3A4E707E' AS UUID), 'Allow', TRUE, TRUE, TRUE, TRUE, NOW(), NOW()
              WHERE NOT EXISTS (
                SELECT 1 FROM ${mjSchema}."EntityPermission"
                WHERE "EntityID" = CAST('efe52365-941e-4a5a-b6e3-6733013ec9e3' AS UUID) AND "RoleID" = CAST('DFAFCCEC-6A37-EF11-86D4-000D3A4E707E' AS UUID) AND "Type" = 'Allow'
              );

/* SQL text to update existing entities from schema */


/* SQL text to add special date field __mj_CreatedAt to entity __mj_bizappscollaboration."SpacePage" */

/* SQL text to add special date field __mj_CreatedAt to entity __mj_bizappscollaboration."SpacePage" */
UPDATE "__mj_bizappscollaboration"."SpacePage" SET "__mj_CreatedAt" = NOW() WHERE "__mj_CreatedAt" IS NULL;

/* SQL text to add special date field __mj_CreatedAt to entity __mj_bizappscollaboration.SpacePage */
ALTER TABLE __mj_bizappscollaboration."SpacePage" ALTER COLUMN "__mj_CreatedAt" SET NOT NULL;

ALTER TABLE __mj_bizappscollaboration."SpacePage"
  ALTER COLUMN "__mj_CreatedAt" SET DEFAULT NOW();

/* SQL text to add special date field __mj_UpdatedAt to entity __mj_bizappscollaboration."SpacePage" */
UPDATE "__mj_bizappscollaboration"."SpacePage" SET "__mj_UpdatedAt" = NOW() WHERE "__mj_UpdatedAt" IS NULL;

/* SQL text to add special date field __mj_UpdatedAt to entity __mj_bizappscollaboration.SpacePage */
ALTER TABLE __mj_bizappscollaboration."SpacePage" ALTER COLUMN "__mj_UpdatedAt" SET NOT NULL;

ALTER TABLE __mj_bizappscollaboration."SpacePage"
  ALTER COLUMN "__mj_UpdatedAt" SET DEFAULT NOW();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'b09befb9-48b1-4f99-b501-e3e521ccf5d6' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'ID')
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
        'b09befb9-48b1-4f99-b501-e3e521ccf5d6',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'ID',
        'ID',
        NULL,
        'UUID',
        16,
        0,
        0,
        FALSE,
        'gen_random_uuid()',
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        TRUE,
        TRUE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'c7e316d5-d4d6-45be-b907-9829c2eaf237' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'SpaceID')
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
        'c7e316d5-d4d6-45be-b907-9829c2eaf237',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'SpaceID',
        'Space ID',
        'The space this page belongs to.',
        'UUID',
        16,
        0,
        0,
        FALSE,
        NULL,
        FALSE,
        TRUE,
        FALSE,
        FALSE,
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
        'ID',
        FALSE,
        FALSE,
        TRUE,
        FALSE,
        FALSE,
        TRUE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '3a50ac92-7b75-4f19-873f-bccb0b4641f5' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'BuiltInTab')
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
        '3a50ac92-7b75-4f19-873f-bccb0b4641f5',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'BuiltInTab',
        'Built In Tab',
        'The tab key this page lays out (built-in or contributed by a space type), or null for a custom page.',
        'TEXT',
        60,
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
        TRUE,
        FALSE,
        TRUE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '744b77d4-7545-408a-ae99-f2c767f22bc3' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'Title')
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
        '744b77d4-7545-408a-ae99-f2c767f22bc3',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'Title',
        'Title',
        'The published title of the page.',
        'TEXT',
        400,
        0,
        0,
        FALSE,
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
        TRUE,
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '3703a479-0ab3-4623-a36a-1eb05a0d765c' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'IconClass')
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
        '3703a479-0ab3-4623-a36a-1eb05a0d765c',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'IconClass',
        'Icon Class',
        'Font Awesome icon class displayed beside the page title in the page rail and header.',
        'TEXT',
        200,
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
        TRUE,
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '5f087a4e-b521-4319-80c0-d3973c8f634b' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'Band')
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
        '5f087a4e-b521-4319-80c0-d3973c8f634b',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'Band',
        'Band',
        'Team or Shared: who in the space may read the page. A Shared page never moves back to Team.',
        'TEXT',
        20,
        0,
        0,
        FALSE,
        'Team',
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '8a9fe4df-9181-414a-9606-bf482d2248d6' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'Status')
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
        '8a9fe4df-9181-414a-9606-bf482d2248d6',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'Status',
        'Status',
        'Draft or Published lifecycle state of the page.',
        'TEXT',
        40,
        0,
        0,
        FALSE,
        'Published',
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'e20c7960-1cd9-4965-a983-95932770c839' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'Sequence')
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
        'e20c7960-1cd9-4965-a983-95932770c839',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'Sequence',
        'Sequence',
        'Display order among pages in the space.',
        'INTEGER',
        4,
        10,
        0,
        FALSE,
        '(0)',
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '390a7fff-30ff-49e9-8de0-4f80e4754c6d' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'PublishedBlocks')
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
        '390a7fff-30ff-49e9-8de0-4f80e4754c6d',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'PublishedBlocks',
        'Published Blocks',
        'JSON array of published canvas blocks (id, type, title, width, body, and block-specific properties).',
        'TEXT',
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'c0916779-b847-495d-8fc4-755afb7ba061' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'DraftBlocks')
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
        'c0916779-b847-495d-8fc4-755afb7ba061',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'DraftBlocks',
        'Draft Blocks',
        'JSON array of unpublished draft canvas blocks while a draft is in progress. Readable by anyone who can read the page (within the page''s band), as row filters apply per row rather than per column.',
        'TEXT',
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '80e15a26-14b9-4352-b7de-dce07d75ed2a' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'DraftTitle')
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
        '80e15a26-14b9-4352-b7de-dce07d75ed2a',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'DraftTitle',
        'Draft Title',
        'Unpublished draft title while a draft is in progress. Readable by anyone who can read the page (within the page''s band), as row filters apply per row rather than per column.',
        'TEXT',
        400,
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '84a627da-4736-483b-86db-3827b83d28e2' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'PublishedByUserID')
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
        '84a627da-4736-483b-86db-3827b83d28e2',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'PublishedByUserID',
        'Published By User ID',
        'The user who most recently published this page.',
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
        'E1238F34-2837-EF11-86D4-6045BDEE16E6',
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '9b5a583a-37a0-41f7-a3f4-1247f7a819b6' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'PublishedAt')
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
        '9b5a583a-37a0-41f7-a3f4-1247f7a819b6',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'PublishedAt',
        'Published At',
        'When this page was most recently published.',
        'TIMESTAMPTZ',
        10,
        34,
        7,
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '3993eb8b-6992-4bf1-836c-8448769041c2' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = '__mj_CreatedAt')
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
        '3993eb8b-6992-4bf1-836c-8448769041c2',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        '__mj_CreatedAt',
        'Created At',
        NULL,
        'TIMESTAMPTZ',
        10,
        34,
        7,
        FALSE,
        'NOW()',
        FALSE,
        FALSE,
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

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '2fdd7192-d0e6-47a4-a0d6-8911f034572a' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = '__mj_UpdatedAt')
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
        '2fdd7192-d0e6-47a4-a0d6-8911f034572a',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        '__mj_UpdatedAt',
        'Updated At',
        NULL,
        'TIMESTAMPTZ',
        10,
        34,
        7,
        FALSE,
        'NOW()',
        FALSE,
        FALSE,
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

INSERT INTO ${mjSchema}."EntityFieldValue"
                                       ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
                                    VALUES
                                       ('a7323627-654a-460f-acde-fc2110d235a4', '5F087A4E-B521-4319-80C0-D3973C8F634B', 1, 'Shared', 'Shared', NOW(), NOW());

/* SQL text to insert entity field value with ID b88cb476-5992-4d86-9f53-63c05fec9abc */

INSERT INTO ${mjSchema}."EntityFieldValue"
                                       ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
                                    VALUES
                                       ('b88cb476-5992-4d86-9f53-63c05fec9abc', '5F087A4E-B521-4319-80C0-D3973C8F634B', 2, 'Team', 'Team', NOW(), NOW());

/* SQL text to update ValueListType for entity field ID 5F087A4E-B521-4319-80C0-D3973C8F634B */

UPDATE ${mjSchema}."EntityField" SET "ValueListType"='List' WHERE "ID"='5F087A4E-B521-4319-80C0-D3973C8F634B';

/* SQL text to insert entity field value with ID 1ff5fe3c-36ec-4494-a2ad-504fc5f2019a */

INSERT INTO ${mjSchema}."EntityFieldValue"
                                       ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
                                    VALUES
                                       ('1ff5fe3c-36ec-4494-a2ad-504fc5f2019a', '8A9FE4DF-9181-414A-9606-BF482D2248D6', 1, 'Draft', 'Draft', NOW(), NOW());

/* SQL text to insert entity field value with ID 2c9996d1-b640-48ac-899d-6460e56732b8 */

INSERT INTO ${mjSchema}."EntityFieldValue"
                                       ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
                                    VALUES
                                       ('2c9996d1-b640-48ac-899d-6460e56732b8', '8A9FE4DF-9181-414A-9606-BF482D2248D6', 2, 'Published', 'Published', NOW(), NOW());

/* SQL text to update ValueListType for entity field ID 8A9FE4DF-9181-414A-9606-BF482D2248D6 */

UPDATE ${mjSchema}."EntityField" SET "ValueListType"='List' WHERE "ID"='8A9FE4DF-9181-414A-9606-BF482D2248D6';

/* Deterministic search-flag hygiene — seed name fields */

UPDATE ${mjSchema}."EntityField"
         SET "IncludeInUserSearchAPI" = TRUE,
             "UserSearchPredicateAPI" = 'BeginsWith'
         WHERE "ID" IN (
            SELECT ranked."ID" FROM (
               SELECT f."ID",
                      ROW_NUMBER() OVER (
                         PARTITION BY f."EntityID"
                         ORDER BY f."Sequence", f."Name"
                      ) AS rn
               FROM ${mjSchema}."EntityField" f
               INNER JOIN ${mjSchema}."Entity" e ON e."ID" = f."EntityID"
               WHERE LOWER(f."Name") IN ('name','title','firstname','lastname','middlename','displayname','fullname','label')
                 AND f."AutoUpdateIncludeInUserSearchAPI" = TRUE
                 AND f."IncludeInUserSearchAPI" = FALSE
                 AND COALESCE(f."IsPrimaryKey", FALSE) = FALSE
                 AND COALESCE(f."IsVirtual", FALSE) = FALSE
                 AND LOWER(f."Type") IN ('TEXT','varchar','char','nchar')
                 AND COALESCE(f."Length", 0) <> -1
                 AND e."VirtualEntity" = FALSE
                 AND e."AllowUserSearchAPI" = TRUE
                 AND COALESCE(e."FullTextSearchEnabled", FALSE) = FALSE
                 AND NOT ((e."Name" = 'Logs' OR e."Name" LIKE '% Logs') OR (e."Name" = 'Log' OR e."Name" LIKE '% Log') OR (e."Name" = 'Runs' OR e."Name" LIKE '% Runs') OR (e."Name" = 'Run' OR e."Name" LIKE '% Run') OR (e."Name" = 'Run History' OR e."Name" LIKE '% Run History') OR (e."Name" = 'Run Steps' OR e."Name" LIKE '% Run Steps') OR (e."Name" = 'Run Messages' OR e."Name" LIKE '% Run Messages') OR (e."Name" = 'Execution Logs' OR e."Name" LIKE '% Execution Logs') OR (e."Name" = 'Details' OR e."Name" LIKE '% Details') OR (e."Name" = 'Detail' OR e."Name" LIKE '% Detail') OR (e."Name" = 'Lines' OR e."Name" LIKE '% Lines') OR (e."Name" = 'Line' OR e."Name" LIKE '% Line') OR (e."Name" = 'Items' OR e."Name" LIKE '% Items') OR (e."Name" = 'Item' OR e."Name" LIKE '% Item') OR (e."Name" = 'Steps' OR e."Name" LIKE '% Steps') OR (e."Name" = 'Step' OR e."Name" LIKE '% Step') OR (e."Name" = 'Params' OR e."Name" LIKE '% Params') OR (e."Name" = 'Param' OR e."Name" LIKE '% Param') OR (e."Name" = 'Mappings' OR e."Name" LIKE '% Mappings') OR (e."Name" = 'Mapping' OR e."Name" LIKE '% Mapping') OR (e."Name" = 'Audit' OR e."Name" LIKE 'Audit %' OR e."Name" LIKE '% Audit' OR e."Name" LIKE '% Audit %') OR (e."Name" = 'Record Change' OR e."Name" LIKE 'Record Change %' OR e."Name" LIKE '% Record Change' OR e."Name" LIKE '% Record Change %'))
                 AND e."SchemaName" NOT IN ('sys','staging','dbo','__mj','__mj_BizAppsCollabExamples','__mj_BizAppsCommon','__mj_BizAppsTasks')
                 AND NOT EXISTS (
               SELECT 1 FROM ${mjSchema}."EntityField" f2
               WHERE f2."EntityID" = e."ID"
                 AND f2."IncludeInUserSearchAPI" = TRUE
            )
            ) ranked
            WHERE ranked.rn <= 3
         );


/* Create Entity Relationship: MJ_BizApps_Collaboration: Spaces -> MJ_BizApps_Collaboration: Space Pages (One To Many via SpaceID) */

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = 'ce911b4e-f01b-4c68-b2e4-401d4699f7a1' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "RelatedEntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "RelatedEntityJoinField" = 'SpaceID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('ce911b4e-f01b-4c68-b2e4-401d4699f7a1', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'EFE52365-941E-4A5A-B6E3-6733013EC9E3', 'SpaceID', 'One To Many', TRUE, TRUE, 12, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = 'ce98dc6f-4d27-4941-9239-e53f2e936295' OR ("EntityID" = 'E1238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "RelatedEntityJoinField" = 'PublishedByUserID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('ce98dc6f-4d27-4941-9239-e53f2e936295', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'EFE52365-941E-4A5A-B6E3-6733013EC9E3', 'PublishedByUserID', 'One To Many', TRUE, TRUE, 138, NOW(), NOW());
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '4852a657-0bda-4783-911f-be2c13f33d86' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'Space')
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
        '4852a657-0bda-4783-911f-be2c13f33d86',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'Space',
        'Space',
        NULL,
        'TEXT',
        400,
        0,
        0,
        FALSE,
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
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '7a39369d-2b83-462f-9523-d53851dc60ba' OR ("EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3' AND "Name" = 'PublishedByUser')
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
        '7a39369d-2b83-462f-9523-d53851dc60ba',
        'EFE52365-941E-4A5A-B6E3-6733013EC9E3', -- "Entity": "MJ_BizApps_Collaboration": "Space" "Pages"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = 'EFE52365-941E-4A5A-B6E3-6733013EC9E3'),
        'PublishedByUser',
        'Published By User',
        NULL,
        'TEXT',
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


-- ===================== Grants =====================

GRANT SELECT ON __mj_bizappscollaboration."vwSpacePages" TO "cdp_UI", "cdp_Developer", "cdp_Integration";

-- ===================== Comments =====================

COMMENT ON TABLE __mj_bizappscollaboration."SpacePage" IS 'A customizable block-canvas page in a space: either the saved block layout for a tab (BuiltInTab set) or a custom page in the space''s Pages tab (BuiltInTab null).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."SpaceID" IS 'The space this page belongs to.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."BuiltInTab" IS 'The tab key this page lays out (built-in or contributed by a space type), or null for a custom page.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."Title" IS 'The published title of the page.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."IconClass" IS 'Font Awesome icon class displayed beside the page title in the page rail and header.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."Band" IS 'Team or Shared: who in the space may read the page. A Shared page never moves back to Team.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."Status" IS 'Draft or Published lifecycle state of the page.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."Sequence" IS 'Display order among pages in the space.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."PublishedBlocks" IS 'JSON array of published canvas blocks (id, type, title, width, body, and block-specific properties).';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."DraftBlocks" IS 'JSON array of unpublished draft canvas blocks while a draft is in progress. Readable by anyone who can read the page (within the page''s band), as row filters apply per row rather than per column.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."DraftTitle" IS 'Unpublished draft title while a draft is in progress. Readable by anyone who can read the page (within the page''s band), as row filters apply per row rather than per column.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."PublishedByUserID" IS 'The user who most recently published this page.';

COMMENT ON COLUMN __mj_bizappscollaboration."SpacePage"."PublishedAt" IS 'When this page was most recently published.';

-- ===================== CodeGen (native PG, baked) =====================

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Pages
-- Item: Index for Foreign Keys
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_page_space_id"
    ON "__mj_bizappscollaboration"."SpacePage" ("SpaceID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_page_published_by_user_id"
    ON "__mj_bizappscollaboration"."SpacePage" ("PublishedByUserID");

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Pages
-- Item: vwSpacePages
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Pages
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpacePage
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpacePages"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_PublishedByUserID."Name" AS "PublishedByUser"
FROM
    "__mj_bizappscollaboration"."SpacePage" AS s
INNER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS MJUser_PublishedByUserID
  ON
    "s"."PublishedByUserID" = MJUser_PublishedByUserID."ID"
$vsql$;
  rec RECORD;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants BEFORE the drop and replay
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
        AND tc.relname = 'vwSpacePages'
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
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, depth)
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
                           AND tc.relname = 'vwSpacePages'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpacePages" CASCADE;
  EXECUTE vsql;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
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
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpacePages" TO "cdp_UI";
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpacePages" TO "cdp_Developer";
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpacePages" TO "cdp_Integration";

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Pages
-- Item: spCreateSpacePage
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpacePage
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpacePage'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpacePage"(
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_builtintab_clear boolean DEFAULT false,
    p_builtintab text DEFAULT NULL,
    p_title text DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_sequence integer DEFAULT NULL,
    p_publishedblocks_clear boolean DEFAULT false,
    p_publishedblocks text DEFAULT NULL,
    p_draftblocks_clear boolean DEFAULT false,
    p_draftblocks text DEFAULT NULL,
    p_drafttitle_clear boolean DEFAULT false,
    p_drafttitle text DEFAULT NULL,
    p_publishedbyuserid_clear boolean DEFAULT false,
    p_publishedbyuserid uuid DEFAULT NULL,
    p_publishedat_clear boolean DEFAULT false,
    p_publishedat timestamptz DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpacePages" AS $$
DECLARE
    v_new_id uuid;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpacePage"
        (
            "ID",
            "SpaceID",
                "BuiltInTab",
                "Title",
                "IconClass",
                "Band",
                "Status",
                "Sequence",
                "PublishedBlocks",
                "DraftBlocks",
                "DraftTitle",
                "PublishedByUserID",
                "PublishedAt"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                CASE WHEN p_builtintab_clear = true THEN NULL ELSE COALESCE(p_builtintab, NULL) END,
                p_title,
                CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, NULL) END,
                COALESCE(p_band, 'Team'),
                COALESCE(p_status, 'Published'),
                COALESCE(p_sequence, 0),
                CASE WHEN p_publishedblocks_clear = true THEN NULL ELSE COALESCE(p_publishedblocks, NULL) END,
                CASE WHEN p_draftblocks_clear = true THEN NULL ELSE COALESCE(p_draftblocks, NULL) END,
                CASE WHEN p_drafttitle_clear = true THEN NULL ELSE COALESCE(p_drafttitle, NULL) END,
                CASE WHEN p_publishedbyuserid_clear = true THEN NULL ELSE COALESCE(p_publishedbyuserid, NULL) END,
                CASE WHEN p_publishedat_clear = true THEN NULL ELSE COALESCE(p_publishedat, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpacePages"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpacePage" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpacePage" TO "cdp_Integration";


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Pages
-- Item: spUpdateSpacePage
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpacePage
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpacePage'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpacePage"(
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_builtintab_clear boolean DEFAULT false,
    p_builtintab text DEFAULT NULL,
    p_title text DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_sequence integer DEFAULT NULL,
    p_publishedblocks_clear boolean DEFAULT false,
    p_publishedblocks text DEFAULT NULL,
    p_draftblocks_clear boolean DEFAULT false,
    p_draftblocks text DEFAULT NULL,
    p_drafttitle_clear boolean DEFAULT false,
    p_drafttitle text DEFAULT NULL,
    p_publishedbyuserid_clear boolean DEFAULT false,
    p_publishedbyuserid uuid DEFAULT NULL,
    p_publishedat_clear boolean DEFAULT false,
    p_publishedat timestamptz DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpacePages" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpacePage"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "BuiltInTab" = CASE WHEN p_builtintab_clear = true THEN NULL ELSE COALESCE(p_builtintab, "BuiltInTab") END,
        "Title" = COALESCE(p_title, "Title"),
        "IconClass" = CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, "IconClass") END,
        "Band" = COALESCE(p_band, "Band"),
        "Status" = COALESCE(p_status, "Status"),
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "PublishedBlocks" = CASE WHEN p_publishedblocks_clear = true THEN NULL ELSE COALESCE(p_publishedblocks, "PublishedBlocks") END,
        "DraftBlocks" = CASE WHEN p_draftblocks_clear = true THEN NULL ELSE COALESCE(p_draftblocks, "DraftBlocks") END,
        "DraftTitle" = CASE WHEN p_drafttitle_clear = true THEN NULL ELSE COALESCE(p_drafttitle, "DraftTitle") END,
        "PublishedByUserID" = CASE WHEN p_publishedbyuserid_clear = true THEN NULL ELSE COALESCE(p_publishedbyuserid, "PublishedByUserID") END,
        "PublishedAt" = CASE WHEN p_publishedat_clear = true THEN NULL ELSE COALESCE(p_publishedat, "PublishedAt") END
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpacePages"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpacePage" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpacePage" TO "cdp_Integration";


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpacePage table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_page"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW() AT TIME ZONE 'UTC';
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_page" ON "__mj_bizappscollaboration"."SpacePage";

CREATE TRIGGER "trg_update_space_page"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpacePage"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_page"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Pages
-- Item: spDeleteSpacePage
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpacePage
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpacePage'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpacePage"(
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpacePage"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpacePage" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpacePage" TO "cdp_Integration";

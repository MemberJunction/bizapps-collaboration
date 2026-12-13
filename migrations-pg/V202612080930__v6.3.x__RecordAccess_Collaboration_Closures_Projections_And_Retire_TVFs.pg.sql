-- @mj-pg-provenance: split-bake v1 source=V202612080930__v6.3.x__RecordAccess_Collaboration_Closures_Projections_And_Retire_TVFs.sql source-sha256=9f7dcaed215f0313af964b3665d91d47cad79d72b131e139d8ad80d967174da0 mode=needs-hand-rebaked
-- =============================================================================
-- MemberJunction PostgreSQL Migration
-- Counterpart of V202612080930__v6.3.x__RecordAccess_Collaboration_Closures_Projections_And_Retire_TVFs.sql
-- Slice 5A: bizapps-collaboration Record Access Framework Adoption
-- =============================================================================
-- Plan: plans/mj-core-record-access-framework.md (Section 6.4 & Section 7 Slice 5)
--
-- Scope:
--   1. Least-privilege SELECT grants for mj_rls_bypass on Collaboration source tables.
--   2. Stored generated "RecordUUID" column + partial index on "SpaceItem".
--   3. Cycle-safe, deadlock-free MaintainClosure trigger on Space.ParentID
--      (Scope = 'Membership', gated by InheritsMembership = TRUE, MaxDepth = 32).
--   4. SpaceMember -> __mj."PrincipalGroupMember" projection triggers (+ SpaceRoleType cascade)
--      and Space.OwnerID -> __mj."RecordAccessGrant" Tier-1 Owner trigger.
--   5. Rewrite PG helper functions (fnCanReadSpaceAgentSourceReceiptRow,
--      fnCanReadSpaceNoticeEventRow, fnCanReadSpaceNoticeWatermarkRow,
--      fnCanReadSpaceDigestCheckpointRow) and clear Core UI / cross-app Space Participant
--      overrides BEFORE dropping the 9 domain fn* functions.
--   6. Cleanly DROP FUNCTION IF EXISTS all 9 domain-authored fn* functions in reverse
--      dependency order (retaining CodeGen-owned fnSpaceParentID_GetRootID).
--   7. Atomic DO block: backfill Space closure, SpaceMember PrincipalGroupMember rows,
--      and Space / SpaceItem / SpaceChat / SpaceNote RecordAccessGrant projections, then
--      flip Entity."RecordAccessModel" = 'RecordGrant' on Collaboration entities.
-- =============================================================================

SET standard_conforming_strings = on;
CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;
SET search_path TO __mj_bizappscollaboration, public;

-- -----------------------------------------------------------------------------
-- 1. Least-privilege grants for mj_rls_bypass
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass') THEN
        GRANT USAGE ON SCHEMA __mj_bizappscollaboration TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."Space" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceMember" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceRoleType" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceType" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceTypeStatus" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceItem" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceChat" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceNote" TO mj_rls_bypass;
        GRANT SELECT ON __mj_bizappscollaboration."SpaceGrant" TO mj_rls_bypass;
        GRANT SELECT ON __mj."ArtifactVersion" TO mj_rls_bypass;
        GRANT SELECT, INSERT, UPDATE, DELETE ON __mj."PrincipalGroupMember" TO mj_rls_bypass;
        GRANT SELECT, INSERT, UPDATE, DELETE ON __mj."RecordHierarchyClosure" TO mj_rls_bypass;
        GRANT SELECT, INSERT, UPDATE, DELETE ON __mj."RecordAccessGrant" TO mj_rls_bypass;
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Stored generated "RecordUUID" column + partial index on "SpaceItem"
-- -----------------------------------------------------------------------------
ALTER TABLE __mj_bizappscollaboration."SpaceItem"
    ADD COLUMN IF NOT EXISTS "RecordUUID" UUID GENERATED ALWAYS AS (
        CASE
            WHEN btrim("RecordID", E' \t\r\n\f\v\u00a0') ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                THEN substring(btrim("RecordID", E' \t\r\n\f\v\u00a0') FROM 4 FOR 36)::uuid
            WHEN btrim("RecordID", E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                THEN btrim("RecordID", E' \t\r\n\f\v\u00a0')::uuid
            ELSE NULL
        END
    ) STORED;

CREATE INDEX IF NOT EXISTS "IDX_SpaceItem_EntityID_RecordUUID"
    ON __mj_bizappscollaboration."SpaceItem" ("EntityID", "RecordUUID")
    INCLUDE ("SpaceID", "Band", "ArtifactVersionID")
    WHERE "RecordUUID" IS NOT NULL;

COMMENT ON COLUMN __mj_bizappscollaboration."SpaceItem"."RecordUUID"
    IS 'Stored generated UUID extracted deterministically from RecordID (raw UUID or ''ID|<uuid>'' CompositeKey format) for indexed RecordAccessGrant projections and lookups.';

INSERT INTO __mj."EntityField" (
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
SELECT
    '27884d1b-f49d-4b8d-a714-1507fb2ea16a'::uuid,
    '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
    (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid),
    'RecordUUID',
    'Record UUID',
    'Persisted canonical UUID parsed from RecordID (raw UUID or ''ID|<uuid>'' CompositeKey format) for indexed RecordAccessGrant projections and lookups.',
    'uniqueidentifier',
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
WHERE NOT EXISTS (
    SELECT 1
    FROM __mj."EntityField"
    WHERE "ID" = '27884d1b-f49d-4b8d-a714-1507fb2ea16a'::uuid
       OR ("EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid AND "Name" = 'RecordUUID')
);

-- -----------------------------------------------------------------------------
-- 3. Hierarchy closure trigger: Space.ParentID ('Membership', gated by InheritsMembership)
--    EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpace_ParentID_HierarchyClosure_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_deleted_ids UUID[] := ARRAY[]::uuid[];
    v_inserted_ids UUID[] := ARRAY[]::uuid[];
    v_inserted_parents UUID[] := ARRAY[]::uuid[];
    v_moved_ids UUID[] := ARRAY[]::uuid[];
    v_moved_parents UUID[] := ARRAY[]::uuid[];
BEGIN
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        IF EXISTS (SELECT 1 FROM new_tbl AS n WHERE n."ID" = n."ParentID") THEN
            RAISE EXCEPTION 'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): a record cannot be its own ancestor.'
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        SELECT COALESCE(array_agg(o."ID"), ARRAY[]::uuid[])
        INTO v_deleted_ids
        FROM old_tbl AS o;
    ELSIF TG_OP = 'INSERT' THEN
        PERFORM pg_catalog.pg_advisory_xact_lock(
            pg_catalog.hashtext('MJ_RHC'),
            pg_catalog.hashtext(('3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid)::text || ':Membership')
        );
        IF EXISTS (
            WITH RECURSIVE phys_anc AS (
                SELECT n."ID" AS start_id, n."ParentID" AS anc_id, ARRAY[n."ID"] AS path
                FROM new_tbl AS n
                WHERE n."ParentID" IS NOT NULL
                UNION ALL
                SELECT p.start_id, t."ParentID", p.path || p.anc_id
                FROM phys_anc AS p
                INNER JOIN __mj_bizappscollaboration."Space" AS t ON t."ID" = p.anc_id
                WHERE t."ParentID" IS NOT NULL
                  AND p.anc_id <> p.start_id
                  AND NOT (p.anc_id = ANY(p.path))
            )
            SELECT 1 FROM phys_anc WHERE anc_id = start_id
        ) THEN
            RAISE EXCEPTION 'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): target parent is within subtree.'
                USING ERRCODE = 'check_violation';
        END IF;

        SELECT
            COALESCE(array_agg(n."ID"), ARRAY[]::uuid[]),
            COALESCE(array_agg(CASE WHEN n."InheritsMembership" THEN n."ParentID" ELSE NULL::uuid END), ARRAY[]::uuid[])
        INTO v_inserted_ids, v_inserted_parents
        FROM new_tbl AS n;
    ELSIF TG_OP = 'UPDATE' THEN
        IF EXISTS (
            SELECT 1 FROM new_tbl AS n INNER JOIN old_tbl AS o ON o."ID" = n."ID"
            WHERE o."ParentID" IS DISTINCT FROM n."ParentID"
        ) THEN
            PERFORM pg_catalog.pg_advisory_xact_lock(
                pg_catalog.hashtext('MJ_RHC'),
                pg_catalog.hashtext(('3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid)::text || ':Membership')
            );
            IF EXISTS (
                WITH RECURSIVE phys_anc AS (
                    SELECT n."ID" AS start_id, n."ParentID" AS anc_id, ARRAY[n."ID"] AS path
                    FROM new_tbl AS n
                    WHERE n."ParentID" IS NOT NULL
                      AND EXISTS (SELECT 1 FROM old_tbl AS o WHERE o."ID" = n."ID" AND o."ParentID" IS DISTINCT FROM n."ParentID")
                    UNION ALL
                    SELECT p.start_id, t."ParentID", p.path || p.anc_id
                    FROM phys_anc AS p
                    INNER JOIN __mj_bizappscollaboration."Space" AS t ON t."ID" = p.anc_id
                    WHERE t."ParentID" IS NOT NULL
                      AND p.anc_id <> p.start_id
                      AND NOT (p.anc_id = ANY(p.path))
                )
                SELECT 1 FROM phys_anc WHERE anc_id = start_id
            ) THEN
                RAISE EXCEPTION 'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): target parent is within subtree.'
                    USING ERRCODE = 'check_violation';
            END IF;
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM new_tbl AS n
            INNER JOIN old_tbl AS o ON o."ID" = n."ID"
            WHERE (CASE WHEN n."InheritsMembership" THEN n."ParentID" ELSE NULL::uuid END)
                  IS DISTINCT FROM
                  (CASE WHEN o."InheritsMembership" THEN o."ParentID" ELSE NULL::uuid END)
        ) THEN
            RETURN NULL;
        END IF;

        SELECT COALESCE(array_agg(o."ID"), ARRAY[]::uuid[])
        INTO v_deleted_ids
        FROM old_tbl AS o
        WHERE NOT EXISTS (SELECT 1 FROM new_tbl AS n WHERE n."ID" = o."ID");

        SELECT
            COALESCE(array_agg(n."ID"), ARRAY[]::uuid[]),
            COALESCE(array_agg(CASE WHEN n."InheritsMembership" THEN n."ParentID" ELSE NULL::uuid END), ARRAY[]::uuid[])
        INTO v_inserted_ids, v_inserted_parents
        FROM new_tbl AS n
        WHERE NOT EXISTS (SELECT 1 FROM old_tbl AS o WHERE o."ID" = n."ID");

        SELECT
            COALESCE(array_agg(n."ID"), ARRAY[]::uuid[]),
            COALESCE(array_agg(CASE WHEN n."InheritsMembership" THEN n."ParentID" ELSE NULL::uuid END), ARRAY[]::uuid[])
        INTO v_moved_ids, v_moved_parents
        FROM new_tbl AS n
        INNER JOIN old_tbl AS o ON o."ID" = n."ID"
        WHERE (CASE WHEN n."InheritsMembership" THEN n."ParentID" ELSE NULL::uuid END)
              IS DISTINCT FROM
              (CASE WHEN o."InheritsMembership" THEN o."ParentID" ELSE NULL::uuid END);
    END IF;

    IF COALESCE(array_length(v_deleted_ids, 1), 0) = 0
       AND COALESCE(array_length(v_inserted_ids, 1), 0) = 0
       AND COALESCE(array_length(v_moved_ids, 1), 0) = 0 THEN
        RETURN NULL;
    END IF;

    PERFORM __mj."fn_mj_rls_apply_hierarchy_closure_delta"(
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        'Membership',
        32,
        'MJ_BizApps_Collaboration: Spaces (ParentID)',
        v_deleted_ids,
        v_inserted_ids,
        v_inserted_parents,
        v_moved_ids,
        v_moved_parents
    );

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpace_ParentID_HierarchyClosure_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpace_ParentID_HierarchyClosure_ins" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ParentID_HierarchyClosure_upd" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ParentID_HierarchyClosure_del" ON __mj_bizappscollaboration."Space";

CREATE TRIGGER "trgSpace_ParentID_HierarchyClosure_ins"
AFTER INSERT ON __mj_bizappscollaboration."Space"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ParentID_HierarchyClosure_func"();

CREATE TRIGGER "trgSpace_ParentID_HierarchyClosure_upd"
AFTER UPDATE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ParentID_HierarchyClosure_func"();

CREATE TRIGGER "trgSpace_ParentID_HierarchyClosure_del"
AFTER DELETE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ParentID_HierarchyClosure_func"();

-- -----------------------------------------------------------------------------
-- 4a. SpaceMember -> PrincipalGroupMember projection trigger
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpaceMember_ProjectPrincipalGroupMember_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM __mj."PrincipalGroupMember" AS pgm
        WHERE pgm."SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
          AND pgm."PrincipalType" = 'Space'
          AND pgm."SourceRecordKey" IN (SELECT DISTINCT lower(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1
            FROM new_tbl AS n
            INNER JOIN old_tbl AS o ON o."ID" = n."ID"
            WHERE n."SpaceID" IS DISTINCT FROM o."SpaceID"
               OR n."UserID" IS DISTINCT FROM o."UserID"
               OR n."SpaceRoleTypeID" IS DISTINCT FROM o."SpaceRoleTypeID"
               OR n."Status" IS DISTINCT FROM o."Status"
        ) THEN
            RETURN NULL;
        END IF;

        DELETE FROM __mj."PrincipalGroupMember" AS pgm
        WHERE pgm."SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
          AND pgm."PrincipalType" = 'Space'
          AND pgm."SourceRecordKey" IN (
              SELECT lower(o."ID"::text) FROM old_tbl AS o
              UNION
              SELECT lower(n."ID"::text) FROM new_tbl AS n
          );
    ELSE
        DELETE FROM __mj."PrincipalGroupMember" AS pgm
        WHERE pgm."SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
          AND pgm."PrincipalType" = 'Space'
          AND pgm."SourceRecordKey" IN (SELECT DISTINCT lower(n."ID"::text) FROM new_tbl AS n);
    END IF;

    INSERT INTO __mj."PrincipalGroupMember"
        ("PrincipalType", "PrincipalID", "PrincipalHierarchyEntityID", "PrincipalHierarchyScope",
         "MemberType", "MemberID", "TierLevel", "SourceEntityID", "SourceRecordKey", "IsActive", "ExpiresAt")
    SELECT
        'Space',
        i."SpaceID",
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        'Membership',
        'User',
        i."UserID",
        CASE WHEN r."CanSeeTeamBand" THEN 1 ELSE 2 END,
        'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid,
        lower(i."ID"::text),
        TRUE,
        NULL::timestamptz
    FROM new_tbl AS i
    INNER JOIN __mj_bizappscollaboration."SpaceRoleType" AS r
        ON r."ID" = i."SpaceRoleTypeID"
    WHERE i."Status" = 'Active'
      AND i."UserID" IS NOT NULL
      AND i."UserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpaceMember_ProjectPrincipalGroupMember_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpaceMember_ProjectPrincipalGroupMember_ins" ON __mj_bizappscollaboration."SpaceMember";
DROP TRIGGER IF EXISTS "trgSpaceMember_ProjectPrincipalGroupMember_upd" ON __mj_bizappscollaboration."SpaceMember";
DROP TRIGGER IF EXISTS "trgSpaceMember_ProjectPrincipalGroupMember_del" ON __mj_bizappscollaboration."SpaceMember";

CREATE TRIGGER "trgSpaceMember_ProjectPrincipalGroupMember_ins"
AFTER INSERT ON __mj_bizappscollaboration."SpaceMember"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceMember_ProjectPrincipalGroupMember_func"();

CREATE TRIGGER "trgSpaceMember_ProjectPrincipalGroupMember_upd"
AFTER UPDATE ON __mj_bizappscollaboration."SpaceMember"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceMember_ProjectPrincipalGroupMember_func"();

CREATE TRIGGER "trgSpaceMember_ProjectPrincipalGroupMember_del"
AFTER DELETE ON __mj_bizappscollaboration."SpaceMember"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceMember_ProjectPrincipalGroupMember_func"();

-- -----------------------------------------------------------------------------
-- 4b. SpaceRoleType cascade trigger when CanSeeTeamBand changes
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpaceRoleType_ProjectPrincipalGroupMember_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
BEGIN
    UPDATE __mj."PrincipalGroupMember" AS pgm
       SET "TierLevel" = CASE WHEN n."CanSeeTeamBand" THEN 1 ELSE 2 END
      FROM __mj_bizappscollaboration."SpaceMember" AS m
      INNER JOIN new_tbl AS n ON n."ID" = m."SpaceRoleTypeID"
      INNER JOIN old_tbl AS o ON o."ID" = n."ID"
     WHERE pgm."SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
       AND pgm."PrincipalType" = 'Space'
       AND pgm."SourceRecordKey" = lower(m."ID"::text)
       AND n."CanSeeTeamBand" IS DISTINCT FROM o."CanSeeTeamBand";

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpaceRoleType_ProjectPrincipalGroupMember_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpaceRoleType_ProjectPrincipalGroupMember_upd" ON __mj_bizappscollaboration."SpaceRoleType";

CREATE TRIGGER "trgSpaceRoleType_ProjectPrincipalGroupMember_upd"
AFTER UPDATE ON __mj_bizappscollaboration."SpaceRoleType"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceRoleType_ProjectPrincipalGroupMember_func"();

-- -----------------------------------------------------------------------------
-- 4b-bis. Shared PG helper: reproject Space + child SpaceItem/SpaceChat/SpaceNote
--         grants directly (avoids no-op UPDATE short-circuiting on PG).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fn_collab_reproject_spaces"(p_space_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_item_ids UUID[];
    v_chat_ids UUID[];
    v_note_ids UUID[];
BEGIN
    IF p_space_ids IS NULL OR COALESCE(array_length(p_space_ids, 1), 0) = 0 THEN
        RETURN;
    END IF;

    -- Refresh Space Projector grants (Owner grants are maintained separately by trgSpace_ProjectEntityAccessPolicy)
    DELETE FROM __mj."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
      AND rag."SourceKind" = 'Projector'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(p_space_ids) AS id);

    WITH space_st AS (
        SELECT
            s."ID" AS space_id,
            COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
            COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
        FROM __mj_bizappscollaboration."Space" AS s
        LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
        LEFT JOIN LATERAL (
            SELECT d."Visible", d."ReadOnly"
            FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
            WHERE d."SpaceTypeID" = s."SpaceTypeID"
              AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
            ORDER BY d."Sequence" ASC
            LIMIT 1
        ) AS derived ON TRUE
        WHERE s."ID" = ANY(p_space_ids)
    )
    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        st.space_id,
        lower(st.space_id::text),
        'Space',
        st.space_id,
        TRUE, NOT st.read_only, FALSE, FALSE, 2, TRUE, TRUE,
        'Projector',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        lower(st.space_id::text),
        NULL::timestamptz
    FROM space_st AS st
    WHERE st.visible = TRUE;

    -- Refresh SpaceItem grants (SpaceItem + polymorphic target + ArtifactVersion -> Artifact)
    SELECT COALESCE(array_agg(si."ID"), ARRAY[]::uuid[]) INTO v_item_ids
    FROM __mj_bizappscollaboration."SpaceItem" AS si
    WHERE si."SpaceID" = ANY(p_space_ids);

    IF COALESCE(array_length(v_item_ids, 1), 0) > 0 THEN
        DELETE FROM __mj."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid
          AND rag."SourceKind" = 'SpaceItem'
          AND (
              rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_item_ids) AS id)
              OR rag."SourceRecordKey" IN (SELECT lower(id::text) || '|artifact' FROM unnest(v_item_ids) AS id)
          );

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            si."ID",
            lower(si."ID"::text),
            'Space',
            si."SpaceID",
            TRUE, NOT st.read_only, FALSE, FALSE,
            CASE WHEN si."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, TRUE,
            'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            lower(si."ID"::text),
            NULL::timestamptz
        FROM __mj_bizappscollaboration."SpaceItem" AS si
        INNER JOIN space_st AS st ON st.space_id = si."SpaceID"
        WHERE si."ID" = ANY(v_item_ids)
          AND st.visible = TRUE;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            si."EntityID",
            parsed.record_uuid,
            parsed.record_key,
            'Space',
            si."SpaceID",
            TRUE, NOT st.read_only, FALSE, FALSE,
            CASE WHEN si."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, TRUE,
            'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            lower(si."ID"::text),
            NULL::timestamptz
        FROM __mj_bizappscollaboration."SpaceItem" AS si
        INNER JOIN space_st AS st ON st.space_id = si."SpaceID"
        CROSS JOIN LATERAL __mj."fn_mj_rls_canonicalize_record_key"(si."RecordID") AS parsed
        WHERE si."ID" = ANY(v_item_ids)
          AND st.visible = TRUE
          AND si."EntityID" <> '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid
          AND parsed.record_key IS NOT NULL;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            'F48D2341-8667-40BB-BCA8-87D7F80E16CD'::uuid,
            av."ArtifactID",
            lower(av."ArtifactID"::text),
            'Space',
            si."SpaceID",
            TRUE, FALSE, FALSE, FALSE,
            CASE WHEN si."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, TRUE,
            'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            lower(si."ID"::text) || '|artifact',
            NULL::timestamptz
        FROM __mj_bizappscollaboration."SpaceItem" AS si
        INNER JOIN space_st AS st ON st.space_id = si."SpaceID"
        INNER JOIN __mj."ArtifactVersion" AS av ON av."ID" = si."ArtifactVersionID"
        WHERE si."ID" = ANY(v_item_ids)
          AND st.visible = TRUE
          AND si."ArtifactVersionID" IS NOT NULL
          AND av."ArtifactID" IS NOT NULL;
    END IF;

    -- Refresh SpaceChat grants (+ linked MJ: Conversations)
    SELECT COALESCE(array_agg(sc."ID"), ARRAY[]::uuid[]) INTO v_chat_ids
    FROM __mj_bizappscollaboration."SpaceChat" AS sc
    WHERE sc."SpaceID" = ANY(p_space_ids);

    IF COALESCE(array_length(v_chat_ids, 1), 0) > 0 THEN
        DELETE FROM __mj."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
          AND rag."SourceKind" = 'Projector'
          AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_chat_ids) AS id);

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            sc."ID",
            lower(sc."ID"::text),
            CASE WHEN sc."Kind" = 'Assistant' THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" = 'Assistant' THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" = 'Assistant' THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" <> 'Assistant'),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM __mj_bizappscollaboration."SpaceChat" AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE sc."ID" = ANY(v_chat_ids)
          AND st.visible = TRUE
          AND (sc."Kind" <> 'Assistant' OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid));

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
            sc."ConversationID",
            lower(sc."ConversationID"::text),
            CASE WHEN sc."Kind" = 'Assistant' THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" = 'Assistant' THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" = 'Assistant' THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" <> 'Assistant'),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM __mj_bizappscollaboration."SpaceChat" AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE sc."ID" = ANY(v_chat_ids)
          AND st.visible = TRUE
          AND sc."ConversationID" IS NOT NULL
          AND (sc."Kind" <> 'Assistant' OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid));
    END IF;

    -- Refresh SpaceNote Space-principal Projector grants (Owner grants remain unaffected by space visibility)
    SELECT COALESCE(array_agg(sn."ID"), ARRAY[]::uuid[]) INTO v_note_ids
    FROM __mj_bizappscollaboration."SpaceNote" AS sn
    WHERE sn."SpaceID" = ANY(p_space_ids);

    IF COALESCE(array_length(v_note_ids, 1), 0) > 0 THEN
        DELETE FROM __mj."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid
          AND rag."SourceKind" = 'Projector'
          AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_note_ids) AS id);

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
            sn."ID",
            lower(sn."ID"::text),
            'Space',
            sn."SpaceID",
            TRUE, FALSE, FALSE, FALSE,
            CASE WHEN sn."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, FALSE,
            'Projector',
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
            lower(sn."ID"::text),
            NULL::timestamptz
        FROM __mj_bizappscollaboration."SpaceNote" AS sn
        INNER JOIN space_st AS st ON st.space_id = sn."SpaceID"
        WHERE sn."ID" = ANY(v_note_ids)
          AND st.visible = TRUE
          AND sn."Visibility" = 'Space';
    END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."fn_collab_reproject_spaces"(UUID[]) FROM PUBLIC;

-- -----------------------------------------------------------------------------
-- 4c. Live grant projection triggers on Space:
--     1. trgSpace_ProjectEntityAccessPolicy: Tier-1 Owner grants only (matches
--        declarative EntityAccessPolicy C5A10001 so `mj rls reconcile` can safely
--        regenerate it without losing Space Projector grants or status cascades).
--     2. trgSpace_ProjectRecordAccessGrants: Tier-2 Space visibility Projector
--        grants + status-change cascades via fn_collab_reproject_spaces.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectEntityAccessPolicy_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_spaces UUID[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM __mj."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
          AND rag."SourceKind" = 'Owner'
          AND rag."SourceRecordKey" IN (SELECT DISTINCT lower(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1
            FROM new_tbl AS n
            INNER JOIN old_tbl AS o ON o."ID" = n."ID"
            WHERE n."OwnerID" IS DISTINCT FROM o."OwnerID"
        ) THEN
            RETURN NULL;
        END IF;

        SELECT COALESCE(array_agg(DISTINCT src."ID"), ARRAY[]::uuid[]) INTO v_affected_spaces
        FROM (SELECT "ID" FROM old_tbl UNION SELECT "ID" FROM new_tbl) AS src;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT n."ID"), ARRAY[]::uuid[]) INTO v_affected_spaces FROM new_tbl AS n;
    END IF;

    DELETE FROM __mj."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
      AND rag."SourceKind" = 'Owner'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_spaces) AS id);

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        i."ID",
        lower(i."ID"::text),
        'User',
        i."OwnerID",
        TRUE, TRUE, FALSE, TRUE, 0, FALSE, TRUE,
        'Owner',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        lower(i."ID"::text),
        NULL::timestamptz
    FROM new_tbl AS i
    WHERE i."OwnerID" IS NOT NULL
      AND i."OwnerID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpace_ProjectEntityAccessPolicy_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpace_ProjectEntityAccessPolicy_ins" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ProjectEntityAccessPolicy_upd" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ProjectEntityAccessPolicy_del" ON __mj_bizappscollaboration."Space";

CREATE TRIGGER "trgSpace_ProjectEntityAccessPolicy_ins"
AFTER INSERT ON __mj_bizappscollaboration."Space"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgSpace_ProjectEntityAccessPolicy_upd"
AFTER UPDATE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgSpace_ProjectEntityAccessPolicy_del"
AFTER DELETE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectEntityAccessPolicy_func"();

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_spaces UUID[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM __mj."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
          AND rag."SourceKind" = 'Projector'
          AND rag."SourceRecordKey" IN (SELECT DISTINCT lower(o."ID"::text) FROM old_tbl AS o);
        RETURN NULL;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1
            FROM new_tbl AS n
            INNER JOIN old_tbl AS o ON o."ID" = n."ID"
            WHERE n."StatusID" IS DISTINCT FROM o."StatusID"
               OR n."ClosedAt" IS DISTINCT FROM o."ClosedAt"
               OR n."SpaceTypeID" IS DISTINCT FROM o."SpaceTypeID"
        ) THEN
            RETURN NULL;
        END IF;

        SELECT COALESCE(array_agg(DISTINCT src."ID"), ARRAY[]::uuid[]) INTO v_affected_spaces
        FROM (SELECT "ID" FROM old_tbl UNION SELECT "ID" FROM new_tbl) AS src;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT n."ID"), ARRAY[]::uuid[]) INTO v_affected_spaces FROM new_tbl AS n;
    END IF;

    DELETE FROM __mj."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
      AND rag."SourceKind" = 'Projector'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_spaces) AS id);

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        i."ID",
        lower(i."ID"::text),
        'Space',
        i."ID",
        TRUE,
        NOT COALESCE(named."ReadOnly", derived."ReadOnly", i."ClosedAt" IS NOT NULL),
        FALSE, FALSE, 2, TRUE, TRUE,
        'Projector',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        lower(i."ID"::text),
        NULL::timestamptz
    FROM new_tbl AS i
    LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = i."StatusID"
    LEFT JOIN LATERAL (
        SELECT d."Visible", d."ReadOnly"
        FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
        WHERE d."SpaceTypeID" = i."SpaceTypeID"
          AND ((i."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (i."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
        ORDER BY d."Sequence" ASC
        LIMIT 1
    ) AS derived ON TRUE
    WHERE COALESCE(named."Visible", derived."Visible", TRUE) = TRUE;

    IF TG_OP = 'UPDATE' AND EXISTS (
        SELECT 1
        FROM new_tbl AS n
        INNER JOIN old_tbl AS o ON o."ID" = n."ID"
        WHERE n."StatusID" IS DISTINCT FROM o."StatusID"
           OR n."ClosedAt" IS DISTINCT FROM o."ClosedAt"
           OR n."SpaceTypeID" IS DISTINCT FROM o."SpaceTypeID"
    ) THEN
        PERFORM __mj_bizappscollaboration."fn_collab_reproject_spaces"(v_affected_spaces);
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpace_ProjectRecordAccessGrants_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpace_ProjectRecordAccessGrants_ins" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ProjectRecordAccessGrants_upd" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ProjectRecordAccessGrants_del" ON __mj_bizappscollaboration."Space";

CREATE TRIGGER "trgSpace_ProjectRecordAccessGrants_ins"
AFTER INSERT ON __mj_bizappscollaboration."Space"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpace_ProjectRecordAccessGrants_upd"
AFTER UPDATE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpace_ProjectRecordAccessGrants_del"
AFTER DELETE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectRecordAccessGrants_func"();

-- -----------------------------------------------------------------------------
-- 4d. Live grant projection trigger: SpaceItem (+ polymorphic target + Artifact)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpaceItem_ProjectRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_ids UUID[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT COALESCE(array_agg(DISTINCT o."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM old_tbl AS o;
    ELSIF TG_OP = 'INSERT' THEN
        SELECT COALESCE(array_agg(DISTINCT n."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM new_tbl AS n;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT src."ID"), ARRAY[]::uuid[]) INTO v_affected_ids
        FROM (SELECT "ID" FROM old_tbl UNION SELECT "ID" FROM new_tbl) AS src;
    END IF;

    IF COALESCE(array_length(v_affected_ids, 1), 0) = 0 THEN
        RETURN NULL;
    END IF;

    DELETE FROM __mj."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid
      AND rag."SourceKind" = 'SpaceItem'
      AND (
          rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_ids) AS id)
          OR rag."SourceRecordKey" IN (SELECT lower(id::text) || '|artifact' FROM unnest(v_affected_ids) AS id)
      );

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            i."ID",
            lower(i."ID"::text),
            'Space',
            i."SpaceID",
            TRUE, NOT st.read_only, FALSE, FALSE,
            CASE WHEN i."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, TRUE,
            'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            lower(i."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS i
        INNER JOIN space_st AS st ON st.space_id = i."SpaceID"
        WHERE st.visible = TRUE;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            i."EntityID",
            parsed.record_uuid,
            parsed.record_key,
            'Space',
            i."SpaceID",
            TRUE, NOT st.read_only, FALSE, FALSE,
            CASE WHEN i."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, TRUE,
            'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            lower(i."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS i
        INNER JOIN space_st AS st ON st.space_id = i."SpaceID"
        CROSS JOIN LATERAL __mj."fn_mj_rls_canonicalize_record_key"(i."RecordID") AS parsed
        WHERE st.visible = TRUE
          AND i."EntityID" <> '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid
          AND parsed.record_key IS NOT NULL;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            'F48D2341-8667-40BB-BCA8-87D7F80E16CD'::uuid,
            av."ArtifactID",
            lower(av."ArtifactID"::text),
            'Space',
            i."SpaceID",
            TRUE, FALSE, FALSE, FALSE,
            CASE WHEN i."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, TRUE,
            'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
            lower(i."ID"::text) || '|artifact',
            NULL::timestamptz
        FROM new_tbl AS i
        INNER JOIN space_st AS st ON st.space_id = i."SpaceID"
        INNER JOIN __mj."ArtifactVersion" AS av ON av."ID" = i."ArtifactVersionID"
        WHERE st.visible = TRUE
          AND i."ArtifactVersionID" IS NOT NULL
          AND av."ArtifactID" IS NOT NULL;
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpaceItem_ProjectRecordAccessGrants_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpaceItem_ProjectRecordAccessGrants_ins" ON __mj_bizappscollaboration."SpaceItem";
DROP TRIGGER IF EXISTS "trgSpaceItem_ProjectRecordAccessGrants_upd" ON __mj_bizappscollaboration."SpaceItem";
DROP TRIGGER IF EXISTS "trgSpaceItem_ProjectRecordAccessGrants_del" ON __mj_bizappscollaboration."SpaceItem";

CREATE TRIGGER "trgSpaceItem_ProjectRecordAccessGrants_ins"
AFTER INSERT ON __mj_bizappscollaboration."SpaceItem"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceItem_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceItem_ProjectRecordAccessGrants_upd"
AFTER UPDATE ON __mj_bizappscollaboration."SpaceItem"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceItem_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceItem_ProjectRecordAccessGrants_del"
AFTER DELETE ON __mj_bizappscollaboration."SpaceItem"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceItem_ProjectRecordAccessGrants_func"();

-- -----------------------------------------------------------------------------
-- 4e. Live grant projection trigger: SpaceChat (+ linked MJ: Conversations)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpaceChat_ProjectRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_ids UUID[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT COALESCE(array_agg(DISTINCT o."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM old_tbl AS o;
    ELSIF TG_OP = 'INSERT' THEN
        SELECT COALESCE(array_agg(DISTINCT n."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM new_tbl AS n;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT src."ID"), ARRAY[]::uuid[]) INTO v_affected_ids
        FROM (SELECT "ID" FROM old_tbl UNION SELECT "ID" FROM new_tbl) AS src;
    END IF;

    IF COALESCE(array_length(v_affected_ids, 1), 0) = 0 THEN
        RETURN NULL;
    END IF;

    DELETE FROM __mj."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
      AND rag."SourceKind" = 'Projector'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_ids) AS id);

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            sc."ID",
            lower(sc."ID"::text),
            CASE WHEN sc."Kind" = 'Assistant' THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" = 'Assistant' THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" = 'Assistant' THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" <> 'Assistant'),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE st.visible = TRUE
          AND (sc."Kind" <> 'Assistant' OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid));

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
            sc."ConversationID",
            lower(sc."ConversationID"::text),
            CASE WHEN sc."Kind" = 'Assistant' THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" = 'Assistant' THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" = 'Assistant' THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" <> 'Assistant'),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE st.visible = TRUE
          AND sc."ConversationID" IS NOT NULL
          AND (sc."Kind" <> 'Assistant' OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid));
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpaceChat_ProjectRecordAccessGrants_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpaceChat_ProjectRecordAccessGrants_ins" ON __mj_bizappscollaboration."SpaceChat";
DROP TRIGGER IF EXISTS "trgSpaceChat_ProjectRecordAccessGrants_upd" ON __mj_bizappscollaboration."SpaceChat";
DROP TRIGGER IF EXISTS "trgSpaceChat_ProjectRecordAccessGrants_del" ON __mj_bizappscollaboration."SpaceChat";

CREATE TRIGGER "trgSpaceChat_ProjectRecordAccessGrants_ins"
AFTER INSERT ON __mj_bizappscollaboration."SpaceChat"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceChat_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceChat_ProjectRecordAccessGrants_upd"
AFTER UPDATE ON __mj_bizappscollaboration."SpaceChat"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceChat_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceChat_ProjectRecordAccessGrants_del"
AFTER DELETE ON __mj_bizappscollaboration."SpaceChat"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceChat_ProjectRecordAccessGrants_func"();

-- -----------------------------------------------------------------------------
-- 4f. Live grant projection trigger: SpaceNote (Author Owner + Space visibility)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpaceNote_ProjectRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_ids UUID[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT COALESCE(array_agg(DISTINCT o."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM old_tbl AS o;
    ELSIF TG_OP = 'INSERT' THEN
        SELECT COALESCE(array_agg(DISTINCT n."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM new_tbl AS n;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT src."ID"), ARRAY[]::uuid[]) INTO v_affected_ids
        FROM (SELECT "ID" FROM old_tbl UNION SELECT "ID" FROM new_tbl) AS src;
    END IF;

    IF COALESCE(array_length(v_affected_ids, 1), 0) = 0 THEN
        RETURN NULL;
    END IF;

    DELETE FROM __mj."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid
      AND rag."SourceKind" IN ('Owner', 'Projector')
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_ids) AS id);

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
            sn."ID",
            lower(sn."ID"::text),
            'User',
            sn."AuthorUserID",
            TRUE, TRUE, TRUE, FALSE, 0, FALSE, FALSE,
            'Owner',
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
            lower(sn."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sn
        WHERE sn."AuthorUserID" IS NOT NULL
          AND sn."AuthorUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible
            FROM __mj_bizappscollaboration."Space" AS s
            LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible"
                FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO __mj."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
            sn."ID",
            lower(sn."ID"::text),
            'Space',
            sn."SpaceID",
            TRUE, FALSE, FALSE, FALSE,
            CASE WHEN sn."Band" = 'Shared' THEN 2 ELSE 1 END,
            TRUE, FALSE,
            'Projector',
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
            lower(sn."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sn
        INNER JOIN space_st AS st ON st.space_id = sn."SpaceID"
        WHERE st.visible = TRUE
          AND sn."Visibility" = 'Space';
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpaceNote_ProjectRecordAccessGrants_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpaceNote_ProjectRecordAccessGrants_ins" ON __mj_bizappscollaboration."SpaceNote";
DROP TRIGGER IF EXISTS "trgSpaceNote_ProjectRecordAccessGrants_upd" ON __mj_bizappscollaboration."SpaceNote";
DROP TRIGGER IF EXISTS "trgSpaceNote_ProjectRecordAccessGrants_del" ON __mj_bizappscollaboration."SpaceNote";

CREATE TRIGGER "trgSpaceNote_ProjectRecordAccessGrants_ins"
AFTER INSERT ON __mj_bizappscollaboration."SpaceNote"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceNote_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceNote_ProjectRecordAccessGrants_upd"
AFTER UPDATE ON __mj_bizappscollaboration."SpaceNote"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceNote_ProjectRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceNote_ProjectRecordAccessGrants_del"
AFTER DELETE ON __mj_bizappscollaboration."SpaceNote"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceNote_ProjectRecordAccessGrants_func"();

-- -----------------------------------------------------------------------------
-- 4g. Live cascade trigger: SpaceTypeStatus (Visible / ReadOnly / Default / Terminal)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpaceTypeStatus_CascadeRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_types UUID[];
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1
            FROM new_tbl AS n
            INNER JOIN old_tbl AS o ON o."ID" = n."ID"
            WHERE n."Visible" IS DISTINCT FROM o."Visible"
               OR n."ReadOnly" IS DISTINCT FROM o."ReadOnly"
               OR n."IsDefault" IS DISTINCT FROM o."IsDefault"
               OR n."IsTerminal" IS DISTINCT FROM o."IsTerminal"
               OR n."Sequence" IS DISTINCT FROM o."Sequence"
        ) THEN
            RETURN NULL;
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        SELECT COALESCE(array_agg(DISTINCT o."SpaceTypeID"), ARRAY[]::uuid[]) INTO v_affected_types FROM old_tbl AS o WHERE o."SpaceTypeID" IS NOT NULL;
    ELSIF TG_OP = 'INSERT' THEN
        SELECT COALESCE(array_agg(DISTINCT n."SpaceTypeID"), ARRAY[]::uuid[]) INTO v_affected_types FROM new_tbl AS n WHERE n."SpaceTypeID" IS NOT NULL;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT src."SpaceTypeID"), ARRAY[]::uuid[]) INTO v_affected_types
        FROM (
            SELECT "SpaceTypeID" FROM old_tbl WHERE "SpaceTypeID" IS NOT NULL
            UNION
            SELECT "SpaceTypeID" FROM new_tbl WHERE "SpaceTypeID" IS NOT NULL
        ) AS src;
    END IF;

    DECLARE
        v_affected_spaces UUID[];
    BEGIN
        IF COALESCE(array_length(v_affected_types, 1), 0) > 0 THEN
            SELECT COALESCE(array_agg(s."ID"), ARRAY[]::uuid[])
            INTO v_affected_spaces
            FROM __mj_bizappscollaboration."Space" AS s
            WHERE s."SpaceTypeID" = ANY(v_affected_types);

            IF COALESCE(array_length(v_affected_spaces, 1), 0) > 0 THEN
                PERFORM __mj_bizappscollaboration."fn_collab_reproject_spaces"(v_affected_spaces);
            END IF;
        END IF;
    END;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpaceTypeStatus_CascadeRecordAccessGrants_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpaceTypeStatus_CascadeRecordAccessGrants_ins" ON __mj_bizappscollaboration."SpaceTypeStatus";
DROP TRIGGER IF EXISTS "trgSpaceTypeStatus_CascadeRecordAccessGrants_upd" ON __mj_bizappscollaboration."SpaceTypeStatus";
DROP TRIGGER IF EXISTS "trgSpaceTypeStatus_CascadeRecordAccessGrants_del" ON __mj_bizappscollaboration."SpaceTypeStatus";

CREATE TRIGGER "trgSpaceTypeStatus_CascadeRecordAccessGrants_ins"
AFTER INSERT ON __mj_bizappscollaboration."SpaceTypeStatus"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceTypeStatus_CascadeRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceTypeStatus_CascadeRecordAccessGrants_upd"
AFTER UPDATE ON __mj_bizappscollaboration."SpaceTypeStatus"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceTypeStatus_CascadeRecordAccessGrants_func"();

CREATE TRIGGER "trgSpaceTypeStatus_CascadeRecordAccessGrants_del"
AFTER DELETE ON __mj_bizappscollaboration."SpaceTypeStatus"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpaceTypeStatus_CascadeRecordAccessGrants_func"();

-- -----------------------------------------------------------------------------
-- 5. Rewrite dependent PG helper functions & retire Core UI / cross-app overrides
--    BEFORE dropping the 9 domain fn* functions.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCanReadSpaceAgentSourceReceiptRow"(
    p_user_id UUID,
    p_space_id UUID,
    p_conversation_id UUID,
    p_source_kind VARCHAR,
    p_space_item_id UUID,
    p_content_source_id UUID,
    p_band VARCHAR
)
RETURNS BOOLEAN AS
$$
    SELECT CASE
        WHEN p_user_id IS NULL THEN FALSE
        ELSE EXISTS (
            SELECT 1
            FROM __mj."RecordAccessGrant" AS rag_s
            INNER JOIN __mj."vwUserEffectivePrincipals" AS uep_s
                ON uep_s."PrincipalType" = rag_s."PrincipalType"
               AND uep_s."PrincipalID" = rag_s."PrincipalID"
            INNER JOIN __mj_bizappscollaboration."SpaceChat" AS sc
                ON sc."ConversationID" = p_conversation_id
            INNER JOIN __mj."RecordAccessGrant" AS rag_c
                ON rag_c."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
               AND rag_c."RecordUUID" = sc."ID"
               AND rag_c."CanRead" = TRUE
               AND (rag_c."ExpiresAt" IS NULL OR rag_c."ExpiresAt" > NOW())
            INNER JOIN __mj."vwUserEffectivePrincipals" AS uep_c
                ON uep_c."PrincipalType" = rag_c."PrincipalType"
               AND uep_c."PrincipalID" = rag_c."PrincipalID"
               AND uep_c."UserID" = p_user_id
               AND uep_c."MaxVisibilityTier" <= rag_c."MaxVisibilityTier"
               AND (rag_c."InheritUpHierarchy" = TRUE OR uep_c."ViaHierarchy" = FALSE)
            WHERE rag_s."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
              AND rag_s."RecordUUID" = p_space_id
              AND rag_s."CanRead" = TRUE
              AND (rag_s."ExpiresAt" IS NULL OR rag_s."ExpiresAt" > NOW())
              AND uep_s."UserID" = p_user_id
              AND uep_s."MaxVisibilityTier" <= CASE WHEN p_band = 'Shared' THEN 2 ELSE 1 END
              AND (rag_s."InheritUpHierarchy" = TRUE OR uep_s."ViaHierarchy" = FALSE)
              AND (
                  (sc."Kind" IN ('General', 'Topic') AND p_band = 'Shared')
                  OR (sc."Kind" = 'Private' AND uep_c."MaxVisibilityTier" <= 1 AND uep_s."MaxVisibilityTier" <= 1)
                  OR (sc."Kind" = 'Assistant' AND sc."OwnerUserID" = p_user_id)
              )
              AND (
                  (
                      p_source_kind = 'SpaceItem'
                      AND p_space_item_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1
                          FROM __mj_bizappscollaboration."SpaceItem" AS si
                          WHERE si."ID" = p_space_item_id
                            AND si."SpaceID" = p_space_id
                            AND ((p_band = 'Shared' AND si."Band" = 'Shared') OR p_band = 'Team')
                      )
                  )
                  OR (
                      p_source_kind = 'KnowledgeSource'
                      AND p_content_source_id IS NOT NULL
                      AND EXISTS (
                          SELECT 1
                          FROM __mj_bizappscollaboration."SpaceGrant" AS sg
                          INNER JOIN __mj_bizappscollaboration."Space" AS sp ON sp."ID" = p_space_id
                          WHERE sg."Kind" = 'KnowledgeSource'
                            AND sg."Mode" = 'Extend'
                            AND (
                                lower(sg."TargetRecordID") = lower(p_content_source_id::text)
                                OR lower(sg."TargetRecordID") = 'id|' || lower(p_content_source_id::text)
                            )
                            AND (
                                sg."SpaceID" = sp."ID"
                                OR sg."SpaceID" IN (
                                    SELECT rhc."AncestorUUID"
                                    FROM __mj."RecordHierarchyClosure" AS rhc
                                    INNER JOIN __mj_bizappscollaboration."Space" AS anc ON anc."ID" = rhc."AncestorUUID"
                                    WHERE rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                                      AND rhc."InheritanceScope" = 'Membership'
                                      AND rhc."DescendantUUID" = sp."ID"
                                      AND anc."SpaceTypeID" = sp."SpaceTypeID"
                                )
                                OR (sg."SpaceID" IS NULL AND sg."SpaceTypeID" = sp."SpaceTypeID")
                                OR (sg."SpaceID" IS NULL AND sg."SpaceTypeID" IS NULL)
                            )
                            AND ((p_band = 'Shared' AND sg."Band" = 'Shared') OR p_band = 'Team')
                            AND NOT EXISTS (
                                SELECT 1
                                FROM __mj_bizappscollaboration."SpaceGrant" AS rm
                                WHERE rm."Kind" = 'KnowledgeSource'
                                  AND rm."Mode" = 'Remove'
                                  AND (
                                      rm."SpaceID" = sp."ID"
                                      OR rm."SpaceID" IN (
                                          SELECT rhc_rm."AncestorUUID"
                                          FROM __mj."RecordHierarchyClosure" AS rhc_rm
                                          INNER JOIN __mj_bizappscollaboration."Space" AS anc_rm ON anc_rm."ID" = rhc_rm."AncestorUUID"
                                          WHERE rhc_rm."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                                            AND rhc_rm."InheritanceScope" = 'Membership'
                                            AND rhc_rm."DescendantUUID" = sp."ID"
                                            AND anc_rm."SpaceTypeID" = sp."SpaceTypeID"
                                            AND (
                                                sg."SpaceID" IS NULL
                                                OR EXISTS (
                                                    SELECT 1
                                                    FROM __mj."RecordHierarchyClosure" AS rhc_sg
                                                    WHERE rhc_sg."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                                                      AND rhc_sg."InheritanceScope" = 'Membership'
                                                      AND rhc_sg."DescendantUUID" = sp."ID"
                                                      AND rhc_sg."AncestorUUID" = sg."SpaceID"
                                                      AND rhc_rm."Depth" <= rhc_sg."Depth"
                                                )
                                            )
                                      )
                                  )
                                  AND (
                                      lower(rm."TargetRecordID") = lower(p_content_source_id::text)
                                      OR lower(rm."TargetRecordID") = 'id|' || lower(p_content_source_id::text)
                                  )
                            )
                      )
                  )
              )
        )
    END;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCanReadSpaceNoticeEventRow"(
    p_user_id UUID,
    p_space_id UUID,
    p_band VARCHAR
)
RETURNS BOOLEAN AS
$$
    SELECT CASE
        WHEN p_user_id IS NULL THEN FALSE
        ELSE EXISTS (
            SELECT 1
            FROM __mj."RecordAccessGrant" AS rag
            INNER JOIN __mj."vwUserEffectivePrincipals" AS uep
                ON uep."PrincipalType" = rag."PrincipalType"
               AND uep."PrincipalID" = rag."PrincipalID"
            WHERE rag."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
              AND rag."RecordUUID" = p_space_id
              AND rag."CanRead" = TRUE
              AND (rag."ExpiresAt" IS NULL OR rag."ExpiresAt" > NOW())
              AND uep."UserID" = p_user_id
              AND uep."MaxVisibilityTier" <= CASE WHEN p_band = 'Shared' THEN 2 ELSE 1 END
              AND (rag."InheritUpHierarchy" = TRUE OR uep."ViaHierarchy" = FALSE)
        )
    END;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCanReadSpaceNoticeWatermarkRow"(
    p_user_id UUID,
    p_space_id UUID,
    p_row_user_id UUID
)
RETURNS BOOLEAN AS
$$
    SELECT CASE
        WHEN p_user_id IS NULL OR p_row_user_id IS NULL OR p_user_id <> p_row_user_id THEN FALSE
        ELSE EXISTS (
            SELECT 1
            FROM __mj."RecordAccessGrant" AS rag
            INNER JOIN __mj."vwUserEffectivePrincipals" AS uep
                ON uep."PrincipalType" = rag."PrincipalType"
               AND uep."PrincipalID" = rag."PrincipalID"
            WHERE rag."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
              AND rag."RecordUUID" = p_space_id
              AND rag."CanRead" = TRUE
              AND (rag."ExpiresAt" IS NULL OR rag."ExpiresAt" > NOW())
              AND uep."UserID" = p_user_id
              AND uep."MaxVisibilityTier" <= rag."MaxVisibilityTier"
              AND (rag."InheritUpHierarchy" = TRUE OR uep."ViaHierarchy" = FALSE)
        )
    END;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCanReadSpaceDigestCheckpointRow"(
    p_user_id UUID,
    p_space_id UUID,
    p_row_user_id UUID
)
RETURNS BOOLEAN AS
$$
    SELECT CASE
        WHEN p_user_id IS NULL OR p_row_user_id IS NULL OR p_user_id <> p_row_user_id THEN FALSE
        WHEN p_space_id IS NULL THEN TRUE
        ELSE EXISTS (
            SELECT 1
            FROM __mj."RecordAccessGrant" AS rag
            INNER JOIN __mj."vwUserEffectivePrincipals" AS uep
                ON uep."PrincipalType" = rag."PrincipalType"
               AND uep."PrincipalID" = rag."PrincipalID"
            WHERE rag."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
              AND rag."RecordUUID" = p_space_id
              AND rag."CanRead" = TRUE
              AND (rag."ExpiresAt" IS NULL OR rag."ExpiresAt" > NOW())
              AND uep."UserID" = p_user_id
              AND uep."MaxVisibilityTier" <= rag."MaxVisibilityTier"
              AND (rag."InheritUpHierarchy" = TRUE OR uep."ViaHierarchy" = FALSE)
        )
    END;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass')
       AND pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
        ALTER FUNCTION __mj_bizappscollaboration."trgSpace_ParentID_HierarchyClosure_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpaceMember_ProjectPrincipalGroupMember_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpaceRoleType_ProjectPrincipalGroupMember_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpace_ProjectEntityAccessPolicy_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpace_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."fn_collab_reproject_spaces"(UUID[]) OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpaceItem_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpaceChat_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpaceNote_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."trgSpaceTypeStatus_CascadeRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."fnCanReadSpaceAgentSourceReceiptRow"(UUID, UUID, UUID, VARCHAR, UUID, UUID, VARCHAR) OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."fnCanReadSpaceNoticeEventRow"(UUID, UUID, VARCHAR) OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."fnCanReadSpaceNoticeWatermarkRow"(UUID, UUID, UUID) OWNER TO mj_rls_bypass;
        ALTER FUNCTION __mj_bizappscollaboration."fnCanReadSpaceDigestCheckpointRow"(UUID, UUID, UUID) OWNER TO mj_rls_bypass;
    END IF;
END $$;

-- Clear Collaboration's 8 Core UI ReadRLSFilterID overrides ('* Outside Collaboration')
UPDATE __mj."EntityPermission" AS ep
   SET "ReadRLSFilterID" = NULL
 WHERE ep."ReadRLSFilterID" IN (
     '7F9B15C2-0405-4B42-9735-98AB9B8C0C7D'::uuid,
     '8CBE6668-C2EF-4CFE-8053-6DC99D5A0084'::uuid,
     '1A7C751F-F984-4D3D-9414-4AC2ADBBFF92'::uuid,
     'A15F26E0-D096-436B-A4A4-694AE4EE3540'::uuid,
     'EEB9402C-BBEB-4DD8-BCD1-54EF9B43DD94'::uuid,
     '45BE6600-7F68-4E45-8C25-41BD49B2E0E1'::uuid,
     'E9A10008-4F50-4A6B-8C9D-0E1F2A3B4C68'::uuid,
     'E9A10009-4F50-4A6B-8C9D-0E1F2A3B4C69'::uuid
 );

DELETE FROM __mj."RowLevelSecurityFilter" AS f
 WHERE f."ID" IN (
     '7F9B15C2-0405-4B42-9735-98AB9B8C0C7D'::uuid,
     '8CBE6668-C2EF-4CFE-8053-6DC99D5A0084'::uuid,
     '1A7C751F-F984-4D3D-9414-4AC2ADBBFF92'::uuid,
     'A15F26E0-D096-436B-A4A4-694AE4EE3540'::uuid,
     'EEB9402C-BBEB-4DD8-BCD1-54EF9B43DD94'::uuid,
     '45BE6600-7F68-4E45-8C25-41BD49B2E0E1'::uuid,
     'E9A10008-4F50-4A6B-8C9D-0E1F2A3B4C68'::uuid,
     'E9A10009-4F50-4A6B-8C9D-0E1F2A3B4C69'::uuid
 )
   AND NOT EXISTS (
       SELECT 1 FROM __mj."EntityPermission" AS ep
       WHERE ep."ReadRLSFilterID" = f."ID"
          OR ep."CreateRLSFilterID" = f."ID"
          OR ep."UpdateRLSFilterID" = f."ID"
          OR ep."DeleteRLSFilterID" = f."ID"
   );

-- -----------------------------------------------------------------------------
-- 6. Retire and drop ALL 9 domain-authored fn* functions in reverse dependency order
--    (CodeGen-owned fnSpaceParentID_GetRootID is intentionally retained.)
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationMeetingAccess"(UUID);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationTasks"(UUID);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationCommonAccess"(TEXT);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationSpaceAndAncestors"(UUID);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationAncestorMembers"(UUID);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationChatScope"(UUID, UUID);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationAccess"(UUID);
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnEffectiveKnowledgeSourceGrants"();
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fnCollaborationSpaceStatuses"();

-- -----------------------------------------------------------------------------
-- 7. Atomic Backfill-Before-Flip Block
-- -----------------------------------------------------------------------------
DO $$
DECLARE
    v_violations INT;
BEGIN
    -- 7a. Backfill Space.ParentID ('Membership', gated by InheritsMembership = TRUE)
    CREATE TEMP TABLE _mj_space_walk ON COMMIT DROP AS
    WITH RECURSIVE "SpaceWalk" AS (
        SELECT
            s."ID" AS "AncestorUUID",
            s."ID" AS "DescendantUUID",
            0 AS "Depth",
            COALESCE(s."ParentID" = s."ID", FALSE) AS "IsCycle"
        FROM __mj_bizappscollaboration."Space" AS s
        UNION ALL
        SELECT
            w."AncestorUUID",
            c."ID" AS "DescendantUUID",
            w."Depth" + 1,
            COALESCE(c."ID" = w."AncestorUUID", FALSE) AS "IsCycle"
        FROM "SpaceWalk" AS w
        INNER JOIN __mj_bizappscollaboration."Space" AS c
            ON c."ParentID" = w."DescendantUUID"
           AND c."InheritsMembership" = TRUE
        WHERE w."Depth" < 33 AND NOT w."IsCycle"
    )
    SELECT "AncestorUUID", "DescendantUUID", "Depth", "IsCycle" FROM "SpaceWalk";

    SELECT COUNT(*) INTO v_violations FROM _mj_space_walk WHERE "IsCycle" OR "Depth" > 32;
    IF v_violations > 0 THEN
        RAISE EXCEPTION 'Hierarchy integrity violation in MJ_BizApps_Collaboration: Spaces (ParentID) backfill: % cycle or depth > 32 edge(s) detected.', v_violations
            USING ERRCODE = 'check_violation';
    END IF;

    DELETE FROM __mj."RecordHierarchyClosure"
    WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
      AND "InheritanceScope" = 'Membership';

    INSERT INTO __mj."RecordHierarchyClosure"
        ("EntityID", "AncestorUUID", "DescendantUUID", "AncestorKey", "DescendantKey", "Depth", "InheritanceScope")
    SELECT
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        w."AncestorUUID",
        w."DescendantUUID",
        lower(w."AncestorUUID"::text),
        lower(w."DescendantUUID"::text),
        MIN(w."Depth"),
        'Membership'
    FROM _mj_space_walk AS w
    WHERE NOT w."IsCycle" AND w."Depth" <= 32
    GROUP BY w."AncestorUUID", w."DescendantUUID";

    DROP TABLE IF EXISTS _mj_space_walk;

    -- 7b. Backfill SpaceMember -> __mj."PrincipalGroupMember"
    DELETE FROM __mj."PrincipalGroupMember"
    WHERE "SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
      AND "PrincipalType" = 'Space';

    INSERT INTO __mj."PrincipalGroupMember"
        ("PrincipalType", "PrincipalID", "PrincipalHierarchyEntityID", "PrincipalHierarchyScope",
         "MemberType", "MemberID", "TierLevel", "SourceEntityID", "SourceRecordKey", "IsActive", "ExpiresAt")
    SELECT
        'Space',
        m."SpaceID",
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        'Membership',
        'User',
        m."UserID",
        CASE WHEN r."CanSeeTeamBand" THEN 1 ELSE 2 END,
        'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid,
        lower(m."ID"::text),
        TRUE,
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceMember" AS m
    INNER JOIN __mj_bizappscollaboration."SpaceRoleType" AS r
        ON r."ID" = m."SpaceRoleTypeID"
    WHERE m."Status" = 'Active'
      AND m."UserID" IS NOT NULL
      AND m."UserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;

    -- 7c. Resolve effective SpaceTypeStatus inline
    CREATE TEMP TABLE _mj_space_status ON COMMIT DROP AS
    SELECT
        s."ID" AS "SpaceID",
        COALESCE(named."Visible", derived."Visible", TRUE) AS "Visible",
        COALESCE(named."ReadOnly", derived."ReadOnly", (s."ClosedAt" IS NOT NULL)) AS "ReadOnly"
    FROM __mj_bizappscollaboration."Space" AS s
    LEFT JOIN __mj_bizappscollaboration."SpaceTypeStatus" AS named
        ON named."ID" = s."StatusID"
    LEFT JOIN LATERAL (
        SELECT d."Visible", d."ReadOnly"
        FROM __mj_bizappscollaboration."SpaceTypeStatus" AS d
        WHERE d."SpaceTypeID" = s."SpaceTypeID"
          AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
        ORDER BY d."Sequence"
        LIMIT 1
    ) AS derived ON TRUE;

    -- 7d. Clean stale Collaboration-sourced grants before re-projecting
    DELETE FROM __mj."RecordAccessGrant"
    WHERE "SourceEntityID" IN (
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
        '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
        'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid
    );

    -- 7e. Backfill Space Owner + Space visibility grants
    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        s."ID",
        lower(s."ID"::text),
        'User',
        s."OwnerID",
        TRUE,
        TRUE,
        FALSE,
        TRUE,
        0,
        FALSE,
        TRUE,
        'Owner',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        lower(s."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."Space" AS s
    WHERE s."OwnerID" IS NOT NULL
      AND s."OwnerID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        s."ID",
        lower(s."ID"::text),
        'Space',
        s."ID",
        TRUE,
        (NOT st."ReadOnly"),
        FALSE,
        FALSE,
        2,
        TRUE,
        TRUE,
        'Projector',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
        lower(s."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."Space" AS s
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = s."ID"
    WHERE st."Visible" = TRUE;

    -- 7f. Backfill SpaceItem grants (on SpaceItem itself + polymorphic target + ArtifactVersion -> Artifact)
    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
        si."ID",
        lower(si."ID"::text),
        'Space',
        si."SpaceID",
        TRUE,
        (NOT st."ReadOnly"),
        FALSE,
        FALSE,
        CASE WHEN si."Band" = 'Shared' THEN 2 ELSE 1 END,
        TRUE,
        TRUE,
        'SpaceItem',
        '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
        lower(si."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceItem" AS si
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = si."SpaceID"
    WHERE st."Visible" = TRUE;

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        si."EntityID",
        parsed.record_uuid,
        parsed.record_key,
        'Space',
        si."SpaceID",
        TRUE,
        (NOT st."ReadOnly"),
        FALSE,
        FALSE,
        CASE WHEN si."Band" = 'Shared' THEN 2 ELSE 1 END,
        TRUE,
        TRUE,
        'SpaceItem',
        '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
        lower(si."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceItem" AS si
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = si."SpaceID"
    CROSS JOIN LATERAL __mj."fn_mj_rls_canonicalize_record_key"(si."RecordID") AS parsed
    WHERE st."Visible" = TRUE
      AND si."EntityID" <> '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid
      AND parsed.record_key IS NOT NULL;

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        'F48D2341-8667-40BB-BCA8-87D7F80E16CD'::uuid,
        av."ArtifactID",
        lower(av."ArtifactID"::text),
        'Space',
        si."SpaceID",
        TRUE,
        FALSE,
        FALSE,
        FALSE,
        CASE WHEN si."Band" = 'Shared' THEN 2 ELSE 1 END,
        TRUE,
        TRUE,
        'SpaceItem',
        '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
        lower(si."ID"::text) || '|artifact',
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceItem" AS si
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = si."SpaceID"
    INNER JOIN __mj."ArtifactVersion" AS av ON av."ID" = si."ArtifactVersionID"
    WHERE st."Visible" = TRUE
      AND si."ArtifactVersionID" IS NOT NULL
      AND av."ArtifactID" IS NOT NULL;

    -- 7g. Backfill SpaceChat grants (on SpaceChat + linked MJ: Conversations)
    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
        sc."ID",
        lower(sc."ID"::text),
        CASE WHEN sc."Kind" = 'Assistant' THEN 'User' ELSE 'Space' END,
        CASE WHEN sc."Kind" = 'Assistant' THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
        TRUE,
        (NOT st."ReadOnly" AND sc."Status" = 'Active'),
        FALSE,
        FALSE,
        CASE
            WHEN sc."Kind" = 'Assistant' THEN 0
            WHEN sc."Kind" = 'Private' THEN 1
            ELSE 2
        END,
        (sc."Kind" <> 'Assistant'),
        TRUE,
        'Projector',
        '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
        lower(sc."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceChat" AS sc
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = sc."SpaceID"
    WHERE st."Visible" = TRUE
      AND (sc."Kind" <> 'Assistant' OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid));

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
        sc."ConversationID",
        lower(sc."ConversationID"::text),
        CASE WHEN sc."Kind" = 'Assistant' THEN 'User' ELSE 'Space' END,
        CASE WHEN sc."Kind" = 'Assistant' THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
        TRUE,
        (NOT st."ReadOnly" AND sc."Status" = 'Active'),
        FALSE,
        FALSE,
        CASE
            WHEN sc."Kind" = 'Assistant' THEN 0
            WHEN sc."Kind" = 'Private' THEN 1
            ELSE 2
        END,
        (sc."Kind" <> 'Assistant'),
        TRUE,
        'Projector',
        '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
        lower(sc."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceChat" AS sc
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = sc."SpaceID"
    WHERE st."Visible" = TRUE
      AND sc."ConversationID" IS NOT NULL
      AND (sc."Kind" <> 'Assistant' OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid));

    -- 7h. Backfill SpaceNote grants
    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
        sn."ID",
        lower(sn."ID"::text),
        'User',
        sn."AuthorUserID",
        TRUE,
        TRUE,
        TRUE,
        FALSE,
        0,
        FALSE,
        FALSE,
        'Owner',
        'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
        lower(sn."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceNote" AS sn
    WHERE sn."AuthorUserID" IS NOT NULL
      AND sn."AuthorUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;

    INSERT INTO __mj."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
        sn."ID",
        lower(sn."ID"::text),
        'Space',
        sn."SpaceID",
        TRUE,
        FALSE,
        FALSE,
        FALSE,
        CASE WHEN sn."Band" = 'Shared' THEN 2 ELSE 1 END,
        TRUE,
        FALSE,
        'Projector',
        'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
        lower(sn."ID"::text),
        NULL::timestamptz
    FROM __mj_bizappscollaboration."SpaceNote" AS sn
    INNER JOIN _mj_space_status AS st ON st."SpaceID" = sn."SpaceID"
    WHERE st."Visible" = TRUE
      AND sn."Visibility" = 'Space';

    DROP TABLE IF EXISTS _mj_space_status;

    -- 7i. Atomic Entity.RecordAccessModel flip (strictly after backfill completes)
    UPDATE __mj."Entity"
       SET "RecordAccessModel" = 'RecordGrant',
           "HasContainmentClosure" = FALSE
     WHERE "ID" IN (
         '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
         'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid,
         '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid,
         '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
         'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid,
         '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'::uuid,
         'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'::uuid,
         'AEC10B96-8D9E-485A-9AAF-968E3105B506'::uuid,
         '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'::uuid,
         '1DDE95B7-60B7-4A08-A886-57550B425C58'::uuid,
         'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'::uuid,
         'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'::uuid,
         'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'::uuid,
         'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'::uuid
     );
END $$;

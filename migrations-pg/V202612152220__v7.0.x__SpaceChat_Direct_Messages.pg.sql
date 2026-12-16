-- @mj-pg-provenance: split-bake v1 source=V202612152220__v7.0.x__SpaceChat_Direct_Messages.sql source-sha256=5738e0fd3072704acdb1ece867ee64bff04295ce3c8e5b07a1e79be64f5df847 mode=needs-hand-rebaked
-- ============================================================================
-- MemberJunction PostgreSQL Migration — V202612152220__v7.0.x__SpaceChat_Direct_Messages.sql
-- Split-and-regenerate with INLINE NATIVE CodeGen baking: hand-written DDL transpiled
-- (AST dialect), hand-procedural triggers/functions preserved, metadata DML inline,
-- and CodeGen objects (views/sprocs/triggers/grants) baked natively from `mj migrate rebake`.
-- Applies standalone via `mj migrate` — no deploy codegen.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS "__mj_bizappscollaboration";
SET search_path TO "__mj_bizappscollaboration", public;
SET standard_conforming_strings = on;

-- 1. Add ParticipantUserID column and foreign key to User
ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    ADD COLUMN "ParticipantUserID" UUID NULL,
    ADD CONSTRAINT "FK_SpaceChat_ParticipantUser"
        FOREIGN KEY ("ParticipantUserID") REFERENCES "__mj"."User" ("ID");

-- 2. Widen CK_SpaceChat_Kind to include 'Direct'
ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    DROP CONSTRAINT "CK_SpaceChat_Kind";

ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    ADD CONSTRAINT "CK_SpaceChat_Kind"
        CHECK ("Kind" IN ('General', 'Private', 'Topic', 'Assistant', 'Direct'));

-- 3. Update CK_SpaceChat_AssistantOwner to enforce participant invariants across all kinds
ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    DROP CONSTRAINT "CK_SpaceChat_AssistantOwner";

ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    ADD CONSTRAINT "CK_SpaceChat_AssistantOwner" CHECK (
        ("Kind" = 'Assistant' AND "OwnerUserID" IS NOT NULL AND "ParticipantUserID" IS NULL)
        OR ("Kind" = 'Direct' AND "OwnerUserID" IS NOT NULL AND "ParticipantUserID" IS NOT NULL AND "OwnerUserID" <> "ParticipantUserID")
        OR ("Kind" NOT IN ('Assistant', 'Direct') AND "OwnerUserID" IS NULL AND "ParticipantUserID" IS NULL)
    );

-- 4. Column descriptions
COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceChat"."ParticipantUserID"
    IS 'For a Direct space chat (1-to-1 direct message): the second user participating in the direct message alongside OwnerUserID. Null on General, Private, Topic, and Assistant chats.';

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceChat"."OwnerUserID"
    IS 'For an Assistant space chat (1-to-1 with an agent) or Direct space chat (1-to-1 direct message): the initiating user who owns the conversation. Null on General, Private, and Topic chats.';

-- 4b. Deterministic stored pair columns + partial unique index preventing concurrent duplicate active Direct chats in either direction
ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    ADD COLUMN "DirectPairUserLowID" UUID GENERATED ALWAYS AS (
        CASE
            WHEN "Kind" = 'Direct' AND "OwnerUserID" IS NOT NULL AND "ParticipantUserID" IS NOT NULL
            THEN CASE WHEN "OwnerUserID" <= "ParticipantUserID" THEN "OwnerUserID" ELSE "ParticipantUserID" END
            ELSE NULL
        END
    ) STORED,
    ADD COLUMN "DirectPairUserHighID" UUID GENERATED ALWAYS AS (
        CASE
            WHEN "Kind" = 'Direct' AND "OwnerUserID" IS NOT NULL AND "ParticipantUserID" IS NOT NULL
            THEN CASE WHEN "OwnerUserID" <= "ParticipantUserID" THEN "ParticipantUserID" ELSE "OwnerUserID" END
            ELSE NULL
        END
    ) STORED;

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceChat"."DirectPairUserLowID"
    IS 'Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.';

COMMENT ON COLUMN "__mj_bizappscollaboration"."SpaceChat"."DirectPairUserHighID"
    IS 'Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.';

CREATE UNIQUE INDEX "UQ_SpaceChat_Direct_ActivePair"
    ON "__mj_bizappscollaboration"."SpaceChat" ("SpaceID", "DirectPairUserLowID", "DirectPairUserHighID")
    WHERE "Kind" = 'Direct' AND "Status" = 'Active' AND "OwnerUserID" IS NOT NULL AND "ParticipantUserID" IS NOT NULL;

-- 5. Update RecordAccessGrant projection trigger for SpaceChat (+ linked MJ: Conversations)
--    so Direct chats project User Tier-0 grants solely to active space members among
--    OwnerUserID and ParticipantUserID.
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."trgSpaceChat_ProjectRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "__mj", __mj_bizappscollaboration, pg_temp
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

    DELETE FROM "__mj"."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
      AND rag."SourceKind" = 'Projector'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_ids) AS id);

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            sc."ID",
            lower(sc."ID"::text),
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" NOT IN ('Assistant', 'Direct')),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE st.visible = TRUE
          AND (sc."Kind" NOT IN ('Assistant', 'Direct') OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid))
          AND (
              sc."Kind" <> 'Direct'
              OR EXISTS (
                  SELECT 1
                  FROM "__mj"."PrincipalGroupMember" AS pgm
                  LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                      ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                     AND rhc."InheritanceScope" = 'Membership'
                     AND rhc."AncestorUUID" = pgm."PrincipalID"
                     AND rhc."DescendantUUID" = sc."SpaceID"
                  WHERE pgm."PrincipalType" = 'Space'
                    AND pgm."MemberType" = 'User'
                    AND pgm."MemberID" = sc."OwnerUserID"
                    AND pgm."IsActive" = TRUE
                    AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
              )
          );

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            sc."ID",
            lower(sc."ID"::text),
            'User',
            sc."ParticipantUserID",
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            0, FALSE, TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE st.visible = TRUE
          AND sc."Kind" = 'Direct'
          AND sc."ParticipantUserID" IS NOT NULL
          AND sc."ParticipantUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid
          AND (sc."OwnerUserID" IS NULL OR sc."ParticipantUserID" <> sc."OwnerUserID")
          AND EXISTS (
              SELECT 1
              FROM "__mj"."PrincipalGroupMember" AS pgm
              LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                  ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                 AND rhc."InheritanceScope" = 'Membership'
                 AND rhc."AncestorUUID" = pgm."PrincipalID"
                 AND rhc."DescendantUUID" = sc."SpaceID"
              WHERE pgm."PrincipalType" = 'Space'
                AND pgm."MemberType" = 'User'
                AND pgm."MemberID" = sc."ParticipantUserID"
                AND pgm."IsActive" = TRUE
                AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
          );

        -- Linked MJ: Conversations grants
        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
            sc."ConversationID",
            lower(sc."ConversationID"::text),
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" NOT IN ('Assistant', 'Direct')),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE st.visible = TRUE
          AND sc."ConversationID" IS NOT NULL
          AND (sc."Kind" NOT IN ('Assistant', 'Direct') OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid))
          AND (
              sc."Kind" <> 'Direct'
              OR EXISTS (
                  SELECT 1
                  FROM "__mj"."PrincipalGroupMember" AS pgm
                  LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                      ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                     AND rhc."InheritanceScope" = 'Membership'
                     AND rhc."AncestorUUID" = pgm."PrincipalID"
                     AND rhc."DescendantUUID" = sc."SpaceID"
                  WHERE pgm."PrincipalType" = 'Space'
                    AND pgm."MemberType" = 'User'
                    AND pgm."MemberID" = sc."OwnerUserID"
                    AND pgm."IsActive" = TRUE
                    AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
              )
          );

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM new_tbl)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
            sc."ConversationID",
            lower(sc."ConversationID"::text),
            'User',
            sc."ParticipantUserID",
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            0, FALSE, TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM new_tbl AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE st.visible = TRUE
          AND sc."Kind" = 'Direct'
          AND sc."ConversationID" IS NOT NULL
          AND sc."ParticipantUserID" IS NOT NULL
          AND sc."ParticipantUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid
          AND (sc."OwnerUserID" IS NULL OR sc."ParticipantUserID" <> sc."OwnerUserID")
          AND EXISTS (
              SELECT 1
              FROM "__mj"."PrincipalGroupMember" AS pgm
              LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                  ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                 AND rhc."InheritanceScope" = 'Membership'
                 AND rhc."AncestorUUID" = pgm."PrincipalID"
                 AND rhc."DescendantUUID" = sc."SpaceID"
              WHERE pgm."PrincipalType" = 'Space'
                AND pgm."MemberType" = 'User'
                AND pgm."MemberID" = sc."ParticipantUserID"
                AND pgm."IsActive" = TRUE
                AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
          );
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "__mj_bizappscollaboration"."trgSpaceChat_ProjectRecordAccessGrants_func"() FROM PUBLIC;

-- 6. Cascade SpaceMember changes into Direct SpaceChat User grants so removing a member
--    immediately revokes their RLS access to Direct chats in the space (and inherited descendants).
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."trgSpaceMember_ProjectPrincipalGroupMember_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "__mj", __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_ids UUID[];
    v_affected_users UUID[];
    v_affected_spaces UUID[];
    v_direct_chat_ids UUID[];
BEGIN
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

        SELECT COALESCE(array_agg(DISTINCT src."ID"), ARRAY[]::uuid[]) INTO v_affected_ids
        FROM (SELECT "ID" FROM old_tbl UNION SELECT "ID" FROM new_tbl) AS src;

        SELECT COALESCE(array_agg(DISTINCT src."UserID"), ARRAY[]::uuid[]) INTO v_affected_users
        FROM (SELECT "UserID" FROM old_tbl WHERE "UserID" IS NOT NULL UNION SELECT "UserID" FROM new_tbl WHERE "UserID" IS NOT NULL) AS src;

        SELECT COALESCE(array_agg(DISTINCT target_space_id), ARRAY[]::uuid[]) INTO v_affected_spaces
        FROM (
            SELECT "SpaceID" AS target_space_id FROM old_tbl
            UNION
            SELECT "SpaceID" AS target_space_id FROM new_tbl
            UNION
            SELECT rhc."DescendantUUID" AS target_space_id
            FROM (SELECT "SpaceID" FROM old_tbl UNION SELECT "SpaceID" FROM new_tbl) AS base
            INNER JOIN "__mj"."RecordHierarchyClosure" AS rhc
                ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
               AND rhc."InheritanceScope" = 'Membership'
               AND rhc."AncestorUUID" = base."SpaceID"
        ) AS s;
    ELSIF TG_OP = 'DELETE' THEN
        SELECT COALESCE(array_agg(DISTINCT o."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM old_tbl AS o;
        SELECT COALESCE(array_agg(DISTINCT o."UserID"), ARRAY[]::uuid[]) INTO v_affected_users FROM old_tbl AS o WHERE o."UserID" IS NOT NULL;
        SELECT COALESCE(array_agg(DISTINCT target_space_id), ARRAY[]::uuid[]) INTO v_affected_spaces
        FROM (
            SELECT "SpaceID" AS target_space_id FROM old_tbl
            UNION
            SELECT rhc."DescendantUUID" AS target_space_id
            FROM old_tbl AS base
            INNER JOIN "__mj"."RecordHierarchyClosure" AS rhc
                ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
               AND rhc."InheritanceScope" = 'Membership'
               AND rhc."AncestorUUID" = base."SpaceID"
        ) AS s;
    ELSE
        SELECT COALESCE(array_agg(DISTINCT n."ID"), ARRAY[]::uuid[]) INTO v_affected_ids FROM new_tbl AS n;
        SELECT COALESCE(array_agg(DISTINCT n."UserID"), ARRAY[]::uuid[]) INTO v_affected_users FROM new_tbl AS n WHERE n."UserID" IS NOT NULL;
        SELECT COALESCE(array_agg(DISTINCT target_space_id), ARRAY[]::uuid[]) INTO v_affected_spaces
        FROM (
            SELECT "SpaceID" AS target_space_id FROM new_tbl
            UNION
            SELECT rhc."DescendantUUID" AS target_space_id
            FROM new_tbl AS base
            INNER JOIN "__mj"."RecordHierarchyClosure" AS rhc
                ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
               AND rhc."InheritanceScope" = 'Membership'
               AND rhc."AncestorUUID" = base."SpaceID"
        ) AS s;
    END IF;

    IF COALESCE(array_length(v_affected_ids, 1), 0) = 0 THEN
        RETURN NULL;
    END IF;

    DELETE FROM "__mj"."PrincipalGroupMember" AS pgm
    WHERE pgm."SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
      AND pgm."PrincipalType" = 'Space'
      AND pgm."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_ids) AS id);

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        INSERT INTO "__mj"."PrincipalGroupMember"
            ("PrincipalType", "PrincipalID", "PrincipalHierarchyEntityID", "PrincipalHierarchyScope",
             "MemberType", "MemberID", "TierLevel", "SourceEntityID", "SourceRecordKey", "IsActive", "ExpiresAt")
        SELECT
            'Space',
            i."SpaceID",
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
            'Membership',
            'User',
            i."UserID",
            CASE WHEN r."CanSeeTeamBand" = TRUE THEN 1 ELSE 2 END,
            'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid,
            lower(i."ID"::text),
            TRUE,
            NULL::timestamptz
        FROM new_tbl AS i
        INNER JOIN "__mj_bizappscollaboration"."SpaceRoleType" AS r
            ON r."ID" = i."SpaceRoleTypeID"
        WHERE i."Status" = 'Active'
          AND i."UserID" IS NOT NULL
          AND i."UserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid;
    END IF;

    -- Reconcile Direct SpaceChat User grants for any affected (UserID, Space subtree)
    IF COALESCE(array_length(v_affected_users, 1), 0) > 0 AND COALESCE(array_length(v_affected_spaces, 1), 0) > 0 THEN
        SELECT COALESCE(array_agg(sc."ID"), ARRAY[]::uuid[]) INTO v_direct_chat_ids
        FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
        WHERE sc."Kind" = 'Direct'
          AND sc."SpaceID" = ANY(v_affected_spaces)
          AND (sc."OwnerUserID" = ANY(v_affected_users) OR sc."ParticipantUserID" = ANY(v_affected_users));

        IF COALESCE(array_length(v_direct_chat_ids, 1), 0) > 0 THEN
            DELETE FROM "__mj"."RecordAccessGrant" AS rag
            WHERE rag."SourceEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
              AND rag."SourceKind" = 'Projector'
              AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_direct_chat_ids) AS id);

            WITH direct_chats AS (
                SELECT sc."ID", sc."SpaceID", sc."ConversationID", sc."Status", sc."OwnerUserID", sc."ParticipantUserID"
                FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
                WHERE sc."ID" = ANY(v_direct_chat_ids)
            ),
            space_st AS (
                SELECT
                    s."ID" AS space_id,
                    COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                    COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
                FROM "__mj_bizappscollaboration"."Space" AS s
                LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
                LEFT JOIN LATERAL (
                    SELECT d."Visible", d."ReadOnly"
                    FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                    WHERE d."SpaceTypeID" = s."SpaceTypeID"
                      AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                    ORDER BY d."Sequence" ASC
                    LIMIT 1
                ) AS derived ON TRUE
                WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM direct_chats)
            ),
            participants AS (
                SELECT dc."ID" AS chat_id, dc."SpaceID", dc."ConversationID", dc."Status", dc."OwnerUserID" AS user_id
                FROM direct_chats AS dc WHERE dc."OwnerUserID" IS NOT NULL
                UNION
                SELECT dc."ID" AS chat_id, dc."SpaceID", dc."ConversationID", dc."Status", dc."ParticipantUserID" AS user_id
                FROM direct_chats AS dc WHERE dc."ParticipantUserID" IS NOT NULL
            ),
            targets AS (
                SELECT p.chat_id, p."SpaceID", p."Status", p.user_id,
                       '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid AS entity_id,
                       p.chat_id AS record_uuid
                FROM participants AS p
                UNION ALL
                SELECT p.chat_id, p."SpaceID", p."Status", p.user_id,
                       '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid AS entity_id,
                       p."ConversationID" AS record_uuid
                FROM participants AS p
                WHERE p."ConversationID" IS NOT NULL
            )
            INSERT INTO "__mj"."RecordAccessGrant"
                ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
                 "CanRead", "CanUpdate", "CanDelete", "CanShare",
                 "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
                 "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
            SELECT
                t.entity_id,
                t.record_uuid,
                lower(t.record_uuid::text),
                'User',
                t.user_id,
                TRUE,
                (NOT st.read_only AND t."Status" = 'Active'),
                FALSE, FALSE,
                0, FALSE, TRUE,
                'Projector',
                '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
                lower(t.chat_id::text),
                NULL::timestamptz
            FROM targets AS t
            INNER JOIN space_st AS st ON st.space_id = t."SpaceID"
            WHERE st.visible = TRUE
              AND t.user_id <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid
              AND EXISTS (
                  SELECT 1
                  FROM "__mj"."PrincipalGroupMember" AS pgm
                  LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                      ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                     AND rhc."InheritanceScope" = 'Membership'
                     AND rhc."AncestorUUID" = pgm."PrincipalID"
                     AND rhc."DescendantUUID" = t."SpaceID"
                  WHERE pgm."PrincipalType" = 'Space'
                    AND pgm."MemberType" = 'User'
                    AND pgm."MemberID" = t.user_id
                    AND pgm."IsActive" = TRUE
                    AND (pgm."PrincipalID" = t."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
              );
        END IF;
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "__mj_bizappscollaboration"."trgSpaceMember_ProjectPrincipalGroupMember_func"() FROM PUBLIC;

-- 6b. Update trgSpace_ParentID_HierarchyClosure_func so hierarchy/inheritance changes reconcile
--     Direct SpaceChat + MJ: Conversations User RecordAccessGrant rows across affected descendants.
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."trgSpace_ParentID_HierarchyClosure_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "__mj", __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_deleted_ids UUID[] := ARRAY[]::uuid[];
    v_inserted_ids UUID[] := ARRAY[]::uuid[];
    v_inserted_parents UUID[] := ARRAY[]::uuid[];
    v_moved_ids UUID[] := ARRAY[]::uuid[];
    v_moved_parents UUID[] := ARRAY[]::uuid[];
    v_reconcile_spaces UUID[] := ARRAY[]::uuid[];
    v_direct_chat_ids UUID[] := ARRAY[]::uuid[];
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
                INNER JOIN "__mj_bizappscollaboration"."Space" AS t ON t."ID" = p.anc_id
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
                    INNER JOIN "__mj_bizappscollaboration"."Space" AS t ON t."ID" = p.anc_id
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

    PERFORM "__mj"."fn_mj_rls_apply_hierarchy_closure_delta"(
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

    -- Reconcile Direct SpaceChat + MJ: Conversations User grants for affected spaces and descendants
    SELECT COALESCE(array_agg(DISTINCT s.space_id), ARRAY[]::uuid[])
    INTO v_reconcile_spaces
    FROM (
        SELECT id AS space_id FROM unnest(v_inserted_ids) AS id
        UNION
        SELECT id AS space_id FROM unnest(v_moved_ids) AS id
        UNION
        SELECT rhc."DescendantUUID" AS space_id
        FROM (
            SELECT id AS anc_id FROM unnest(v_inserted_ids) AS id
            UNION
            SELECT id AS anc_id FROM unnest(v_moved_ids) AS id
        ) AS base
        INNER JOIN "__mj"."RecordHierarchyClosure" AS rhc
            ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
           AND rhc."InheritanceScope" = 'Membership'
           AND rhc."AncestorUUID" = base.anc_id
    ) AS s;

    IF COALESCE(array_length(v_reconcile_spaces, 1), 0) > 0 THEN
        SELECT COALESCE(array_agg(sc."ID"), ARRAY[]::uuid[])
        INTO v_direct_chat_ids
        FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
        WHERE sc."Kind" = 'Direct'
          AND sc."SpaceID" = ANY(v_reconcile_spaces);

        IF COALESCE(array_length(v_direct_chat_ids, 1), 0) > 0 THEN
            DELETE FROM "__mj"."RecordAccessGrant" AS rag
            WHERE rag."SourceEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
              AND rag."SourceKind" = 'Projector'
              AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_direct_chat_ids) AS id);

            WITH direct_chats AS (
                SELECT sc."ID", sc."SpaceID", sc."ConversationID", sc."Status", sc."OwnerUserID", sc."ParticipantUserID"
                FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
                WHERE sc."ID" = ANY(v_direct_chat_ids)
            ),
            space_st AS (
                SELECT
                    s."ID" AS space_id,
                    COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                    COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
                FROM "__mj_bizappscollaboration"."Space" AS s
                LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
                LEFT JOIN LATERAL (
                    SELECT d."Visible", d."ReadOnly"
                    FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                    WHERE d."SpaceTypeID" = s."SpaceTypeID"
                      AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                    ORDER BY d."Sequence" ASC
                    LIMIT 1
                ) AS derived ON TRUE
                WHERE s."ID" IN (SELECT DISTINCT "SpaceID" FROM direct_chats)
            ),
            participants AS (
                SELECT dc."ID" AS chat_id, dc."SpaceID", dc."ConversationID", dc."Status", dc."OwnerUserID" AS user_id
                FROM direct_chats AS dc WHERE dc."OwnerUserID" IS NOT NULL
                UNION
                SELECT dc."ID" AS chat_id, dc."SpaceID", dc."ConversationID", dc."Status", dc."ParticipantUserID" AS user_id
                FROM direct_chats AS dc WHERE dc."ParticipantUserID" IS NOT NULL
            ),
            targets AS (
                SELECT p.chat_id, p."SpaceID", p."Status", p.user_id,
                       '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid AS entity_id,
                       p.chat_id AS record_uuid
                FROM participants AS p
                UNION ALL
                SELECT p.chat_id, p."SpaceID", p."Status", p.user_id,
                       '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid AS entity_id,
                       p."ConversationID" AS record_uuid
                FROM participants AS p
                WHERE p."ConversationID" IS NOT NULL
            )
            INSERT INTO "__mj"."RecordAccessGrant"
                ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
                 "CanRead", "CanUpdate", "CanDelete", "CanShare",
                 "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
                 "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
            SELECT
                t.entity_id,
                t.record_uuid,
                lower(t.record_uuid::text),
                'User',
                t.user_id,
                TRUE,
                (NOT st.read_only AND t."Status" = 'Active'),
                FALSE, FALSE,
                0, FALSE, TRUE,
                'Projector',
                '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
                lower(t.chat_id::text),
                NULL::timestamptz
            FROM targets AS t
            INNER JOIN space_st AS st ON st.space_id = t."SpaceID"
            WHERE st.visible = TRUE
              AND t.user_id <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid
              AND EXISTS (
                  SELECT 1
                  FROM "__mj"."PrincipalGroupMember" AS pgm
                  LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                      ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                     AND rhc."InheritanceScope" = 'Membership'
                     AND rhc."AncestorUUID" = pgm."PrincipalID"
                     AND rhc."DescendantUUID" = t."SpaceID"
                  WHERE pgm."PrincipalType" = 'Space'
                    AND pgm."MemberType" = 'User'
                    AND pgm."MemberID" = t.user_id
                    AND pgm."IsActive" = TRUE
                    AND (pgm."PrincipalID" = t."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
              );
        END IF;
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "__mj_bizappscollaboration"."trgSpace_ParentID_HierarchyClosure_func"() FROM PUBLIC;

-- 6c. Update fn_collab_reproject_spaces so Space status/close/reopen/SpaceType cascades on PostgreSQL
--     project Kind = 'Direct' SpaceChat and linked MJ: Conversations rows strictly as User Tier-0 grants
--     to active reachable members among OwnerUserID and ParticipantUserID (never Space-wide Tier-2 grants).
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_collab_reproject_spaces"(p_space_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "__mj", __mj_bizappscollaboration, pg_temp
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
    DELETE FROM "__mj"."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
      AND rag."SourceKind" = 'Projector'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(p_space_ids) AS id);

    WITH space_st AS (
        SELECT
            s."ID" AS space_id,
            COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
            COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
        FROM "__mj_bizappscollaboration"."Space" AS s
        LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
        LEFT JOIN LATERAL (
            SELECT d."Visible", d."ReadOnly"
            FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
            WHERE d."SpaceTypeID" = s."SpaceTypeID"
              AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
            ORDER BY d."Sequence" ASC
            LIMIT 1
        ) AS derived ON TRUE
        WHERE s."ID" = ANY(p_space_ids)
    )
    INSERT INTO "__mj"."RecordAccessGrant"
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
    FROM "__mj_bizappscollaboration"."SpaceItem" AS si
    WHERE si."SpaceID" = ANY(p_space_ids);

    IF COALESCE(array_length(v_item_ids, 1), 0) > 0 THEN
        DELETE FROM "__mj"."RecordAccessGrant" AS rag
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
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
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
        FROM "__mj_bizappscollaboration"."SpaceItem" AS si
        INNER JOIN space_st AS st ON st.space_id = si."SpaceID"
        WHERE si."ID" = ANY(v_item_ids)
          AND st.visible = TRUE;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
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
        FROM "__mj_bizappscollaboration"."SpaceItem" AS si
        INNER JOIN space_st AS st ON st.space_id = si."SpaceID"
        CROSS JOIN LATERAL "__mj"."fn_mj_rls_canonicalize_record_key"(si."RecordID") AS parsed
        WHERE si."ID" = ANY(v_item_ids)
          AND st.visible = TRUE
          AND si."EntityID" <> '41165FEC-A52B-469A-A880-3B108C39A65E'::uuid
          AND parsed.record_key IS NOT NULL;

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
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
        FROM "__mj_bizappscollaboration"."SpaceItem" AS si
        INNER JOIN space_st AS st ON st.space_id = si."SpaceID"
        INNER JOIN "__mj"."ArtifactVersion" AS av ON av."ID" = si."ArtifactVersionID"
        WHERE si."ID" = ANY(v_item_ids)
          AND st.visible = TRUE
          AND si."ArtifactVersionID" IS NOT NULL
          AND av."ArtifactID" IS NOT NULL;
    END IF;

    -- Refresh SpaceChat grants (+ linked MJ: Conversations), preserving Direct 1:1 User Tier-0 isolation
    SELECT COALESCE(array_agg(sc."ID"), ARRAY[]::uuid[]) INTO v_chat_ids
    FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
    WHERE sc."SpaceID" = ANY(p_space_ids);

    IF COALESCE(array_length(v_chat_ids, 1), 0) > 0 THEN
        DELETE FROM "__mj"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid
          AND rag."SourceKind" = 'Projector'
          AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_chat_ids) AS id);

        -- SpaceChat grants: General/Topic/Private -> Space principal; Assistant -> OwnerUserID; Direct -> active reachable OwnerUserID + ParticipantUserID
        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            sc."ID",
            lower(sc."ID"::text),
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" NOT IN ('Assistant', 'Direct')),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE sc."ID" = ANY(v_chat_ids)
          AND st.visible = TRUE
          AND (sc."Kind" NOT IN ('Assistant', 'Direct') OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid))
          AND (
              sc."Kind" <> 'Direct'
              OR EXISTS (
                  SELECT 1
                  FROM "__mj"."PrincipalGroupMember" AS pgm
                  LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                      ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                     AND rhc."InheritanceScope" = 'Membership'
                     AND rhc."AncestorUUID" = pgm."PrincipalID"
                     AND rhc."DescendantUUID" = sc."SpaceID"
                  WHERE pgm."PrincipalType" = 'Space'
                    AND pgm."MemberType" = 'User'
                    AND pgm."MemberID" = sc."OwnerUserID"
                    AND pgm."IsActive" = TRUE
                    AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
              )
          );

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            sc."ID",
            lower(sc."ID"::text),
            'User',
            sc."ParticipantUserID",
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            0, FALSE, TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE sc."ID" = ANY(v_chat_ids)
          AND st.visible = TRUE
          AND sc."Kind" = 'Direct'
          AND sc."ParticipantUserID" IS NOT NULL
          AND sc."ParticipantUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid
          AND (sc."OwnerUserID" IS NULL OR sc."ParticipantUserID" <> sc."OwnerUserID")
          AND EXISTS (
              SELECT 1
              FROM "__mj"."PrincipalGroupMember" AS pgm
              LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                  ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                 AND rhc."InheritanceScope" = 'Membership'
                 AND rhc."AncestorUUID" = pgm."PrincipalID"
                 AND rhc."DescendantUUID" = sc."SpaceID"
              WHERE pgm."PrincipalType" = 'Space'
                AND pgm."MemberType" = 'User'
                AND pgm."MemberID" = sc."ParticipantUserID"
                AND pgm."IsActive" = TRUE
                AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
          );

        -- Linked MJ: Conversations grants
        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
            sc."ConversationID",
            lower(sc."ConversationID"::text),
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 'User' ELSE 'Space' END,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN sc."OwnerUserID" ELSE sc."SpaceID" END,
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            CASE WHEN sc."Kind" IN ('Assistant', 'Direct') THEN 0 WHEN sc."Kind" = 'Private' THEN 1 ELSE 2 END,
            (sc."Kind" NOT IN ('Assistant', 'Direct')),
            TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE sc."ID" = ANY(v_chat_ids)
          AND st.visible = TRUE
          AND sc."ConversationID" IS NOT NULL
          AND (sc."Kind" NOT IN ('Assistant', 'Direct') OR (sc."OwnerUserID" IS NOT NULL AND sc."OwnerUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid))
          AND (
              sc."Kind" <> 'Direct'
              OR EXISTS (
                  SELECT 1
                  FROM "__mj"."PrincipalGroupMember" AS pgm
                  LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                      ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                     AND rhc."InheritanceScope" = 'Membership'
                     AND rhc."AncestorUUID" = pgm."PrincipalID"
                     AND rhc."DescendantUUID" = sc."SpaceID"
                  WHERE pgm."PrincipalType" = 'Space'
                    AND pgm."MemberType" = 'User'
                    AND pgm."MemberID" = sc."OwnerUserID"
                    AND pgm."IsActive" = TRUE
                    AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
              )
          );

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible,
                COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL) AS read_only
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible", d."ReadOnly"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
            ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
             "CanRead", "CanUpdate", "CanDelete", "CanShare",
             "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
             "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6'::uuid,
            sc."ConversationID",
            lower(sc."ConversationID"::text),
            'User',
            sc."ParticipantUserID",
            TRUE, (NOT st.read_only AND sc."Status" = 'Active'), FALSE, FALSE,
            0, FALSE, TRUE,
            'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2'::uuid,
            lower(sc."ID"::text),
            NULL::timestamptz
        FROM "__mj_bizappscollaboration"."SpaceChat" AS sc
        INNER JOIN space_st AS st ON st.space_id = sc."SpaceID"
        WHERE sc."ID" = ANY(v_chat_ids)
          AND st.visible = TRUE
          AND sc."Kind" = 'Direct'
          AND sc."ConversationID" IS NOT NULL
          AND sc."ParticipantUserID" IS NOT NULL
          AND sc."ParticipantUserID" <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'::uuid
          AND (sc."OwnerUserID" IS NULL OR sc."ParticipantUserID" <> sc."OwnerUserID")
          AND EXISTS (
              SELECT 1
              FROM "__mj"."PrincipalGroupMember" AS pgm
              LEFT JOIN "__mj"."RecordHierarchyClosure" AS rhc
                  ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
                 AND rhc."InheritanceScope" = 'Membership'
                 AND rhc."AncestorUUID" = pgm."PrincipalID"
                 AND rhc."DescendantUUID" = sc."SpaceID"
              WHERE pgm."PrincipalType" = 'Space'
                AND pgm."MemberType" = 'User'
                AND pgm."MemberID" = sc."ParticipantUserID"
                AND pgm."IsActive" = TRUE
                AND (pgm."PrincipalID" = sc."SpaceID" OR rhc."DescendantUUID" IS NOT NULL)
          );
    END IF;

    -- Refresh SpaceNote Space-principal Projector grants (Owner grants remain unaffected by space visibility)
    SELECT COALESCE(array_agg(sn."ID"), ARRAY[]::uuid[]) INTO v_note_ids
    FROM "__mj_bizappscollaboration"."SpaceNote" AS sn
    WHERE sn."SpaceID" = ANY(p_space_ids);

    IF COALESCE(array_length(v_note_ids, 1), 0) > 0 THEN
        DELETE FROM "__mj"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'::uuid
          AND rag."SourceKind" = 'Projector'
          AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_note_ids) AS id);

        WITH space_st AS (
            SELECT
                s."ID" AS space_id,
                COALESCE(named."Visible", derived."Visible", TRUE) AS visible
            FROM "__mj_bizappscollaboration"."Space" AS s
            LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = s."StatusID"
            LEFT JOIN LATERAL (
                SELECT d."Visible"
                FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
                WHERE d."SpaceTypeID" = s."SpaceTypeID"
                  AND ((s."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (s."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
                ORDER BY d."Sequence" ASC
                LIMIT 1
            ) AS derived ON TRUE
            WHERE s."ID" = ANY(p_space_ids)
        )
        INSERT INTO "__mj"."RecordAccessGrant"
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
        FROM "__mj_bizappscollaboration"."SpaceNote" AS sn
        INNER JOIN space_st AS st ON st.space_id = sn."SpaceID"
        WHERE sn."ID" = ANY(v_note_ids)
          AND st.visible = TRUE
          AND sn."Visibility" = 'Space';
    END IF;
END;
$fn$;

REVOKE ALL ON FUNCTION "__mj_bizappscollaboration"."fn_collab_reproject_spaces"(UUID[]) FROM PUBLIC;

-- 6d. Fix PG transition-table planning bug in trgSpace_ProjectRecordAccessGrants_func
--     (PostgreSQL plans both sides of `IF TG_OP = 'UPDATE' AND EXISTS (... old_tbl ...)` on INSERT
--      where `old_tbl` does not exist; lines above already return early when none of StatusID /
--      ClosedAt / SpaceTypeID changed on UPDATE.)
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."trgSpace_ProjectRecordAccessGrants_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, __mj, __mj_bizappscollaboration, pg_temp
AS $fn$
DECLARE
    v_affected_spaces UUID[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "__mj"."RecordAccessGrant" AS rag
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

    DELETE FROM "__mj"."RecordAccessGrant" AS rag
    WHERE rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
      AND rag."SourceKind" = 'Projector'
      AND rag."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_spaces) AS id);

    INSERT INTO "__mj"."RecordAccessGrant"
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
    LEFT JOIN "__mj_bizappscollaboration"."SpaceTypeStatus" AS named ON named."ID" = i."StatusID"
    LEFT JOIN LATERAL (
        SELECT d."Visible", d."ReadOnly"
        FROM "__mj_bizappscollaboration"."SpaceTypeStatus" AS d
        WHERE d."SpaceTypeID" = i."SpaceTypeID"
          AND ((i."ClosedAt" IS NULL AND d."IsDefault" = TRUE) OR (i."ClosedAt" IS NOT NULL AND d."IsTerminal" = TRUE))
        ORDER BY d."Sequence" ASC
        LIMIT 1
    ) AS derived ON TRUE
    WHERE COALESCE(named."Visible", derived."Visible", TRUE) = TRUE;

    IF TG_OP = 'UPDATE' THEN
        PERFORM "__mj_bizappscollaboration"."fn_collab_reproject_spaces"(v_affected_spaces);
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION "__mj_bizappscollaboration"."trgSpace_ProjectRecordAccessGrants_func"() FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass')
       AND pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpaceChat_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpaceMember_ProjectPrincipalGroupMember_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpace_ParentID_HierarchyClosure_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."fn_collab_reproject_spaces"(UUID[]) OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpace_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
    END IF;
END $$;

-- 7. Metadata DML (transpiled from real SQL Server MJ 6.3.0-edge.4 CodeGen output)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '72ff4ac0-4830-416b-bd60-c4a4be9b2cc6' OR ("EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND "Name" = 'ParticipantUserID')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "RelatedEntityNameFieldMap", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
    VALUES ('72ff4ac0-4830-416b-bd60-c4a4be9b2cc6', '75E3ED25-C46B-45C1-96F7-91578D88DBE2' /* Entity: MJ_BizApps_Collaboration: Space Chats */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'), 'ParticipantUserID', 'Participant User ID', 'For a Direct space chat (1-to-1 direct message): the second user participating in the direct message alongside OwnerUserID. Null on General, Private, Topic, and Assistant chats.', 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, 'E1238F34-2837-EF11-86D4-6045BDEE16E6', 'ID', 'ParticipantUser', FALSE, FALSE, TRUE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'ca561dad-80d6-43b3-95d5-e840f3f07401' OR ("EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND "Name" = 'DirectPairUserLowID')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
    VALUES ('ca561dad-80d6-43b3-95d5-e840f3f07401', '75E3ED25-C46B-45C1-96F7-91578D88DBE2' /* Entity: MJ_BizApps_Collaboration: Space Chats */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'), 'DirectPairUserLowID', 'Direct Pair User Low ID', 'Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.', 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, TRUE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = '89d60055-e554-42a8-ab28-bc62971a2bf7' OR ("EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND "Name" = 'DirectPairUserHighID')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
    VALUES ('89d60055-e554-42a8-ab28-bc62971a2bf7', '75E3ED25-C46B-45C1-96F7-91578D88DBE2' /* Entity: MJ_BizApps_Collaboration: Space Chats */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'), 'DirectPairUserHighID', 'Direct Pair User High ID', 'Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.', 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, TRUE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityField" WHERE "ID" = 'a0c93b63-5c38-42dc-a248-83e3aacf62a5' OR ("EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND "Name" = 'ParticipantUser')) THEN
    INSERT INTO "__mj"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
    VALUES ('a0c93b63-5c38-42dc-a248-83e3aacf62a5', '75E3ED25-C46B-45C1-96F7-91578D88DBE2' /* Entity: MJ_BizApps_Collaboration: Space Chats */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "__mj"."EntityField" WHERE "EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'), 'ParticipantUser', 'Participant User', NULL, 'nvarchar', 200, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

/* Sync EntityFieldValue for SpaceChat.Kind ('Direct') */
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityFieldValue" WHERE "ID" = 'd508976d-e4ec-4d87-97f9-204a027a40d8' OR ("EntityFieldID" = 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C' AND "Value" = 'Direct')) THEN
    INSERT INTO "__mj"."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Source", "__mj_CreatedAt", "__mj_UpdatedAt")
    VALUES ('d508976d-e4ec-4d87-97f9-204a027a40d8', 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C', 2, 'Direct', 'Direct', 'Check', NOW(), NOW());
  END IF;
  UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 3 WHERE "ID" = '34425842-E27B-4BC1-B6A7-8920D4AE03BA';
  UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 4 WHERE "ID" = '49D4845C-3432-48D8-8B53-760A7B468D7E';
  UPDATE "__mj"."EntityFieldValue" SET "Sequence" = 5 WHERE "ID" = 'D40C8FF6-EC0B-488A-9CC7-2464A132601D';
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityRelationship" WHERE "ID" = 'e381756f-4781-4ea2-9d8b-5ca643257399' OR ("EntityID" = 'E1238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND "RelatedEntityJoinField" = 'ParticipantUserID')) THEN
    INSERT INTO "__mj"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt")
    VALUES ('e381756f-4781-4ea2-9d8b-5ca643257399', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'ParticipantUserID', 'One To Many', TRUE, TRUE, 191, NOW(), NOW());
  END IF;
END $$;

/* Sync EntityUniqueKey & EntityIndex for UQ_SpaceChat_Direct_ActivePair */
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "__mj"."EntityUniqueKey" WHERE "EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND "Name" = 'UQ_SpaceChat_Direct_ActivePair') THEN
    INSERT INTO "__mj"."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition")
    VALUES ('7e63ce1f-c2d8-4e0d-8f0c-d0d174604afd', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'UQ_SpaceChat_Direct_ActivePair', 'SpaceID,DirectPairUserLowID,DirectPairUserHighID', '([Kind]=N''Direct'' AND [Status]=N''Active'' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL)');
  END IF;
END $$;

INSERT INTO "__mj"."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description")
SELECT 'a7dfd603-3bcb-463a-b536-db5d6c52040a', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'UQ_SpaceChat_Direct_ActivePair', 'BTree', 'NONCLUSTERED', TRUE, FALSE, FALSE, '([Kind]=N''Direct'' AND [Status]=N''Active'' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL
WHERE NOT EXISTS (SELECT 1 FROM "__mj"."EntityIndex" existing WHERE existing."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing."Name" = 'UQ_SpaceChat_Direct_ActivePair');

INSERT INTO "__mj"."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection")
SELECT '58eb6950-4956-42f1-af46-3c397fc2c993', ei."ID", '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 1, 'Key', 'ASC'
FROM "__mj"."EntityIndex" ei
WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'UQ_SpaceChat_Direct_ActivePair' AND ei."Status" = 'Active'
  AND NOT EXISTS (SELECT 1 FROM "__mj"."EntityIndexField" ef WHERE ef."EntityIndexID" = ei."ID" AND ef."Sequence" = 1);

INSERT INTO "__mj"."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection")
SELECT '7c76c128-a684-483e-916f-0f90812939a6', ei."ID", 'ca561dad-80d6-43b3-95d5-e840f3f07401', NULL, 2, 'Key', 'ASC'
FROM "__mj"."EntityIndex" ei
WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'UQ_SpaceChat_Direct_ActivePair' AND ei."Status" = 'Active'
  AND NOT EXISTS (SELECT 1 FROM "__mj"."EntityIndexField" ef WHERE ef."EntityIndexID" = ei."ID" AND ef."Sequence" = 2);

INSERT INTO "__mj"."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection")
SELECT 'da576cca-fa37-4245-b437-6e0bfe38f4ec', ei."ID", '89d60055-e554-42a8-ab28-bc62971a2bf7', NULL, 3, 'Key', 'ASC'
FROM "__mj"."EntityIndex" ei
WHERE ei."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei."Name" = 'UQ_SpaceChat_Direct_ActivePair' AND ei."Status" = 'Active'
  AND NOT EXISTS (SELECT 1 FROM "__mj"."EntityIndexField" ef WHERE ef."EntityIndexID" = ei."ID" AND ef."Sequence" = 3);

-- ===================== CodeGen (native PG, baked) =====================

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
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetRecordID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_agent_source_receipt_target_record_id"
            ON "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" ("TargetRecordID");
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" TO "cdp_UI"';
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
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceAgentSourceReceipt" TO "cdp_UI"';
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
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_spacechatid uuid DEFAULT NULL,
    p_conversationid uuid DEFAULT NULL,
    p_conversationdetailid uuid DEFAULT NULL,
    p_agentrunid_clear boolean DEFAULT false,
    p_agentrunid uuid DEFAULT NULL,
    p_sourcekind varchar(30) DEFAULT NULL,
    p_spaceitemid_clear boolean DEFAULT false,
    p_spaceitemid uuid DEFAULT NULL,
    p_contentsourceid_clear boolean DEFAULT false,
    p_contentsourceid uuid DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_sourcetitle varchar(500) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_wassupplied boolean DEFAULT NULL,
    p_wascited boolean DEFAULT NULL,
    p_retrievalrank_clear boolean DEFAULT false,
    p_retrievalrank int DEFAULT NULL,
    p_relevancescore_clear boolean DEFAULT false,
    p_relevancescore decimal(12, 6) DEFAULT NULL,
    p_rankingmode varchar(20) DEFAULT NULL,
    p_citationordinal_clear boolean DEFAULT false,
    p_citationordinal int DEFAULT NULL,
    p_estimatedtokens int DEFAULT NULL,
    p_wastruncated boolean DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_originatingscopeid_clear boolean DEFAULT false,
    p_originatingscopeid uuid DEFAULT NULL,
    p_originatingscopename_clear boolean DEFAULT false,
    p_originatingscopename varchar(200) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" AS $$
DECLARE
    v_new_id uuid;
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
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_spacechatid uuid DEFAULT NULL,
    p_conversationid uuid DEFAULT NULL,
    p_conversationdetailid uuid DEFAULT NULL,
    p_agentrunid_clear boolean DEFAULT false,
    p_agentrunid uuid DEFAULT NULL,
    p_sourcekind varchar(30) DEFAULT NULL,
    p_spaceitemid_clear boolean DEFAULT false,
    p_spaceitemid uuid DEFAULT NULL,
    p_contentsourceid_clear boolean DEFAULT false,
    p_contentsourceid uuid DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_sourcetitle varchar(500) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_wassupplied boolean DEFAULT NULL,
    p_wascited boolean DEFAULT NULL,
    p_retrievalrank_clear boolean DEFAULT false,
    p_retrievalrank int DEFAULT NULL,
    p_relevancescore_clear boolean DEFAULT false,
    p_relevancescore decimal(12, 6) DEFAULT NULL,
    p_rankingmode varchar(20) DEFAULT NULL,
    p_citationordinal_clear boolean DEFAULT false,
    p_citationordinal int DEFAULT NULL,
    p_estimatedtokens int DEFAULT NULL,
    p_wastruncated boolean DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_originatingscopeid_clear boolean DEFAULT false,
    p_originatingscopeid uuid DEFAULT NULL,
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceAgentSourceReceipt"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_spacetypeid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_role text DEFAULT NULL,
    p_isprimary BOOLEAN DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAnchors" AS $$
DECLARE
    v_new_id uuid;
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
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceAnchor" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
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
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_spacetypeid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_role text DEFAULT NULL,
    p_isprimary BOOLEAN DEFAULT NULL,
    p_sequence integer DEFAULT NULL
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
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceAnchor" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "SpaceTypeID", "EntityID", "RecordID", "Role", "IsPrimary", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceAnchor"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceAnchor" TO "cdp_UI"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceAnchor" TO "cdp_UI"';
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
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ParticipantUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_participant_user_id"
            ON "__mj_bizappscollaboration"."SpaceChat" ("ParticipantUserID");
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
    MJUser_OwnerUserID."Name" AS "OwnerUser",
    MJUser_ParticipantUserID."Name" AS "ParticipantUser"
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
LEFT OUTER JOIN
    "__mj"."User" AS MJUser_ParticipantUserID
  ON
    "s"."ParticipantUserID" = MJUser_ParticipantUserID."ID"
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
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_conversationid uuid DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject text DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_archivedonspaceclose BOOLEAN DEFAULT NULL,
    p_owneruserid_clear boolean DEFAULT false,
    p_owneruserid UUID DEFAULT NULL,
    p_participantuserid_clear boolean DEFAULT false,
    p_participantuserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceChats" AS $$
DECLARE
    v_new_id uuid;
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
                "OwnerUserID",
                "ParticipantUserID"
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
                CASE WHEN p_owneruserid_clear = true THEN NULL ELSE COALESCE(p_owneruserid, NULL) END,
                CASE WHEN p_participantuserid_clear = true THEN NULL ELSE COALESCE(p_participantuserid, NULL) END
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
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_conversationid uuid DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject text DEFAULT NULL,
    p_kind text DEFAULT NULL,
    p_status text DEFAULT NULL,
    p_archivedonspaceclose BOOLEAN DEFAULT NULL,
    p_owneruserid_clear boolean DEFAULT false,
    p_owneruserid UUID DEFAULT NULL,
    p_participantuserid_clear boolean DEFAULT false,
    p_participantuserid UUID DEFAULT NULL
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
        "ParticipantUserID" = CASE WHEN p_participantuserid_clear = true THEN NULL ELSE COALESCE(p_participantuserid, "ParticipantUserID") END,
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
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ConversationID", "Name", "Subject", "Kind", "Status", "ArchivedOnSpaceClose", "OwnerUserID", "ParticipantUserID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ConversationID", "Name", "Subject", "Kind", "Status", "ArchivedOnSpaceClose", "OwnerUserID", "ParticipantUserID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceChat"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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
    p_isdefault BOOLEAN DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings text DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings text DEFAULT NULL,
    p_mode text DEFAULT NULL,
    p_sequence integer DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceGrants" AS $$
DECLARE
    v_new_id uuid;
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
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceGrant" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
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
    p_isdefault BOOLEAN DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings text DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings text DEFAULT NULL,
    p_mode text DEFAULT NULL,
    p_sequence integer DEFAULT NULL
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
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceGrant" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "SpaceID", "Kind", "TargetEntityID", "TargetRecordID", "Label", "Band", "IsDefault", "Bindings", "Settings", "Mode", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceGrant"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceGrant" TO "cdp_UI"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceGrant" TO "cdp_UI"';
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
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat TIMESTAMPTZ DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid uuid DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder text DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid uuid DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceItems" AS $$
DECLARE
    v_new_id uuid;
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
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceItem" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_UI"';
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
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_entityid uuid DEFAULT NULL,
    p_recordid text DEFAULT NULL,
    p_band text DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat TIMESTAMPTZ DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid uuid DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder text DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid uuid DEFAULT NULL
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
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceItem" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceItem" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "EntityID", "RecordID", "Band", "PromotedAt", "PromotedByUserID", "Folder", "ArtifactVersionID") ON TABLE "__mj_bizappscollaboration"."SpaceItem" TO "cdp_UI"';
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceItem"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMemberPins" AS $$
DECLARE
    v_new_id uuid;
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
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMemberPin" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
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
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMemberPin" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "Kind", "TargetEntityID", "TargetRecordID", "GrantID", "Sequence") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceMemberPin"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" FROM PUBLIC;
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMemberPin" TO "cdp_UI"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMemberPin" TO "cdp_UI"';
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
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetRecordID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_event_target_record_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeEvent" ("TargetRecordID");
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
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeEvents" TO "cdp_UI"';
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
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeEvent" TO "cdp_UI"';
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
    p_id uuid DEFAULT NULL,
    p_spaceid uuid DEFAULT NULL,
    p_actoruserid_clear boolean DEFAULT false,
    p_actoruserid uuid DEFAULT NULL,
    p_eventkind varchar(50) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_metadatajson_clear boolean DEFAULT false,
    p_metadatajson TEXT DEFAULT NULL,
    p_eventtimestamp timestamptz DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeEvents" AS $$
DECLARE
    v_new_id uuid;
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
    p_id uuid,
    p_spaceid uuid DEFAULT NULL,
    p_actoruserid_clear boolean DEFAULT false,
    p_actoruserid uuid DEFAULT NULL,
    p_eventkind varchar(50) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid uuid DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_metadatajson_clear boolean DEFAULT false,
    p_metadatajson TEXT DEFAULT NULL,
    p_eventtimestamp timestamptz DEFAULT NULL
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
    p_id uuid
) RETURNS TABLE("ID" uuid) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNoticeEvent"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::uuid AS "ID";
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

-- =============================================================================
-- PostgreSQL counterpart of migrations/V202612152220__v7.0.x__SpaceChat_Direct_Messages.sql
-- Adds ParticipantUserID to SpaceChat, widens CK_SpaceChat_Kind to include
-- 'Direct' for 1-to-1 direct messages between two space participants, updates
-- CK_SpaceChat_AssistantOwner, adds symmetric active Direct pair unique index
-- UQ_SpaceChat_Direct_ActivePair, updates trgSpaceChat_ProjectRecordAccessGrants
-- and trgSpaceMember_ProjectPrincipalGroupMember so Direct chats project User
-- Tier-0 RecordAccessGrant rows solely to active space members, and updates
-- SpaceChat metadata, view, and CRUD functions.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS "__mj_bizappscollaboration";
SET search_path TO "__mj_bizappscollaboration", public;
SET standard_conforming_strings = on;

-- 1. Add ParticipantUserID column and foreign key to User
ALTER TABLE "__mj_bizappscollaboration"."SpaceChat"
    ADD COLUMN "ParticipantUserID" UUID NULL,
    ADD CONSTRAINT "FK_SpaceChat_ParticipantUser"
        FOREIGN KEY ("ParticipantUserID") REFERENCES ${mjSchema}."User" ("ID");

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
SET search_path = pg_catalog, ${mjSchema}, __mj_bizappscollaboration, pg_temp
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

    DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
                  FROM ${mjSchema}."PrincipalGroupMember" AS pgm
                  LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
              FROM ${mjSchema}."PrincipalGroupMember" AS pgm
              LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
                  FROM ${mjSchema}."PrincipalGroupMember" AS pgm
                  LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
              FROM ${mjSchema}."PrincipalGroupMember" AS pgm
              LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
SET search_path = pg_catalog, ${mjSchema}, __mj_bizappscollaboration, pg_temp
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
            INNER JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
            INNER JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
            INNER JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
                ON rhc."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
               AND rhc."InheritanceScope" = 'Membership'
               AND rhc."AncestorUUID" = base."SpaceID"
        ) AS s;
    END IF;

    IF COALESCE(array_length(v_affected_ids, 1), 0) = 0 THEN
        RETURN NULL;
    END IF;

    DELETE FROM ${mjSchema}."PrincipalGroupMember" AS pgm
    WHERE pgm."SourceEntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'::uuid
      AND pgm."PrincipalType" = 'Space'
      AND pgm."SourceRecordKey" IN (SELECT lower(id::text) FROM unnest(v_affected_ids) AS id);

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        INSERT INTO ${mjSchema}."PrincipalGroupMember"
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
            DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
            INSERT INTO ${mjSchema}."RecordAccessGrant"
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
                  FROM ${mjSchema}."PrincipalGroupMember" AS pgm
                  LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
SET search_path = pg_catalog, ${mjSchema}, __mj_bizappscollaboration, pg_temp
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

    PERFORM ${mjSchema}."fn_mj_rls_apply_hierarchy_closure_delta"(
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
        INNER JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
            DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
            INSERT INTO ${mjSchema}."RecordAccessGrant"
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
                  FROM ${mjSchema}."PrincipalGroupMember" AS pgm
                  LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
SET search_path = pg_catalog, ${mjSchema}, __mj_bizappscollaboration, pg_temp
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
    DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
    INSERT INTO ${mjSchema}."RecordAccessGrant"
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
        DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
        CROSS JOIN LATERAL ${mjSchema}."fn_mj_rls_canonicalize_record_key"(si."RecordID") AS parsed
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
        INNER JOIN ${mjSchema}."ArtifactVersion" AS av ON av."ID" = si."ArtifactVersionID"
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
        DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
                  FROM ${mjSchema}."PrincipalGroupMember" AS pgm
                  LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
              FROM ${mjSchema}."PrincipalGroupMember" AS pgm
              LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
                  FROM ${mjSchema}."PrincipalGroupMember" AS pgm
                  LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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
              FROM ${mjSchema}."PrincipalGroupMember" AS pgm
              LEFT JOIN ${mjSchema}."RecordHierarchyClosure" AS rhc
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
        DELETE FROM ${mjSchema}."RecordAccessGrant" AS rag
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
        INSERT INTO ${mjSchema}."RecordAccessGrant"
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

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass')
       AND pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpaceChat_ProjectRecordAccessGrants_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpaceMember_ProjectPrincipalGroupMember_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."trgSpace_ParentID_HierarchyClosure_func"() OWNER TO mj_rls_bypass;
        ALTER FUNCTION "__mj_bizappscollaboration"."fn_collab_reproject_spaces"(UUID[]) OWNER TO mj_rls_bypass;
    END IF;
END $$;

-- 7. Metadata: EntityField, EntityFieldValue, EntityRelationship
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '8e1a86e8-2712-4f34-8000-29e668914cd9' OR ("EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "Name" = 'ParticipantUserID')) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
            "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "RelatedEntityNameFieldMap", "IsNameField", "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
            "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            '8e1a86e8-2712-4f34-8000-29e668914cd9',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2'),
            'ParticipantUserID', 'Participant User ID',
            'For a Direct space chat (1-to-1 direct message): the second user participating in the direct message alongside OwnerUserID. Null on General, Private, Topic, and Assistant chats.',
            'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE,
            'e1238f34-2837-ef11-86d4-6045bdee16e6', 'ID', 'ParticipantUser', FALSE, FALSE, TRUE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '57e347c0-a6cb-42d3-9e15-fa031d114fae' OR ("EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "Name" = 'ParticipantUser')) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
            "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
            "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            '57e347c0-a6cb-42d3-9e15-fa031d114fae',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2'),
            'ParticipantUser', 'Participant User', NULL,
            'nvarchar', 200, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '7ee838a6-44c2-4e1e-813e-c25918b1f468' OR ("EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "Name" = 'DirectPairUserLowID')) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
            "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
            "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            '7ee838a6-44c2-4e1e-813e-c25918b1f468',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2'),
            'DirectPairUserLowID', 'Direct Pair User Low ID',
            'Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
            'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, TRUE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'dd2fe7da-71a5-404b-a6dc-1cc83471f282' OR ("EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "Name" = 'DirectPairUserHighID')) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
            "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
            "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            'dd2fe7da-71a5-404b-a6dc-1cc83471f282',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2'),
            'DirectPairUserHighID', 'Direct Pair User High ID',
            'Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
            'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, TRUE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = '5159224e-9b2e-4198-9b6a-f8aee2ed08a3' OR ("EntityID" = 'e1238f34-2837-ef11-86d4-6045bdee16e6' AND "RelatedEntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "RelatedEntityJoinField" = 'ParticipantUserID')) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" (
            "ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type",
            "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            '5159224e-9b2e-4198-9b6a-f8aee2ed08a3',
            'e1238f34-2837-ef11-86d4-6045bdee16e6',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            'ParticipantUserID', 'One To Many', TRUE, TRUE, 191, NOW(), NOW()
        );
    END IF;
END $$;

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "Source", "__mj_CreatedAt", "__mj_UpdatedAt")
SELECT
    'ab81def8-f1a7-450e-b925-00abd1f72d62',
    'a4a7c50e-be15-4e6d-8415-6b7a2a981f8c',
    (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityFieldValue" WHERE "EntityFieldID" = 'a4a7c50e-be15-4e6d-8415-6b7a2a981f8c'),
    'Direct',
    'Direct',
    'Check',
    NOW(),
    NOW()
WHERE NOT EXISTS (
    SELECT 1
    FROM ${mjSchema}."EntityFieldValue"
    WHERE "ID" = 'ab81def8-f1a7-450e-b925-00abd1f72d62'
       OR ("EntityFieldID" = 'a4a7c50e-be15-4e6d-8415-6b7a2a981f8c' AND "Value" = 'Direct')
);

-- ===================== CodeGen (native PG, baked) =====================

CREATE INDEX "idx_auto_mj_fkey_space_chat_participant_user_id"
    ON "__mj_bizappscollaboration"."SpaceChat" ("ParticipantUserID");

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
    ${mjSchema}."Conversation" AS MJConversation_ConversationID
  ON
    "s"."ConversationID" = MJConversation_ConversationID."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS MJUser_OwnerUserID
  ON
    "s"."OwnerUserID" = MJUser_OwnerUserID."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS MJUser_ParticipantUserID
  ON
    "s"."ParticipantUserID" = MJUser_ParticipantUserID."ID"
$vsql$;
  rec RECORD;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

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

  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'\n'
       )
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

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

GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_Developer";
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_Integration";
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_UI";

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
        );

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceChats"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat" TO "cdp_Integration";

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
        "ParticipantUserID" = CASE WHEN p_participantuserid_clear = true THEN NULL ELSE COALESCE(p_participantuserid, "ParticipantUserID") END
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceChats"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Integration";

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

GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat" TO "cdp_Integration";

-- =============================================================================
-- Space visibility grants: a trigger of their own (PostgreSQL)
--
-- Counterpart of migrations/V202612081141__v6.3.x__Space_Visibility_Grant_Trigger.sql, written by
-- hand from the Space trigger in V202612080930. See that file for why: MemberJunction CodeGen
-- compiles a trigger named trgSpace_ProjectEntityAccessPolicy from the Space owner policy and
-- replaces the hand-written one, which also wrote the space's own visibility grant.
--
-- The visibility grant (SourceKind 'Projector', PrincipalType 'Space') and the re-projection of a
-- space's items, chats and notes on a status change move to trgSpace_ProjectSpaceVisibilityGrants,
-- a name CodeGen does not use. Each trigger deletes the space's 'Projector' rows before writing
-- them, so the row is written once whichever fires last.
-- =============================================================================

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectSpaceVisibilityGrants_func"()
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
          AND rag."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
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
      AND rag."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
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

    IF TG_OP = 'UPDATE' THEN
        PERFORM __mj_bizappscollaboration."fn_collab_reproject_spaces"(v_affected_spaces);
    END IF;

    RETURN NULL;
END;
$fn$;

REVOKE ALL ON FUNCTION __mj_bizappscollaboration."trgSpace_ProjectSpaceVisibilityGrants_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgSpace_ProjectSpaceVisibilityGrants_ins" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ProjectSpaceVisibilityGrants_upd" ON __mj_bizappscollaboration."Space";
DROP TRIGGER IF EXISTS "trgSpace_ProjectSpaceVisibilityGrants_del" ON __mj_bizappscollaboration."Space";

CREATE TRIGGER "trgSpace_ProjectSpaceVisibilityGrants_ins"
AFTER INSERT ON __mj_bizappscollaboration."Space"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectSpaceVisibilityGrants_func"();

CREATE TRIGGER "trgSpace_ProjectSpaceVisibilityGrants_upd"
AFTER UPDATE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectSpaceVisibilityGrants_func"();

CREATE TRIGGER "trgSpace_ProjectSpaceVisibilityGrants_del"
AFTER DELETE ON __mj_bizappscollaboration."Space"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION __mj_bizappscollaboration."trgSpace_ProjectSpaceVisibilityGrants_func"();

-- Backfill: the visibility grant for every visible space that has none.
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
    NOT COALESCE(named."ReadOnly", derived."ReadOnly", s."ClosedAt" IS NOT NULL),
    FALSE, FALSE, 2, TRUE, TRUE,
    'Projector',
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid,
    lower(s."ID"::text),
    NULL::timestamptz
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
WHERE COALESCE(named."Visible", derived."Visible", TRUE) = TRUE
  AND NOT EXISTS (
      SELECT 1
      FROM __mj."RecordAccessGrant" AS rag
      WHERE rag."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
        AND rag."RecordUUID" = s."ID"
        AND rag."SourceKind" = 'Projector'
        AND rag."SourceEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'::uuid
        AND rag."PrincipalType" = 'Space'
        AND rag."PrincipalID" = s."ID"
  );

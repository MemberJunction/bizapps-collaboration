-- @mj-pg-provenance: split-bake v1 source=V202610301200__v0.1.x__SpaceChat_Assistant_Kind_And_Owner.sql source-sha256=2fcb40ca29ab5b6a3f59cf2463d46d123ae9459804dec45c41460fc2f2ea7bee mode=baked
-- =============================================================================
-- PostgreSQL counterpart of migrations/V202610301200__v0.1.x__SpaceChat_Assistant_Kind_And_Owner.sql
-- Adds OwnerUserID to SpaceChat and widens CK_SpaceChat_Kind to include
-- 'Assistant' for 1-to-1 assistant conversations owned by a single participant.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;
SET search_path TO __mj_bizappscollaboration, public;
SET standard_conforming_strings = on;

-- 1. Add OwnerUserID column to SpaceChat
ALTER TABLE __mj_bizappscollaboration."SpaceChat"
    ADD COLUMN IF NOT EXISTS "OwnerUserID" UUID NULL;

-- 2. Add foreign key to User
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conname = 'FK_SpaceChat_OwnerUser'
           AND connamespace = '__mj_bizappscollaboration'::regnamespace
    ) THEN
        ALTER TABLE __mj_bizappscollaboration."SpaceChat"
            ADD CONSTRAINT "FK_SpaceChat_OwnerUser"
                FOREIGN KEY ("OwnerUserID") REFERENCES ${mjSchema}."User" ("ID");
    END IF;
END $$;

-- 3. Widen CK_SpaceChat_Kind to include 'Assistant'
ALTER TABLE __mj_bizappscollaboration."SpaceChat"
    DROP CONSTRAINT IF EXISTS "CK_SpaceChat_Kind";

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
    ADD CONSTRAINT "CK_SpaceChat_Kind" CHECK ("Kind" IN ('General', 'Private', 'Topic', 'Assistant'));

-- 4. Require OwnerUserID on Assistant chats and forbid it on room chats
ALTER TABLE __mj_bizappscollaboration."SpaceChat"
    DROP CONSTRAINT IF EXISTS "CK_SpaceChat_AssistantOwner";

ALTER TABLE __mj_bizappscollaboration."SpaceChat"
    ADD CONSTRAINT "CK_SpaceChat_AssistantOwner" CHECK (
        ("Kind" = 'Assistant' AND "OwnerUserID" IS NOT NULL)
        OR ("Kind" <> 'Assistant' AND "OwnerUserID" IS NULL)
    );

-- 5. Add column description for OwnerUserID
COMMENT ON COLUMN __mj_bizappscollaboration."SpaceChat"."OwnerUserID"
    IS 'For an Assistant space chat (1-to-1 with an agent): the user who owns the conversation. Null on General, Private, and Topic chats.';

-- 6. Metadata: EntityField, EntityFieldValue, EntityRelationship
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '8c38b0d4-537d-427f-84c9-e79917f11b72' OR ("EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "Name" = 'OwnerUserID')) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
            "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
            "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            '8c38b0d4-537d-427f-84c9-e79917f11b72',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2'),
            'OwnerUserID', 'Owner User ID',
            'For an Assistant space chat (1-to-1 with an agent): the user who owns the conversation. Null on General, Private, and Topic chats.',
            'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE,
            'e1238f34-2837-ef11-86d4-6045bdee16e6', 'ID', FALSE, FALSE, TRUE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '1b153412-3d2a-492d-9c65-a51c823459a9' OR ("EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "Name" = 'OwnerUser')) THEN
        INSERT INTO ${mjSchema}."EntityField" (
            "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale",
            "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed",
            "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique",
            "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            '1b153412-3d2a-492d-9c65-a51c823459a9',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2'),
            'OwnerUser', 'Owner User', NULL,
            'nvarchar', 200, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE,
            NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW()
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityRelationship" WHERE "ID" = 'fa2bb5b3-cd97-4785-b30b-334bd7c2614a' OR ("EntityID" = 'e1238f34-2837-ef11-86d4-6045bdee16e6' AND "RelatedEntityID" = '75e3ed25-c46b-45c1-96f7-91578d88dbe2' AND "RelatedEntityJoinField" = 'OwnerUserID')) THEN
        INSERT INTO ${mjSchema}."EntityRelationship" (
            "ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type",
            "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt"
        ) VALUES (
            'fa2bb5b3-cd97-4785-b30b-334bd7c2614a',
            'e1238f34-2837-ef11-86d4-6045bdee16e6',
            '75e3ed25-c46b-45c1-96f7-91578d88dbe2',
            'OwnerUserID', 'One To Many', TRUE, TRUE, 129, NOW(), NOW()
        );
    END IF;
END $$;

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
VALUES ('14a8a02a-d14b-4902-b841-e476bbf478b1', 'a4a7c50e-be15-4e6d-8415-6b7a2a981f8c', 1, 'Assistant', 'Assistant', NOW(), NOW())
ON CONFLICT ("ID") DO NOTHING;

UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence" = 2 WHERE "ID" = '34425842-e27b-4bc1-b6a7-8920d4ae03ba';
UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence" = 3 WHERE "ID" = '49d4845c-3432-48d8-8b53-760a7b468d7e';
UPDATE ${mjSchema}."EntityFieldValue" SET "Sequence" = 4 WHERE "ID" = 'd40c8ff6-ec0b-488a-9cc7-2464a132601d';

-- ===================== CodeGen (native PG, baked) =====================

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: Index for Foreign Keys
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_space_id"
    ON "__mj_bizappscollaboration"."SpaceChat" ("SpaceID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_conversation_id"
    ON "__mj_bizappscollaboration"."SpaceChat" ("ConversationID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_chat_owner_user_id"
    ON "__mj_bizappscollaboration"."SpaceChat" ("OwnerUserID");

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
    MJUser_OwnerUserID."Name" AS "OwnerUser"
FROM
    "__mj_bizappscollaboration"."SpaceChat" AS s
INNER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
INNER JOIN
    ${mjSchema}."Conversation" AS MJConversation_ConversationID
  ON
    "s"."ConversationID" = MJConversation_ConversationID."ID"
LEFT OUTER JOIN
    ${mjSchema}."User" AS MJUser_OwnerUserID
  ON
    "s"."OwnerUserID" = MJUser_OwnerUserID."ID"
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
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_Developer";
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_Integration";
GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceChats" TO "cdp_UI";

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
    p_owneruserid UUID DEFAULT NULL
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
                "OwnerUserID"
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
                CASE WHEN p_owneruserid_clear = true THEN NULL ELSE COALESCE(p_owneruserid, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceChats"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceChat" TO "cdp_Integration";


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
    p_owneruserid UUID DEFAULT NULL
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
        "OwnerUserID" = CASE WHEN p_owneruserid_clear = true THEN NULL ELSE COALESCE(p_owneruserid, "OwnerUserID") END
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
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Integration";


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceChat table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_chat"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW() AT TIME ZONE 'UTC';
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
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceChat" TO "cdp_Integration";

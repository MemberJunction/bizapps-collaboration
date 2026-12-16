-- ============================================================================
-- MemberJunction PostgreSQL Migration — V202612160415__v6.3.x__Space_OrganizationID.sql
-- Split-and-regenerate with INLINE NATIVE CodeGen baking: hand-written DDL transpiled
-- (AST dialect), metadata DML inline, and CodeGen objects (views/sprocs/triggers/grants)
-- baked natively from `mj codegen`. Applies standalone via `mj migrate` — no deploy codegen.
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

DO $mj_refresh$
DECLARE v_excluded TEXT;
BEGIN
  -- T-SQL passed an included-schemas list; the PG function takes only an excluded list, so
  -- exclude every schema not in the included list, plus the excluded list as given.
  SELECT concat_ws(',', NULLIF('sys,staging,dbo,${mjSchema}', ''), string_agg(nspname, ','))
    INTO v_excluded
    FROM pg_namespace
   WHERE lower(nspname) <> ALL (string_to_array(lower(replace('__mj_bizappscollaboration', ' ', '')), ','));
  PERFORM "${mjSchema}"."spUpdateExistingEntitiesFromSchema"(v_excluded);
END $mj_refresh$;
/* SQL text to insert 1 new entity field(s) */;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '0357ceba-f3c7-46b3-bc1d-921e8ea65da2' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'OrganizationID')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0357ceba-f3c7-46b3-bc1d-921e8ea65da2', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'OrganizationID', 'Organization ID', 'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, and the value does not change once the space is saved.', 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, 'C70448F9-9792-41D7-A82C-784B66429D54', 'ID', FALSE, FALSE, TRUE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

/* Planner setting for the next block only: on a database built from migrations alone PostgreSQL plans this
   sync's catalog joins as nested loops and the call takes minutes. MemberJunction's Open App metadata heal
   wraps the same call the same way. */
SET enable_nestloop = off;
DO $mj_refresh$
DECLARE v_excluded TEXT;
BEGIN
  -- T-SQL passed an included-schemas list; the PG function takes only an excluded list, so
  -- exclude every schema not in the included list, plus the excluded list as given.
  SELECT concat_ws(',', NULLIF('sys,staging,dbo,${mjSchema}', ''), string_agg(nspname, ','))
    INTO v_excluded
    FROM pg_namespace
   WHERE lower(nspname) <> ALL (string_to_array(lower(replace('__mj_bizappscollaboration', ' ', '')), ','));
  PERFORM "${mjSchema}"."spUpdateExistingEntityFieldsFromSchema"(v_excluded);
END $mj_refresh$;
RESET enable_nestloop;
/* SQL text to sync entity unique keys (23 added, 0 updated, 0 removed) */
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '0618d195-45d0-41f0-94ec-1a9c17585be4',
    '01596359-EC4B-449C-BA16-316DE4B92A4E',
    'UQ_SpaceType_Code',
    'Code',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'd39bd7c1-fca1-4122-ac64-ac098c263e3e',
    '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
    'UQ_SpaceTypeStatus_Default',
    'SpaceTypeID',
    '([IsDefault]=(1))'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '8639f414-26c5-4497-a5a1-79624a0ee219',
    '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
    'UQ_SpaceTypeStatus_Type_Code',
    'SpaceTypeID,Code',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'afe33b49-84c2-41e9-b008-dbf00a8b291d',
    '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
    'UQ_SpaceTypeStatus_Type_Sequence',
    'SpaceTypeID,Sequence',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'f16a3766-c2ef-451b-9522-13cd696becee',
    '1DDE95B7-60B7-4A08-A886-57550B425C58',
    'UQ_SpaceMemberPin_Grant',
    'SpaceID,UserID,GrantID',
    '([Kind]=N''Grant'')'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '687cb801-78ee-4759-ad59-98f62085cc8c',
    '1DDE95B7-60B7-4A08-A886-57550B425C58',
    'UQ_SpaceMemberPin_Record',
    'SpaceID,UserID,TargetEntityID,TargetRecordID',
    '([Kind]=N''Record'')'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'c38a2fe8-ee77-4d4b-8d68-04982a40cf0d',
    '41165FEC-A52B-469A-A880-3B108C39A65E',
    'UQ_SpaceItem_Space_Entity_Record',
    'SpaceID,EntityID,RecordID',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'afa9f891-0c1a-493b-b7f2-da6749603ced',
    '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
    'UQ_SpaceAnchor_Primary',
    'SpaceID',
    '([IsPrimary]=(1))'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '9b4a04e2-4b28-4e82-9f00-80cf9826dd1b',
    '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
    'UQ_SpaceAnchor_PrimaryPerType',
    'SpaceTypeID,EntityID,RecordID',
    '([IsPrimary]=(1))'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'd8d1524d-8c2d-448b-abfa-0b7ab97296d6',
    '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
    'UQ_SpaceAnchor_Space_Entity_Record_Role',
    'SpaceID,EntityID,RecordID,Role',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '60fab497-8a87-4779-b234-72738b5b9460',
    'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
    'UQ_SpaceGrant_App',
    'Kind,TargetEntityID,TargetRecordID',
    '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '0cc4364b-c5a8-4f49-9cdf-ca681e6aef0b',
    'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
    'UQ_SpaceGrant_DefaultAgent_App',
    'Kind',
    '([IsDefault]=(1) AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'b6d32757-9ddb-4d9a-976c-8d81017f6e9a',
    'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
    'UQ_SpaceGrant_DefaultAgent_Space',
    'SpaceID',
    '([IsDefault]=(1) AND [SpaceID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'e01d82fa-ae0d-4024-b596-cf701619dd3f',
    'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
    'UQ_SpaceGrant_DefaultAgent_Type',
    'SpaceTypeID',
    '([IsDefault]=(1) AND [SpaceTypeID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '5b4e81bf-817e-4b64-854c-7ef96d0aea2e',
    'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
    'UQ_SpaceGrant_Space',
    'SpaceID,Kind,TargetEntityID,TargetRecordID',
    '([SpaceID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'e7092dbf-c411-4e7f-b1cb-5f6b988678b8',
    'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
    'UQ_SpaceGrant_Type',
    'SpaceTypeID,Kind,TargetEntityID,TargetRecordID',
    '([SpaceTypeID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'ae21c740-bbef-4575-b49c-6737593ea080',
    'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
    'UQ_SpaceAgentSourceReceipt_Detail_ContentSource',
    'ConversationDetailID,ContentSourceID',
    '([ContentSourceID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '77354075-65cd-4398-801e-fe3a6954b05d',
    'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
    'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem',
    'ConversationDetailID,SpaceItemID',
    '([SpaceItemID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'cbe446a6-81dd-44ca-b590-d597e1dfe193',
    'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
    'UQ_SpaceMember_Space_User',
    'SpaceID,UserID',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'ecb1a38f-9344-4fd9-9787-578cffdbaec6',
    'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52',
    'UQ_SpaceNoticeWatermark_Space_User',
    'SpaceID,UserID',
    NULL
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    '45ba72fc-872c-4bf3-8234-ad34f6782622',
    'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
    'UQ_SpaceDigestCheckpoint_User_Global_Cadence',
    'UserID,Cadence',
    '([SpaceID] IS NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'c2b7bae5-a8bb-45f5-9871-d9bb8c0f5ff3',
    'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
    'UQ_SpaceDigestCheckpoint_User_Space_Cadence',
    'UserID,SpaceID,Cadence',
    '([SpaceID] IS NOT NULL)'
  );
INSERT INTO "${mjSchema}"."EntityUniqueKey" (
  "ID",
  "EntityID",
  "Name",
  "FieldNames",
  "FilterDefinition"
)
VALUES
  (
    'c26ba573-c1c5-43f1-ba6f-cc8e9376963f',
    'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E',
    'UQ_SpaceRoleType_Code',
    'Code',
    NULL
  );
/* SQL text to sync entity indexes (100 added, 0 updated, 0 removed) */
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '3886f696-e856-45b5-884c-6a8c6fcf1d44',
  '01596359-EC4B-449C-BA16-316DE4B92A4E',
  'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5264bdc6-4c3e-49c8-93f5-f4a141ae7082',
  "ei"."ID",
  '0C007C4F-3020-465B-A756-05565FBBADC0',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '08426e4f-7dd3-4264-93c9-2b259c94fb29',
  '01596359-EC4B-449C-BA16-316DE4B92A4E',
  'PK_SpaceType',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'
      AND "existing"."Name" = 'PK_SpaceType'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'e1eccdb8-0ad6-4fd4-a4dd-2d591472b0b7',
  "ei"."ID",
  '3A2EEDB6-3FB0-49A2-AD53-7ABBF5F1BB27',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'
  AND "ei"."Name" = 'PK_SpaceType'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'c4d6078b-b692-4291-92bd-1ac8fca24130',
  '01596359-EC4B-449C-BA16-316DE4B92A4E',
  'UQ_SpaceType_Code',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'
      AND "existing"."Name" = 'UQ_SpaceType_Code'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3eb4a74a-7f19-493e-b5fe-876ebd17753c',
  "ei"."ID",
  '255C898B-8CA4-4C6F-950F-46397676F60C',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '01596359-EC4B-449C-BA16-316DE4B92A4E'
  AND "ei"."Name" = 'UQ_SpaceType_Code'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '37198989-df7b-4423-affb-6a47e721fe15',
  '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
  'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '95e148b9-08aa-4c31-8f9a-b3e30db4625f',
  "ei"."ID",
  'CF239F2A-ECD3-4025-A1D3-BA2299AF289E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '680cbe1a-70e2-4bac-9268-da308065f2f7',
  '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
  'PK_SpaceTypeStatus',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
      AND "existing"."Name" = 'PK_SpaceTypeStatus'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '26f7778b-7d9f-436b-a467-6997b7a8aa7e',
  "ei"."ID",
  '2748D3DC-84FD-453B-ABAC-0F9EBDD32CEF',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'PK_SpaceTypeStatus'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '1e8b429e-f473-4c01-b402-60f5b8a77c1c',
  '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
  'UQ_SpaceTypeStatus_Default',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([IsDefault]=(1))',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
      AND "existing"."Name" = 'UQ_SpaceTypeStatus_Default'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '46ab609c-8ae0-4300-aa00-3bf19a4b39c2',
  "ei"."ID",
  'CF239F2A-ECD3-4025-A1D3-BA2299AF289E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'UQ_SpaceTypeStatus_Default'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'bd2fc09a-0e7d-4566-982f-1dbd485f269e',
  '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
  'UQ_SpaceTypeStatus_Type_Code',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
      AND "existing"."Name" = 'UQ_SpaceTypeStatus_Type_Code'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'a7311bc7-652b-4ff3-a3ce-e759cc52b21d',
  "ei"."ID",
  'CF239F2A-ECD3-4025-A1D3-BA2299AF289E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'UQ_SpaceTypeStatus_Type_Code'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '739bc004-cb44-4576-be98-359ce313613c',
  "ei"."ID",
  'FE2FE2A2-B6B4-464D-A325-D9B1AA38AD2E',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'UQ_SpaceTypeStatus_Type_Code'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'cbdd1399-cc47-4436-8651-a3aaec336784',
  '106DF2B5-DF08-48EE-A0E1-26C329DC0343',
  'UQ_SpaceTypeStatus_Type_Sequence',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
      AND "existing"."Name" = 'UQ_SpaceTypeStatus_Type_Sequence'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'b1ae82d7-5af3-4ebe-b062-d52fe967ea26',
  "ei"."ID",
  'CF239F2A-ECD3-4025-A1D3-BA2299AF289E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'UQ_SpaceTypeStatus_Type_Sequence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'd3e65be9-b204-49de-bd86-19c235c3c071',
  "ei"."ID",
  '5E75EFBA-C997-40EC-A0A5-2836F845780B',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '106DF2B5-DF08-48EE-A0E1-26C329DC0343'
  AND "ei"."Name" = 'UQ_SpaceTypeStatus_Type_Sequence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '55b9c5cd-8497-4f9f-ae22-ca312834696e',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '745dd10d-a9c8-4a50-8dd4-f2f0fe946b13',
  "ei"."ID",
  '174948A1-7C29-4022-A28E-2408F55341BC',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '63524f48-5170-4e21-816a-e7cd3b907669',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3bc2ac7a-480c-4f7b-a5f3-6b28ab4c56e9',
  "ei"."ID",
  '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '1603d069-1a45-499e-ae8c-d28d55126f1e',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c7c1962b-a170-40c3-a939-08c1640d6f2f',
  "ei"."ID",
  '6851483E-7F66-4721-96FA-C929F5A4B360',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '3e61e7bc-8dec-46be-88d9-b30ffc91f3d3',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'b0748152-5258-420d-9cee-09294fc2f60c',
  "ei"."ID",
  '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '86ca30e0-095d-4932-8a78-ce295fe9eccb',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'PK_SpaceMemberPin',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'PK_SpaceMemberPin'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '890c902b-991e-4bf5-a4f2-0ab3d40d1465',
  "ei"."ID",
  'E556A94C-DC78-47DA-9313-5F299A4B2840',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'PK_SpaceMemberPin'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'c7de97f5-ecf5-4659-90d8-941770ba1117',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'UQ_SpaceMemberPin_Grant',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([Kind]=N''Grant'')',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'UQ_SpaceMemberPin_Grant'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '1113af0c-1886-4320-bbcc-a139c9130710',
  "ei"."ID",
  '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Grant'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'd82ef471-2a1d-4946-9f98-af332705710b',
  "ei"."ID",
  '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Grant'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '43422f15-a79f-481c-8043-4d7fac750a5c',
  "ei"."ID",
  '174948A1-7C29-4022-A28E-2408F55341BC',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Grant'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '797630b2-bada-4f92-a595-9b56c7ce09e5',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'UQ_SpaceMemberPin_Record',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([Kind]=N''Record'')',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'UQ_SpaceMemberPin_Record'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '181a8055-f33e-4acc-9081-5c8db36cf44f',
  "ei"."ID",
  '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'e0eeb622-0206-4804-83ac-862ff5c1b323',
  "ei"."ID",
  '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '99219655-4435-4a7a-9fc1-0695da189b85',
  "ei"."ID",
  '6851483E-7F66-4721-96FA-C929F5A4B360',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '8ff04d4d-517a-4296-9166-91b7304128d7',
  "ei"."ID",
  'A4B6E207-6E4D-4650-8C58-BB70B2804594',
  NULL,
  4,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'UQ_SpaceMemberPin_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '8a0df23f-c48a-473b-b2d6-5a560ddeb121',
  '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF',
  'IDX_AUTO_MJ_FKEY_ItemUse_ItemID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c46d2b34-832e-4b9a-b9f2-1d592500f930',
  "ei"."ID",
  'B536E74F-D6BA-481F-B8DE-D2AB2619669B',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'f511e9d0-43d1-4241-a14a-970476c7a562',
  '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF',
  'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '841e4cfa-d5aa-463a-9da9-9b9b4812d60b',
  "ei"."ID",
  '83607058-BC03-4A4F-8283-064F88A6824E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'c95270fa-51b6-4e00-a717-93c316dde92f',
  '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF',
  'IDX_AUTO_MJ_FKEY_ItemUse_UserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '35dcb5c1-4bdf-410d-be89-e705880e9d11',
  "ei"."ID",
  'E6794A01-1526-40A6-A1AE-BE4940B6A495',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'c0ff44b7-c74b-4837-9d1f-175eedab539c',
  '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF',
  'PK_ItemUse',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
      AND "existing"."Name" = 'PK_ItemUse'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3a04513f-e8bc-439a-a25f-2c8bdf089a6b',
  "ei"."ID",
  '933F62A7-C2E6-430A-B91B-348E77A991D9',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF'
  AND "ei"."Name" = 'PK_ItemUse'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '5d5ac2d5-1a1d-466d-b515-bb3a43b59269',
  '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
  'IDX_AUTO_MJ_FKEY_Space_OwnerID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_Space_OwnerID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '7e558503-0e5c-4832-b0ee-28eb90d7b86c',
  "ei"."ID",
  '99904068-14A3-4618-B955-20CA18EE5047',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_Space_OwnerID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '8758f180-ec46-41ac-ac07-513e3dc15d0b',
  '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
  'IDX_AUTO_MJ_FKEY_Space_ParentID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_Space_ParentID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '71c18384-249a-4296-8f7a-d6f088c813e4',
  "ei"."ID",
  '5948F19F-70AA-49F4-BB6B-1FB059507477',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_Space_ParentID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '7bce01d8-43ed-47e1-a893-6cf0a0770597',
  '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
  'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'fccad6ec-fddb-40d9-bd38-14f6566758eb',
  "ei"."ID",
  '63D37354-8FC7-4262-B12E-3A7929A14519',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '778a1abb-18ef-48c1-a479-0d411314cbb9',
  '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
  'IDX_AUTO_MJ_FKEY_Space_StatusID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_Space_StatusID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'ea8be20b-9161-41b9-9862-c748542094f2',
  "ei"."ID",
  '0AF47B63-DA30-4680-8091-E06BE3F2C0B5',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_Space_StatusID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '6c6f3a79-aa9b-4ab4-b70c-5d5baf3b7d29',
  '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
  'PK_Space',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND "existing"."Name" = 'PK_Space'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'e0bf6921-8f2a-4d98-929c-4bbe0bf3f50e',
  "ei"."ID",
  '2B846791-1E9F-4D9A-A270-071F9DA35B86',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND "ei"."Name" = 'PK_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '022dfb0f-802a-4335-91e5-02e762e318c4',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'e057ad27-252c-4374-918e-6f3971e9c266',
  "ei"."ID",
  '0A0C811B-7A58-4B90-B5F9-A67D4D06C706',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '56d2c6b2-2feb-4e1c-a286-608f82ee3c09',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '601493f4-1327-4c77-b1f6-503f18aa808a',
  "ei"."ID",
  '40B833D2-7D75-40E6-8405-6020A3238046',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b6d7350b-3d32-4ba8-bbce-b57f84a03420',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '315224e9-7025-4ca8-97ad-3c90583783e7',
  "ei"."ID",
  '311EF033-BF80-43B2-8BBB-7313D717F872',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '00790699-e12e-4561-9878-aaed7e089bcd',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5ab0d277-898f-48af-80f1-141b589a942c',
  "ei"."ID",
  'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
/* IDX_SpaceItem_EntityID_RecordUUID: recorded only where SpaceItem.RecordUUID is a registered entity field.
   A PostgreSQL host built from the migration chain alone does not have that row (the post-migrate metadata
   heal prunes it while vwSpaceItems lacks the column), so the three rows below are skipped there. */
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '9113c14f-02d2-4846-86ed-b37d717a0338',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IDX_SpaceItem_EntityID_RecordUUID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IDX_SpaceItem_EntityID_RecordUUID'
  )
  AND EXISTS(SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '27884D1B-F49D-4B8D-A714-1507FB2EA16A');
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '1df501fa-4af1-4826-b3a5-e500a6c0c73d',
  "ei"."ID",
  '40B833D2-7D75-40E6-8405-6020A3238046',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_SpaceItem_EntityID_RecordUUID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'f25a5f86-9b08-4ea9-9c8b-1562bd1a4cc9',
  "ei"."ID",
  '27884D1B-F49D-4B8D-A714-1507FB2EA16A',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_SpaceItem_EntityID_RecordUUID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  )
  AND EXISTS(SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '27884D1B-F49D-4B8D-A714-1507FB2EA16A');
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'b71fc892-cc9f-4aca-b3e9-f3c466b65372',
  "ei"."ID",
  'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E',
  NULL,
  3,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_SpaceItem_EntityID_RecordUUID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '9449f376-8722-4cdc-8345-00a94f68b4c8',
  "ei"."ID",
  'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5',
  NULL,
  4,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_SpaceItem_EntityID_RecordUUID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '703d52da-30ad-4942-8d62-8a67354a487e',
  "ei"."ID",
  '0A0C811B-7A58-4B90-B5F9-A67D4D06C706',
  NULL,
  5,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_SpaceItem_EntityID_RecordUUID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 5
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'aa1db54b-913d-40a7-b3d2-53f66ac1b41a',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IX_SpaceItem_Entity_Record',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IX_SpaceItem_Entity_Record'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '22c8b8f5-d318-4a13-8d70-ea293e48c283',
  "ei"."ID",
  '40B833D2-7D75-40E6-8405-6020A3238046',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IX_SpaceItem_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5ff1be37-8318-4846-a4f1-edf4bedaa368',
  "ei"."ID",
  '59A6AF00-0046-441A-80CF-4B743BA8A8D1',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IX_SpaceItem_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '7fc8eee4-3dda-4fd6-b653-6c001bd04ef0',
  "ei"."ID",
  'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E',
  NULL,
  3,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IX_SpaceItem_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '83e2cfb9-c2ed-4055-b447-7266737d2396',
  "ei"."ID",
  'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5',
  NULL,
  4,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IX_SpaceItem_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '38ee338c-ced5-45d7-915d-d15c0bdea66a',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'PK_SpaceItem',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'PK_SpaceItem'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c8117ae5-fe3a-43a0-af84-bc203ec38955',
  "ei"."ID",
  'DA6FF4EB-D3D4-4F9D-9853-0473A63AA885',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'PK_SpaceItem'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'a5f46fd3-a696-4bb8-bc57-4a7cca99f1a4',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'UQ_SpaceItem_Space_Entity_Record',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'UQ_SpaceItem_Space_Entity_Record'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '4696b769-fe2e-4a3d-8100-ab771b07b517',
  "ei"."ID",
  'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'UQ_SpaceItem_Space_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '850d5c31-bf5e-415c-b723-23cd07cb4ff2',
  "ei"."ID",
  '40B833D2-7D75-40E6-8405-6020A3238046',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'UQ_SpaceItem_Space_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c355ae6d-9204-4cd9-ac6d-66f6d69e0031',
  "ei"."ID",
  '59A6AF00-0046-441A-80CF-4B743BA8A8D1',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'UQ_SpaceItem_Space_Entity_Record'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '785448d5-7ef9-4ab7-ae00-af0312268af0',
  '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
  'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '9b3ef7ff-2976-4152-86f5-3ec7340ff848',
  "ei"."ID",
  '06F163A0-715A-4648-BD10-E716BDB75B95',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '1d5a41c2-2b3f-4aed-92bc-32819d89564d',
  '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
  'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '931c0967-4996-4de2-b274-331159d80c8b',
  "ei"."ID",
  '8C38B0D4-537D-427F-84C9-E79917F11B72',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '4bc78148-b322-4096-b263-30617e10db7a',
  '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
  'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'dbf89f11-8d1f-4bfc-9387-eeda09b73223',
  "ei"."ID",
  '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'ccba2215-d798-48da-b5e7-75119a2aefd2',
  '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
  'PK_SpaceChat',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
      AND "existing"."Name" = 'PK_SpaceChat'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '77e5f8e6-6f28-4181-a03d-85301f91c6c1',
  "ei"."ID",
  '5C95E84F-EABD-4A47-B67D-3FD86979EC07',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'PK_SpaceChat'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'dfbb7400-f348-4604-93e1-00ecd884674d',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'd7e2ff8f-5208-49b2-9a24-4dd669fbea26',
  "ei"."ID",
  'BFF04097-AE6C-4C41-8D7E-D48642B145D5',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '419e9bf1-8a5d-42e8-b860-c0c5816a769a',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '74cd6c0f-974a-4b58-b5e4-23f5ff2f1879',
  "ei"."ID",
  '817B73B0-FFAC-455D-8893-7E10F469014B',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0db47b8a-52de-4e3b-9d62-5473b7f0a061',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5d045678-72bc-4c81-8a4c-86adc0c3dbbc',
  "ei"."ID",
  '0DDF6F20-20ED-4C75-B444-73206EB07BAE',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '5e7a6006-1bdb-4de6-b12c-dba94e71357a',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'PK_SpaceAnchor',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'PK_SpaceAnchor'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '661506b9-c7ad-4146-bd07-5add794199e8',
  "ei"."ID",
  '6FC4047C-6D66-4FAC-8D60-D5791524572A',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'PK_SpaceAnchor'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'c5c5a2d8-c3f2-4a8c-a9b3-70bbb31643c3',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'UQ_SpaceAnchor_Primary',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([IsPrimary]=(1))',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'UQ_SpaceAnchor_Primary'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '8caa3bc1-1996-4a38-a3c6-17f17a8cdf08',
  "ei"."ID",
  '817B73B0-FFAC-455D-8893-7E10F469014B',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_Primary'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'a9515f3d-6953-4c66-8af4-ae680df3f43e',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'UQ_SpaceAnchor_PrimaryPerType',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([IsPrimary]=(1))',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'UQ_SpaceAnchor_PrimaryPerType'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '71ba21d8-118b-403b-ba59-406758a5cd57',
  "ei"."ID",
  '0DDF6F20-20ED-4C75-B444-73206EB07BAE',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_PrimaryPerType'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '0eaa0a2d-2439-41e4-8b3f-df65360cf080',
  "ei"."ID",
  'BFF04097-AE6C-4C41-8D7E-D48642B145D5',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_PrimaryPerType'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '204c316c-46e3-4808-bbbf-0ec449410fd4',
  "ei"."ID",
  '5C49D87B-ED1D-4FAB-8850-142E50D844F7',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_PrimaryPerType'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0e7288d8-1919-459c-85b6-4e9d1be4208b',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'UQ_SpaceAnchor_Space_Entity_Record_Role',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'f8543c1f-425b-45a5-bff5-9291fc8c3cee',
  "ei"."ID",
  '817B73B0-FFAC-455D-8893-7E10F469014B',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'a3d6b59f-1650-4e82-b24e-a3ab1be84525',
  "ei"."ID",
  'BFF04097-AE6C-4C41-8D7E-D48642B145D5',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '255d2767-e10d-40c8-9414-732d4e349eed',
  "ei"."ID",
  '5C49D87B-ED1D-4FAB-8850-142E50D844F7',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '42ebe24e-b347-439f-996e-d412d05a9821',
  "ei"."ID",
  'E7B101BF-C210-493D-9816-4ED9AD7156D0',
  NULL,
  4,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'UQ_SpaceAnchor_Space_Entity_Record_Role'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '6fc76ed5-c8ee-4612-a511-281cd214d90d',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'e3e75531-f539-4581-8b03-27aa71de304c',
  "ei"."ID",
  '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '4cb14249-cf0f-44b5-91e9-8802f68f5f83',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '42efce46-6a0d-4ce8-9ef4-d4292d3352dd',
  "ei"."ID",
  'F67EA75A-DDBB-4329-A306-00F95A0D3827',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b4ce186f-a295-46ec-ad90-ebf6d005debb',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '47873d4f-5d8a-447a-b693-0a8f3a1cd117',
  "ei"."ID",
  'DB82E528-4E7A-45DB-933B-CC7D5523053E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '78c1dbbb-78fd-46d7-8934-9ecb09c38c4c',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'PK_SpaceGrant',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'PK_SpaceGrant'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '219c9ee3-43be-49f2-80e3-f932a3cf6239',
  "ei"."ID",
  'E32AEE83-1C7F-4021-9263-4870CC31AFEF',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'PK_SpaceGrant'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '68b3cf3d-344e-461d-8718-2df4f5bb94ce',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'UQ_SpaceGrant_App',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'UQ_SpaceGrant_App'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'da969b68-478c-4874-8b20-bca736035ee8',
  "ei"."ID",
  'B6D77525-17FC-45C7-8F09-832D53239799',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_App'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '888de751-9bec-4177-b4d4-fb9c5136751f',
  "ei"."ID",
  'DB82E528-4E7A-45DB-933B-CC7D5523053E',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_App'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '6112a526-2d7e-4413-b543-e51efc0f508b',
  "ei"."ID",
  '060A8C3E-0E88-4DF9-929D-EF02EBA052E0',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_App'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '87e894bc-5159-48a5-a2ac-704194d2db30',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'UQ_SpaceGrant_DefaultAgent_App',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([IsDefault]=(1) AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'UQ_SpaceGrant_DefaultAgent_App'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '421538b7-8bd8-4e4d-8d58-6f540b7bb1cd',
  "ei"."ID",
  'B6D77525-17FC-45C7-8F09-832D53239799',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_DefaultAgent_App'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '7ffe55b2-fff7-4b5d-a099-a47dbd73b996',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'UQ_SpaceGrant_DefaultAgent_Space',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([IsDefault]=(1) AND [SpaceID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'UQ_SpaceGrant_DefaultAgent_Space'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '6e4d3f16-0855-446b-8055-46d4f2c940b6',
  "ei"."ID",
  '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_DefaultAgent_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '1f8db010-7216-4d9e-97e7-6a55833a87f8',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'UQ_SpaceGrant_DefaultAgent_Type',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([IsDefault]=(1) AND [SpaceTypeID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'UQ_SpaceGrant_DefaultAgent_Type'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'ff55e906-169d-4d3a-9921-73586a98af95',
  "ei"."ID",
  'F67EA75A-DDBB-4329-A306-00F95A0D3827',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_DefaultAgent_Type'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '41026ad9-a178-46ad-a334-da098789de22',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'UQ_SpaceGrant_Space',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([SpaceID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'UQ_SpaceGrant_Space'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'dda6d8f8-1efc-43c8-a969-a6b259642a0c',
  "ei"."ID",
  '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '47e5e0a8-0a95-47a8-aee9-f328e6ea3d58',
  "ei"."ID",
  'B6D77525-17FC-45C7-8F09-832D53239799',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'bf1846e3-8a95-4484-b531-9c1fcd84cf15',
  "ei"."ID",
  'DB82E528-4E7A-45DB-933B-CC7D5523053E',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c2de592d-1a78-4844-b06a-23dfd9211f37',
  "ei"."ID",
  '060A8C3E-0E88-4DF9-929D-EF02EBA052E0',
  NULL,
  4,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '67230a74-ec90-4bb3-9c0c-01a1a005a541',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'UQ_SpaceGrant_Type',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([SpaceTypeID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'UQ_SpaceGrant_Type'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '380e5a8b-adda-4883-bd38-13ea72af7e63',
  "ei"."ID",
  'F67EA75A-DDBB-4329-A306-00F95A0D3827',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Type'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '14b3322b-65d5-4921-ba79-af24dbe1bbea',
  "ei"."ID",
  'B6D77525-17FC-45C7-8F09-832D53239799',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Type'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'a66d5f59-ca21-4a84-bdc3-a31c1d85f160',
  "ei"."ID",
  'DB82E528-4E7A-45DB-933B-CC7D5523053E',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Type'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '9b1883fb-966a-452a-bb95-e74ccf19c4bc',
  "ei"."ID",
  '060A8C3E-0E88-4DF9-929D-EF02EBA052E0',
  NULL,
  4,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'UQ_SpaceGrant_Type'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'f6fe4edb-46c0-4461-92aa-e18651ffe0f8',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '65d31e3a-b769-4b5f-987e-0bf7639d56d2',
  "ei"."ID",
  'B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '4c2b5ec5-78fa-4442-98e8-52b0350e390d',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '7cffa1f8-f685-4212-9379-cb3ef9fadcff',
  "ei"."ID",
  'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '1271d1ba-7432-43c3-958e-9c1d84f95441',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '1a19f608-4b7f-47b2-9969-b62fb53b3f1a',
  "ei"."ID",
  'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '9f3b9364-5b41-4116-922d-d507a2bec809',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '40b01882-3020-44c0-a4b4-494c18a8949f',
  "ei"."ID",
  'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b85f41ab-3e2e-4632-acac-fd80e818aa15',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '7f3caee0-5f9e-478f-b147-2272d2541672',
  "ei"."ID",
  'B1000003-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '2dbc164a-b573-40ef-b97a-5531813f13e1',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3bf00fb1-13fd-46f3-bf9f-bbe81e23dec2',
  "ei"."ID",
  'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'f64aefa7-a09e-4e4a-b3db-3580a5fcbce2',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '8c008f0d-6428-490e-a9d8-4ae040155389',
  "ei"."ID",
  'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '339e93ca-0440-49c7-93a5-123df8872801',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'acb4a7c2-b263-416c-bed9-acd5f806fbb7',
  "ei"."ID",
  'B1000010-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '4d0a6ed4-9b24-4620-be08-71c2205b09c8',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IX_SpaceAgentSourceReceipt_ConversationDetail',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '02827dca-5d7e-43b8-9b5f-0e6fbe1a9990',
  "ei"."ID",
  'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '974d437a-1c4d-45c9-a099-ffcb5d988179',
  "ei"."ID",
  'B1000015-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c01e5448-d1e2-4c75-9aeb-f75890ac6aed',
  "ei"."ID",
  'B1000022-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_ConversationDetail'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '7a00a4f6-f299-4e84-a97b-b2e7c8110294',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IX_SpaceAgentSourceReceipt_OriginatingScope',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '1ded7c02-e492-4840-b016-73a4efe14cd7',
  "ei"."ID",
  'B1000030-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '68933c6e-8a11-40aa-88a1-b627ee0d83bf',
  "ei"."ID",
  'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_OriginatingScope'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '364a96b2-0ee8-4a64-9802-9244ed2da86c',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IX_SpaceAgentSourceReceipt_Space_Band',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '73af1ec3-ef4f-4694-a616-c4140a850392',
  "ei"."ID",
  'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '57b76da0-f1d8-481e-b1ca-8ebca3bb62ca',
  "ei"."ID",
  'B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'dfb8dc20-5454-4ac1-8081-e5d71dcfa2e6',
  "ei"."ID",
  'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IX_SpaceAgentSourceReceipt_Space_Band'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '20e66fdd-41c7-4c61-8b95-209c4daa97c8',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'PK_SpaceAgentSourceReceipt',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'PK_SpaceAgentSourceReceipt'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '9bfde48a-b8ad-4ad3-9666-de539471bb10',
  "ei"."ID",
  'B1000001-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'PK_SpaceAgentSourceReceipt'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '8643b995-6d40-4960-926d-5cbf0f7705c4',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'UQ_SpaceAgentSourceReceipt_Detail_ContentSource',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([ContentSourceID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5da27207-3f70-4fea-a6da-d20bd2360203',
  "ei"."ID",
  'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '4bc92b09-0e6a-4ffc-9044-b04ef305b146',
  "ei"."ID",
  'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '30a02c40-1807-42df-8d47-27840f8f7982',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([SpaceItemID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '04f58dfd-eee9-4c6e-b33b-6be08f17367c',
  "ei"."ID",
  'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '158827d2-c7ac-4abd-ae65-ea5f5b7c05c9',
  "ei"."ID",
  'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '8649f0de-0921-4d20-a566-da8e36d9303b',
  'AEC10B96-8D9E-485A-9AAF-968E3105B506',
  'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '29c33e81-20eb-4ce7-bf71-f235647e8808',
  "ei"."ID",
  '8D1219C0-03AB-4282-B12D-7F1C9264CC5A',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'bccaf982-f6ea-4ce7-84fd-950edad9f7ac',
  'AEC10B96-8D9E-485A-9AAF-968E3105B506',
  'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'a656aa11-452b-4d2b-9333-5a023d22c0e0',
  "ei"."ID",
  'C51F17DC-EE2A-44A2-B454-B1E8513F6FB7',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'a2d99aa8-2a37-4587-8540-6065cc8af7ca',
  'AEC10B96-8D9E-485A-9AAF-968E3105B506',
  'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '2d87d624-2698-4374-9c94-a71c61e32269',
  "ei"."ID",
  'C51D518D-D106-4403-857A-9C2F9C59E53F',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'a709788b-e669-415b-ad3a-f8bfb696cf51',
  'AEC10B96-8D9E-485A-9AAF-968E3105B506',
  'PK_ShareNotice',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
      AND "existing"."Name" = 'PK_ShareNotice'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c7a46a76-fa31-42ee-a6bd-39c028a624ea',
  "ei"."ID",
  '7C65C7AB-BD2A-4EF1-B7DD-27DB69C522ED',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'AEC10B96-8D9E-485A-9AAF-968E3105B506'
  AND "ei"."Name" = 'PK_ShareNotice'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'e919274a-1d77-494c-9974-b82f52207335',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'ff924b75-55c9-4efb-83ba-60d654b90d64',
  "ei"."ID",
  '1522BBFC-D0C2-4E5F-9C71-B2A3459A8A35',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b56e72ba-fb7c-4236-8a04-34447508cf81',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '371f98f3-2aff-4c7d-a638-29db1f513f3d',
  "ei"."ID",
  '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '56651353-8d57-4349-a7de-a2d37b0a8846',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '23e9bc95-bcc8-4e97-8ff4-d250e2493559',
  "ei"."ID",
  '508D368E-AEF1-4FFA-83DC-962109380754',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'fe74d021-cc02-43f3-bcf8-e08a321ce7ee',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'IDX_AUTO_MJ_FKEY_SpaceMember_UserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '051a5051-1ab4-4244-9f17-ef26d5598431',
  "ei"."ID",
  '6A25C49E-8466-428C-889D-6FCB7B48ECFE',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '8e818f23-3032-45b0-86ac-c8ce7e59b804',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'IX_SpaceMember_UserID_Status_Cover',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  '([Status]=N''Active'')',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'IX_SpaceMember_UserID_Status_Cover'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5ed60b60-4f4b-4d0d-afb9-310ce26ea700',
  "ei"."ID",
  '6A25C49E-8466-428C-889D-6FCB7B48ECFE',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IX_SpaceMember_UserID_Status_Cover'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '4635b5f9-4630-4a29-a60d-658664c4f777',
  "ei"."ID",
  '0E14CF05-6787-4C37-88D8-25C8D644436C',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IX_SpaceMember_UserID_Status_Cover'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'b1019282-cde8-4b31-80b0-137ec470069f',
  "ei"."ID",
  '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913',
  NULL,
  3,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IX_SpaceMember_UserID_Status_Cover'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c39437ff-4124-47a1-8248-225a821ee8b1',
  "ei"."ID",
  '508D368E-AEF1-4FFA-83DC-962109380754',
  NULL,
  4,
  'Include',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IX_SpaceMember_UserID_Status_Cover'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '8ef812e7-2b5a-4637-a19b-f3d3a2450950',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'PK_SpaceMember',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'PK_SpaceMember'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '47998fa1-9e61-4990-850e-22511446446f',
  "ei"."ID",
  '4AAFFF81-8843-40B3-BD77-47BD577D1662',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'PK_SpaceMember'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b7023c61-f0bd-4e0a-b554-0a8f766af698',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'UQ_SpaceMember_Space_User',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'UQ_SpaceMember_Space_User'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '11324a42-11a7-4dbd-a6ee-df9ec44423d6',
  "ei"."ID",
  '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'UQ_SpaceMember_Space_User'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '543465e7-1414-45ab-b72f-5c21c927fe71',
  "ei"."ID",
  '6A25C49E-8466-428C-889D-6FCB7B48ECFE',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'UQ_SpaceMember_Space_User'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '66cb84ab-815c-4bbe-8f12-685e83805305',
  'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
  'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '7254f4fd-6eef-4cc7-a128-f7813c4b3f1c',
  "ei"."ID",
  '51C8F841-53DC-4021-95AF-019317D0B7BA',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '2cfa8df8-92cd-4140-ae2c-2057b5f9b916',
  'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
  'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'd7ad659a-6b0d-4654-9621-b47cf6d3b0e8',
  "ei"."ID",
  '2C525DBC-BFF7-47A5-9619-BC9251DBEFE1',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0a1ac736-1a41-448d-ba17-4aa7e75d2b45',
  'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
  'PK_SpaceNote',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
      AND "existing"."Name" = 'PK_SpaceNote'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '098fe1e5-6098-4d56-9e13-eda5fb7c6f53',
  "ei"."ID",
  'BDCA0BA4-C979-4CC3-B1DD-3582495E0906',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
  AND "ei"."Name" = 'PK_SpaceNote'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '76ec8a2b-235d-4dec-85d4-353c5e9c4810',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '484b9885-66e2-4302-a581-02ec30cb95f5',
  "ei"."ID",
  'E8A10003-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'c8c6551b-ba77-496d-96dc-a88956d81a49',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'f49e12a6-a84a-4f9c-9184-bf707cbc3408',
  "ei"."ID",
  'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '2ad48ef4-a732-4569-a15b-76a99a12614c',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'babcf969-8e83-49b3-9b74-ac6e0202fb68',
  "ei"."ID",
  'E8A10008-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'aab63f0c-02a4-4e2f-bc02-290501f08e4e',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IX_SpaceNoticeEvent_EventTimestamp_ID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3a111118-d63e-4a90-a5d2-34e4f0589cc6',
  "ei"."ID",
  'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'f8b87b8e-8cc6-4802-a1a0-e4a7674c3c26',
  "ei"."ID",
  'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'bcc58d98-4f82-4339-b914-c907d8024fb5',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'df78cf8d-d718-4517-8d98-3565c76b3241',
  "ei"."ID",
  'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '23e7cccd-9547-4b8b-85ea-ec41f83e4d05',
  "ei"."ID",
  'E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '9a2ce688-783a-4cb6-b858-6ab70b99ca51',
  "ei"."ID",
  'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3f433bc0-acfc-4995-a93b-77c371f22a93',
  "ei"."ID",
  'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  4,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0205aa2c-da2d-4183-820c-efa97719568c',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IX_SpaceNoticeEvent_Space_EventTimestamp_ID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '310dcfad-7839-4693-b1c9-1b493c7a5732',
  "ei"."ID",
  'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'e46d721e-67c0-4668-82d0-5b5641c25ce4',
  "ei"."ID",
  'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '1dd706f5-26e1-4984-b1bf-916099bad0c9',
  "ei"."ID",
  'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '7c29084e-b8b7-4108-ab97-88f88a24045e',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'PK_SpaceNoticeEvent',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'PK_SpaceNoticeEvent'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '51399aaa-d573-4349-9f1f-4819278b1b4c',
  "ei"."ID",
  'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'PK_SpaceNoticeEvent'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b4ae8260-1a84-4034-84ef-5a06360bd846',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52',
  'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '94691916-85c0-4430-a069-b76aec323a63',
  "ei"."ID",
  'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0a327331-d75c-44c7-9a8a-70b8318c8d9e',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52',
  'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '8048d7e6-c7a3-4a5e-99e6-21fd89ea21ab',
  "ei"."ID",
  'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '22bc5e30-4406-48d4-8631-c6a3e25867a6',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52',
  'IX_SpaceNoticeWatermark_User_Space',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
      AND "existing"."Name" = 'IX_SpaceNoticeWatermark_User_Space'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '98adda33-20d5-44ff-ad56-b0589f4ea91b',
  "ei"."ID",
  'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'IX_SpaceNoticeWatermark_User_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'ad304ff9-f295-49f4-b1f8-ab3071b6d8df',
  "ei"."ID",
  'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'IX_SpaceNoticeWatermark_User_Space'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0369ff9e-1356-4df4-bf80-194007f2ab5e',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52',
  'PK_SpaceNoticeWatermark',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
      AND "existing"."Name" = 'PK_SpaceNoticeWatermark'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3758e48d-5d82-4e31-85aa-14b03f5dc05b',
  "ei"."ID",
  'E8A20001-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'PK_SpaceNoticeWatermark'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '72d8277e-f32a-4579-9adb-b21897cb0418',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52',
  'UQ_SpaceNoticeWatermark_Space_User',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
      AND "existing"."Name" = 'UQ_SpaceNoticeWatermark_Space_User'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '78ea3e8e-d0df-4f52-a241-4210a0afad7c',
  "ei"."ID",
  'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'UQ_SpaceNoticeWatermark_Space_User'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'a26920af-928f-4690-83d1-3a44937854a8',
  "ei"."ID",
  'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52'
  AND "ei"."Name" = 'UQ_SpaceNoticeWatermark_Space_User'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'e185ffd2-71f0-46c6-b01b-5881cb94c898',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
  'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '144557cd-2ef4-453f-8f0f-3e58b55d0b0e',
  "ei"."ID",
  'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0044717d-6506-4fe4-bd4a-67ad036ba956',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
  'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'dc6ee9d5-84b4-463e-b3dc-98a54f9d6326',
  "ei"."ID",
  'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '48d48a7a-2de4-49eb-a6e7-f6f01deb3413',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
  'PK_SpaceDigestCheckpoint',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
      AND "existing"."Name" = 'PK_SpaceDigestCheckpoint'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'd4cab20d-4776-4054-98b7-722131fbd923',
  "ei"."ID",
  'E8A30001-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'PK_SpaceDigestCheckpoint'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '5de21bbe-4f20-4f30-bfce-024c40b0114e',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
  'UQ_SpaceDigestCheckpoint_User_Global_Cadence',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([SpaceID] IS NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
      AND "existing"."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3ca0e343-6391-4f64-90a2-95d9008b5add',
  "ei"."ID",
  'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '6a5dc73b-fdad-469a-a2ed-022616d00db5',
  "ei"."ID",
  'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '65fd5ff7-ca3f-425d-8ee7-4307cbad4c7c',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53',
  'UQ_SpaceDigestCheckpoint_User_Space_Cadence',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  '([SpaceID] IS NOT NULL)',
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
      AND "existing"."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '622c3e00-54b1-4aa3-b588-3c0ab7d76ea1',
  "ei"."ID",
  'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '127e7833-2aa8-4fd2-8178-e2da15b718ea',
  "ei"."ID",
  'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '802d3601-4632-46f7-8d7c-73794a2205af',
  "ei"."ID",
  'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'
  AND "ei"."Name" = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '13659949-92fe-4d45-8de6-035457d0722f',
  'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E',
  'PK_SpaceRoleType',
  'BTree',
  'CLUSTERED',
  TRUE,
  TRUE,
  TRUE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E'
      AND "existing"."Name" = 'PK_SpaceRoleType'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '70b4f6a7-db47-4780-9478-a5bbd0a0d1a2',
  "ei"."ID",
  '3C16BF1B-DAA7-4CDF-9453-F94F75AA471B',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E'
  AND "ei"."Name" = 'PK_SpaceRoleType'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'a67b1739-97ac-4e47-b4aa-4b6c0caa11a0',
  'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E',
  'UQ_SpaceRoleType_Code',
  'BTree',
  'NONCLUSTERED',
  TRUE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E'
      AND "existing"."Name" = 'UQ_SpaceRoleType_Code'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '4d43af86-11be-425b-a7fc-04f2398bb3a9',
  "ei"."ID",
  '1B1A2DD3-1307-41E3-9990-97E7870B3AD5',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E'
  AND "ei"."Name" = 'UQ_SpaceRoleType_Code'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
DO $mj_refresh$
DECLARE v_excluded TEXT;
BEGIN
  -- T-SQL passed an included-schemas list; the PG function takes only an excluded list, so
  -- exclude every schema not in the included list, plus the excluded list as given.
  SELECT concat_ws(',', NULLIF('sys,staging,dbo,${mjSchema}', ''), string_agg(nspname, ','))
    INTO v_excluded
    FROM pg_namespace
   WHERE lower(nspname) <> ALL (string_to_array(lower(replace('__mj_bizappscollaboration', ' ', '')), ','));
  PERFORM "${mjSchema}"."spSetDefaultColumnWidthWhereNeeded"(v_excluded);
END $mj_refresh$;
/* SQL text to sync 8 entity field value row(s) for entity field ID E8A10004-4F50-4A6B-8C9D-0E1F2A3B4C51 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'F9E10007-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 2, "Source" = 'Check'
WHERE
  "ID" = 'F9E10006-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10003-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10004-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 5, "Source" = 'Check'
WHERE
  "ID" = 'F9E10001-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 6, "Source" = 'Check'
WHERE
  "ID" = 'F9E10002-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 7, "Source" = 'Check'
WHERE
  "ID" = 'F9E10008-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 8, "Source" = 'Check'
WHERE
  "ID" = 'F9E10005-4F50-4A6B-8C9D-0E1F2A3B4C51';
/* SQL text to sync 2 entity field value row(s) for entity field ID E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10009-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E10010-4F50-4A6B-8C9D-0E1F2A3B4C51';
/* SQL text to sync 4 entity field value row(s) for entity field ID E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'F9E30004-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 2, "Source" = 'Check'
WHERE
  "ID" = 'F9E30001-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E30003-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 4, "Source" = 'Check'
WHERE
  "ID" = 'F9E30002-4F50-4A6B-8C9D-0E1F2A3B4C53';
/* SQL text to sync 2 entity field value row(s) for entity field ID E8A30009-4F50-4A6B-8C9D-0E1F2A3B4C53 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E30005-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F9E30006-4F50-4A6B-8C9D-0E1F2A3B4C53';
/* SQL text to sync 3 entity field value row(s) for entity field ID A547E641-F873-405E-8B16-889981DFE331 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '42CEAB23-C947-4112-9B4A-D7E70B45A591';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A67D88AC-5B9A-4FFF-91C3-5A984BAB3040';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A6D206E6-69F3-4D42-A420-B2EF35C7733E';
/* SQL text to sync 2 entity field value row(s) for entity field ID F8CEF3B6-E595-4B00-848A-0467C4DD4C49 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '211465B8-9586-44B6-BF49-C70A1703D4ED';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '26E7B763-87FE-4C44-A45D-03A609B4582D';
/* SQL text to sync 3 entity field value row(s) for entity field ID 7045CA4F-EF10-44C4-8F26-3A40537ADE62 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '20BAD76A-ED31-4549-8A0C-F2CE6C7FCF23';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'CF89F66A-1074-4F4D-91CD-036DD5C952C4';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '903FF30B-3218-499F-9D98-E75626FA3426';
/* SQL text to sync 2 entity field value row(s) for entity field ID 1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A5058DD6-83A3-4AC1-8C45-57E91A75480F';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '3724B52E-D4BB-4533-8B63-9B99F4E2570B';
/* SQL text to sync 3 entity field value row(s) for entity field ID 4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'B1E149BA-553B-4AAE-9CDA-98C4E98927E3';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '4D3CD44A-ADF4-4067-A777-9921A839D7D0';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '0AE5193E-3223-40F5-A825-CD837AC68EA6';
/* SQL text to sync 2 entity field value row(s) for entity field ID D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'D1069379-1134-4120-B478-3E17F1CDDE26';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '89B90D19-E3E0-4796-905D-60B63371C474';
/* SQL text to sync 2 entity field value row(s) for entity field ID B1000007-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'C1000002-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 2, "Source" = 'Check'
WHERE
  "ID" = 'C1000001-7D3F-4E8A-9B12-4C6D8E0F2A31';
/* SQL text to sync 2 entity field value row(s) for entity field ID B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C1000003-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C1000004-7D3F-4E8A-9B12-4C6D8E0F2A31';
/* SQL text to sync 4 entity field value row(s) for entity field ID B1000018-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 1, "Source" = 'Check'
WHERE
  "ID" = 'C1000007-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C1000006-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 3, "Source" = 'Check'
WHERE
  "ID" = 'C1000008-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Sequence" = 4, "Source" = 'Check'
WHERE
  "ID" = 'C1000005-7D3F-4E8A-9B12-4C6D8E0F2A31';
/* SQL text to sync 2 entity field value row(s) for entity field ID 12BE73D4-06F7-4830-B2CF-4A30F73B74C7 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'FFB095F7-0CA9-4866-9722-D5894510CAA5';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'E64AB2CE-62E4-41A6-B7D8-D1D164F4CE7C';
/* SQL text to sync 3 entity field value row(s) for entity field ID F1850061-8742-4CC6-A6C9-FCCF557D9EB1 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C42A8810-91E1-427E-B822-7ADCC0F3C6BE';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F6016A18-9615-475F-9924-E10E8B188CCA';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '3CB0DA6E-EAE7-4B2F-9228-C9B9DB1C0A22';
/* SQL text to sync 3 entity field value row(s) for entity field ID 6ECC450C-640C-4F79-94D9-641AA433D358 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '05ACCD79-D34A-44EE-AC5A-F2FAD89175FA';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '49D441F6-3828-44FF-B389-51933BFB7FA4';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'DE02FFFD-5847-4641-A3B2-1312D6DEC043';
/* SQL text to sync 4 entity field value row(s) for entity field ID A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '14A8A02A-D14B-4902-B841-E476BBF478B1';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '34425842-E27B-4BC1-B6A7-8920D4AE03BA';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '49D4845C-3432-48D8-8B53-760A7B468D7E';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'D40C8FF6-EC0B-488A-9CC7-2464A132601D';
/* SQL text to sync 2 entity field value row(s) for entity field ID D3FF7771-EEB6-46D1-A1CF-7D5977142EE1 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '8B2F8EAB-1940-49C9-ACFE-A33B6DEF2571';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'C2663101-D5A7-4570-BCFD-C03F6F7AA6FB';
/* SQL text to sync 2 entity field value row(s) for entity field ID AD6A55D3-8F26-4D9F-A277-3C8E92755BA9 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '19E0604E-7013-4157-BC7C-F0D7FA1684E1';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'A62336B0-CF07-4F19-9C1F-84DF920EA648';
/* SQL text to sync 2 entity field value row(s) for entity field ID 8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'E2BE5CAA-D037-44CA-8223-AF7A10A06C22';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '3C6B9EB2-4193-495C-9A0A-08D718A1509D';
/* SQL text to sync 2 entity field value row(s) for entity field ID 17968F2E-12CB-4FFE-91A5-CAAD3446A8F6 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'BE024823-010F-4513-851F-B25954B79067';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '97F7F262-104A-4089-830E-5A56DA505751';
/* SQL text to sync 3 entity field value row(s) for entity field ID 0E14CF05-6787-4C37-88D8-25C8D644436C */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'DD2DCED3-D1E3-45AC-B4D8-7EAE7B4E28C7';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '4F93C090-E122-4983-B84E-EF6AABDCEFD7';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '46AB90E4-8034-4DAA-B4A2-D8CFAAFC0C2A';
/* SQL text to sync 2 entity field value row(s) for entity field ID 26914BFF-EE45-4659-825C-C8FC1871D1C1 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '838771A4-ED8B-4161-9A69-FEE13F1A9AD0';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'E7B830BF-0340-4F0E-A839-DCC7E30B2460';
/* SQL text to sync 7 entity field value row(s) for entity field ID B6D77525-17FC-45C7-8F09-832D53239799 */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '202341D4-9094-4C1C-9527-855E9B40E3DE';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'B443309A-84AE-427E-AC8B-6206142FF490';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'D82DAB23-A5A7-49D1-A79B-B07BB943E215';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '6AC4D86E-6597-4CF8-8974-3298DCD21DFD';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '1DE03D24-7456-4F28-890C-B25221ED8E5D';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '757236CF-1F09-47CB-976B-736DF03157A3';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = 'F21F075F-1DDB-4C87-8C4B-6016ED56255E';
/* SQL text to sync 2 entity field value row(s) for entity field ID 304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C */
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '73F66846-7CEE-43E3-98F9-B03DF7516D54';
UPDATE "${mjSchema}"."EntityFieldValue" SET "Source" = 'Check'
WHERE
  "ID" = '7F501955-6A94-44F9-9B18-BBD91B67EBAA';
/* Deterministic search-flag hygiene — clear AllowUserSearchAPI */
UPDATE "${mjSchema}"."Entity" SET "AllowUserSearchAPI" = FALSE
WHERE
  "ID" IN (
    SELECT
      "e"."ID"
    FROM "${mjSchema}"."Entity" AS "e"
    WHERE
      "e"."AllowUserSearchAPI" = TRUE
      AND "e"."AutoUpdateAllowUserSearchAPI" = TRUE
      AND "e"."VirtualEntity" = FALSE
      AND COALESCE("e"."FullTextSearchEnabled", FALSE) = FALSE
      AND "e"."SchemaName" IN ('__mj_bizappscollaboration')
      AND NOT "e"."SchemaName" IN ('sys', 'staging', 'dbo', '${mjSchema}')
      AND NOT EXISTS(
        SELECT
          1
        FROM "${mjSchema}"."EntityField" AS "f2"
        WHERE
          "f2"."EntityID" = "e"."ID" AND "f2"."IncludeInUserSearchAPI" = TRUE
      )
  );
/* Create Entity Relationship: MJ: Entities -> MJ_BizApps_Collaboration: Space Notice Events (One To Many via TargetEntityID) */;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityRelationship" WHERE "ID" = '0a02181d-aa3e-4a18-9510-5fa0cc27dd8e' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND "RelatedEntityJoinField" = 'TargetEntityID')) THEN
    INSERT INTO "${mjSchema}"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('0a02181d-aa3e-4a18-9510-5fa0cc27dd8e', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'TargetEntityID', 'One To Many', TRUE, TRUE, 142, NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityRelationship" WHERE "ID" = '53d7e022-dd93-4b6a-9bc4-703b4aa90737' OR ("EntityID" = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND "RelatedEntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "RelatedEntityJoinField" = 'TargetEntityID')) THEN
    INSERT INTO "${mjSchema}"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('53d7e022-dd93-4b6a-9bc4-703b4aa90737', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'TargetEntityID', 'One To Many', TRUE, TRUE, 143, NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityRelationship" WHERE "ID" = 'cfcfecc9-34f0-4c5d-9458-9905e93034aa' OR ("EntityID" = 'C70448F9-9792-41D7-A82C-784B66429D54' AND "RelatedEntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "RelatedEntityJoinField" = 'OrganizationID')) THEN
    INSERT INTO "${mjSchema}"."EntityRelationship" ("ID", "EntityID", "RelatedEntityID", "RelatedEntityJoinField", "Type", "BundleInAPI", "DisplayInForm", "Sequence", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('cfcfecc9-34f0-4c5d-9458-9905e93034aa', 'C70448F9-9792-41D7-A82C-784B66429D54', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'OrganizationID', 'One To Many', TRUE, TRUE, 10, NOW(), NOW());
  END IF;
END $$;

DO $mj_refresh$
DECLARE v_excluded TEXT;
BEGIN
  -- T-SQL passed an included-schemas list; the PG function takes only an excluded list, so
  -- exclude every schema not in the included list, plus the excluded list as given.
  SELECT concat_ws(',', NULLIF('sys,staging,dbo,${mjSchema}', ''), string_agg(nspname, ','))
    INTO v_excluded
    FROM pg_namespace
   WHERE lower(nspname) <> ALL (string_to_array(lower(replace('__mj_bizappscollaboration', ' ', '')), ','));
  PERFORM "${mjSchema}"."spUpdateSchemaInfoFromDatabase"(v_excluded);
END $mj_refresh$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '70f65a5e-5bb4-4add-b687-3f555d1ba2f2' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'ConversationDetail')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('70f65a5e-5bb4-4add-b687-3f555d1ba2f2', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' /* Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'), 'ConversationDetail', 'Conversation Detail', NULL, 'nvarchar', 200, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '39aeac76-c882-4e24-8cfb-7d6fb15bbf27' OR ("EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND "Name" = 'AgentRun')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('39aeac76-c882-4e24-8cfb-7d6fb15bbf27', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' /* Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'), 'AgentRun', 'Agent Run', NULL, 'nvarchar', 510, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = 'b9afd817-71fa-419e-b81c-469619b6346e' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'Organization')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('b9afd817-71fa-419e-b81c-469619b6346e', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'Organization', 'Organization', NULL, 'nvarchar', 510, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = 'e72019fa-16dd-416a-8bb4-16c2aad60fb3' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'RootParentID')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('e72019fa-16dd-416a-8bb4-16c2aad60fb3', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'RootParentID', 'Root Parent ID', NULL, 'uniqueidentifier', 16, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = 'db115e60-69af-4208-af71-e698ab615af8' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDDepth')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('db115e60-69af-4208-af71-e698ab615af8', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDDepth', 'Parent ID Depth', NULL, 'int', 4, 10, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '6372ee8b-8071-4d9c-966f-660af3ac7c8b' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDPath')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('6372ee8b-8071-4d9c-966f-660af3ac7c8b', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDPath', 'Parent ID Path', NULL, 'nvarchar', -1, 0, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '29a5bbce-f1e5-4d2f-88c1-26cdfd4c9472' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDIsLeaf')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('29a5bbce-f1e5-4d2f-88c1-26cdfd4c9472', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDIsLeaf', 'Parent ID Is Leaf', NULL, 'bit', 1, 1, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "${mjSchema}"."EntityField" WHERE "ID" = '2fe322da-e5a3-4838-a13c-3aeaa22a9bec' OR ("EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND "Name" = 'ParentIDChildCount')) THEN
    INSERT INTO "${mjSchema}"."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt") VALUES ('2fe322da-e5a3-4838-a13c-3aeaa22a9bec', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' /* Entity: MJ_BizApps_Collaboration: Spaces */, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM "${mjSchema}"."EntityField" WHERE "EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'), 'ParentIDChildCount', 'Parent ID Child Count', NULL, 'int', 4, 10, 0, TRUE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
  END IF;
END $$;

/* Related entity name field maps (three EXEC spUpdateEntityFieldRelatedEntityNameFieldMap calls in the SQL Server migration) */
SELECT "${mjSchema}"."spUpdateEntityFieldRelatedEntityNameFieldMap"('B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31'::uuid, 'ConversationDetail');
SELECT "${mjSchema}"."spUpdateEntityFieldRelatedEntityNameFieldMap"('B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31'::uuid, 'AgentRun');
SELECT "${mjSchema}"."spUpdateEntityFieldRelatedEntityNameFieldMap"('0357CEBA-F3C7-46B3-BC1D-921E8EA65DA2'::uuid, 'Organization');

/* SQL text to sync entity indexes (7 added, 0 updated, 0 removed) */
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '043d0658-0770-498d-909b-1fe5e30ce1ff',
  '1DDE95B7-60B7-4A08-A886-57550B425C58',
  'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5fcbe248-963a-4f47-a6b3-84a897a9245a',
  "ei"."ID",
  'A4B6E207-6E4D-4650-8C58-BB70B2804594',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '1DDE95B7-60B7-4A08-A886-57550B425C58'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '4aa56d41-7a33-4cc1-b7ee-54adca3dacf3',
  '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
  'IDX_AUTO_MJ_FKEY_Space_OrganizationID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_Space_OrganizationID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'cf1aa5a2-3844-413a-be32-8feb2476d2eb',
  "ei"."ID",
  '0357CEBA-F3C7-46B3-BC1D-921E8EA65DA2',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_Space_OrganizationID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '0ab522c3-b6ad-4e2b-b7c2-97c1be0a7a63',
  '41165FEC-A52B-469A-A880-3B108C39A65E',
  'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c99563ba-9424-4774-b2b6-8bb2f157da7a',
  "ei"."ID",
  '59A6AF00-0046-441A-80CF-4B743BA8A8D1',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'cbbc14de-d544-4b55-b2d6-5d45d769ef12',
  '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09',
  'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'edb2e0f1-9f84-46f6-bf7d-c73016d1ad9e',
  "ei"."ID",
  '5C49D87B-ED1D-4FAB-8850-142E50D844F7',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '2fddb193-a65e-47f8-a2eb-0b9861c264c3',
  'A7873DEB-9B74-4E27-A95F-D84CA74F7B75',
  'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '5a422b95-367c-46c4-9bd6-9b3cac88a8ba',
  "ei"."ID",
  '060A8C3E-0E88-4DF9-929D-EF02EBA052E0',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'd9f0f846-e7a3-492c-93af-7e12400cfe84',
  'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31',
  'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'c6e5a7ca-dd9c-4b86-9beb-828559bce6b0',
  "ei"."ID",
  'B1000011-7D3F-4E8A-9B12-4C6D8E0F2A31',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '99637368-b7ec-486e-b1d8-d5d51583d312',
  'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51',
  'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'CodeGen',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
      AND "existing"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'eaf06995-934c-40ec-90b8-26f113d4be70',
  "ei"."ID",
  'E8A10009-4F50-4A6B-8C9D-0E1F2A3B4C51',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51'
  AND "ei"."Name" = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
/* SQL text to sync entity indexes (3 added, 0 updated, 0 removed) */
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '1a752d43-7e6d-4d6b-bb2e-ccff5fb4608c',
  '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
  'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
      AND "existing"."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '8919b317-2786-435b-9596-4472056a30ce',
  "ei"."ID",
  '06F163A0-715A-4648-BD10-E716BDB75B95',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '3ebf5383-8ffc-497f-92fb-62c8831d4f2e',
  "ei"."ID",
  '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '2f0e511f-00c4-49f1-b113-bcf388c1446c',
  "ei"."ID",
  'D3FF7771-EEB6-46D1-A1CF-7D5977142EE1',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
  AND "ei"."Name" = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  '23cce819-e9e4-4610-a56d-d12589ca3ae4',
  'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
  'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND "existing"."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '28b0ffa7-3f44-4241-9f4b-5bda5a055730',
  "ei"."ID",
  '6A25C49E-8466-428C-889D-6FCB7B48ECFE',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '9e7665c2-3b23-4df8-ab6b-5090c60204ed',
  "ei"."ID",
  '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913',
  NULL,
  2,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 2
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '1fb34515-41c3-4a04-8813-bd35f51e707d',
  "ei"."ID",
  '508D368E-AEF1-4FFA-83DC-962109380754',
  NULL,
  3,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 3
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  'f95fb7bd-c268-4624-bcc4-940885a62e7b',
  "ei"."ID",
  '0E14CF05-6787-4C37-88D8-25C8D644436C',
  NULL,
  4,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND "ei"."Name" = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 4
  );
INSERT INTO "${mjSchema}"."EntityIndex" (
  "ID",
  "EntityID",
  "Name",
  "IndexType",
  "NativeType",
  "IsUnique",
  "IsPrimaryKey",
  "IsClustered",
  "FilterDefinition",
  "HasExpressions",
  "Source",
  "Status",
  "Description"
)
SELECT
  'b858a67c-52e8-4cc8-90a5-b5c222e1e969',
  'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E',
  'IDX_RLS_SpaceRoleType_CanContribute',
  'BTree',
  'NONCLUSTERED',
  FALSE,
  FALSE,
  FALSE,
  NULL,
  FALSE,
  'Database',
  'Active',
  NULL
WHERE
  NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndex" AS "existing"
    WHERE
      "existing"."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E'
      AND "existing"."Name" = 'IDX_RLS_SpaceRoleType_CanContribute'
  );
INSERT INTO "${mjSchema}"."EntityIndexField" (
  "ID",
  "EntityIndexID",
  "EntityFieldID",
  "Expression",
  "Sequence",
  "Role",
  "SortDirection"
)
SELECT
  '84f2825a-6b19-41d9-be76-d8c50fa2e1c9',
  "ei"."ID",
  '7DDD0E2E-5781-4008-825E-805BA799979E',
  NULL,
  1,
  'Key',
  'ASC'
FROM "${mjSchema}"."EntityIndex" AS "ei"
WHERE
  "ei"."EntityID" = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E'
  AND "ei"."Name" = 'IDX_RLS_SpaceRoleType_CanContribute'
  AND "ei"."Status" = 'Active'
  AND NOT EXISTS(
    SELECT
      1
    FROM "${mjSchema}"."EntityIndexField" AS "existingField"
    WHERE
      "existingField"."EntityIndexID" = "ei"."ID" AND "existingField"."Sequence" = 1
  );

/* Not carried over from the SQL Server migration: its last two calls, which run after the generated objects exist
   (spUpdateExistingEntityFieldsFromSchema scoped to the twelve entities whose views changed, and a second
   spSetDefaultColumnWidthWhereNeeded). On PostgreSQL the Open App metadata heal that follows every `mj migrate`
   and `mj app install` runs both for this schema once the views below exist. Inside this file the scoped sync
   stops a fresh install on MemberJunction 6.3.0-edge.4: there SpaceItem.RecordUUID is still a registered field
   when vwSpaceItems is recreated with the column, and that release writes a generated column's expression into
   EntityField.DefaultValue (255 characters). MemberJunction 6.3.0-edge.5 reports no default for such columns. */

-- ===================== CodeGen (native PG, baked) =====================

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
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
          AND t.relname = 'ItemUse'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ItemID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_item_use_item_id"
            ON "__mj_bizappscollaboration"."ItemUse" ("ItemID");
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
          AND t.relname = 'ItemUse'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_item_use_user_id"
            ON "__mj_bizappscollaboration"."ItemUse" ("UserID");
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
          AND t.relname = 'ItemUse'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_item_use_space_id"
            ON "__mj_bizappscollaboration"."ItemUse" ("SpaceID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: vwItemUses
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Item Uses
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  ItemUse
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwItemUses"
AS
SELECT
    i.*,
    MJUser_UserID."Name" AS "User",
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space"
FROM
    "__mj_bizappscollaboration"."ItemUse" AS i
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_UserID
  ON
    "i"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "i"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwItemUses'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwItemUses', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwItemUses'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwItemUses');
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
        AND tc.relname = 'vwItemUses'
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
                           AND tc.relname = 'vwItemUses'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwItemUses" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwItemUses', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwItemUses'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwItemUses');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwItemUses" FROM "cdp_Integration"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwItemUses" TO "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwItemUses" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwItemUses" TO "cdp_Integration"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwItemUses'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_UI"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spCreateItemUse
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR ItemUse
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateItemUse'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateItemUse"(
    p_id UUID DEFAULT NULL,
    p_itemid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_usedat TIMESTAMPTZ DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwItemUses" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."ItemUse"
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
            v_new_id,
            p_itemid,
                p_userid,
                p_usedat,
                p_kind,
                p_spaceid
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwItemUses"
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
          AND p.proname = 'spCreateItemUse'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateItemUse" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_UI"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spUpdateItemUse
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR ItemUse
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateItemUse'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateItemUse"(
    p_id UUID,
    p_itemid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_usedat TIMESTAMPTZ DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwItemUses" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."ItemUse"
    SET
        "ItemID" = COALESCE(p_itemid, "ItemID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "UsedAt" = COALESCE(p_usedat, "UsedAt"),
        "Kind" = COALESCE(p_kind, "Kind"),
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwItemUses"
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
          AND p.proname = 'spUpdateItemUse'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "ItemID", "UserID", "UsedAt", "Kind", "SpaceID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "ItemID", "UserID", "UsedAt", "Kind", "SpaceID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the ItemUse table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_item_use"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_item_use" ON "__mj_bizappscollaboration"."ItemUse";

CREATE TRIGGER "trg_update_item_use"
BEFORE UPDATE ON "__mj_bizappscollaboration"."ItemUse"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_item_use"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spDeleteItemUse
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR ItemUse
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteItemUse'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteItemUse"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."ItemUse"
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
          AND p.proname = 'spDeleteItemUse'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ItemUse" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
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
          AND t.relname = 'ShareNotice'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_share_notice_space_id"
            ON "__mj_bizappscollaboration"."ShareNotice" ("SpaceID");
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
          AND t.relname = 'ShareNotice'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ItemID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_share_notice_item_id"
            ON "__mj_bizappscollaboration"."ShareNotice" ("ItemID");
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
          AND t.relname = 'ShareNotice'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'RecipientUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_share_notice_recipient_user_id"
            ON "__mj_bizappscollaboration"."ShareNotice" ("RecipientUserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: vwShareNotices
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Share Notices
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  ShareNotice
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwShareNotices"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_RecipientUserID."Name" AS "RecipientUser"
FROM
    "__mj_bizappscollaboration"."ShareNotice" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_RecipientUserID
  ON
    "s"."RecipientUserID" = MJUser_RecipientUserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwShareNotices'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwShareNotices', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwShareNotices'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwShareNotices');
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
        AND tc.relname = 'vwShareNotices'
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
                           AND tc.relname = 'vwShareNotices'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwShareNotices" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwShareNotices', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwShareNotices'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwShareNotices');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwShareNotices" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwShareNotices" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwShareNotices" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwShareNotices" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwShareNotices'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spCreateShareNotice
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR ShareNotice
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateShareNotice'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_itemid UUID DEFAULT NULL,
    p_recipientuserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwShareNotices" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."ShareNotice"
        (
            "ID",
            "SpaceID",
                "ItemID",
                "RecipientUserID"
        )
    VALUES
        (
            v_new_id,
            p_spaceid,
                p_itemid,
                p_recipientuserid
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwShareNotices"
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
          AND p.proname = 'spCreateShareNotice'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateShareNotice" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_UI"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spUpdateShareNotice
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR ShareNotice
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateShareNotice'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateShareNotice"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_itemid UUID DEFAULT NULL,
    p_recipientuserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwShareNotices" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."ShareNotice"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "ItemID" = COALESCE(p_itemid, "ItemID"),
        "RecipientUserID" = COALESCE(p_recipientuserid, "RecipientUserID"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwShareNotices"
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
          AND p.proname = 'spUpdateShareNotice'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ItemID", "RecipientUserID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ItemID", "RecipientUserID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the ShareNotice table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_share_notice"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_share_notice" ON "__mj_bizappscollaboration"."ShareNotice";

CREATE TRIGGER "trg_update_share_notice"
BEFORE UPDATE ON "__mj_bizappscollaboration"."ShareNotice"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_share_notice"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spDeleteShareNotice
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR ShareNotice
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteShareNotice'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteShareNotice"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."ShareNotice"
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
          AND p.proname = 'spDeleteShareNotice'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."ShareNotice" TO "cdp_Integration"';
    END IF;
END $$;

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
    "${mjSchema}"."Conversation" AS MJConversation_ConversationID
  ON
    "s"."ConversationID" = MJConversation_ConversationID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."ConversationDetail" AS MJConversationDetail_ConversationDetailID
  ON
    "s"."ConversationDetailID" = MJConversationDetail_ConversationDetailID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."AIAgentRun" AS MJAIAgentRun_AgentRunID
  ON
    "s"."AgentRunID" = MJAIAgentRun_AgentRunID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."ContentSource" AS MJContentSource_ContentSourceID
  ON
    "s"."ContentSourceID" = MJContentSource_ContentSourceID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."Entity" AS MJEntity_TargetEntityID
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
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_spacechatid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_conversationdetailid UUID DEFAULT NULL,
    p_agentrunid_clear boolean DEFAULT false,
    p_agentrunid UUID DEFAULT NULL,
    p_sourcekind varchar(30) DEFAULT NULL,
    p_spaceitemid_clear boolean DEFAULT false,
    p_spaceitemid UUID DEFAULT NULL,
    p_contentsourceid_clear boolean DEFAULT false,
    p_contentsourceid UUID DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_sourcetitle varchar(500) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_wassupplied BOOLEAN DEFAULT NULL,
    p_wascited BOOLEAN DEFAULT NULL,
    p_retrievalrank_clear boolean DEFAULT false,
    p_retrievalrank int DEFAULT NULL,
    p_relevancescore_clear boolean DEFAULT false,
    p_relevancescore decimal(12, 6) DEFAULT NULL,
    p_rankingmode varchar(20) DEFAULT NULL,
    p_citationordinal_clear boolean DEFAULT false,
    p_citationordinal int DEFAULT NULL,
    p_estimatedtokens int DEFAULT NULL,
    p_wastruncated BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_originatingscopeid_clear boolean DEFAULT false,
    p_originatingscopeid UUID DEFAULT NULL,
    p_originatingscopename_clear boolean DEFAULT false,
    p_originatingscopename varchar(200) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAgentSourceReceipts" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_spacechatid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_conversationdetailid UUID DEFAULT NULL,
    p_agentrunid_clear boolean DEFAULT false,
    p_agentrunid UUID DEFAULT NULL,
    p_sourcekind varchar(30) DEFAULT NULL,
    p_spaceitemid_clear boolean DEFAULT false,
    p_spaceitemid UUID DEFAULT NULL,
    p_contentsourceid_clear boolean DEFAULT false,
    p_contentsourceid UUID DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_sourcetitle varchar(500) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_wassupplied BOOLEAN DEFAULT NULL,
    p_wascited BOOLEAN DEFAULT NULL,
    p_retrievalrank_clear boolean DEFAULT false,
    p_retrievalrank int DEFAULT NULL,
    p_relevancescore_clear boolean DEFAULT false,
    p_relevancescore decimal(12, 6) DEFAULT NULL,
    p_rankingmode varchar(20) DEFAULT NULL,
    p_citationordinal_clear boolean DEFAULT false,
    p_citationordinal int DEFAULT NULL,
    p_estimatedtokens int DEFAULT NULL,
    p_wastruncated BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_originatingscopeid_clear boolean DEFAULT false,
    p_originatingscopeid UUID DEFAULT NULL,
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceAgentSourceReceipt"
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
    "${mjSchema}"."Entity" AS MJEntity_EntityID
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
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_role varchar(100) DEFAULT NULL,
    p_isprimary BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceAnchors" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_role varchar(100) DEFAULT NULL,
    p_isprimary BOOLEAN DEFAULT NULL,
    p_sequence int DEFAULT NULL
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceAnchor"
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
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."Conversation" AS MJConversation_ConversationID
  ON
    "s"."ConversationID" = MJConversation_ConversationID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_OwnerUserID
  ON
    "s"."OwnerUserID" = MJUser_OwnerUserID."ID"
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
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_name varchar(255) DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject varchar(500) DEFAULT NULL,
    p_kind varchar(50) DEFAULT NULL,
    p_status varchar(50) DEFAULT NULL,
    p_archivedonspaceclose BOOLEAN DEFAULT NULL,
    p_owneruserid_clear boolean DEFAULT false,
    p_owneruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceChats" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_conversationid UUID DEFAULT NULL,
    p_name varchar(255) DEFAULT NULL,
    p_subject_clear boolean DEFAULT false,
    p_subject varchar(500) DEFAULT NULL,
    p_kind varchar(50) DEFAULT NULL,
    p_status varchar(50) DEFAULT NULL,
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
        "OwnerUserID" = CASE WHEN p_owneruserid_clear = true THEN NULL ELSE COALESCE(p_owneruserid, "OwnerUserID") END,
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
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ConversationID", "Name", "Subject", "Kind", "Status", "ArchivedOnSpaceClose", "OwnerUserID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "ConversationID", "Name", "Subject", "Kind", "Status", "ArchivedOnSpaceClose", "OwnerUserID") ON TABLE "__mj_bizappscollaboration"."SpaceChat" TO "cdp_Integration"';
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceChat"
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
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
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
          AND t.relname = 'SpaceDigestCheckpoint'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_digest_checkpoint_user_id"
            ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint" ("UserID");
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
          AND t.relname = 'SpaceDigestCheckpoint'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_digest_checkpoint_space_id"
            ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint" ("SpaceID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: vwSpaceDigestCheckpoints
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Digest Checkpoints
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceDigestCheckpoint
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints"
AS
SELECT
    s.*,
    MJUser_UserID."Name" AS "User",
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space"
FROM
    "__mj_bizappscollaboration"."SpaceDigestCheckpoint" AS s
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceDigestCheckpoints'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceDigestCheckpoints'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints');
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
        AND tc.relname = 'vwSpaceDigestCheckpoints'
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
                           AND tc.relname = 'vwSpaceDigestCheckpoints'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceDigestCheckpoints'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceDigestCheckpoints');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceDigestCheckpoints'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spCreateSpaceDigestCheckpoint
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceDigestCheckpoint
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceDigestCheckpoint'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceDigestCheckpoint"(
    p_id UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_cadence varchar(20) DEFAULT NULL,
    p_lastdeliveredtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastdeliveredrecordid_clear boolean DEFAULT false,
    p_lastdeliveredrecordid UUID DEFAULT NULL,
    p_lastdeliveredat TIMESTAMPTZ DEFAULT NULL,
    p_itemsincludedcount int DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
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
            v_new_id,
            p_userid,
                CASE WHEN p_spaceid_clear = true THEN NULL ELSE COALESCE(p_spaceid, NULL) END,
                COALESCE(p_cadence, 'Daily'),
                p_lastdeliveredtimestamp,
                CASE WHEN p_lastdeliveredrecordid_clear = true THEN NULL ELSE COALESCE(p_lastdeliveredrecordid, NULL) END,
                COALESCE(p_lastdeliveredat, NOW()),
                COALESCE(p_itemsincludedcount, 0),
                COALESCE(p_status, 'Active')
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints"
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
          AND p.proname = 'spCreateSpaceDigestCheckpoint'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spUpdateSpaceDigestCheckpoint
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceDigestCheckpoint
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceDigestCheckpoint'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceDigestCheckpoint"(
    p_id UUID,
    p_userid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_cadence varchar(20) DEFAULT NULL,
    p_lastdeliveredtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastdeliveredrecordid_clear boolean DEFAULT false,
    p_lastdeliveredrecordid UUID DEFAULT NULL,
    p_lastdeliveredat TIMESTAMPTZ DEFAULT NULL,
    p_itemsincludedcount int DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
    SET
        "UserID" = COALESCE(p_userid, "UserID"),
        "SpaceID" = CASE WHEN p_spaceid_clear = true THEN NULL ELSE COALESCE(p_spaceid, "SpaceID") END,
        "Cadence" = COALESCE(p_cadence, "Cadence"),
        "LastDeliveredTimestamp" = COALESCE(p_lastdeliveredtimestamp, "LastDeliveredTimestamp"),
        "LastDeliveredRecordID" = CASE WHEN p_lastdeliveredrecordid_clear = true THEN NULL ELSE COALESCE(p_lastdeliveredrecordid, "LastDeliveredRecordID") END,
        "LastDeliveredAt" = COALESCE(p_lastdeliveredat, "LastDeliveredAt"),
        "ItemsIncludedCount" = COALESCE(p_itemsincludedcount, "ItemsIncludedCount"),
        "Status" = COALESCE(p_status, "Status"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceDigestCheckpoints"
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
          AND p.proname = 'spUpdateSpaceDigestCheckpoint'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "UserID", "SpaceID", "Cadence", "LastDeliveredTimestamp", "LastDeliveredRecordID", "LastDeliveredAt", "ItemsIncludedCount", "Status") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "UserID", "SpaceID", "Cadence", "LastDeliveredTimestamp", "LastDeliveredRecordID", "LastDeliveredAt", "ItemsIncludedCount", "Status") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceDigestCheckpoint table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_digest_checkpoint"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_digest_checkpoint" ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint";

CREATE TRIGGER "trg_update_space_digest_checkpoint"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_digest_checkpoint"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spDeleteSpaceDigestCheckpoint
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceDigestCheckpoint
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceDigestCheckpoint'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceDigestCheckpoint"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceDigestCheckpoint"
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
          AND p.proname = 'spDeleteSpaceDigestCheckpoint'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceDigestCheckpoint" TO "cdp_Integration"';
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
    "${mjSchema}"."Entity" AS MJEntity_TargetEntityID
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
    p_id UUID DEFAULT NULL,
    p_spacetypeid_clear boolean DEFAULT false,
    p_spacetypeid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_kind varchar(30) DEFAULT NULL,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_label_clear boolean DEFAULT false,
    p_label varchar(200) DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings TEXT DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings TEXT DEFAULT NULL,
    p_mode varchar(10) DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceGrants" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spacetypeid_clear boolean DEFAULT false,
    p_spacetypeid UUID DEFAULT NULL,
    p_spaceid_clear boolean DEFAULT false,
    p_spaceid UUID DEFAULT NULL,
    p_kind varchar(30) DEFAULT NULL,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_label_clear boolean DEFAULT false,
    p_label varchar(200) DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_bindings_clear boolean DEFAULT false,
    p_bindings TEXT DEFAULT NULL,
    p_settings_clear boolean DEFAULT false,
    p_settings TEXT DEFAULT NULL,
    p_mode varchar(10) DEFAULT NULL,
    p_sequence int DEFAULT NULL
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceGrant"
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
    "${mjSchema}"."Entity" AS MJEntity_EntityID
  ON
    "s"."EntityID" = MJEntity_EntityID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_PromotedByUserID
  ON
    "s"."PromotedByUserID" = MJUser_PromotedByUserID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."ArtifactVersion" AS MJArtifactVersion_ArtifactVersionID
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
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat TIMESTAMPTZ DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid UUID DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder varchar(200) DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceItems" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_entityid UUID DEFAULT NULL,
    p_recordid varchar(450) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_promotedat_clear boolean DEFAULT false,
    p_promotedat TIMESTAMPTZ DEFAULT NULL,
    p_promotedbyuserid_clear boolean DEFAULT false,
    p_promotedbyuserid UUID DEFAULT NULL,
    p_folder_clear boolean DEFAULT false,
    p_folder varchar(200) DEFAULT NULL,
    p_artifactversionid_clear boolean DEFAULT false,
    p_artifactversionid UUID DEFAULT NULL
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceItem"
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
    "${mjSchema}"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."Entity" AS MJEntity_TargetEntityID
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
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_grantid_clear boolean DEFAULT false,
    p_grantid UUID DEFAULT NULL,
    p_sequence int DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMemberPins" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_kind varchar(20) DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_grantid_clear boolean DEFAULT false,
    p_grantid UUID DEFAULT NULL,
    p_sequence int DEFAULT NULL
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceMemberPin"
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
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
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
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_space_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("SpaceID");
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
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_user_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("UserID");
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
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceRoleTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_space_role_type_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("SpaceRoleTypeID");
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
          AND t.relname = 'SpaceMember'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'PersonID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_member_person_id"
            ON "__mj_bizappscollaboration"."SpaceMember" ("PersonID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: vwSpaceMembers
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Members
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceMember
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceMembers"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_UserID."Name" AS "User",
    mjbizappscollaborationSpaceRoleType_SpaceRoleTypeID."Name" AS "SpaceRoleType",
    mjBizAppsCommonPerson_PersonID."DisplayName" AS "Person"
FROM
    "__mj_bizappscollaboration"."SpaceMember" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceRoleType" AS mjbizappscollaborationSpaceRoleType_SpaceRoleTypeID
  ON
    "s"."SpaceRoleTypeID" = mjbizappscollaborationSpaceRoleType_SpaceRoleTypeID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Person" AS mjBizAppsCommonPerson_PersonID
  ON
    "s"."PersonID" = mjBizAppsCommonPerson_PersonID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceMembers'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceMembers', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceMembers'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceMembers');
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
        AND tc.relname = 'vwSpaceMembers'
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
                           AND tc.relname = 'vwSpaceMembers'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceMembers" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceMembers', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceMembers'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceMembers');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceMembers" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMembers" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMembers" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceMembers" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceMembers'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spCreateSpaceMember
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceMember
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_spaceroletypeid UUID DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL,
    p_syncsource_clear boolean DEFAULT false,
    p_syncsource varchar(100) DEFAULT NULL,
    p_personid_clear boolean DEFAULT false,
    p_personid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMembers" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceMember"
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
            v_new_id,
            p_spaceid,
                p_userid,
                p_spaceroletypeid,
                p_band,
                COALESCE(p_status, 'Invited'),
                CASE WHEN p_syncsource_clear = true THEN NULL ELSE COALESCE(p_syncsource, NULL) END,
                CASE WHEN p_personid_clear = true THEN NULL ELSE COALESCE(p_personid, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceMembers"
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
          AND p.proname = 'spCreateSpaceMember'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceMember" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_UI"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spUpdateSpaceMember
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceMember
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_spaceroletypeid UUID DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_status varchar(20) DEFAULT NULL,
    p_syncsource_clear boolean DEFAULT false,
    p_syncsource varchar(100) DEFAULT NULL,
    p_personid_clear boolean DEFAULT false,
    p_personid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceMembers" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceMember"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "SpaceRoleTypeID" = COALESCE(p_spaceroletypeid, "SpaceRoleTypeID"),
        "Band" = COALESCE(p_band, "Band"),
        "Status" = COALESCE(p_status, "Status"),
        "SyncSource" = CASE WHEN p_syncsource_clear = true THEN NULL ELSE COALESCE(p_syncsource, "SyncSource") END,
        "PersonID" = CASE WHEN p_personid_clear = true THEN NULL ELSE COALESCE(p_personid, "PersonID") END,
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceMembers"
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
          AND p.proname = 'spUpdateSpaceMember'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "SpaceRoleTypeID", "Band", "Status", "SyncSource", "PersonID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "SpaceRoleTypeID", "Band", "Status", "SyncSource", "PersonID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceMember" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "SpaceRoleTypeID", "Band", "Status", "SyncSource", "PersonID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_UI"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceMember table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_member"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_member" ON "__mj_bizappscollaboration"."SpaceMember";

CREATE TRIGGER "trg_update_space_member"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceMember"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_member"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spDeleteSpaceMember
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceMember
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceMember'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMember"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceMember"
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
          AND p.proname = 'spDeleteSpaceMember'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceMember" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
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
          AND t.relname = 'SpaceNote'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_note_space_id"
            ON "__mj_bizappscollaboration"."SpaceNote" ("SpaceID");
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
          AND t.relname = 'SpaceNote'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'AuthorUserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_note_author_user_id"
            ON "__mj_bizappscollaboration"."SpaceNote" ("AuthorUserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: vwSpaceNotes
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notes
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceNote
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceNotes"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_AuthorUserID."Name" AS "AuthorUser"
FROM
    "__mj_bizappscollaboration"."SpaceNote" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_AuthorUserID
  ON
    "s"."AuthorUserID" = MJUser_AuthorUserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceNotes'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNotes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNotes'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNotes');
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
        AND tc.relname = 'vwSpaceNotes'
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
                           AND tc.relname = 'vwSpaceNotes'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceNotes" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNotes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNotes'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNotes');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNotes" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNotes" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNotes" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNotes" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceNotes'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spCreateSpaceNote
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceNote
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceNote'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_title varchar(200) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_visibility varchar(10) DEFAULT NULL,
    p_authoruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNotes" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceNote"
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
            v_new_id,
            p_spaceid,
                p_title,
                CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, NULL) END,
                COALESCE(p_band, 'Team'),
                COALESCE(p_visibility, 'Space'),
                p_authoruserid
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNotes"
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
          AND p.proname = 'spCreateSpaceNote'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNote" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spUpdateSpaceNote
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceNote
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceNote'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_title varchar(200) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_band varchar(10) DEFAULT NULL,
    p_visibility varchar(10) DEFAULT NULL,
    p_authoruserid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNotes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceNote"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "Title" = COALESCE(p_title, "Title"),
        "Body" = CASE WHEN p_body_clear = true THEN NULL ELSE COALESCE(p_body, "Body") END,
        "Band" = COALESCE(p_band, "Band"),
        "Visibility" = COALESCE(p_visibility, "Visibility"),
        "AuthorUserID" = COALESCE(p_authoruserid, "AuthorUserID"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNotes"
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
          AND p.proname = 'spUpdateSpaceNote'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "Title", "Body", "Band", "Visibility", "AuthorUserID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "Title", "Body", "Band", "Visibility", "AuthorUserID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNote" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "Title", "Body", "Band", "Visibility", "AuthorUserID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNote table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_note"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_note" ON "__mj_bizappscollaboration"."SpaceNote";

CREATE TRIGGER "trg_update_space_note"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceNote"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_note"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spDeleteSpaceNote
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceNote
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceNote'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNote"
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
          AND p.proname = 'spDeleteSpaceNote'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNote" TO "cdp_UI"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNote" TO "cdp_UI"';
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
    "${mjSchema}"."User" AS MJUser_ActorUserID
  ON
    "s"."ActorUserID" = MJUser_ActorUserID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."Entity" AS MJEntity_TargetEntityID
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
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_actoruserid_clear boolean DEFAULT false,
    p_actoruserid UUID DEFAULT NULL,
    p_eventkind varchar(50) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_metadatajson_clear boolean DEFAULT false,
    p_metadatajson TEXT DEFAULT NULL,
    p_eventtimestamp TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeEvents" AS $$
DECLARE
    v_new_id UUID;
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
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_actoruserid_clear boolean DEFAULT false,
    p_actoruserid UUID DEFAULT NULL,
    p_eventkind varchar(50) DEFAULT NULL,
    p_band varchar(20) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_body_clear boolean DEFAULT false,
    p_body TEXT DEFAULT NULL,
    p_targetentityid_clear boolean DEFAULT false,
    p_targetentityid UUID DEFAULT NULL,
    p_targetrecordid_clear boolean DEFAULT false,
    p_targetrecordid varchar(450) DEFAULT NULL,
    p_metadatajson_clear boolean DEFAULT false,
    p_metadatajson TEXT DEFAULT NULL,
    p_eventtimestamp TIMESTAMPTZ DEFAULT NULL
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
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNoticeEvent"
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

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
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
          AND t.relname = 'SpaceNoticeWatermark'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_watermark_space_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeWatermark" ("SpaceID");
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
          AND t.relname = 'SpaceNoticeWatermark'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'UserID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_notice_watermark_user_id"
            ON "__mj_bizappscollaboration"."SpaceNoticeWatermark" ("UserID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: vwSpaceNoticeWatermarks
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notice Watermarks
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceNoticeWatermark
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks"
AS
SELECT
    s.*,
    mjbizappscollaborationSpace_SpaceID."Name" AS "Space",
    MJUser_UserID."Name" AS "User"
FROM
    "__mj_bizappscollaboration"."SpaceNoticeWatermark" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."Space" AS mjbizappscollaborationSpace_SpaceID
  ON
    "s"."SpaceID" = mjbizappscollaborationSpace_SpaceID."ID"
LEFT OUTER JOIN
    "${mjSchema}"."User" AS MJUser_UserID
  ON
    "s"."UserID" = MJUser_UserID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceNoticeWatermarks'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNoticeWatermarks'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks');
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
        AND tc.relname = 'vwSpaceNoticeWatermarks'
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
                           AND tc.relname = 'vwSpaceNoticeWatermarks'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceNoticeWatermarks'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceNoticeWatermarks');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceNoticeWatermarks'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spCreateSpaceNoticeWatermark
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceNoticeWatermark
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceNoticeWatermark'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeWatermark"(
    p_id UUID DEFAULT NULL,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_lastreadeventtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastreadeventid_clear boolean DEFAULT false,
    p_lastreadeventid UUID DEFAULT NULL,
    p_lastreadat TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceNoticeWatermark"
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
            v_new_id,
            p_spaceid,
                p_userid,
                p_lastreadeventtimestamp,
                CASE WHEN p_lastreadeventid_clear = true THEN NULL ELSE COALESCE(p_lastreadeventid, NULL) END,
                COALESCE(p_lastreadat, NOW())
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks"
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
          AND p.proname = 'spCreateSpaceNoticeWatermark'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spUpdateSpaceNoticeWatermark
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceNoticeWatermark
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceNoticeWatermark'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeWatermark"(
    p_id UUID,
    p_spaceid UUID DEFAULT NULL,
    p_userid UUID DEFAULT NULL,
    p_lastreadeventtimestamp TIMESTAMPTZ DEFAULT NULL,
    p_lastreadeventid_clear boolean DEFAULT false,
    p_lastreadeventid UUID DEFAULT NULL,
    p_lastreadat TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceNoticeWatermark"
    SET
        "SpaceID" = COALESCE(p_spaceid, "SpaceID"),
        "UserID" = COALESCE(p_userid, "UserID"),
        "LastReadEventTimestamp" = COALESCE(p_lastreadeventtimestamp, "LastReadEventTimestamp"),
        "LastReadEventID" = CASE WHEN p_lastreadeventid_clear = true THEN NULL ELSE COALESCE(p_lastreadeventid, "LastReadEventID") END,
        "LastReadAt" = COALESCE(p_lastreadat, "LastReadAt"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceNoticeWatermarks"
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
          AND p.proname = 'spUpdateSpaceNoticeWatermark'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "LastReadEventTimestamp", "LastReadEventID", "LastReadAt") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceID", "UserID", "LastReadEventTimestamp", "LastReadEventID", "LastReadAt") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNoticeWatermark table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_notice_watermark"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_notice_watermark" ON "__mj_bizappscollaboration"."SpaceNoticeWatermark";

CREATE TRIGGER "trg_update_space_notice_watermark"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceNoticeWatermark"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_notice_watermark"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spDeleteSpaceNoticeWatermark
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceNoticeWatermark
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceNoticeWatermark'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeWatermark"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceNoticeWatermark"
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
          AND p.proname = 'spDeleteSpaceNoticeWatermark'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceNoticeWatermark" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: Index for Foreign Keys
-- ============================================================


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: vwSpaceRoleTypes
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Role Types
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceRoleType
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceRoleTypes"
AS
SELECT
    s.*
FROM
    "__mj_bizappscollaboration"."SpaceRoleType" AS s
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceRoleTypes'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceRoleTypes'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes');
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
        AND tc.relname = 'vwSpaceRoleTypes'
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
                           AND tc.relname = 'vwSpaceRoleTypes'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceRoleTypes" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceRoleTypes'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceRoleTypes');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceRoleTypes" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceRoleTypes'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spCreateSpaceRoleType
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceRoleType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceRoleType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceRoleType"(
    p_id UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_level int DEFAULT NULL,
    p_maxgrantablelevel int DEFAULT NULL,
    p_caninvite BOOLEAN DEFAULT NULL,
    p_canpromoteband BOOLEAN DEFAULT NULL,
    p_canseeteamband BOOLEAN DEFAULT NULL,
    p_isownerrole BOOLEAN DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_cancontribute BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceRoleTypes" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceRoleType"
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
            v_new_id,
            p_code,
                p_name,
                CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
                p_level,
                p_maxgrantablelevel,
                COALESCE(p_caninvite, FALSE),
                COALESCE(p_canpromoteband, FALSE),
                COALESCE(p_canseeteamband, FALSE),
                COALESCE(p_isownerrole, FALSE),
                COALESCE(p_displayrank, 0),
                COALESCE(p_isactive, TRUE),
                COALESCE(p_cancontribute, FALSE)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceRoleTypes"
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
          AND p.proname = 'spCreateSpaceRoleType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spUpdateSpaceRoleType
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceRoleType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceRoleType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceRoleType"(
    p_id UUID,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_level int DEFAULT NULL,
    p_maxgrantablelevel int DEFAULT NULL,
    p_caninvite BOOLEAN DEFAULT NULL,
    p_canpromoteband BOOLEAN DEFAULT NULL,
    p_canseeteamband BOOLEAN DEFAULT NULL,
    p_isownerrole BOOLEAN DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_cancontribute BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceRoleTypes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceRoleType"
    SET
        "Code" = COALESCE(p_code, "Code"),
        "Name" = COALESCE(p_name, "Name"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "Level" = COALESCE(p_level, "Level"),
        "MaxGrantableLevel" = COALESCE(p_maxgrantablelevel, "MaxGrantableLevel"),
        "CanInvite" = COALESCE(p_caninvite, "CanInvite"),
        "CanPromoteBand" = COALESCE(p_canpromoteband, "CanPromoteBand"),
        "CanSeeTeamBand" = COALESCE(p_canseeteamband, "CanSeeTeamBand"),
        "IsOwnerRole" = COALESCE(p_isownerrole, "IsOwnerRole"),
        "DisplayRank" = COALESCE(p_displayrank, "DisplayRank"),
        "IsActive" = COALESCE(p_isactive, "IsActive"),
        "CanContribute" = COALESCE(p_cancontribute, "CanContribute"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceRoleTypes"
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
          AND p.proname = 'spUpdateSpaceRoleType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Level", "MaxGrantableLevel", "CanInvite", "CanPromoteBand", "CanSeeTeamBand", "IsOwnerRole", "DisplayRank", "IsActive", "CanContribute") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Level", "MaxGrantableLevel", "CanInvite", "CanPromoteBand", "CanSeeTeamBand", "IsOwnerRole", "DisplayRank", "IsActive", "CanContribute") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceRoleType table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_role_type"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_role_type" ON "__mj_bizappscollaboration"."SpaceRoleType";

CREATE TRIGGER "trg_update_space_role_type"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceRoleType"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_role_type"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spDeleteSpaceRoleType
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceRoleType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceRoleType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceRoleType"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceRoleType"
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
          AND p.proname = 'spDeleteSpaceRoleType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceRoleType" TO "cdp_Integration"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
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
          AND t.relname = 'SpaceTypeStatus'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SpaceTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_type_status_space_type_id"
            ON "__mj_bizappscollaboration"."SpaceTypeStatus" ("SpaceTypeID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: vwSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Type Status
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceTypeStatus
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceTypeStatus"
AS
SELECT
    s.*,
    mjbizappscollaborationSpaceType_SpaceTypeID."Name" AS "SpaceType"
FROM
    "__mj_bizappscollaboration"."SpaceTypeStatus" AS s
LEFT OUTER JOIN
    "__mj_bizappscollaboration"."SpaceType" AS mjbizappscollaborationSpaceType_SpaceTypeID
  ON
    "s"."SpaceTypeID" = mjbizappscollaborationSpaceType_SpaceTypeID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceTypeStatus'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypeStatus'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus');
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
        AND tc.relname = 'vwSpaceTypeStatus'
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
                           AND tc.relname = 'vwSpaceTypeStatus'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceTypeStatus" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypeStatus'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypeStatus');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypeStatus" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceTypeStatus'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spCreateSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceTypeStatus
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceTypeStatus'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus"(
    p_id UUID DEFAULT NULL,
    p_spacetypeid UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(100) DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_readonly BOOLEAN DEFAULT NULL,
    p_visible BOOLEAN DEFAULT NULL,
    p_agentretrieval BOOLEAN DEFAULT NULL,
    p_canchangeafter BOOLEAN DEFAULT NULL,
    p_notifymembersonenter BOOLEAN DEFAULT NULL,
    p_isterminal BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypeStatus" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceTypeStatus"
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
            v_new_id,
            p_spacetypeid,
                p_code,
                p_name,
                p_sequence,
                COALESCE(p_isdefault, FALSE),
                COALESCE(p_readonly, FALSE),
                COALESCE(p_visible, TRUE),
                COALESCE(p_agentretrieval, TRUE),
                COALESCE(p_canchangeafter, TRUE),
                COALESCE(p_notifymembersonenter, FALSE),
                COALESCE(p_isterminal, FALSE)
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypeStatus"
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
          AND p.proname = 'spCreateSpaceTypeStatus'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceTypeStatus" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spUpdateSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceTypeStatus
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceTypeStatus'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus"(
    p_id UUID,
    p_spacetypeid UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(100) DEFAULT NULL,
    p_sequence int DEFAULT NULL,
    p_isdefault BOOLEAN DEFAULT NULL,
    p_readonly BOOLEAN DEFAULT NULL,
    p_visible BOOLEAN DEFAULT NULL,
    p_agentretrieval BOOLEAN DEFAULT NULL,
    p_canchangeafter BOOLEAN DEFAULT NULL,
    p_notifymembersonenter BOOLEAN DEFAULT NULL,
    p_isterminal BOOLEAN DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypeStatus" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceTypeStatus"
    SET
        "SpaceTypeID" = COALESCE(p_spacetypeid, "SpaceTypeID"),
        "Code" = COALESCE(p_code, "Code"),
        "Name" = COALESCE(p_name, "Name"),
        "Sequence" = COALESCE(p_sequence, "Sequence"),
        "IsDefault" = COALESCE(p_isdefault, "IsDefault"),
        "ReadOnly" = COALESCE(p_readonly, "ReadOnly"),
        "Visible" = COALESCE(p_visible, "Visible"),
        "AgentRetrieval" = COALESCE(p_agentretrieval, "AgentRetrieval"),
        "CanChangeAfter" = COALESCE(p_canchangeafter, "CanChangeAfter"),
        "NotifyMembersOnEnter" = COALESCE(p_notifymembersonenter, "NotifyMembersOnEnter"),
        "IsTerminal" = COALESCE(p_isterminal, "IsTerminal"),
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypeStatus"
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
          AND p.proname = 'spUpdateSpaceTypeStatus'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "Code", "Name", "Sequence", "IsDefault", "ReadOnly", "Visible", "AgentRetrieval", "CanChangeAfter", "NotifyMembersOnEnter", "IsTerminal") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "Code", "Name", "Sequence", "IsDefault", "ReadOnly", "Visible", "AgentRetrieval", "CanChangeAfter", "NotifyMembersOnEnter", "IsTerminal") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceTypeStatus" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "Code", "Name", "Sequence", "IsDefault", "ReadOnly", "Visible", "AgentRetrieval", "CanChangeAfter", "NotifyMembersOnEnter", "IsTerminal") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceTypeStatus table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type_status"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_type_status" ON "__mj_bizappscollaboration"."SpaceTypeStatus";

CREATE TRIGGER "trg_update_space_type_status"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceTypeStatus"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type_status"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spDeleteSpaceTypeStatus
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceTypeStatus
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceTypeStatus'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceTypeStatus"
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
          AND p.proname = 'spDeleteSpaceTypeStatus'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceTypeStatus" TO "cdp_UI"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceTypeStatus" TO "cdp_UI"';
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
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
          AND t.relname = 'SpaceType'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'TargetApplicationID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_space_type_target_application_id"
            ON "__mj_bizappscollaboration"."SpaceType" ("TargetApplicationID");
    END IF;
END
$$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: vwSpaceTypes
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Types
-----               SCHEMA:      __mj_bizappscollaboration
-----               BASE TABLE:  SpaceType
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappscollaboration"."vwSpaceTypes"
AS
SELECT
    s.*,
    MJApplication_TargetApplicationID."Name" AS "TargetApplication"
FROM
    "__mj_bizappscollaboration"."SpaceType" AS s
LEFT OUTER JOIN
    "${mjSchema}"."Application" AS MJApplication_TargetApplicationID
  ON
    "s"."TargetApplicationID" = MJApplication_TargetApplicationID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappscollaboration'
    AND c.relname = 'vwSpaceTypes'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypes'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypes');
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
        AND tc.relname = 'vwSpaceTypes'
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
                           AND tc.relname = 'vwSpaceTypes'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappscollaboration"."vwSpaceTypes" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappscollaboration', 'vwSpaceTypes', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappscollaboration'
        AND vc.relname = 'vwSpaceTypes'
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
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappscollaboration', 'vwSpaceTypes');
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
REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappscollaboration"."vwSpaceTypes" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypes" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypes" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT SELECT ON "__mj_bizappscollaboration"."vwSpaceTypes" TO "cdp_UI"';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = '__mj_bizappscollaboration'
          AND vc.relname = 'vwSpaceTypes'
          AND vc.relkind = 'v'
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE 'GRANT SELECT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_UI"';
        END IF;
    END IF;
END $$;

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spCreateSpaceType
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR SpaceType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spCreateSpaceType"(
    p_id UUID DEFAULT NULL,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_vocabulary varchar(50) DEFAULT NULL,
    p_discoverability varchar(20) DEFAULT NULL,
    p_joinmode varchar(20) DEFAULT NULL,
    p_messagingpanel BOOLEAN DEFAULT NULL,
    p_librarypanel BOOLEAN DEFAULT NULL,
    p_workpanel BOOLEAN DEFAULT NULL,
    p_defaultagentretrieval varchar(30) DEFAULT NULL,
    p_defaultband varchar(20) DEFAULT NULL,
    p_inviteapproval varchar(20) DEFAULT NULL,
    p_membercap_clear boolean DEFAULT false,
    p_membercap int DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_defaultallowparentassignees BOOLEAN DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass varchar(100) DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color varchar(50) DEFAULT NULL,
    p_serverdriverclass_clear boolean DEFAULT false,
    p_serverdriverclass varchar(255) DEFAULT NULL,
    p_uidriverclass_clear boolean DEFAULT false,
    p_uidriverclass varchar(255) DEFAULT NULL,
    p_spaceextensionentity_clear boolean DEFAULT false,
    p_spaceextensionentity varchar(255) DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration TEXT DEFAULT NULL,
    p_targetapplicationid_clear boolean DEFAULT false,
    p_targetapplicationid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypes" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappscollaboration"."SpaceType"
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
            v_new_id,
            p_code,
                p_name,
                CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
                p_vocabulary,
                COALESCE(p_discoverability, 'Hidden'),
                COALESCE(p_joinmode, 'InviteOnly'),
                COALESCE(p_messagingpanel, TRUE),
                COALESCE(p_librarypanel, FALSE),
                COALESCE(p_workpanel, FALSE),
                COALESCE(p_defaultagentretrieval, 'Included'),
                COALESCE(p_defaultband, 'Team'),
                COALESCE(p_inviteapproval, 'Approve'),
                CASE WHEN p_membercap_clear = true THEN NULL ELSE COALESCE(p_membercap, NULL) END,
                COALESCE(p_displayrank, 0),
                COALESCE(p_isactive, TRUE),
                COALESCE(p_defaultallowparentassignees, TRUE),
                CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, NULL) END,
                CASE WHEN p_color_clear = true THEN NULL ELSE COALESCE(p_color, NULL) END,
                CASE WHEN p_serverdriverclass_clear = true THEN NULL ELSE COALESCE(p_serverdriverclass, NULL) END,
                CASE WHEN p_uidriverclass_clear = true THEN NULL ELSE COALESCE(p_uidriverclass, NULL) END,
                CASE WHEN p_spaceextensionentity_clear = true THEN NULL ELSE COALESCE(p_spaceextensionentity, NULL) END,
                CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, NULL) END,
                CASE WHEN p_targetapplicationid_clear = true THEN NULL ELSE COALESCE(p_targetapplicationid, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypes"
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
          AND p.proname = 'spCreateSpaceType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spCreateSpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
    END IF;
END $$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spUpdateSpaceType
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR SpaceType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceType"(
    p_id UUID,
    p_code varchar(40) DEFAULT NULL,
    p_name varchar(200) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_vocabulary varchar(50) DEFAULT NULL,
    p_discoverability varchar(20) DEFAULT NULL,
    p_joinmode varchar(20) DEFAULT NULL,
    p_messagingpanel BOOLEAN DEFAULT NULL,
    p_librarypanel BOOLEAN DEFAULT NULL,
    p_workpanel BOOLEAN DEFAULT NULL,
    p_defaultagentretrieval varchar(30) DEFAULT NULL,
    p_defaultband varchar(20) DEFAULT NULL,
    p_inviteapproval varchar(20) DEFAULT NULL,
    p_membercap_clear boolean DEFAULT false,
    p_membercap int DEFAULT NULL,
    p_displayrank int DEFAULT NULL,
    p_isactive BOOLEAN DEFAULT NULL,
    p_defaultallowparentassignees BOOLEAN DEFAULT NULL,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass varchar(100) DEFAULT NULL,
    p_color_clear boolean DEFAULT false,
    p_color varchar(50) DEFAULT NULL,
    p_serverdriverclass_clear boolean DEFAULT false,
    p_serverdriverclass varchar(255) DEFAULT NULL,
    p_uidriverclass_clear boolean DEFAULT false,
    p_uidriverclass varchar(255) DEFAULT NULL,
    p_spaceextensionentity_clear boolean DEFAULT false,
    p_spaceextensionentity varchar(255) DEFAULT NULL,
    p_configuration_clear boolean DEFAULT false,
    p_configuration TEXT DEFAULT NULL,
    p_targetapplicationid_clear boolean DEFAULT false,
    p_targetapplicationid UUID DEFAULT NULL
) RETURNS SETOF "__mj_bizappscollaboration"."vwSpaceTypes" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappscollaboration"."SpaceType"
    SET
        "Code" = COALESCE(p_code, "Code"),
        "Name" = COALESCE(p_name, "Name"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "Vocabulary" = COALESCE(p_vocabulary, "Vocabulary"),
        "Discoverability" = COALESCE(p_discoverability, "Discoverability"),
        "JoinMode" = COALESCE(p_joinmode, "JoinMode"),
        "MessagingPanel" = COALESCE(p_messagingpanel, "MessagingPanel"),
        "LibraryPanel" = COALESCE(p_librarypanel, "LibraryPanel"),
        "WorkPanel" = COALESCE(p_workpanel, "WorkPanel"),
        "DefaultAgentRetrieval" = COALESCE(p_defaultagentretrieval, "DefaultAgentRetrieval"),
        "DefaultBand" = COALESCE(p_defaultband, "DefaultBand"),
        "InviteApproval" = COALESCE(p_inviteapproval, "InviteApproval"),
        "MemberCap" = CASE WHEN p_membercap_clear = true THEN NULL ELSE COALESCE(p_membercap, "MemberCap") END,
        "DisplayRank" = COALESCE(p_displayrank, "DisplayRank"),
        "IsActive" = COALESCE(p_isactive, "IsActive"),
        "DefaultAllowParentAssignees" = COALESCE(p_defaultallowparentassignees, "DefaultAllowParentAssignees"),
        "IconClass" = CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, "IconClass") END,
        "Color" = CASE WHEN p_color_clear = true THEN NULL ELSE COALESCE(p_color, "Color") END,
        "ServerDriverClass" = CASE WHEN p_serverdriverclass_clear = true THEN NULL ELSE COALESCE(p_serverdriverclass, "ServerDriverClass") END,
        "UIDriverClass" = CASE WHEN p_uidriverclass_clear = true THEN NULL ELSE COALESCE(p_uidriverclass, "UIDriverClass") END,
        "SpaceExtensionEntity" = CASE WHEN p_spaceextensionentity_clear = true THEN NULL ELSE COALESCE(p_spaceextensionentity, "SpaceExtensionEntity") END,
        "Configuration" = CASE WHEN p_configuration_clear = true THEN NULL ELSE COALESCE(p_configuration, "Configuration") END,
        "TargetApplicationID" = CASE WHEN p_targetapplicationid_clear = true THEN NULL ELSE COALESCE(p_targetapplicationid, "TargetApplicationID") END,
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
    SELECT * FROM "__mj_bizappscollaboration"."vwSpaceTypes"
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
          AND p.proname = 'spUpdateSpaceType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Vocabulary", "Discoverability", "JoinMode", "MessagingPanel", "LibraryPanel", "WorkPanel", "DefaultAgentRetrieval", "DefaultBand", "InviteApproval", "MemberCap", "DisplayRank", "IsActive", "DefaultAllowParentAssignees", "IconClass", "Color", "ServerDriverClass", "UIDriverClass", "SpaceExtensionEntity", "Configuration", "TargetApplicationID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "Code", "Name", "Description", "Vocabulary", "Discoverability", "JoinMode", "MessagingPanel", "LibraryPanel", "WorkPanel", "DefaultAgentRetrieval", "DefaultBand", "InviteApproval", "MemberCap", "DisplayRank", "IsActive", "DefaultAllowParentAssignees", "IconClass", "Color", "ServerDriverClass", "UIDriverClass", "SpaceExtensionEntity", "Configuration", "TargetApplicationID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceType table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_space_type" ON "__mj_bizappscollaboration"."SpaceType";

CREATE TRIGGER "trg_update_space_type"
BEFORE UPDATE ON "__mj_bizappscollaboration"."SpaceType"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappscollaboration"."fn_trg_update_space_type"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spDeleteSpaceType
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR SpaceType
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteSpaceType'
               AND pronamespace = '__mj_bizappscollaboration'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceType"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappscollaboration"."SpaceType"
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
          AND p.proname = 'spDeleteSpaceType'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spDeleteSpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappscollaboration"."SpaceType" TO "cdp_Integration"';
    END IF;
END $$;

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
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "OrganizationID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "OrganizationID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappscollaboration"."spUpdateSpace" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "SpaceTypeID", "ParentID", "Name", "Description", "OwnerID", "InheritsMembership", "AgentRetrieval", "StartedAt", "ClosedAt", "AllowParentAssignees", "PlannedCloseAt", "IconClass", "Color", "BackgroundImageURL", "Configuration", "StatusID", "ImageURL", "OrganizationID") ON TABLE "__mj_bizappscollaboration"."Space" TO "cdp_UI"';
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

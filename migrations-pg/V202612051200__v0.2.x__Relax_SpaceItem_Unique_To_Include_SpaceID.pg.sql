-- @mj-pg-provenance: split-bake v1 source=V202612051200__v0.2.x__Relax_SpaceItem_Unique_To_Include_SpaceID.sql source-sha256=e0d1d1bc4c8d5e46811c8a093a2a2e0b2847ffad969ba909cf91b306aab5a991 mode=baked
-- ============================================================================
-- MemberJunction PostgreSQL Migration
-- Migration: V202612051200__v0.2.x__Relax_SpaceItem_Unique_To_Include_SpaceID.pg.sql
-- Relaxes SpaceItem's unique constraint from (EntityID, RecordID) to
-- (SpaceID, EntityID, RecordID) so a record (such as MJ: Transcripts or
-- MJ: Notetaker Notes) can be deliberately shared into multiple spaces,
-- while preserving a non-unique (EntityID, RecordID) index for UI RLS seeks.
-- ============================================================================

SET search_path TO __mj_bizappscollaboration, public;
SET standard_conforming_strings = on;

ALTER TABLE __mj_bizappscollaboration."SpaceItem"
    DROP CONSTRAINT IF EXISTS "UQ_SpaceItem_Entity_Record";

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        INNER JOIN pg_class t ON t.oid = c.conrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappscollaboration'
          AND t.relname = 'SpaceItem'
          AND c.conname = 'UQ_SpaceItem_Space_Entity_Record'
    ) THEN
        ALTER TABLE __mj_bizappscollaboration."SpaceItem"
            ADD CONSTRAINT "UQ_SpaceItem_Space_Entity_Record"
            UNIQUE ("SpaceID", "EntityID", "RecordID");
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "IX_SpaceItem_Entity_Record"
    ON __mj_bizappscollaboration."SpaceItem" ("EntityID", "RecordID")
    INCLUDE ("SpaceID", "Band");

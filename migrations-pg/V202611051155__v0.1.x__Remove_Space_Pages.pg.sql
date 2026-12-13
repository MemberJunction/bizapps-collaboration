-- @mj-pg-provenance: split-bake v1 source=V202611051155__v0.1.x__Remove_Space_Pages.sql source-sha256=b7538bff9a6a95a4364c01f454971cf3ff10f542c7c0772ac7dbe6f051dd046e mode=baked
-- ============================================================================
-- PostgreSQL counterpart of migrations/V202611051155__v0.1.x__Remove_Space_Pages.sql
-- BizApps Collaboration: remove Space Pages
-- ============================================================================

SET search_path TO __mj_bizappscollaboration, public;
SET standard_conforming_strings = on;

-- Drop SpacePage CRUD functions (any overload signatures), view, trigger function, and table
DO $$
DECLARE
    v_fn RECORD;
BEGIN
    FOR v_fn IN
        SELECT p.oid::regprocedure AS sig
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = '__mj_bizappscollaboration'
           AND p.proname IN ('spDeleteSpacePage', 'spUpdateSpacePage', 'spCreateSpacePage')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || v_fn.sig || ' CASCADE';
    END LOOP;
END $$;

DROP VIEW IF EXISTS __mj_bizappscollaboration."vwSpacePages" CASCADE;
DROP TABLE IF EXISTS __mj_bizappscollaboration."SpacePage" CASCADE;
DROP FUNCTION IF EXISTS __mj_bizappscollaboration."fn_trg_update_space_page"() CASCADE;

-- Remove entity MJ_BizApps_Collaboration: Space Pages and its core metadata dependencies
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM ${mjSchema}."Entity"
         WHERE "ID" = 'efe52365-941e-4a5a-b6e3-6733013ec9e3'::UUID
    ) THEN
        PERFORM ${mjSchema}."spDeleteEntityWithCoreDependencies"('efe52365-941e-4a5a-b6e3-6733013ec9e3'::UUID);
    END IF;
END $$;

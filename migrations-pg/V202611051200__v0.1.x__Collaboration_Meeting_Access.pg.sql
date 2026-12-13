-- @mj-pg-provenance: split-bake v1 source=V202611051200__v0.1.x__Collaboration_Meeting_Access.sql source-sha256=a0d536307d2fcf805476302055f66d58c6fc7c704e04fd2a691976db62f80153 mode=needs-hand-rebaked
-- ============================================================================
-- PostgreSQL counterpart of migrations/V202611051200__v0.1.x__Collaboration_Meeting_Access.sql
-- BizApps Collaboration: B23 One-walk SQL access function for Space Meetings
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS __mj_bizappscollaboration;
SET search_path TO __mj_bizappscollaboration, public;
SET standard_conforming_strings = on;

CREATE OR REPLACE FUNCTION __mj_bizappscollaboration."fnCollaborationMeetingAccess"(p_UserID UUID)
RETURNS TABLE (
    "MeetingID" UUID,
    "SeriesID" UUID,
    "SpaceID" UUID,
    "CanSeeTeam" BOOLEAN,
    "CanContribute" BOOLEAN
)
LANGUAGE sql
STABLE
AS $$
    WITH "LinkedSpaces" AS (
        SELECT
            ml."MeetingID",
            ml."SeriesID",
            a."SpaceID",
            a."CanSeeTeam",
            a."CanContribute"
        FROM __mj_bizappstasks."MeetingLink" AS ml
        INNER JOIN __mj_bizappscollaboration."fnCollaborationAccess"(p_UserID) AS a
            ON a."SpaceID" = (
                CASE
                    WHEN (CASE WHEN ml."RecordID" LIKE 'ID|%' THEN SUBSTRING(ml."RecordID" FROM 4 FOR 36) ELSE ml."RecordID" END)
                         ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                    THEN (CASE WHEN ml."RecordID" LIKE 'ID|%' THEN SUBSTRING(ml."RecordID" FROM 4 FOR 36) ELSE ml."RecordID" END)::UUID
                    ELSE NULL
                END
            )
        WHERE ml."EntityID" = '3648dc35-1dc4-4ed6-a1a6-5d87271a54db'::UUID
    ),
    "DirectAndSeriesMeetings" AS (
        SELECT
            ls."MeetingID",
            ls."SeriesID",
            ls."SpaceID",
            ls."CanSeeTeam",
            ls."CanContribute"
        FROM "LinkedSpaces" AS ls
        WHERE ls."MeetingID" IS NOT NULL

        UNION ALL

        SELECT
            NULL::UUID AS "MeetingID",
            ls."SeriesID",
            ls."SpaceID",
            ls."CanSeeTeam",
            ls."CanContribute"
        FROM "LinkedSpaces" AS ls
        WHERE ls."SeriesID" IS NOT NULL

        UNION ALL

        SELECT
            m."ID" AS "MeetingID",
            ls."SeriesID",
            ls."SpaceID",
            ls."CanSeeTeam",
            ls."CanContribute"
        FROM "LinkedSpaces" AS ls
        INNER JOIN __mj_bizappstasks."Meeting" AS m ON m."SeriesID" = ls."SeriesID"
        WHERE ls."SeriesID" IS NOT NULL
    )
    SELECT
        d."MeetingID",
        d."SeriesID",
        d."SpaceID",
        BOOL_OR(d."CanSeeTeam") AS "CanSeeTeam",
        BOOL_OR(d."CanContribute") AS "CanContribute"
    FROM "DirectAndSeriesMeetings" AS d
    LEFT JOIN __mj_bizappstasks."Meeting" AS m ON m."ID" = d."MeetingID"
    LEFT JOIN __mj_bizappstasks."MeetingSeries" AS ms ON ms."ID" = d."SeriesID" AND d."MeetingID" IS NULL
    WHERE
        (
            d."MeetingID" IS NOT NULL
            AND (
                m."Visibility" = 'Standard'
                OR EXISTS (
                    SELECT 1
                    FROM __mj_bizappstasks."MeetingAttendee" AS ma
                    WHERE ma."MeetingID" = d."MeetingID"
                      AND ma."UserID" = p_UserID
                )
            )
        )
        OR
        (
            d."MeetingID" IS NULL
            AND d."SeriesID" IS NOT NULL
            AND (
                ms."Visibility" = 'Standard'
                OR EXISTS (
                    SELECT 1
                    FROM __mj_bizappstasks."MeetingSeriesAttendee" AS msa
                    WHERE msa."SeriesID" = d."SeriesID"
                      AND msa."UserID" = p_UserID
                )
                OR EXISTS (
                    SELECT 1
                    FROM __mj_bizappscommon."Person" AS p
                    WHERE p."ID" = ms."OrganizerPersonID"
                      AND p."LinkedUserID" = p_UserID
                )
            )
        )
    GROUP BY d."MeetingID", d."SeriesID", d."SpaceID";
$$;

COMMENT ON FUNCTION __mj_bizappscollaboration."fnCollaborationMeetingAccess"(UUID)
    IS 'One-walk reach function for meetings and series linked to spaces the caller reaches through fnCollaborationAccess.';

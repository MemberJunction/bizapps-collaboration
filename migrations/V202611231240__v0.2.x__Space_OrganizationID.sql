-- =============================================================================
-- Migration: V202611231240__v0.2.x__Space_OrganizationID.sql
--
-- An organization boundary on spaces. A host that serves more than one organization (an accreditor's accrediting
-- organizations, a federation's chapters) names the organization a space belongs to in Space.OrganizationID, a
-- MJ_BizApps_Common: Organizations row. Collaboration already depends on bizapps-common (mj-app.json), and SpaceMember
-- already refers to its People the same way.
--
-- A space's tree is one organization. The server refuses a sub-space of another organization (created or moved in),
-- a change of organization on a saved space, and an item moved to another organization's space. Here, the three
-- access functions every row filter reads stop a seat at a change of organization, the way they stop it at a sealed
-- space, so a row written around the server still reaches no one across the boundary:
--   - fnCollaborationAccess: a seat reaches a sub-space through inheritance only within its organization;
--   - fnCollaborationAncestorMembers: the roster above a space is read only within its organization;
--   - fnCollaborationSpaceAndAncestors: grants above a space apply only within its organization.
-- Their names, arguments and columns are unchanged (the published contract of the extensibility plan's section 11).
--
-- A space that names no organization behaves as before: NULL matches NULL, so a host that never sets the column sees
-- no change. Additive only.
-- =============================================================================

ALTER TABLE [${flyway:defaultSchema}].[Space]
    ADD [OrganizationID] UNIQUEIDENTIFIER NULL;
GO

ALTER TABLE [${flyway:defaultSchema}].[Space]
    ADD CONSTRAINT [FK_Space_Organization]
    FOREIGN KEY ([OrganizationID]) REFERENCES [__mj_BizAppsCommon].[Organization] ([ID]);
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, the value does not change once the space is saved, and a seat never reaches across a change of organization.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'OrganizationID';
GO

CREATE OR ALTER FUNCTION [${flyway:defaultSchema}].[fnCollaborationAccess](@UserID UNIQUEIDENTIFIER)
RETURNS @Access TABLE (
    SpaceID UNIQUEIDENTIFIER NOT NULL,
    CanSeeTeam BIT NOT NULL,
    CanInvite BIT NOT NULL,
    CanContribute BIT NOT NULL
)
AS
BEGIN
    ;WITH Direct AS (
        SELECT m.SpaceID,
               CAST(r.CanSeeTeamBand AS INT) AS CanSeeTeam,
               CAST(r.CanInvite AS INT) AS CanInvite,
               CAST(r.CanContribute AS INT) AS CanContribute,
               0 AS Steps,
               CAST(CONVERT(varchar(36), m.SpaceID) AS varchar(max)) AS Path,
               st.ReadOnly,
               s.OrganizationID
        FROM [${flyway:defaultSchema}].[SpaceMember] AS m
        INNER JOIN [${flyway:defaultSchema}].[Space] AS s ON s.ID = m.SpaceID
        INNER JOIN [${flyway:defaultSchema}].[fnCollaborationSpaceStatuses]() AS st ON st.SpaceID = s.ID
        INNER JOIN [${flyway:defaultSchema}].[SpaceRoleType] AS r ON r.ID = m.SpaceRoleTypeID
        WHERE m.UserID = @UserID
          AND m.Status = N'Active'
          AND st.Visible = 1
    ),
    Reachable AS (
        SELECT SpaceID,
               CanSeeTeam,
               CASE WHEN ReadOnly = 1 THEN 0 ELSE CanInvite END AS CanInvite,
               CASE WHEN ReadOnly = 1 THEN 0 ELSE CanContribute END AS CanContribute,
               Steps,
               Path,
               OrganizationID
        FROM Direct

        UNION ALL

        SELECT child.ID,
               parent.CanSeeTeam,
               CASE WHEN cst.ReadOnly = 1 THEN 0 ELSE parent.CanInvite END,
               CASE WHEN cst.ReadOnly = 1 THEN 0 ELSE parent.CanContribute END,
               parent.Steps + 1,
               parent.Path + '/' + CONVERT(varchar(36), child.ID),
               child.OrganizationID
        FROM [${flyway:defaultSchema}].[Space] AS child
        INNER JOIN [${flyway:defaultSchema}].[fnCollaborationSpaceStatuses]() AS cst ON cst.SpaceID = child.ID
        INNER JOIN Reachable AS parent ON child.ParentID = parent.SpaceID
        WHERE child.InheritsMembership = 1
          AND parent.Steps < 32
          AND parent.Path NOT LIKE '%' + CONVERT(varchar(36), child.ID) + '%'
          AND cst.Visible = 1
          AND (child.OrganizationID = parent.OrganizationID OR (child.OrganizationID IS NULL AND parent.OrganizationID IS NULL))
    )
    INSERT INTO @Access (SpaceID, CanSeeTeam, CanInvite, CanContribute)
    SELECT SpaceID, CAST(CanSeeTeam AS BIT), CAST(CanInvite AS BIT), CAST(CanContribute AS BIT)
    FROM (
        SELECT SpaceID, CanSeeTeam, CanInvite, CanContribute,
               ROW_NUMBER() OVER (PARTITION BY SpaceID ORDER BY Steps) AS rn
        FROM Reachable
    ) AS ranked
    WHERE rn = 1
    OPTION (MAXRECURSION 32);

    RETURN;
END;
GO

CREATE OR ALTER FUNCTION [${flyway:defaultSchema}].[fnCollaborationAncestorMembers](@UserID UNIQUEIDENTIFIER)
RETURNS @Members TABLE (
    MemberID UNIQUEIDENTIFIER NOT NULL,
    UserID UNIQUEIDENTIFIER NOT NULL,
    SpaceID UNIQUEIDENTIFIER NOT NULL
)
AS
BEGIN
    ;WITH AncestorWalk AS (
        SELECT p.ID AS AncestorSpaceID,
               1 AS Steps,
               CAST(CONVERT(varchar(36), s.ID) + '/' + CONVERT(varchar(36), p.ID) AS varchar(max)) AS Path
        FROM [${flyway:defaultSchema}].[Space] AS s
        INNER JOIN [${flyway:defaultSchema}].[fnCollaborationAccess](@UserID) AS a ON a.SpaceID = s.ID
        INNER JOIN [${flyway:defaultSchema}].[fnCollaborationSpaceStatuses]() AS sst ON sst.SpaceID = s.ID
        INNER JOIN [${flyway:defaultSchema}].[Space] AS p ON p.ID = s.ParentID
        INNER JOIN [${flyway:defaultSchema}].[fnCollaborationSpaceStatuses]() AS pst ON pst.SpaceID = p.ID
        WHERE s.AllowParentAssignees = 1
          AND s.InheritsMembership = 1
          AND sst.ReadOnly = 0
          AND pst.Visible = 1
          AND (s.OrganizationID = p.OrganizationID OR (s.OrganizationID IS NULL AND p.OrganizationID IS NULL))

        UNION ALL

        SELECT gp.ID,
               w.Steps + 1,
               w.Path + '/' + CONVERT(varchar(36), gp.ID)
        FROM AncestorWalk AS w
        INNER JOIN [${flyway:defaultSchema}].[Space] AS cur ON cur.ID = w.AncestorSpaceID
        INNER JOIN [${flyway:defaultSchema}].[Space] AS gp ON gp.ID = cur.ParentID
        INNER JOIN [${flyway:defaultSchema}].[fnCollaborationSpaceStatuses]() AS gpst ON gpst.SpaceID = gp.ID
        WHERE cur.InheritsMembership = 1
          AND w.Steps < 32
          AND w.Path NOT LIKE '%' + CONVERT(varchar(36), gp.ID) + '%'
          AND gpst.Visible = 1
          AND (cur.OrganizationID = gp.OrganizationID OR (cur.OrganizationID IS NULL AND gp.OrganizationID IS NULL))
    )
    INSERT INTO @Members (MemberID, UserID, SpaceID)
    SELECT DISTINCT m.ID, m.UserID, m.SpaceID
    FROM [${flyway:defaultSchema}].[SpaceMember] AS m
    INNER JOIN AncestorWalk AS w ON w.AncestorSpaceID = m.SpaceID
    WHERE m.Status = N'Active';

    RETURN;
END;
GO

CREATE OR ALTER FUNCTION [${flyway:defaultSchema}].[fnCollaborationSpaceAndAncestors](@UserID UNIQUEIDENTIFIER)
RETURNS TABLE
AS
RETURN
(
    WITH Chain AS (
        SELECT a.SpaceID AS SpaceID, 0 AS Steps
        FROM [${flyway:defaultSchema}].[fnCollaborationAccess](@UserID) AS a

        UNION ALL

        SELECT s.ParentID, c.Steps + 1
        FROM Chain AS c
        INNER JOIN [${flyway:defaultSchema}].[Space] AS s ON s.ID = c.SpaceID
        INNER JOIN [${flyway:defaultSchema}].[Space] AS p ON p.ID = s.ParentID
        WHERE c.Steps < 32
          AND (s.OrganizationID = p.OrganizationID OR (s.OrganizationID IS NULL AND p.OrganizationID IS NULL))
    )
    SELECT DISTINCT SpaceID FROM Chain
);
GO

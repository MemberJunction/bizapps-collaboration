-- =============================================================================
-- Migration: V202612081140__v6.3.x__Space_OrganizationID.sql
--
-- An organization boundary on spaces. A host that serves more than one organization (an accreditor's accrediting
-- organizations, a federation's chapters) names the organization a space belongs to in Space.OrganizationID, a
-- MJ_BizApps_Common: Organizations row. Collaboration already depends on bizapps-common (mj-app.json), and SpaceMember
-- already refers to its People the same way.
--
-- A space's tree is one organization. The server refuses a sub-space of another organization (created or moved in),
-- a change of organization on a saved space, and an item moved to another organization's space. Record Access
-- (V202612080930) maintains the Membership closure from Space.ParentID, so it follows a tree and therefore stays
-- within one organization; there is no access function to change.
--
-- A space that names no organization behaves as before. Additive only.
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
    @value = N'The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space''s tree is one organization: a sub-space carries its parent''s, and the value does not change once the space is saved.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'OrganizationID';
GO

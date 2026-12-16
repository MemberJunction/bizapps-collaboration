-- =============================================================================
-- Migration: V202612152210__v7.0.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql
-- Adds Space/SpaceType/SpaceMember schema support for:
--   1. Priorities, Objectives / OKRs / Key Results, and KPI targets
--   2. Outlook / Teams / Google calendar sync bindings
--   3. Assistant indexing policy ('Included' / 'Self Only' / 'Excluded') defaults and overrides
--   4. Contact privacy levels and participant email visibility controls
-- =============================================================================

-- 1. Space additions
ALTER TABLE [${flyway:defaultSchema}].[Space]
    ADD [PriorityLevel] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_Space_PriorityLevel] DEFAULT (N'Normal'),
        [ObjectiveSummary] NVARCHAR(500) COLLATE SQL_Latin1_General_CP1_CI_AS NULL,
        [KpiTargetSummary] NVARCHAR(500) COLLATE SQL_Latin1_General_CP1_CI_AS NULL,
        [CalendarSyncProvider] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_Space_CalendarSyncProvider] DEFAULT (N'None'),
        [CalendarSyncBindingID] NVARCHAR(450) COLLATE SQL_Latin1_General_CP1_CI_AS NULL,
        [AssistantIndexingPolicy] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_Space_AssistantIndexingPolicy] DEFAULT (N'Included'),
        [ContactPrivacyLevel] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_Space_ContactPrivacyLevel] DEFAULT (N'Standard'),
        CONSTRAINT [CK_Space_PriorityLevel]
            CHECK ([PriorityLevel] = N'Low' OR [PriorityLevel] = N'Normal' OR [PriorityLevel] = N'High' OR [PriorityLevel] = N'Critical'),
        CONSTRAINT [CK_Space_CalendarSyncProvider]
            CHECK ([CalendarSyncProvider] = N'None' OR [CalendarSyncProvider] = N'Outlook' OR [CalendarSyncProvider] = N'Teams' OR [CalendarSyncProvider] = N'Google'),
        CONSTRAINT [CK_Space_AssistantIndexingPolicy]
            CHECK ([AssistantIndexingPolicy] = N'Included' OR [AssistantIndexingPolicy] = N'Self Only' OR [AssistantIndexingPolicy] = N'Excluded'),
        CONSTRAINT [CK_Space_ContactPrivacyLevel]
            CHECK ([ContactPrivacyLevel] = N'Standard' OR [ContactPrivacyLevel] = N'Team Only' OR [ContactPrivacyLevel] = N'Private');
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Execution priority tier for the space (Low, Normal, High, or Critical).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'PriorityLevel';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Summary of top-level objectives and OKRs / Key Results anchored to this space.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'ObjectiveSummary';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Summary of KPI targets and measurable outcomes tracked for this space.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'KpiTargetSummary';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'CalendarSyncProvider';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'CalendarSyncBindingID';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Assistant indexing policy governing vector/search scope: Included (included across ancestor/peer retrieval), Self Only (indexed only when querying this space directly), or Excluded (excluded from assistant indexing).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'AssistantIndexingPolicy';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Contact privacy visibility policy for members in this space (Standard, Team Only, or Private).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'ContactPrivacyLevel';
GO

-- 2. SpaceType defaults
ALTER TABLE [${flyway:defaultSchema}].[SpaceType]
    ADD [DefaultAssistantIndexingPolicy] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_SpaceType_DefaultAssistantIndexingPolicy] DEFAULT (N'Included'),
        [DefaultContactPrivacyLevel] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_SpaceType_DefaultContactPrivacyLevel] DEFAULT (N'Standard'),
        CONSTRAINT [CK_SpaceType_DefaultAssistantIndexingPolicy]
            CHECK ([DefaultAssistantIndexingPolicy] = N'Included' OR [DefaultAssistantIndexingPolicy] = N'Self Only' OR [DefaultAssistantIndexingPolicy] = N'Excluded'),
        CONSTRAINT [CK_SpaceType_DefaultContactPrivacyLevel]
            CHECK ([DefaultContactPrivacyLevel] = N'Standard' OR [DefaultContactPrivacyLevel] = N'Team Only' OR [DefaultContactPrivacyLevel] = N'Private');
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Default AssistantIndexingPolicy applied when creating new spaces of this type (Included, Self Only, or Excluded).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceType',
    @level2type = N'COLUMN', @level2name = N'DefaultAssistantIndexingPolicy';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, Team Only, or Private).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceType',
    @level2type = N'COLUMN', @level2name = N'DefaultContactPrivacyLevel';
GO

-- 3. SpaceMember contact privacy overrides
ALTER TABLE [${flyway:defaultSchema}].[SpaceMember]
    ADD [ContactPrivacyMode] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_SpaceMember_ContactPrivacyMode] DEFAULT (N'Inherit'),
        [HideContactEmailFromParticipants] BIT NOT NULL
            CONSTRAINT [DF_SpaceMember_HideContactEmailFromParticipants] DEFAULT ((0)),
        CONSTRAINT [CK_SpaceMember_ContactPrivacyMode]
            CHECK ([ContactPrivacyMode] = N'Inherit' OR [ContactPrivacyMode] = N'Team Only' OR [ContactPrivacyMode] = N'Private');
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Member-level contact privacy override within the space (Inherit, Team Only, or Private).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceMember',
    @level2type = N'COLUMN', @level2name = N'ContactPrivacyMode';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceMember',
    @level2type = N'COLUMN', @level2name = N'HideContactEmailFromParticipants';
GO






















































-- =============================================================================
-- CODE GEN RUN
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

/* SQL text to update existing entities from schema */
EXEC [${mjSchema}].[spUpdateExistingEntitiesFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* Seed Hierarchy.IsHierarchy on legacy self-referencing FK MJ_BizApps_Collaboration: Spaces.ParentID */
UPDATE [${mjSchema}].[EntityField]
                         SET [Configuration] = '{"Hierarchy":{"IsHierarchy":true}}'
                         WHERE [ID] = '5948F19F-70AA-49F4-BB6B-1FB059507477' AND ([Configuration] IS NULL OR [Configuration] = '');

/* SQL text to insert 11 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '511209d7-0094-4aa9-a563-fd12a33a6f4a' OR (EntityID = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND Name = 'DefaultAssistantIndexingPolicy')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '511209d7-0094-4aa9-a563-fd12a33a6f4a',
            '01596359-EC4B-449C-BA16-316DE4B92A4E', -- Entity: MJ_BizApps_Collaboration: Space Types
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E'),
            'DefaultAssistantIndexingPolicy',
            'Default Assistant Indexing Policy',
            'Default AssistantIndexingPolicy applied when creating new spaces of this type (Included, Self Only, or Excluded).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'Included',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'f5c82984-7bf7-4801-8893-2222f1515e3a' OR (EntityID = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND Name = 'DefaultContactPrivacyLevel')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'f5c82984-7bf7-4801-8893-2222f1515e3a',
            '01596359-EC4B-449C-BA16-316DE4B92A4E', -- Entity: MJ_BizApps_Collaboration: Space Types
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E'),
            'DefaultContactPrivacyLevel',
            'Default Contact Privacy Level',
            'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, Team Only, or Private).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'Standard',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '0f0607f8-7ef2-4fc5-8c79-1901bf7f2130' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'PriorityLevel')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '0f0607f8-7ef2-4fc5-8c79-1901bf7f2130',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'PriorityLevel',
            'Priority Level',
            'Execution priority tier for the space (Low, Normal, High, or Critical).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'Normal',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '60d07802-6274-45c7-9b3b-13640e7c3ddb' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ObjectiveSummary')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '60d07802-6274-45c7-9b3b-13640e7c3ddb',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ObjectiveSummary',
            'Objective Summary',
            'Summary of top-level objectives and OKRs / Key Results anchored to this space.',
            'nvarchar',
            1000,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'e456c712-e684-46da-b359-862ce0945251' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'KpiTargetSummary')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'e456c712-e684-46da-b359-862ce0945251',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'KpiTargetSummary',
            'Kpi Target Summary',
            'Summary of KPI targets and measurable outcomes tracked for this space.',
            'nvarchar',
            1000,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '1ab7c83d-8bbf-41c6-bde4-b5f2baa45072' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'CalendarSyncProvider')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '1ab7c83d-8bbf-41c6-bde4-b5f2baa45072',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'CalendarSyncProvider',
            'Calendar Sync Provider',
            'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'None',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'ed6ff111-2129-46e4-9b9c-2a3257065afd' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'CalendarSyncBindingID')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'ed6ff111-2129-46e4-9b9c-2a3257065afd',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'CalendarSyncBindingID',
            'Calendar Sync Binding ID',
            'External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.',
            'nvarchar',
            900,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'd087dc8d-ab37-4fcb-9872-3f84383a1567' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'AssistantIndexingPolicy')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'd087dc8d-ab37-4fcb-9872-3f84383a1567',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'AssistantIndexingPolicy',
            'Assistant Indexing Policy',
            'Assistant indexing policy governing vector/search scope: Included (included across ancestor/peer retrieval), Self Only (indexed only when querying this space directly), or Excluded (excluded from assistant indexing).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'Included',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'b65c5025-f4ca-4c9f-a38e-090c724bb254' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ContactPrivacyLevel')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'b65c5025-f4ca-4c9f-a38e-090c724bb254',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ContactPrivacyLevel',
            'Contact Privacy Level',
            'Contact privacy visibility policy for members in this space (Standard, Team Only, or Private).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'Standard',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'de74973c-b1e5-4e49-9eb2-b5a0b4ddb8fb' OR (EntityID = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND Name = 'ContactPrivacyMode')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'de74973c-b1e5-4e49-9eb2-b5a0b4ddb8fb',
            'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', -- Entity: MJ_BizApps_Collaboration: Space Members
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'),
            'ContactPrivacyMode',
            'Contact Privacy Mode',
            'Member-level contact privacy override within the space (Inherit, Team Only, or Private).',
            'nvarchar',
            40,
            0,
            0,
            0,
            'Inherit',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'd7f11100-a685-4cc6-8615-19615e50cdf3' OR (EntityID = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND Name = 'HideContactEmailFromParticipants')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'd7f11100-a685-4cc6-8615-19615e50cdf3',
            'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', -- Entity: MJ_BizApps_Collaboration: Space Members
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'),
            'HideContactEmailFromParticipants',
            'Hide Contact Email From Participants',
            'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.',
            'bit',
            1,
            1,
            0,
            0,
            '(0)',
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

/* SQL text to update existing entity fields from schema */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync entity unique keys (23 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('a3a1b71f-1b6b-4f59-83ee-8d9d5ee28eb1', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'UQ_SpaceType_Code', 'Code', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('e247e1b0-f748-446d-9afe-249c0140712b', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Default', 'SpaceTypeID', '([IsDefault]=(1))');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('d3882f53-aa94-4575-91ed-c158f2927360', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Code', 'SpaceTypeID,Code', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('0d4a4ac4-8f6d-44ca-b100-2fee2cfc2873', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Sequence', 'SpaceTypeID,Sequence', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('c82faee5-332e-4047-a863-775c9c3a879a', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Grant', 'SpaceID,UserID,GrantID', '([Kind]=N''Grant'')');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('2111aaa3-9a4d-40e4-831b-0daed9c9d36f', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Record', 'SpaceID,UserID,TargetEntityID,TargetRecordID', '([Kind]=N''Record'')');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('4442e7ab-f2a3-487e-93c1-6f70e917b4e2', '41165FEC-A52B-469A-A880-3B108C39A65E', 'UQ_SpaceItem_Space_Entity_Record', 'SpaceID,EntityID,RecordID', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('96f709c9-8705-4963-b7b3-c312a179f2ad', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Primary', 'SpaceID', '([IsPrimary]=(1))');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('39e27add-4ab1-48b6-aaa7-4a4cc54adde8', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_PrimaryPerType', 'SpaceTypeID,EntityID,RecordID', '([IsPrimary]=(1))');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('e831e598-eaff-444b-8ac1-bceb81deedff', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Space_Entity_Record_Role', 'SpaceID,EntityID,RecordID,Role', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('1c609696-5da2-423a-9826-10e3b3b69d30', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_App', 'Kind,TargetEntityID,TargetRecordID', '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('df87919a-cc19-4208-9999-91015f353fbd', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_App', 'Kind', '([IsDefault]=(1) AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('7802563c-1c4d-4267-894f-6e595bde494e', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Space', 'SpaceID', '([IsDefault]=(1) AND [SpaceID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('d3895f97-baf4-4e77-912d-4d2569bc86db', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Type', 'SpaceTypeID', '([IsDefault]=(1) AND [SpaceTypeID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('0b353916-0352-4954-a1ca-2fc698a386c5', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Space', 'SpaceID,Kind,TargetEntityID,TargetRecordID', '([SpaceID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('e1b261b4-b5bf-48db-aab8-776796049d5f', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Type', 'SpaceTypeID,Kind,TargetEntityID,TargetRecordID', '([SpaceTypeID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('6dfcf43a-a78c-4a17-a3ae-384a4d055b02', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource', 'ConversationDetailID,ContentSourceID', '([ContentSourceID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('63a77d2c-ca80-4021-9e7f-dc3d0c103e89', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem', 'ConversationDetailID,SpaceItemID', '([SpaceItemID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('5a72508a-90fa-4d14-bb23-5459ffa15aef', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'UQ_SpaceMember_Space_User', 'SpaceID,UserID', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('1df0cb97-a52f-4d79-98ea-7d8094d1af5b', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'UQ_SpaceNoticeWatermark_Space_User', 'SpaceID,UserID', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('a9fa044e-17d1-406f-b72d-61216073bc21', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Global_Cadence', 'UserID,Cadence', '([SpaceID] IS NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('0bd09090-f5c7-4ede-96d3-f5aa87f81929', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Space_Cadence', 'UserID,SpaceID,Cadence', '([SpaceID] IS NOT NULL)');
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('678d65a1-c2c0-4545-8f51-fb34bd463ddd', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'UQ_SpaceRoleType_Code', 'Code', NULL);

/* SQL text to sync entity indexes (100 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e5a4ecd7-0171-4a2a-b50d-5da448f55fa2', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '7b56df6e-302f-44d5-82d8-8f2f7975d8bb', ei.[ID], '0C007C4F-3020-465B-A756-05565FBBADC0', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '97216d78-18f4-43f0-89a4-5edd9b12bbb9', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'PK_SpaceType', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing.[Name] = 'PK_SpaceType');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6b6765db-4c1b-4678-a9f1-8c00fe642176', ei.[ID], '3A2EEDB6-3FB0-49A2-AD53-7ABBF5F1BB27', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei.[Name] = 'PK_SpaceType' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6750ddaa-70a3-4d90-923c-7cbe4dd631d3', '01596359-EC4B-449C-BA16-316DE4B92A4E', 'UQ_SpaceType_Code', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND existing.[Name] = 'UQ_SpaceType_Code');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1b4e23ec-d0f8-4af3-90ae-1efd8f1f6d0d', ei.[ID], '255C898B-8CA4-4C6F-950F-46397676F60C', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND ei.[Name] = 'UQ_SpaceType_Code' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '2e640660-cee9-4ad7-a2f2-32a8ad4e259b', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b52917bc-e5b5-4e40-848f-640f106e783b', ei.[ID], 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceTypeStatus_SpaceTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '972cdf27-a260-48b2-bd0e-61efc18ebfb2', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'PK_SpaceTypeStatus', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing.[Name] = 'PK_SpaceTypeStatus');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a8be8ef0-f0c7-4124-8ea3-70b12881e842', ei.[ID], '2748D3DC-84FD-453B-ABAC-0F9EBDD32CEF', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'PK_SpaceTypeStatus' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'd8777d44-00ee-478c-b218-397e4a6d749a', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Default', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([IsDefault]=(1))', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing.[Name] = 'UQ_SpaceTypeStatus_Default');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2019ab69-3f99-430d-a668-bc6ee3c8f68e', ei.[ID], 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'UQ_SpaceTypeStatus_Default' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '9bcf5022-42c3-4b50-8dc1-eb6b229dc071', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Code', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing.[Name] = 'UQ_SpaceTypeStatus_Type_Code');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2c714599-aa28-419c-b18b-12732bfa3ecb', ei.[ID], 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'UQ_SpaceTypeStatus_Type_Code' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '9a61a43a-f2c6-44f7-b7de-1235df7d17c7', ei.[ID], 'FE2FE2A2-B6B4-464D-A325-D9B1AA38AD2E', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'UQ_SpaceTypeStatus_Type_Code' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'f071eb35-206b-45f8-9338-598f86ae454a', '106DF2B5-DF08-48EE-A0E1-26C329DC0343', 'UQ_SpaceTypeStatus_Type_Sequence', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND existing.[Name] = 'UQ_SpaceTypeStatus_Type_Sequence');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd6e5dcd4-8503-40cd-aa3a-8c5b6ca17e7e', ei.[ID], 'CF239F2A-ECD3-4025-A1D3-BA2299AF289E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'UQ_SpaceTypeStatus_Type_Sequence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2338bc6a-0e67-4440-b960-047b307bd7e0', ei.[ID], '5E75EFBA-C997-40EC-A0A5-2836F845780B', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '106DF2B5-DF08-48EE-A0E1-26C329DC0343' AND ei.[Name] = 'UQ_SpaceTypeStatus_Type_Sequence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'f11442c9-e8bf-4f83-a423-53ee4252767a', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b28ca9f7-500b-4fd6-92b9-5328482acbaf', ei.[ID], '174948A1-7C29-4022-A28E-2408F55341BC', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1f55275c-304d-46a2-b0bc-de0877527b84', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4a6334b5-0d9e-41ae-8f50-e46b16eee22a', ei.[ID], '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'bca8279e-072d-4634-806d-c9091ca2263d', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'db4c16dd-8031-42d1-a414-1f0c874f8d0f', ei.[ID], '6851483E-7F66-4721-96FA-C929F5A4B360', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ea2bb2d2-246e-47ac-a3e5-c23241aa85cc', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a6930d20-7ebb-4321-aaac-3802324a0351', ei.[ID], '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cbf726e8-1ea5-4a29-a5c5-3d058074a469', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'PK_SpaceMemberPin', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'PK_SpaceMemberPin');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '290c3e54-0a62-4c79-b02d-fa029e042361', ei.[ID], 'E556A94C-DC78-47DA-9313-5F299A4B2840', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'PK_SpaceMemberPin' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '3c5b6eb7-ee4e-4b57-acd4-0207e80fe563', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Grant', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([Kind]=N''Grant'')', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'UQ_SpaceMemberPin_Grant');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '905bb2bf-5230-4e63-9206-f4be9c6f17e3', ei.[ID], '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Grant' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '08f0cb5d-615b-4a21-a9dd-3abab3676e9d', ei.[ID], '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Grant' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4a68eb6d-35f6-4262-ab6e-04acd8016462', ei.[ID], '174948A1-7C29-4022-A28E-2408F55341BC', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Grant' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '8a496aee-8a4e-4d2d-bd16-5c51689291de', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'UQ_SpaceMemberPin_Record', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([Kind]=N''Record'')', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'UQ_SpaceMemberPin_Record');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '965f22c5-678c-4efb-a09d-31a01395a1cf', ei.[ID], '7DDB7D3F-7DD6-44C2-8EC4-B941ADF567D7', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '66f09713-cf65-4aac-821d-8b439c7c7acd', ei.[ID], '8E465BEA-BC4D-4BDF-8D0E-ED1657E549B3', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '73ceb355-1cab-4a09-a4e0-feff26cbacb3', ei.[ID], '6851483E-7F66-4721-96FA-C929F5A4B360', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '9b9a2f78-404f-43c7-a709-0d85322198f9', ei.[ID], 'A4B6E207-6E4D-4650-8C58-BB70B2804594', NULL, 4, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'UQ_SpaceMemberPin_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6cfc4271-83d5-4e47-ae77-024dc9a6cc58', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '729fc3b1-4b5f-4704-933b-2865460b68d9', ei.[ID], 'B536E74F-D6BA-481F-B8DE-D2AB2619669B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ec32379f-a67e-415e-9069-f7ddc5b02261', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '3d573a2c-7312-4996-b532-810c147a83a3', ei.[ID], '83607058-BC03-4A4F-8283-064F88A6824E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cb4015f0-7f85-4d16-a73d-14333601d47b', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'IDX_AUTO_MJ_FKEY_ItemUse_UserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '3fd8c480-cb69-4bf4-b91e-0030a7004681', ei.[ID], 'E6794A01-1526-40A6-A1AE-BE4940B6A495', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'caa15208-e835-4560-8959-e5920cfd029e', '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', 'PK_ItemUse', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND existing.[Name] = 'PK_ItemUse');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '36f0f699-6e0b-4399-9068-68b3ce563b5b', ei.[ID], '933F62A7-C2E6-430A-B91B-348E77A991D9', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF' AND ei.[Name] = 'PK_ItemUse' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1b8e12d7-1297-485e-b1ae-3ff8123e2a10', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_OwnerID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Space_OwnerID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '9ce87680-27e0-4417-8933-ad393c663dae', ei.[ID], '99904068-14A3-4618-B955-20CA18EE5047', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Space_OwnerID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '26b4c2b3-ca34-4bb1-a13f-b435fa186297', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_ParentID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Space_ParentID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '02e885b0-9a34-4b01-a2e5-19011a238bc5', ei.[ID], '5948F19F-70AA-49F4-BB6B-1FB059507477', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Space_ParentID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e78cb907-b69c-42c9-9f24-570d2c589e98', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ad029195-41b9-40c4-96b1-641368dd81f5', ei.[ID], '63D37354-8FC7-4262-B12E-3A7929A14519', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '9710781d-3753-4c39-a506-a538a73db2d3', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'IDX_AUTO_MJ_FKEY_Space_StatusID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Space_StatusID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '635d7f7c-42db-4ead-b901-c3bfb9b73625', ei.[ID], '0AF47B63-DA30-4680-8091-E06BE3F2C0B5', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Space_StatusID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '388f1a5e-c3b6-4620-8bb6-8dbf25439e12', '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', 'PK_Space', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND existing.[Name] = 'PK_Space');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ed78f066-02ab-486d-b5b6-a3af24868a5b', ei.[ID], '2B846791-1E9F-4D9A-A270-071F9DA35B86', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND ei.[Name] = 'PK_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '01cf24cd-a2d2-4583-befe-ed53e9c7db03', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '408714ea-907b-4c5b-9d0a-206244b4c25e', ei.[ID], '0A0C811B-7A58-4B90-B5F9-A67D4D06C706', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '666fd6df-dbbb-4e0d-8b9d-e7c6cc429885', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6b9be231-4ce0-412e-9237-e99fc52f368a', ei.[ID], '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '8d4befc7-d953-46a4-943a-2b5f47d07656', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '50b3027c-164a-4676-8902-789869978fa6', ei.[ID], '311EF033-BF80-43B2-8BBB-7313D717F872', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6880ebc7-6622-4bac-b0be-c2bccf08376d', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '0caa62c2-0918-40a8-ae83-83dc54ea4f65', ei.[ID], 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'b06d6f17-df76-472d-9564-2dfe5afa461a', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_SpaceItem_EntityID_RecordUUID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IDX_SpaceItem_EntityID_RecordUUID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '40759d45-8080-42f8-9b1c-5000e45cef66', ei.[ID], '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f37f4319-dd22-457f-814e-d7cc86008cab', ei.[ID], '27884D1B-F49D-4B8D-A714-1507FB2EA16A', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f7199a57-8491-4f7d-9445-065842531969', ei.[ID], 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 3, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4d8e38cf-c33e-48b2-bd3f-2142277ce525', ei.[ID], 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', NULL, 4, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '77f9ff8b-080a-43c1-b0b6-a9a039f27548', ei.[ID], '0A0C811B-7A58-4B90-B5F9-A67D4D06C706', NULL, 5, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_SpaceItem_EntityID_RecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 5);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '43601d79-1f3d-4055-a682-315d67f5840c', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IX_SpaceItem_Entity_Record', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IX_SpaceItem_Entity_Record');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '198b4b72-1745-4fab-b7e7-f5e864138bab', ei.[ID], '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IX_SpaceItem_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b4102138-5c84-4a6e-9a38-259a562dfb83', ei.[ID], '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IX_SpaceItem_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'c7552bad-bb04-4418-8af9-17b7afba0d62', ei.[ID], 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 3, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IX_SpaceItem_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '79adc9fa-e3c7-44fe-84ac-72ca0f15958b', ei.[ID], 'D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5', NULL, 4, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IX_SpaceItem_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '41a32a94-70ae-4446-9fb4-aa8bc3954b36', '41165FEC-A52B-469A-A880-3B108C39A65E', 'PK_SpaceItem', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'PK_SpaceItem');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a33576d9-647a-4e5a-b4bf-9287568479e8', ei.[ID], 'DA6FF4EB-D3D4-4F9D-9853-0473A63AA885', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'PK_SpaceItem' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'c5186776-294a-4a57-ac62-30cb44f5fb72', '41165FEC-A52B-469A-A880-3B108C39A65E', 'UQ_SpaceItem_Space_Entity_Record', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'UQ_SpaceItem_Space_Entity_Record');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b84cfbce-dc65-4b9c-90ce-6680f61f4d04', ei.[ID], 'FDF9D0D3-4C4C-4FDB-AA2E-653007E2402E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'UQ_SpaceItem_Space_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '287a560d-0911-4e1e-9cb0-7bc4df79a02a', ei.[ID], '40B833D2-7D75-40E6-8405-6020A3238046', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'UQ_SpaceItem_Space_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4b1ca49d-40bd-42af-8527-0cf3ba84374b', ei.[ID], '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'UQ_SpaceItem_Space_Entity_Record' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '65709193-2469-4ef7-bfea-623c1591f050', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'fa65c662-9509-4f55-9371-3a1c08fd523a', ei.[ID], '06F163A0-715A-4648-BD10-E716BDB75B95', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '0e505f49-3428-4c25-a589-47f3c10c4309', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'c67796cf-718b-42e0-9728-e1a14feb1995', ei.[ID], '8C38B0D4-537D-427F-84C9-E79917F11B72', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'c4f732f4-5a4c-4183-b8d7-1ffa246cc5c4', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '0c93449c-a8b8-419c-93ce-acdbd853cfb3', ei.[ID], '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '625ab194-4ad8-4782-b145-ca3557d7ff0f', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'PK_SpaceChat', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'PK_SpaceChat');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b16b68b9-a57d-4cb0-870e-a9c2df89b939', ei.[ID], '5C95E84F-EABD-4A47-B67D-3FD86979EC07', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'PK_SpaceChat' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '5d7f4872-4052-4179-8eec-8efeb7ed260f', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '98636059-3385-46b5-b00c-6d270e098914', ei.[ID], 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ee50f333-ea94-4b98-8604-76c33d3f0912', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b74190c2-1ab3-46bb-806a-36c5201d7a16', ei.[ID], '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e5d845fa-0a4b-44f8-8f54-940802e0cfcd', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '84541845-bfb7-4a71-8f25-feb5ad4f19bc', ei.[ID], '0DDF6F20-20ED-4C75-B444-73206EB07BAE', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '9177a24f-9b8c-41e3-bb54-899f5b29a5a7', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'PK_SpaceAnchor', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'PK_SpaceAnchor');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4d977a0a-83b2-408e-bad7-396291c51471', ei.[ID], '6FC4047C-6D66-4FAC-8D60-D5791524572A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'PK_SpaceAnchor' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ada95dc8-0ba5-42fe-8840-98dbea634a40', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Primary', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([IsPrimary]=(1))', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'UQ_SpaceAnchor_Primary');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '23bc2cab-09bc-465f-ae59-fa457abe09df', ei.[ID], '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_Primary' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a5aed6ae-7b06-442d-834a-6911822c0d9f', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_PrimaryPerType', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([IsPrimary]=(1))', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'UQ_SpaceAnchor_PrimaryPerType');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a401e8f2-a719-4995-b2ab-94909c84db59', ei.[ID], '0DDF6F20-20ED-4C75-B444-73206EB07BAE', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_PrimaryPerType' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'e4777230-1ab3-4f0d-86e6-383e8e4790db', ei.[ID], 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_PrimaryPerType' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'caf992df-42b8-4f80-a0ff-a68eda138715', ei.[ID], '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_PrimaryPerType' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '32a5b1ae-16a4-4985-810d-5869db1f2d0b', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'UQ_SpaceAnchor_Space_Entity_Record_Role', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'UQ_SpaceAnchor_Space_Entity_Record_Role');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6f4ac6eb-bd85-48ac-a49a-3f50d072d16f', ei.[ID], '817B73B0-FFAC-455D-8893-7E10F469014B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b5c62ab7-375b-44b6-b42a-fd044e930691', ei.[ID], 'BFF04097-AE6C-4C41-8D7E-D48642B145D5', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8dfe23c6-c992-4a83-a9ca-a75c67e77fa1', ei.[ID], '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '0472c9cb-0cf5-4c12-9a75-b51d10d3dc69', ei.[ID], 'E7B101BF-C210-493D-9816-4ED9AD7156D0', NULL, 4, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'UQ_SpaceAnchor_Space_Entity_Record_Role' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cfc24994-be87-4afa-a8eb-2de98366f8a2', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '98a0b3e9-4e27-44ed-9e2f-a706c024f3ad', ei.[ID], '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'abac9af2-e98f-4766-acb2-f55927dfb26a', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'cf150406-76e4-4bad-85ef-9ade515b5723', ei.[ID], 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6ff54d6b-85aa-496b-854f-3ae7f60f1432', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'c990c601-fb33-48ee-b0cc-17943c8856b2', ei.[ID], 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '4026bd8a-d54a-4560-9929-5b159cabe671', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'PK_SpaceGrant', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'PK_SpaceGrant');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5a79c1ed-63aa-4a60-b0ea-ffca1b4d654b', ei.[ID], 'E32AEE83-1C7F-4021-9263-4870CC31AFEF', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'PK_SpaceGrant' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a647d43a-b8fc-4f36-9d8c-38a69a1068a1', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_App', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([SpaceTypeID] IS NULL AND [SpaceID] IS NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'UQ_SpaceGrant_App');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '18dfb4b6-8dcb-4996-8b5a-c91adfe38144', ei.[ID], 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_App' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '9506c5d5-edb5-4a6c-b8d0-ad6261f6a155', ei.[ID], 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_App' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '35f0c171-65a9-4e03-bfd2-1df42becedf1', ei.[ID], '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_App' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '863568d7-403e-41fd-8cd7-2e3162bf6e80', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_App', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([IsDefault]=(1) AND [SpaceTypeID] IS NULL AND [SpaceID] IS NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'UQ_SpaceGrant_DefaultAgent_App');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '193f3a7b-9b40-4e61-b283-c6eac677e2f6', ei.[ID], 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_DefaultAgent_App' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '0e0f48f6-1df3-4564-a348-347ee36a05b9', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Space', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([IsDefault]=(1) AND [SpaceID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'UQ_SpaceGrant_DefaultAgent_Space');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '0c114ba4-21d3-49a5-8bab-e1398c9c7165', ei.[ID], '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_DefaultAgent_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cecdf2e0-4c6a-492d-99f2-682529df17ea', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_DefaultAgent_Type', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([IsDefault]=(1) AND [SpaceTypeID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'UQ_SpaceGrant_DefaultAgent_Type');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'fa06e932-0740-4122-9315-87b26226bec9', ei.[ID], 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_DefaultAgent_Type' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '0272ab0c-92ed-4cd2-bda3-a0a44039ffbe', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Space', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([SpaceID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'UQ_SpaceGrant_Space');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '883bf5e1-0adb-4ed3-981d-dc52e5cc9992', ei.[ID], '0BC6C9F2-EAC4-4695-9A62-57A997CEE92A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '470cf2a7-179d-480c-bf73-9d8db4f6f6a4', ei.[ID], 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '171b29ee-e878-490d-ab54-08febb5d7391', ei.[ID], 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a9e35d71-34a6-4c8a-a850-461244226fa2', ei.[ID], '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 4, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1759b2cb-e210-4cd5-9cb3-cb21eaea061f', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'UQ_SpaceGrant_Type', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([SpaceTypeID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'UQ_SpaceGrant_Type');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '23997ac0-81e3-4565-bbf6-62541efbfc48', ei.[ID], 'F67EA75A-DDBB-4329-A306-00F95A0D3827', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Type' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '04773604-14e2-4343-afba-f53a07b4cf1f', ei.[ID], 'B6D77525-17FC-45C7-8F09-832D53239799', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Type' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '11cf3020-fc2d-4f4d-92c0-6cf90d228411', ei.[ID], 'DB82E528-4E7A-45DB-933B-CC7D5523053E', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Type' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5bda94ea-746d-459d-8d3c-737d04bb6945', ei.[ID], '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 4, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'UQ_SpaceGrant_Type' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a0ee70aa-6330-4cc7-b4de-2629bf9cc1d4', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd5cddd57-2c0a-4f76-a629-7b479960c9ac', ei.[ID], 'B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a5ad06d4-0578-4784-804e-e7e3b50e67df', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2468105b-ebd3-4d4e-b6d8-7ac56ddb26e2', ei.[ID], 'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a8d06267-3837-4896-929c-3c8e1ffd5d31', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'e7077965-3b49-4fc8-9945-fb0fea4ae84f', ei.[ID], 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '01739e1e-3f8b-4550-a198-94a628f51a5d', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1eb6b859-d784-441b-9cdf-02eec45aec39', ei.[ID], 'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ed433bcd-75ee-43d1-94e2-c7e690f63d8a', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'c4f97a44-9641-4ec1-ab62-6f43e905157f', ei.[ID], 'B1000003-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'da2645bb-ee15-4e86-a8c3-50cd1657818e', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2e4cd674-c192-4882-bd15-42cb40bbfe5f', ei.[ID], 'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '93ce5300-2b04-45cc-8bad-26aeafd69833', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6eb5400e-dfde-4e8d-88d5-d97db27d7afe', ei.[ID], 'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '22669a57-ae48-4dde-8263-a9c4c75884d7', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '3831b2a8-181c-44a6-8754-320f5f8d9b55', ei.[ID], 'B1000010-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '4bdf0d55-6944-40b8-ace2-64d603b7d559', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_ConversationDetail', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IX_SpaceAgentSourceReceipt_ConversationDetail');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5c44636a-294d-4006-a51e-198c2f86b4e0', ei.[ID], 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5de2d6ce-6319-4d83-9606-705eb55f79d2', ei.[ID], 'B1000015-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b8deec1f-c759-4834-a611-b68741e87524', ei.[ID], 'B1000022-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_ConversationDetail' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e29f662d-ca78-4408-ace5-1cca858b2f31', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_OriginatingScope', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IX_SpaceAgentSourceReceipt_OriginatingScope');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '336fc4f3-75f4-4125-93c2-8605c34a0ef1', ei.[ID], 'B1000030-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_OriginatingScope' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b05473f4-5d13-4138-82bc-5c85c489afa1', ei.[ID], 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_OriginatingScope' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '196ddb60-e795-4e77-af21-09c85e37a1da', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IX_SpaceAgentSourceReceipt_Space_Band', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IX_SpaceAgentSourceReceipt_Space_Band');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'e02c108d-e590-4af2-b7a7-8081b63119e3', ei.[ID], 'B1000002-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '904dc8a8-294f-4a0b-85e6-491eafebc38f', ei.[ID], 'B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f65d1bca-394d-41f0-ab13-c84ce0a723ad', ei.[ID], 'B1000004-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IX_SpaceAgentSourceReceipt_Space_Band' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '339067bc-b896-4b2b-a771-8005818d4bde', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'PK_SpaceAgentSourceReceipt', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'PK_SpaceAgentSourceReceipt');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8231f85e-33e7-4a01-a8bd-499f8098d621', ei.[ID], 'B1000001-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'PK_SpaceAgentSourceReceipt' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '9b3156fb-c80e-4fa8-aa7d-7c1ce5a45a47', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([ContentSourceID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8de96fb9-fc78-4fdc-a766-6a863657e96c', ei.[ID], 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5f518dc3-88e6-4f0a-9b4e-16ee8bdb5673', ei.[ID], 'B1000009-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'UQ_SpaceAgentSourceReceipt_Detail_ContentSource' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '4bcd514d-29f5-4fc6-a85b-2bc8fc641911', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([SpaceItemID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '41f6448b-bbdb-47c6-8c68-72974ed52f87', ei.[ID], 'B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd44475ac-560e-4175-b856-562e6329952e', ei.[ID], 'B1000008-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'UQ_SpaceAgentSourceReceipt_Detail_SpaceItem' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '3d338553-1767-422b-bc93-387ab5483454', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '35117d02-f20c-43e9-9684-540e40b1883c', ei.[ID], '8D1219C0-03AB-4282-B12D-7F1C9264CC5A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_ShareNotice_ItemID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '110dc985-820f-4033-848d-efd05dcd2714', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '97e9d2d8-5e3e-4e25-a1a4-2d0a10486919', ei.[ID], 'C51F17DC-EE2A-44A2-B454-B1E8513F6FB7', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_ShareNotice_RecipientUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '32754636-be72-4922-88e4-ae55fccdfd64', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5b148ea6-7d23-4df6-89ed-11701e6b0198', ei.[ID], 'C51D518D-D106-4403-857A-9C2F9C59E53F', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_ShareNotice_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'db0077b6-d2b5-43b1-b58f-e340711e4e4a', 'AEC10B96-8D9E-485A-9AAF-968E3105B506', 'PK_ShareNotice', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND existing.[Name] = 'PK_ShareNotice');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8d8d906d-1aa7-47ea-b30d-7f54d46435c6', ei.[ID], '7C65C7AB-BD2A-4EF1-B7DD-27DB69C522ED', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'AEC10B96-8D9E-485A-9AAF-968E3105B506' AND ei.[Name] = 'PK_ShareNotice' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '45d2bfa6-4a2a-435d-894a-fbcdf9dcc379', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '45a90a05-eb6c-4d12-a13e-985a613db821', ei.[ID], '1522BBFC-D0C2-4E5F-9C71-B2A3459A8A35', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '2b799149-9ad0-4dbb-92af-c94298c7fffb', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'dea9aeb4-0e08-4b1f-9b10-7dc255bdb888', ei.[ID], '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '5cb7b482-5cf2-4e9c-8870-af54d685ce94', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1bb9d235-2fe5-43f6-90d9-a196aa580f61', ei.[ID], '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '91755989-38bc-4b76-a31f-5c415231528e', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2193b7e6-ffcf-41d4-943d-10bf49ba484b', ei.[ID], '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1591417f-118f-4893-af56-3c9e598ec519', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IX_SpaceMember_UserID_Status_Cover', 'BTree', 'NONCLUSTERED', 0, 0, 0, '([Status]=N''Active'')', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'IX_SpaceMember_UserID_Status_Cover');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5ece86cd-759d-46e4-934b-9aa293a53376', ei.[ID], '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IX_SpaceMember_UserID_Status_Cover' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f481faa4-2dd1-4e01-9213-7fcdd0f68820', ei.[ID], '0E14CF05-6787-4C37-88D8-25C8D644436C', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IX_SpaceMember_UserID_Status_Cover' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '592291f2-3aba-4df8-8376-9a6fb4622b83', ei.[ID], '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 3, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IX_SpaceMember_UserID_Status_Cover' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '57e3f851-126d-4a32-a039-5153201d22b0', ei.[ID], '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 4, 'Include', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IX_SpaceMember_UserID_Status_Cover' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e2e630d1-efbf-4194-90cf-e87db5c88dff', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'PK_SpaceMember', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'PK_SpaceMember');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8182cc7e-2b1c-4fb6-a145-a9b1bfb5464e', ei.[ID], '4AAFFF81-8843-40B3-BD77-47BD577D1662', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'PK_SpaceMember' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'd36b1a1d-6464-4834-8db8-7dedec97aaeb', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'UQ_SpaceMember_Space_User', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'UQ_SpaceMember_Space_User');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8a6a25a8-96f8-434b-9a4c-80aa8912a86c', ei.[ID], '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'UQ_SpaceMember_Space_User' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b0bfc01c-5c44-40b8-91c0-debce05987e8', ei.[ID], '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'UQ_SpaceMember_Space_User' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '927f9bf4-c519-4316-acd1-ebe27d84d078', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '93e5575d-b518-47a7-a930-29b9acd1d3ee', ei.[ID], '51C8F841-53DC-4021-95AF-019317D0B7BA', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'd1f5e879-c4ff-450a-ba6b-a642de5cc985', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '3c879c26-673f-4211-a912-4bfa2855a4e8', ei.[ID], '2C525DBC-BFF7-47A5-9619-BC9251DBEFE1', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e730cfef-36e8-4b2f-b8b4-034e6f7d428f', 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', 'PK_SpaceNote', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND existing.[Name] = 'PK_SpaceNote');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f99e7b7f-eaba-4303-b8c8-b25dcce1d301', ei.[ID], 'BDCA0BA4-C979-4CC3-B1DD-3582495E0906', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9' AND ei.[Name] = 'PK_SpaceNote' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '29507d87-67a2-4b0a-a8ea-5795ed941273', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '70daedf9-e562-4207-8a50-7cca73a3bdd9', ei.[ID], 'E8A10003-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '22d135e3-5e59-418a-847c-650d3f24d0cb', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '906f55d1-7b23-440e-8946-e908a7270257', ei.[ID], 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '21ebd651-98c1-4145-a281-82aaef379a4e', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1a4450a6-d9f5-437f-865c-e518c02c6475', ei.[ID], 'E8A10008-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ab9fdeaf-0591-4da9-a920-eaab6e33c562', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IX_SpaceNoticeEvent_EventTimestamp_ID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ceb058ff-6f71-4409-b4ee-0f2d4d4e02b0', ei.[ID], 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '45e575e4-3792-4064-8b57-752ca23e8165', ei.[ID], 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'aa551c08-0a6f-4ed5-82df-ab85f1244cc8', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '7afb8997-f753-414c-9f98-481f8bc32388', ei.[ID], 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'e7324c82-2712-4f8b-9ef8-bab4df80df32', ei.[ID], 'E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'eeb1232e-251a-4a93-8353-6f5fd46f332c', ei.[ID], 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '96dedf12-ea6b-4e3f-9df5-57e9bdeb2e48', ei.[ID], 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 4, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_Band_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '56392284-6acc-4f75-843e-eabe4bb55bb5', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '83abf074-eac0-4d2f-bb61-6863cc64cbb1', ei.[ID], 'E8A10002-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1caeba88-26b1-4e12-87bf-8bfb6504cd16', ei.[ID], 'E8A10011-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2829b763-8aa3-485c-ba28-50f0715d3018', ei.[ID], 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IX_SpaceNoticeEvent_Space_EventTimestamp_ID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'd74df028-95a0-4955-bcd0-7706c4eb9946', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'PK_SpaceNoticeEvent', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'PK_SpaceNoticeEvent');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '7699d556-0c00-4df1-a6c1-927cbdf70b3c', ei.[ID], 'E8A10001-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'PK_SpaceNoticeEvent' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '3f47eb58-9d75-425b-a927-ce62de33d44d', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'fb1471c7-5dec-4124-9cea-0c6d1db8f84e', ei.[ID], 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1252f85c-bc8d-40ff-a0b9-19b5ae3d51e3', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'dcd3b615-62e0-465c-87de-b63a42747b5d', ei.[ID], 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeWatermark_UserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'c2102592-1b93-4459-a6ea-90bc0397249b', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'IX_SpaceNoticeWatermark_User_Space', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing.[Name] = 'IX_SpaceNoticeWatermark_User_Space');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'e73958d0-b0d1-4fb3-8fc8-8daf45accc00', ei.[ID], 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'IX_SpaceNoticeWatermark_User_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5505cebc-476f-48e8-8490-98e307c89c2a', ei.[ID], 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'IX_SpaceNoticeWatermark_User_Space' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '29b6112d-782f-44eb-be4d-2824d1a73dc0', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'PK_SpaceNoticeWatermark', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing.[Name] = 'PK_SpaceNoticeWatermark');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1aba0f25-9f09-4f67-9d01-85ede71b7fc2', ei.[ID], 'E8A20001-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'PK_SpaceNoticeWatermark' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cf5468bb-f14d-4fb9-b130-a4aa7cd5ff3f', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', 'UQ_SpaceNoticeWatermark_Space_User', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND existing.[Name] = 'UQ_SpaceNoticeWatermark_Space_User');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '417d387a-eba5-4f39-a155-59b01f9b3118', ei.[ID], 'E8A20002-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'UQ_SpaceNoticeWatermark_Space_User' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '3abb059c-b38d-410c-9cce-0e55123840e8', ei.[ID], 'E8A20003-4F50-4A6B-8C9D-0E1F2A3B4C52', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52' AND ei.[Name] = 'UQ_SpaceNoticeWatermark_Space_User' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '776a8012-c04d-4a21-95e2-86d943727be0', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '7e331fa8-3761-4372-a025-8fd43eab7453', ei.[ID], 'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a95f9793-2f20-4f52-aa26-bdb6b9be4352', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '46c64f5b-a7e0-4285-af53-30cb2c877968', ei.[ID], 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '7287addb-76c0-411e-b3c4-3f8c31be9349', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'PK_SpaceDigestCheckpoint', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing.[Name] = 'PK_SpaceDigestCheckpoint');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '0564d1a1-4d8f-4286-b3bb-383cb04bb80a', ei.[ID], 'E8A30001-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'PK_SpaceDigestCheckpoint' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6a879fa1-8293-4ef1-95fd-1f7b21186298', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Global_Cadence', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([SpaceID] IS NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing.[Name] = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8b1df38a-9a68-4c08-bbad-732df6434f06', ei.[ID], 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6d2ba1de-0f80-45fc-9998-01522ec19ca2', ei.[ID], 'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'UQ_SpaceDigestCheckpoint_User_Global_Cadence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1c373476-ba69-4318-bc74-d5d777ade548', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53', 'UQ_SpaceDigestCheckpoint_User_Space_Cadence', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([SpaceID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND existing.[Name] = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'fef994c7-0465-4999-9e25-ee8daf6beb3c', ei.[ID], 'E8A30002-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a01c7e22-55e6-4737-b0d6-2ac37c7ee850', ei.[ID], 'E8A30003-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd7eeb049-b022-4c68-b689-0b94156e7cd2', ei.[ID], 'E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53' AND ei.[Name] = 'UQ_SpaceDigestCheckpoint_User_Space_Cadence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '93d704b6-c031-44a4-b6cb-74c4f8a7fe16', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'PK_SpaceRoleType', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing.[Name] = 'PK_SpaceRoleType');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ee9776e6-bb78-4f7a-bdb1-48a2d21ddf15', ei.[ID], '3C16BF1B-DAA7-4CDF-9453-F94F75AA471B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei.[Name] = 'PK_SpaceRoleType' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '8c04c38c-6be2-4c1d-8cb7-74c69b6fc9fb', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'UQ_SpaceRoleType_Code', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing.[Name] = 'UQ_SpaceRoleType_Code');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '903c25b6-de9b-438c-aa08-3b8bb59907bb', ei.[ID], '1B1A2DD3-1307-41E3-9990-97E7870B3AD5', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei.[Name] = 'UQ_SpaceRoleType_Code' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync 8 entity field value row(s) for entity field ID E8A10004-4F50-4A6B-8C9D-0E1F2A3B4C51 */
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=1, [Source]='Check' WHERE ID='F9E10007-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=2, [Source]='Check' WHERE ID='F9E10006-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E10003-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E10004-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=5, [Source]='Check' WHERE ID='F9E10001-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=6, [Source]='Check' WHERE ID='F9E10002-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=7, [Source]='Check' WHERE ID='F9E10008-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=8, [Source]='Check' WHERE ID='F9E10005-4F50-4A6B-8C9D-0E1F2A3B4C51';

/* SQL text to sync 2 entity field value row(s) for entity field ID E8A10005-4F50-4A6B-8C9D-0E1F2A3B4C51 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E10009-4F50-4A6B-8C9D-0E1F2A3B4C51';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E10010-4F50-4A6B-8C9D-0E1F2A3B4C51';

/* SQL text to sync 4 entity field value row(s) for entity field ID E8A30004-4F50-4A6B-8C9D-0E1F2A3B4C53 */
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=1, [Source]='Check' WHERE ID='F9E30004-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=2, [Source]='Check' WHERE ID='F9E30001-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E30003-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=4, [Source]='Check' WHERE ID='F9E30002-4F50-4A6B-8C9D-0E1F2A3B4C53';

/* SQL text to sync 2 entity field value row(s) for entity field ID E8A30009-4F50-4A6B-8C9D-0E1F2A3B4C53 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E30005-4F50-4A6B-8C9D-0E1F2A3B4C53';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F9E30006-4F50-4A6B-8C9D-0E1F2A3B4C53';

/* SQL text to sync 3 entity field value row(s) for entity field ID 511209D7-0094-4AA9-A563-FD12A33A6F4A */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('b518766a-bfba-4c4f-a55d-77e47e31bc70', '511209D7-0094-4AA9-A563-FD12A33A6F4A', 1, 'Excluded', 'Excluded', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('88bd528c-cb25-41af-9e2f-62d79e772b36', '511209D7-0094-4AA9-A563-FD12A33A6F4A', 2, 'Included', 'Included', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('030f34af-dff1-4c25-ae41-7516d6b9800b', '511209D7-0094-4AA9-A563-FD12A33A6F4A', 3, 'Self Only', 'Self Only', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID 511209D7-0094-4AA9-A563-FD12A33A6F4A */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='511209D7-0094-4AA9-A563-FD12A33A6F4A';

/* SQL text to sync 3 entity field value row(s) for entity field ID F5C82984-7BF7-4801-8893-2222F1515E3A */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('aa3fbcef-c12b-4def-8c48-27c4135bd8d0', 'F5C82984-7BF7-4801-8893-2222F1515E3A', 1, 'Private', 'Private', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('e5fd254c-736f-4bcf-985e-b38c07f02d18', 'F5C82984-7BF7-4801-8893-2222F1515E3A', 2, 'Standard', 'Standard', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('e9cb2bf8-0f61-4484-a5cd-4372913c32d3', 'F5C82984-7BF7-4801-8893-2222F1515E3A', 3, 'Team Only', 'Team Only', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID F5C82984-7BF7-4801-8893-2222F1515E3A */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='F5C82984-7BF7-4801-8893-2222F1515E3A';

/* SQL text to sync 3 entity field value row(s) for entity field ID A547E641-F873-405E-8B16-889981DFE331 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='42CEAB23-C947-4112-9B4A-D7E70B45A591';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='A67D88AC-5B9A-4FFF-91C3-5A984BAB3040';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='A6D206E6-69F3-4D42-A420-B2EF35C7733E';

/* SQL text to sync 2 entity field value row(s) for entity field ID F8CEF3B6-E595-4B00-848A-0467C4DD4C49 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='211465B8-9586-44B6-BF49-C70A1703D4ED';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='26E7B763-87FE-4C44-A45D-03A609B4582D';

/* SQL text to sync 3 entity field value row(s) for entity field ID 7045CA4F-EF10-44C4-8F26-3A40537ADE62 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='20BAD76A-ED31-4549-8A0C-F2CE6C7FCF23';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='CF89F66A-1074-4F4D-91CD-036DD5C952C4';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='903FF30B-3218-499F-9D98-E75626FA3426';

/* SQL text to sync 2 entity field value row(s) for entity field ID 1BC5FCAB-DB51-4294-B2A4-8BDEFE49A9A5 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='A5058DD6-83A3-4AC1-8C45-57E91A75480F';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='3724B52E-D4BB-4533-8B63-9B99F4E2570B';

/* SQL text to sync 3 entity field value row(s) for entity field ID 4C4411A3-6F7D-4E87-B1B9-3BDC84DA253D */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='B1E149BA-553B-4AAE-9CDA-98C4E98927E3';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='4D3CD44A-ADF4-4067-A777-9921A839D7D0';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='0AE5193E-3223-40F5-A825-CD837AC68EA6';

/* SQL text to sync 2 entity field value row(s) for entity field ID D82E6F1A-36F5-4F28-BA68-BCED57F9E8B5 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='D1069379-1134-4120-B478-3E17F1CDDE26';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='89B90D19-E3E0-4796-905D-60B63371C474';

/* SQL text to sync 2 entity field value row(s) for entity field ID B1000007-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=1, [Source]='Check' WHERE ID='C1000002-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=2, [Source]='Check' WHERE ID='C1000001-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 2 entity field value row(s) for entity field ID B1000013-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='C1000003-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='C1000004-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 4 entity field value row(s) for entity field ID B1000018-7D3F-4E8A-9B12-4C6D8E0F2A31 */
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=1, [Source]='Check' WHERE ID='C1000007-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='C1000006-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=3, [Source]='Check' WHERE ID='C1000008-7D3F-4E8A-9B12-4C6D8E0F2A31';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=4, [Source]='Check' WHERE ID='C1000005-7D3F-4E8A-9B12-4C6D8E0F2A31';

/* SQL text to sync 2 entity field value row(s) for entity field ID 12BE73D4-06F7-4830-B2CF-4A30F73B74C7 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='FFB095F7-0CA9-4866-9722-D5894510CAA5';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='E64AB2CE-62E4-41A6-B7D8-D1D164F4CE7C';

/* SQL text to sync 3 entity field value row(s) for entity field ID F1850061-8742-4CC6-A6C9-FCCF557D9EB1 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='C42A8810-91E1-427E-B822-7ADCC0F3C6BE';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F6016A18-9615-475F-9924-E10E8B188CCA';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='3CB0DA6E-EAE7-4B2F-9228-C9B9DB1C0A22';

/* SQL text to sync 3 entity field value row(s) for entity field ID 6ECC450C-640C-4F79-94D9-641AA433D358 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='05ACCD79-D34A-44EE-AC5A-F2FAD89175FA';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='49D441F6-3828-44FF-B389-51933BFB7FA4';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='DE02FFFD-5847-4641-A3B2-1312D6DEC043';

/* SQL text to sync 4 entity field value row(s) for entity field ID 0F0607F8-7EF2-4FC5-8C79-1901BF7F2130 */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('8ff96841-0854-4c01-b259-20965b44ab0f', '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130', 1, 'Critical', 'Critical', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('32685825-7c8c-40d6-836c-c778d9477d83', '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130', 2, 'High', 'High', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('cf4b8abd-60bf-4a8f-b809-ab5197ef423b', '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130', 3, 'Low', 'Low', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('3858354f-944a-4695-a13c-71464cd5df69', '0F0607F8-7EF2-4FC5-8C79-1901BF7F2130', 4, 'Normal', 'Normal', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID 0F0607F8-7EF2-4FC5-8C79-1901BF7F2130 */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='0F0607F8-7EF2-4FC5-8C79-1901BF7F2130';

/* SQL text to sync 4 entity field value row(s) for entity field ID 1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072 */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('63dc7f74-05f4-46f2-be32-16dcc3684fe1', '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072', 1, 'Google', 'Google', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('0502c6e0-836a-4be1-9a04-93cd7ef194d5', '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072', 2, 'None', 'None', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('7d65d459-a601-4651-8b39-d7f259a4e914', '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072', 3, 'Outlook', 'Outlook', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('899ad442-07aa-4ab4-b9a4-b8f25bb9b031', '1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072', 4, 'Teams', 'Teams', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID 1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072 */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='1AB7C83D-8BBF-41C6-BDE4-B5F2BAA45072';

/* SQL text to sync 3 entity field value row(s) for entity field ID D087DC8D-AB37-4FCB-9872-3F84383A1567 */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('c49948ce-db79-4d35-a43d-ac30cfe3e67f', 'D087DC8D-AB37-4FCB-9872-3F84383A1567', 1, 'Excluded', 'Excluded', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('340e2fa2-c4a7-4be7-9893-9af94395fc79', 'D087DC8D-AB37-4FCB-9872-3F84383A1567', 2, 'Included', 'Included', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('83649b08-23b6-41f3-80d6-a8dcb7ef97c3', 'D087DC8D-AB37-4FCB-9872-3F84383A1567', 3, 'Self Only', 'Self Only', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID D087DC8D-AB37-4FCB-9872-3F84383A1567 */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='D087DC8D-AB37-4FCB-9872-3F84383A1567';

/* SQL text to sync 3 entity field value row(s) for entity field ID B65C5025-F4CA-4C9F-A38E-090C724BB254 */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('58bb9bda-b95a-4c11-b1c3-52aad7d61651', 'B65C5025-F4CA-4C9F-A38E-090C724BB254', 1, 'Private', 'Private', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('61e4410b-fc47-43ac-97a4-0e82fd22d969', 'B65C5025-F4CA-4C9F-A38E-090C724BB254', 2, 'Standard', 'Standard', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('b68cfb79-6ed4-4781-aacf-7f7e30d7d16d', 'B65C5025-F4CA-4C9F-A38E-090C724BB254', 3, 'Team Only', 'Team Only', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID B65C5025-F4CA-4C9F-A38E-090C724BB254 */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='B65C5025-F4CA-4C9F-A38E-090C724BB254';

/* SQL text to sync 4 entity field value row(s) for entity field ID A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='14A8A02A-D14B-4902-B841-E476BBF478B1';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='34425842-E27B-4BC1-B6A7-8920D4AE03BA';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='49D4845C-3432-48D8-8B53-760A7B468D7E';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='D40C8FF6-EC0B-488A-9CC7-2464A132601D';

/* SQL text to sync 2 entity field value row(s) for entity field ID D3FF7771-EEB6-46D1-A1CF-7D5977142EE1 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='8B2F8EAB-1940-49C9-ACFE-A33B6DEF2571';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='C2663101-D5A7-4570-BCFD-C03F6F7AA6FB';

/* SQL text to sync 2 entity field value row(s) for entity field ID AD6A55D3-8F26-4D9F-A277-3C8E92755BA9 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='19E0604E-7013-4157-BC7C-F0D7FA1684E1';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='A62336B0-CF07-4F19-9C1F-84DF920EA648';

/* SQL text to sync 2 entity field value row(s) for entity field ID 8C2B6090-02C5-4C9E-BD3F-9CE0A99E25B9 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='E2BE5CAA-D037-44CA-8223-AF7A10A06C22';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='3C6B9EB2-4193-495C-9A0A-08D718A1509D';

/* SQL text to sync 2 entity field value row(s) for entity field ID 17968F2E-12CB-4FFE-91A5-CAAD3446A8F6 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='BE024823-010F-4513-851F-B25954B79067';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='97F7F262-104A-4089-830E-5A56DA505751';

/* SQL text to sync 3 entity field value row(s) for entity field ID 0E14CF05-6787-4C37-88D8-25C8D644436C */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='DD2DCED3-D1E3-45AC-B4D8-7EAE7B4E28C7';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='4F93C090-E122-4983-B84E-EF6AABDCEFD7';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='46AB90E4-8034-4DAA-B4A2-D8CFAAFC0C2A';

/* SQL text to sync 3 entity field value row(s) for entity field ID DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('8049f5d7-230d-4ba1-83a5-791975653548', 'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB', 1, 'Inherit', 'Inherit', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('8553ce39-2e78-4b77-8149-a1c8ce0adee7', 'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB', 2, 'Private', 'Private', 'Check', GETUTCDATE(), GETUTCDATE());
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('b23ea259-7a42-49a3-ae4d-d72ea7b34eff', 'DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB', 3, 'Team Only', 'Team Only', 'Check', GETUTCDATE(), GETUTCDATE());

/* SQL text to update ValueListType for entity field ID DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB */
UPDATE [${mjSchema}].[EntityField] SET ValueListType='List' WHERE ID='DE74973C-B1E5-4E49-9EB2-B5A0B4DDB8FB';

/* SQL text to sync 2 entity field value row(s) for entity field ID 26914BFF-EE45-4659-825C-C8FC1871D1C1 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='838771A4-ED8B-4161-9A69-FEE13F1A9AD0';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='E7B830BF-0340-4F0E-A839-DCC7E30B2460';

/* SQL text to sync 7 entity field value row(s) for entity field ID B6D77525-17FC-45C7-8F09-832D53239799 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='202341D4-9094-4C1C-9527-855E9B40E3DE';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='B443309A-84AE-427E-AC8B-6206142FF490';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='D82DAB23-A5A7-49D1-A79B-B07BB943E215';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='6AC4D86E-6597-4CF8-8974-3298DCD21DFD';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='1DE03D24-7456-4F28-890C-B25221ED8E5D';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='757236CF-1F09-47CB-976B-736DF03157A3';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F21F075F-1DDB-4C87-8C4B-6016ED56255E';

/* SQL text to sync 2 entity field value row(s) for entity field ID 304AD3AB-BD76-42FE-AE49-F1EDCAE5B55C */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='73F66846-7CEE-43E3-98F9-B03DF7516D54';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='7F501955-6A94-44F9-9B18-BBD91B67EBAA';

/* Deterministic search-flag hygiene — clear AllowUserSearchAPI */

         UPDATE [${mjSchema}].[Entity]
         SET [AllowUserSearchAPI] = 0
         WHERE [ID] IN (
            SELECT e.[ID]
            FROM [${mjSchema}].[Entity] e
            WHERE e.[AllowUserSearchAPI] = 1
              AND e.[AutoUpdateAllowUserSearchAPI] = 1
              AND e.[VirtualEntity] = 0
              AND ISNULL(e.[FullTextSearchEnabled], 0) = 0
              AND e.[SchemaName] IN ('${flyway:defaultSchema}')
                 AND e.[SchemaName] NOT IN ('sys','staging','dbo','${mjSchema}')
              AND NOT EXISTS (
               SELECT 1 FROM [${mjSchema}].[EntityField] f2
               WHERE f2.[EntityID] = e.[ID]
                 AND f2.[IncludeInUserSearchAPI] = 1
            )
         );


/* Create Entity Relationship: MJ: Entities -> MJ_BizApps_Collaboration: Space Notice Events (One To Many via TargetEntityID) */
   IF NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[EntityRelationship] WHERE [ID] = '2eb22bfb-2005-4036-9ff3-7668228a0b2a' OR ([EntityID] = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND [RelatedEntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND [RelatedEntityJoinField] = 'TargetEntityID')
   )
   BEGIN
      INSERT INTO [${mjSchema}].[EntityRelationship] ([ID], [EntityID], [RelatedEntityID], [RelatedEntityJoinField], [Type], [BundleInAPI], [DisplayInForm], [Sequence], [__mj_CreatedAt], [__mj_UpdatedAt])
                    VALUES ('2eb22bfb-2005-4036-9ff3-7668228a0b2a', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'TargetEntityID', 'One To Many', 1, 1, 139, GETUTCDATE(), GETUTCDATE())
   END;


/* Create Entity Relationship: MJ: Entities -> MJ_BizApps_Collaboration: Space Agent Source Receipts (One To Many via TargetEntityID) */
   IF NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[EntityRelationship] WHERE [ID] = 'a6cbf093-132e-42c0-88f1-19ba8c5a3913' OR ([EntityID] = 'E0238F34-2837-EF11-86D4-6045BDEE16E6' AND [RelatedEntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND [RelatedEntityJoinField] = 'TargetEntityID')
   )
   BEGIN
      INSERT INTO [${mjSchema}].[EntityRelationship] ([ID], [EntityID], [RelatedEntityID], [RelatedEntityJoinField], [Type], [BundleInAPI], [DisplayInForm], [Sequence], [__mj_CreatedAt], [__mj_UpdatedAt])
                    VALUES ('a6cbf093-132e-42c0-88f1-19ba8c5a3913', 'E0238F34-2837-EF11-86D4-6045BDEE16E6', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'TargetEntityID', 'One To Many', 1, 1, 140, GETUTCDATE(), GETUTCDATE())
   END;

/* SQL text to sync schema info from database schemas */
EXEC [${mjSchema}].[spUpdateSchemaInfoFromDatabase] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to update entity field related entity name field map for entity field ID B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31 */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='B1000005-7D3F-4E8A-9B12-4C6D8E0F2A31', @RelatedEntityNameFieldMap='ConversationDetail';

/* SQL text to update entity field related entity name field map for entity field ID B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31 */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='B1000006-7D3F-4E8A-9B12-4C6D8E0F2A31', @RelatedEntityNameFieldMap='AgentRun';

/* Index for Foreign Keys for ItemUse */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key ItemID in table ItemUse
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_ItemUse_ItemID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[ItemUse]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[ItemUse]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ItemID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_ItemUse_ItemID ON [${flyway:defaultSchema}].[ItemUse] ([ItemID]);

-- Index for foreign key UserID in table ItemUse
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_ItemUse_UserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[ItemUse]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[ItemUse]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'UserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_ItemUse_UserID ON [${flyway:defaultSchema}].[ItemUse] ([UserID]);

-- Index for foreign key SpaceID in table ItemUse
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_ItemUse_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[ItemUse]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[ItemUse]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_ItemUse_SpaceID ON [${flyway:defaultSchema}].[ItemUse] ([SpaceID]);

/* Base View SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: vwItemUses
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Item Uses
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  ItemUse
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwItemUses]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwItemUses];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwItemUses]
AS
SELECT
    i.*,
    MJUser_UserID.[Name] AS [User],
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space]
FROM
    [${flyway:defaultSchema}].[ItemUse] AS i
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_UserID
  ON
    [i].[UserID] = MJUser_UserID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [i].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwItemUses] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwItemUses] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwItemUses] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwItemUses] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: Permissions for vwItemUses
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwItemUses] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwItemUses] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwItemUses] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwItemUses] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spCreateItemUse
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR ItemUse
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateItemUse]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateItemUse];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateItemUse]
    @ID uniqueidentifier = NULL,
    @ItemID uniqueidentifier,
    @UserID uniqueidentifier,
    @UsedAt datetimeoffset,
    @Kind nvarchar(20),
    @SpaceID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[ItemUse]
            (
                [ID],
                [ItemID],
                [UserID],
                [UsedAt],
                [Kind],
                [SpaceID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @ItemID,
                @UserID,
                @UsedAt,
                @Kind,
                @SpaceID
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[ItemUse]
            (
                [ItemID],
                [UserID],
                [UsedAt],
                [Kind],
                [SpaceID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ItemID,
                @UserID,
                @UsedAt,
                @Kind,
                @SpaceID
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwItemUses] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateItemUse] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateItemUse] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateItemUse] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Item Uses */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateItemUse] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateItemUse] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateItemUse] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spUpdateItemUse
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR ItemUse
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateItemUse]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateItemUse];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateItemUse]
    @ID uniqueidentifier,
    @ItemID uniqueidentifier = NULL,
    @UserID uniqueidentifier = NULL,
    @UsedAt datetimeoffset = NULL,
    @Kind nvarchar(20) = NULL,
    @SpaceID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[ItemUse]
    SET
        [ItemID] = ISNULL(@ItemID, [ItemID]),
        [UserID] = ISNULL(@UserID, [UserID]),
        [UsedAt] = ISNULL(@UsedAt, [UsedAt]),
        [Kind] = ISNULL(@Kind, [Kind]),
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwItemUses] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwItemUses]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateItemUse] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateItemUse] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateItemUse] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the ItemUse table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateItemUse]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateItemUse];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateItemUse
ON [${flyway:defaultSchema}].[ItemUse]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[ItemUse]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[ItemUse] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Item Uses */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateItemUse] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateItemUse] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateItemUse] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Item Uses */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Item Uses
-- Item: spDeleteItemUse
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR ItemUse
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteItemUse]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteItemUse];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteItemUse]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[ItemUse]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteItemUse] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteItemUse] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteItemUse] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Item Uses */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteItemUse] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteItemUse] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteItemUse] TO [cdp_Developer], [cdp_Integration];

/* Base View SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: vwShareNotices
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Share Notices
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  ShareNotice
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwShareNotices]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwShareNotices];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwShareNotices]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJUser_RecipientUserID.[Name] AS [RecipientUser]
FROM
    [${flyway:defaultSchema}].[ShareNotice] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_RecipientUserID
  ON
    [s].[RecipientUserID] = MJUser_RecipientUserID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwShareNotices] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwShareNotices] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwShareNotices] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwShareNotices] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: Permissions for vwShareNotices
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwShareNotices] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwShareNotices] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwShareNotices] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwShareNotices] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spCreateShareNotice
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR ShareNotice
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateShareNotice]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateShareNotice];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateShareNotice]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @ItemID uniqueidentifier,
    @RecipientUserID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[ShareNotice]
            (
                [ID],
                [SpaceID],
                [ItemID],
                [RecipientUserID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @ItemID,
                @RecipientUserID
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[ShareNotice]
            (
                [SpaceID],
                [ItemID],
                [RecipientUserID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @ItemID,
                @RecipientUserID
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwShareNotices] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateShareNotice] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateShareNotice] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateShareNotice] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Share Notices */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateShareNotice] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateShareNotice] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateShareNotice] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spUpdateShareNotice
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR ShareNotice
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateShareNotice]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateShareNotice];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateShareNotice]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @ItemID uniqueidentifier = NULL,
    @RecipientUserID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[ShareNotice]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [ItemID] = ISNULL(@ItemID, [ItemID]),
        [RecipientUserID] = ISNULL(@RecipientUserID, [RecipientUserID]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwShareNotices] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwShareNotices]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateShareNotice] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateShareNotice] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateShareNotice] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the ShareNotice table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateShareNotice]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateShareNotice];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateShareNotice
ON [${flyway:defaultSchema}].[ShareNotice]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[ShareNotice]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[ShareNotice] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Share Notices */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateShareNotice] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateShareNotice] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateShareNotice] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Share Notices */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Share Notices
-- Item: spDeleteShareNotice
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR ShareNotice
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteShareNotice]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteShareNotice];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteShareNotice]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[ShareNotice]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteShareNotice] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteShareNotice] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteShareNotice] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Share Notices */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteShareNotice] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteShareNotice] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteShareNotice] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceAgentSourceReceipt */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([SpaceID]);

-- Index for foreign key SpaceChatID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceChatID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceChatID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([SpaceChatID]);

-- Index for foreign key ConversationID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ConversationID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([ConversationID]);

-- Index for foreign key ConversationDetailID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ConversationDetailID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ConversationDetailID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([ConversationDetailID]);

-- Index for foreign key AgentRunID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'AgentRunID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_AgentRunID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([AgentRunID]);

-- Index for foreign key SpaceItemID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceItemID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_SpaceItemID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([SpaceItemID]);

-- Index for foreign key ContentSourceID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ContentSourceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_ContentSourceID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([ContentSourceID]);

-- Index for foreign key TargetEntityID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAgentSourceReceipt]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetEntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetEntityID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([TargetEntityID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: vwSpaceAgentSourceReceipts
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Agent Source Receipts
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceAgentSourceReceipt
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    mjBizAppsCollaborationSpaceChat_SpaceChatID.[Name] AS [SpaceChat],
    MJConversation_ConversationID.[Name] AS [Conversation],
    MJConversationDetail_ConversationDetailID.[ExternalID] AS [ConversationDetail],
    MJAIAgentRun_AgentRunID.[RunName] AS [AgentRun],
    MJContentSource_ContentSourceID.[Name] AS [ContentSource],
    MJEntity_TargetEntityID.[Name] AS [TargetEntity]
FROM
    [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceChat] AS mjBizAppsCollaborationSpaceChat_SpaceChatID
  ON
    [s].[SpaceChatID] = mjBizAppsCollaborationSpaceChat_SpaceChatID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Conversation] AS MJConversation_ConversationID
  ON
    [s].[ConversationID] = MJConversation_ConversationID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[ConversationDetail] AS MJConversationDetail_ConversationDetailID
  ON
    [s].[ConversationDetailID] = MJConversationDetail_ConversationDetailID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[AIAgentRun] AS MJAIAgentRun_AgentRunID
  ON
    [s].[AgentRunID] = MJAIAgentRun_AgentRunID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[ContentSource] AS MJContentSource_ContentSourceID
  ON
    [s].[ContentSourceID] = MJContentSource_ContentSourceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_TargetEntityID
  ON
    [s].[TargetEntityID] = MJEntity_TargetEntityID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: Permissions for vwSpaceAgentSourceReceipts
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spCreateSpaceAgentSourceReceipt
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceAgentSourceReceipt
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @SpaceChatID uniqueidentifier,
    @ConversationID uniqueidentifier,
    @ConversationDetailID uniqueidentifier,
    @AgentRunID_Clear bit = 0,
    @AgentRunID uniqueidentifier = NULL,
    @SourceKind nvarchar(30),
    @SpaceItemID_Clear bit = 0,
    @SpaceItemID uniqueidentifier = NULL,
    @ContentSourceID_Clear bit = 0,
    @ContentSourceID uniqueidentifier = NULL,
    @TargetEntityID_Clear bit = 0,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID_Clear bit = 0,
    @TargetRecordID nvarchar(450) = NULL,
    @SourceTitle nvarchar(500),
    @Band nvarchar(20),
    @WasSupplied bit = NULL,
    @WasCited bit = NULL,
    @RetrievalRank_Clear bit = 0,
    @RetrievalRank int = NULL,
    @RelevanceScore_Clear bit = 0,
    @RelevanceScore decimal(12, 6) = NULL,
    @RankingMode nvarchar(20) = NULL,
    @CitationOrdinal_Clear bit = 0,
    @CitationOrdinal int = NULL,
    @EstimatedTokens int = NULL,
    @WasTruncated bit = NULL,
    @Sequence int = NULL,
    @OriginatingScopeID_Clear bit = 0,
    @OriginatingScopeID uniqueidentifier = NULL,
    @OriginatingScopeName_Clear bit = 0,
    @OriginatingScopeName nvarchar(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceAgentSourceReceipt]
            (
                [ID],
                [SpaceID],
                [SpaceChatID],
                [ConversationID],
                [ConversationDetailID],
                [AgentRunID],
                [SourceKind],
                [SpaceItemID],
                [ContentSourceID],
                [TargetEntityID],
                [TargetRecordID],
                [SourceTitle],
                [Band],
                [WasSupplied],
                [WasCited],
                [RetrievalRank],
                [RelevanceScore],
                [RankingMode],
                [CitationOrdinal],
                [EstimatedTokens],
                [WasTruncated],
                [Sequence],
                [OriginatingScopeID],
                [OriginatingScopeName]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @SpaceChatID,
                @ConversationID,
                @ConversationDetailID,
                CASE WHEN @AgentRunID_Clear = 1 THEN NULL ELSE ISNULL(@AgentRunID, NULL) END,
                @SourceKind,
                CASE WHEN @SpaceItemID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceItemID, NULL) END,
                CASE WHEN @ContentSourceID_Clear = 1 THEN NULL ELSE ISNULL(@ContentSourceID, NULL) END,
                CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, NULL) END,
                CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, NULL) END,
                @SourceTitle,
                @Band,
                ISNULL(@WasSupplied, 1),
                ISNULL(@WasCited, 0),
                CASE WHEN @RetrievalRank_Clear = 1 THEN NULL ELSE ISNULL(@RetrievalRank, NULL) END,
                CASE WHEN @RelevanceScore_Clear = 1 THEN NULL ELSE ISNULL(@RelevanceScore, NULL) END,
                ISNULL(@RankingMode, 'none'),
                CASE WHEN @CitationOrdinal_Clear = 1 THEN NULL ELSE ISNULL(@CitationOrdinal, NULL) END,
                ISNULL(@EstimatedTokens, 0),
                ISNULL(@WasTruncated, 0),
                ISNULL(@Sequence, 1),
                CASE WHEN @OriginatingScopeID_Clear = 1 THEN NULL ELSE ISNULL(@OriginatingScopeID, NULL) END,
                CASE WHEN @OriginatingScopeName_Clear = 1 THEN NULL ELSE ISNULL(@OriginatingScopeName, NULL) END
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceAgentSourceReceipt]
            (
                [SpaceID],
                [SpaceChatID],
                [ConversationID],
                [ConversationDetailID],
                [AgentRunID],
                [SourceKind],
                [SpaceItemID],
                [ContentSourceID],
                [TargetEntityID],
                [TargetRecordID],
                [SourceTitle],
                [Band],
                [WasSupplied],
                [WasCited],
                [RetrievalRank],
                [RelevanceScore],
                [RankingMode],
                [CitationOrdinal],
                [EstimatedTokens],
                [WasTruncated],
                [Sequence],
                [OriginatingScopeID],
                [OriginatingScopeName]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @SpaceChatID,
                @ConversationID,
                @ConversationDetailID,
                CASE WHEN @AgentRunID_Clear = 1 THEN NULL ELSE ISNULL(@AgentRunID, NULL) END,
                @SourceKind,
                CASE WHEN @SpaceItemID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceItemID, NULL) END,
                CASE WHEN @ContentSourceID_Clear = 1 THEN NULL ELSE ISNULL(@ContentSourceID, NULL) END,
                CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, NULL) END,
                CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, NULL) END,
                @SourceTitle,
                @Band,
                ISNULL(@WasSupplied, 1),
                ISNULL(@WasCited, 0),
                CASE WHEN @RetrievalRank_Clear = 1 THEN NULL ELSE ISNULL(@RetrievalRank, NULL) END,
                CASE WHEN @RelevanceScore_Clear = 1 THEN NULL ELSE ISNULL(@RelevanceScore, NULL) END,
                ISNULL(@RankingMode, 'none'),
                CASE WHEN @CitationOrdinal_Clear = 1 THEN NULL ELSE ISNULL(@CitationOrdinal, NULL) END,
                ISNULL(@EstimatedTokens, 0),
                ISNULL(@WasTruncated, 0),
                ISNULL(@Sequence, 1),
                CASE WHEN @OriginatingScopeID_Clear = 1 THEN NULL ELSE ISNULL(@OriginatingScopeID, NULL) END,
                CASE WHEN @OriginatingScopeName_Clear = 1 THEN NULL ELSE ISNULL(@OriginatingScopeName, NULL) END
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Agent Source Receipts */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAgentSourceReceipt] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spUpdateSpaceAgentSourceReceipt
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceAgentSourceReceipt
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @SpaceChatID uniqueidentifier = NULL,
    @ConversationID uniqueidentifier = NULL,
    @ConversationDetailID uniqueidentifier = NULL,
    @AgentRunID_Clear bit = 0,
    @AgentRunID uniqueidentifier = NULL,
    @SourceKind nvarchar(30) = NULL,
    @SpaceItemID_Clear bit = 0,
    @SpaceItemID uniqueidentifier = NULL,
    @ContentSourceID_Clear bit = 0,
    @ContentSourceID uniqueidentifier = NULL,
    @TargetEntityID_Clear bit = 0,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID_Clear bit = 0,
    @TargetRecordID nvarchar(450) = NULL,
    @SourceTitle nvarchar(500) = NULL,
    @Band nvarchar(20) = NULL,
    @WasSupplied bit = NULL,
    @WasCited bit = NULL,
    @RetrievalRank_Clear bit = 0,
    @RetrievalRank int = NULL,
    @RelevanceScore_Clear bit = 0,
    @RelevanceScore decimal(12, 6) = NULL,
    @RankingMode nvarchar(20) = NULL,
    @CitationOrdinal_Clear bit = 0,
    @CitationOrdinal int = NULL,
    @EstimatedTokens int = NULL,
    @WasTruncated bit = NULL,
    @Sequence int = NULL,
    @OriginatingScopeID_Clear bit = 0,
    @OriginatingScopeID uniqueidentifier = NULL,
    @OriginatingScopeName_Clear bit = 0,
    @OriginatingScopeName nvarchar(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceAgentSourceReceipt]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [SpaceChatID] = ISNULL(@SpaceChatID, [SpaceChatID]),
        [ConversationID] = ISNULL(@ConversationID, [ConversationID]),
        [ConversationDetailID] = ISNULL(@ConversationDetailID, [ConversationDetailID]),
        [AgentRunID] = CASE WHEN @AgentRunID_Clear = 1 THEN NULL ELSE ISNULL(@AgentRunID, [AgentRunID]) END,
        [SourceKind] = ISNULL(@SourceKind, [SourceKind]),
        [SpaceItemID] = CASE WHEN @SpaceItemID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceItemID, [SpaceItemID]) END,
        [ContentSourceID] = CASE WHEN @ContentSourceID_Clear = 1 THEN NULL ELSE ISNULL(@ContentSourceID, [ContentSourceID]) END,
        [TargetEntityID] = CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, [TargetEntityID]) END,
        [TargetRecordID] = CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, [TargetRecordID]) END,
        [SourceTitle] = ISNULL(@SourceTitle, [SourceTitle]),
        [Band] = ISNULL(@Band, [Band]),
        [WasSupplied] = ISNULL(@WasSupplied, [WasSupplied]),
        [WasCited] = ISNULL(@WasCited, [WasCited]),
        [RetrievalRank] = CASE WHEN @RetrievalRank_Clear = 1 THEN NULL ELSE ISNULL(@RetrievalRank, [RetrievalRank]) END,
        [RelevanceScore] = CASE WHEN @RelevanceScore_Clear = 1 THEN NULL ELSE ISNULL(@RelevanceScore, [RelevanceScore]) END,
        [RankingMode] = ISNULL(@RankingMode, [RankingMode]),
        [CitationOrdinal] = CASE WHEN @CitationOrdinal_Clear = 1 THEN NULL ELSE ISNULL(@CitationOrdinal, [CitationOrdinal]) END,
        [EstimatedTokens] = ISNULL(@EstimatedTokens, [EstimatedTokens]),
        [WasTruncated] = ISNULL(@WasTruncated, [WasTruncated]),
        [Sequence] = ISNULL(@Sequence, [Sequence]),
        [OriginatingScopeID] = CASE WHEN @OriginatingScopeID_Clear = 1 THEN NULL ELSE ISNULL(@OriginatingScopeID, [OriginatingScopeID]) END,
        [OriginatingScopeName] = CASE WHEN @OriginatingScopeName_Clear = 1 THEN NULL ELSE ISNULL(@OriginatingScopeName, [OriginatingScopeName]) END,
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceAgentSourceReceipts]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceAgentSourceReceipt table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceAgentSourceReceipt]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceAgentSourceReceipt];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceAgentSourceReceipt
ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceAgentSourceReceipt]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Agent Source Receipts */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAgentSourceReceipt] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Agent Source Receipts */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
-- Item: spDeleteSpaceAgentSourceReceipt
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceAgentSourceReceipt
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceAgentSourceReceipt]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Agent Source Receipts */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAgentSourceReceipt] TO [cdp_Developer], [cdp_Integration];

/* Base View SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: vwSpaceAnchors
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Anchors
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceAnchor
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceAnchors]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceAnchors];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceAnchors]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    mjBizAppsCollaborationSpaceType_SpaceTypeID.[Name] AS [SpaceType],
    MJEntity_EntityID.[Name] AS [Entity]
FROM
    [${flyway:defaultSchema}].[SpaceAnchor] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceType] AS mjBizAppsCollaborationSpaceType_SpaceTypeID
  ON
    [s].[SpaceTypeID] = mjBizAppsCollaborationSpaceType_SpaceTypeID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_EntityID
  ON
    [s].[EntityID] = MJEntity_EntityID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: Permissions for vwSpaceAnchors
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceAnchors] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spCreateSpaceAnchor
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceAnchor
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceAnchor]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceAnchor];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceAnchor]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @SpaceTypeID uniqueidentifier,
    @EntityID uniqueidentifier,
    @RecordID nvarchar(450),
    @Role nvarchar(100),
    @IsPrimary bit = NULL,
    @Sequence int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceAnchor]
            (
                [ID],
                [SpaceID],
                [SpaceTypeID],
                [EntityID],
                [RecordID],
                [Role],
                [IsPrimary],
                [Sequence]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @SpaceTypeID,
                @EntityID,
                @RecordID,
                @Role,
                ISNULL(@IsPrimary, 0),
                ISNULL(@Sequence, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceAnchor]
            (
                [SpaceID],
                [SpaceTypeID],
                [EntityID],
                [RecordID],
                [Role],
                [IsPrimary],
                [Sequence]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @SpaceTypeID,
                @EntityID,
                @RecordID,
                @Role,
                ISNULL(@IsPrimary, 0),
                ISNULL(@Sequence, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceAnchors] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAnchor] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAnchor] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAnchor] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Anchors */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAnchor] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAnchor] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceAnchor] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spUpdateSpaceAnchor
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceAnchor
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceAnchor]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceAnchor];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceAnchor]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @SpaceTypeID uniqueidentifier = NULL,
    @EntityID uniqueidentifier = NULL,
    @RecordID nvarchar(450) = NULL,
    @Role nvarchar(100) = NULL,
    @IsPrimary bit = NULL,
    @Sequence int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceAnchor]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [SpaceTypeID] = ISNULL(@SpaceTypeID, [SpaceTypeID]),
        [EntityID] = ISNULL(@EntityID, [EntityID]),
        [RecordID] = ISNULL(@RecordID, [RecordID]),
        [Role] = ISNULL(@Role, [Role]),
        [IsPrimary] = ISNULL(@IsPrimary, [IsPrimary]),
        [Sequence] = ISNULL(@Sequence, [Sequence]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceAnchors] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceAnchors]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAnchor] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAnchor] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAnchor] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceAnchor table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceAnchor]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceAnchor];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceAnchor
ON [${flyway:defaultSchema}].[SpaceAnchor]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceAnchor]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceAnchor] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Anchors */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAnchor] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAnchor] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceAnchor] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Anchors */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: spDeleteSpaceAnchor
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceAnchor
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceAnchor]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceAnchor];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceAnchor]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceAnchor]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAnchor] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAnchor] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAnchor] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Anchors */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAnchor] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAnchor] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceAnchor] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceChat */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceChat
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceChat]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceChat]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceChat_SpaceID ON [${flyway:defaultSchema}].[SpaceChat] ([SpaceID]);

-- Index for foreign key ConversationID in table SpaceChat
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceChat]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceChat]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ConversationID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceChat_ConversationID ON [${flyway:defaultSchema}].[SpaceChat] ([ConversationID]);

-- Index for foreign key OwnerUserID in table SpaceChat
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceChat]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceChat]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OwnerUserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceChat_OwnerUserID ON [${flyway:defaultSchema}].[SpaceChat] ([OwnerUserID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: vwSpaceChats
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Chats
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceChat
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceChats]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceChats];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceChats]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJConversation_ConversationID.[Name] AS [Conversation],
    MJUser_OwnerUserID.[Name] AS [OwnerUser]
FROM
    [${flyway:defaultSchema}].[SpaceChat] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Conversation] AS MJConversation_ConversationID
  ON
    [s].[ConversationID] = MJConversation_ConversationID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_OwnerUserID
  ON
    [s].[OwnerUserID] = MJUser_OwnerUserID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: Permissions for vwSpaceChats
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceChats] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spCreateSpaceChat
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceChat
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceChat]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceChat];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceChat]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @ConversationID uniqueidentifier,
    @Name nvarchar(255),
    @Subject_Clear bit = 0,
    @Subject nvarchar(500) = NULL,
    @Kind nvarchar(50) = NULL,
    @Status nvarchar(50) = NULL,
    @ArchivedOnSpaceClose bit = NULL,
    @OwnerUserID_Clear bit = 0,
    @OwnerUserID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceChat]
            (
                [ID],
                [SpaceID],
                [ConversationID],
                [Name],
                [Subject],
                [Kind],
                [Status],
                [ArchivedOnSpaceClose],
                [OwnerUserID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @ConversationID,
                @Name,
                CASE WHEN @Subject_Clear = 1 THEN NULL ELSE ISNULL(@Subject, NULL) END,
                ISNULL(@Kind, 'General'),
                ISNULL(@Status, 'Active'),
                ISNULL(@ArchivedOnSpaceClose, 0),
                CASE WHEN @OwnerUserID_Clear = 1 THEN NULL ELSE ISNULL(@OwnerUserID, NULL) END
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceChat]
            (
                [SpaceID],
                [ConversationID],
                [Name],
                [Subject],
                [Kind],
                [Status],
                [ArchivedOnSpaceClose],
                [OwnerUserID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @ConversationID,
                @Name,
                CASE WHEN @Subject_Clear = 1 THEN NULL ELSE ISNULL(@Subject, NULL) END,
                ISNULL(@Kind, 'General'),
                ISNULL(@Status, 'Active'),
                ISNULL(@ArchivedOnSpaceClose, 0),
                CASE WHEN @OwnerUserID_Clear = 1 THEN NULL ELSE ISNULL(@OwnerUserID, NULL) END
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceChats] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceChat] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceChat] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceChat] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Chats */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceChat] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceChat] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceChat] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spUpdateSpaceChat
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceChat
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceChat]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceChat];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceChat]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @ConversationID uniqueidentifier = NULL,
    @Name nvarchar(255) = NULL,
    @Subject_Clear bit = 0,
    @Subject nvarchar(500) = NULL,
    @Kind nvarchar(50) = NULL,
    @Status nvarchar(50) = NULL,
    @ArchivedOnSpaceClose bit = NULL,
    @OwnerUserID_Clear bit = 0,
    @OwnerUserID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceChat]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [ConversationID] = ISNULL(@ConversationID, [ConversationID]),
        [Name] = ISNULL(@Name, [Name]),
        [Subject] = CASE WHEN @Subject_Clear = 1 THEN NULL ELSE ISNULL(@Subject, [Subject]) END,
        [Kind] = ISNULL(@Kind, [Kind]),
        [Status] = ISNULL(@Status, [Status]),
        [ArchivedOnSpaceClose] = ISNULL(@ArchivedOnSpaceClose, [ArchivedOnSpaceClose]),
        [OwnerUserID] = CASE WHEN @OwnerUserID_Clear = 1 THEN NULL ELSE ISNULL(@OwnerUserID, [OwnerUserID]) END,
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceChats] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceChats]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceChat] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceChat] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceChat] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceChat table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceChat]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceChat];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceChat
ON [${flyway:defaultSchema}].[SpaceChat]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceChat]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceChat] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Chats */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceChat] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceChat] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceChat] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Chats */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Chats
-- Item: spDeleteSpaceChat
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceChat
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceChat]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceChat];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceChat]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceChat]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceChat] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceChat] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceChat] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Chats */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceChat] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceChat] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceChat] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceDigestCheckpoint */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key UserID in table SpaceDigestCheckpoint
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceDigestCheckpoint]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceDigestCheckpoint]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'UserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_UserID ON [${flyway:defaultSchema}].[SpaceDigestCheckpoint] ([UserID]);

-- Index for foreign key SpaceID in table SpaceDigestCheckpoint
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceDigestCheckpoint]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceDigestCheckpoint]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceDigestCheckpoint_SpaceID ON [${flyway:defaultSchema}].[SpaceDigestCheckpoint] ([SpaceID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: vwSpaceDigestCheckpoints
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Digest Checkpoints
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceDigestCheckpoint
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceDigestCheckpoints]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints]
AS
SELECT
    s.*,
    MJUser_UserID.[Name] AS [User],
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space]
FROM
    [${flyway:defaultSchema}].[SpaceDigestCheckpoint] AS s
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_UserID
  ON
    [s].[UserID] = MJUser_UserID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: Permissions for vwSpaceDigestCheckpoints
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spCreateSpaceDigestCheckpoint
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceDigestCheckpoint
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint]
    @ID uniqueidentifier = NULL,
    @UserID uniqueidentifier,
    @SpaceID_Clear bit = 0,
    @SpaceID uniqueidentifier = NULL,
    @Cadence nvarchar(20) = NULL,
    @LastDeliveredTimestamp datetimeoffset,
    @LastDeliveredRecordID_Clear bit = 0,
    @LastDeliveredRecordID uniqueidentifier = NULL,
    @LastDeliveredAt datetimeoffset = NULL,
    @ItemsIncludedCount int = NULL,
    @Status nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceDigestCheckpoint]
            (
                [ID],
                [UserID],
                [SpaceID],
                [Cadence],
                [LastDeliveredTimestamp],
                [LastDeliveredRecordID],
                [LastDeliveredAt],
                [ItemsIncludedCount],
                [Status]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @UserID,
                CASE WHEN @SpaceID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceID, NULL) END,
                ISNULL(@Cadence, 'Daily'),
                @LastDeliveredTimestamp,
                CASE WHEN @LastDeliveredRecordID_Clear = 1 THEN NULL ELSE ISNULL(@LastDeliveredRecordID, NULL) END,
                ISNULL(@LastDeliveredAt, getutcdate()),
                ISNULL(@ItemsIncludedCount, 0),
                ISNULL(@Status, 'Active')
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceDigestCheckpoint]
            (
                [UserID],
                [SpaceID],
                [Cadence],
                [LastDeliveredTimestamp],
                [LastDeliveredRecordID],
                [LastDeliveredAt],
                [ItemsIncludedCount],
                [Status]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @UserID,
                CASE WHEN @SpaceID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceID, NULL) END,
                ISNULL(@Cadence, 'Daily'),
                @LastDeliveredTimestamp,
                CASE WHEN @LastDeliveredRecordID_Clear = 1 THEN NULL ELSE ISNULL(@LastDeliveredRecordID, NULL) END,
                ISNULL(@LastDeliveredAt, getutcdate()),
                ISNULL(@ItemsIncludedCount, 0),
                ISNULL(@Status, 'Active')
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Digest Checkpoints */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceDigestCheckpoint] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spUpdateSpaceDigestCheckpoint
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceDigestCheckpoint
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint]
    @ID uniqueidentifier,
    @UserID uniqueidentifier = NULL,
    @SpaceID_Clear bit = 0,
    @SpaceID uniqueidentifier = NULL,
    @Cadence nvarchar(20) = NULL,
    @LastDeliveredTimestamp datetimeoffset = NULL,
    @LastDeliveredRecordID_Clear bit = 0,
    @LastDeliveredRecordID uniqueidentifier = NULL,
    @LastDeliveredAt datetimeoffset = NULL,
    @ItemsIncludedCount int = NULL,
    @Status nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceDigestCheckpoint]
    SET
        [UserID] = ISNULL(@UserID, [UserID]),
        [SpaceID] = CASE WHEN @SpaceID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceID, [SpaceID]) END,
        [Cadence] = ISNULL(@Cadence, [Cadence]),
        [LastDeliveredTimestamp] = ISNULL(@LastDeliveredTimestamp, [LastDeliveredTimestamp]),
        [LastDeliveredRecordID] = CASE WHEN @LastDeliveredRecordID_Clear = 1 THEN NULL ELSE ISNULL(@LastDeliveredRecordID, [LastDeliveredRecordID]) END,
        [LastDeliveredAt] = ISNULL(@LastDeliveredAt, [LastDeliveredAt]),
        [ItemsIncludedCount] = ISNULL(@ItemsIncludedCount, [ItemsIncludedCount]),
        [Status] = ISNULL(@Status, [Status]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceDigestCheckpoints]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceDigestCheckpoint table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceDigestCheckpoint]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceDigestCheckpoint];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceDigestCheckpoint
ON [${flyway:defaultSchema}].[SpaceDigestCheckpoint]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceDigestCheckpoint]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceDigestCheckpoint] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Digest Checkpoints */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceDigestCheckpoint] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Digest Checkpoints */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Digest Checkpoints
-- Item: spDeleteSpaceDigestCheckpoint
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceDigestCheckpoint
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceDigestCheckpoint]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Digest Checkpoints */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceDigestCheckpoint] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceGrant */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceTypeID in table SpaceGrant
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceGrant]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceGrant]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceTypeID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceTypeID ON [${flyway:defaultSchema}].[SpaceGrant] ([SpaceTypeID]);

-- Index for foreign key SpaceID in table SpaceGrant
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceGrant]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceGrant]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceGrant_SpaceID ON [${flyway:defaultSchema}].[SpaceGrant] ([SpaceID]);

-- Index for foreign key TargetEntityID in table SpaceGrant
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceGrant]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceGrant]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetEntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceGrant_TargetEntityID ON [${flyway:defaultSchema}].[SpaceGrant] ([TargetEntityID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: vwSpaceGrants
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Grants
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceGrant
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceGrants]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceGrants];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceGrants]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpaceType_SpaceTypeID.[Name] AS [SpaceType],
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJEntity_TargetEntityID.[Name] AS [TargetEntity]
FROM
    [${flyway:defaultSchema}].[SpaceGrant] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceType] AS mjBizAppsCollaborationSpaceType_SpaceTypeID
  ON
    [s].[SpaceTypeID] = mjBizAppsCollaborationSpaceType_SpaceTypeID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_TargetEntityID
  ON
    [s].[TargetEntityID] = MJEntity_TargetEntityID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: Permissions for vwSpaceGrants
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceGrants] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spCreateSpaceGrant
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceGrant
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceGrant]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceGrant];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceGrant]
    @ID uniqueidentifier = NULL,
    @SpaceTypeID_Clear bit = 0,
    @SpaceTypeID uniqueidentifier = NULL,
    @SpaceID_Clear bit = 0,
    @SpaceID uniqueidentifier = NULL,
    @Kind nvarchar(30),
    @TargetEntityID uniqueidentifier,
    @TargetRecordID nvarchar(450),
    @Label_Clear bit = 0,
    @Label nvarchar(200) = NULL,
    @Band nvarchar(10) = NULL,
    @IsDefault bit = NULL,
    @Bindings_Clear bit = 0,
    @Bindings nvarchar(MAX) = NULL,
    @Settings_Clear bit = 0,
    @Settings nvarchar(MAX) = NULL,
    @Mode nvarchar(10) = NULL,
    @Sequence int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceGrant]
            (
                [ID],
                [SpaceTypeID],
                [SpaceID],
                [Kind],
                [TargetEntityID],
                [TargetRecordID],
                [Label],
                [Band],
                [IsDefault],
                [Bindings],
                [Settings],
                [Mode],
                [Sequence]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                CASE WHEN @SpaceTypeID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceTypeID, NULL) END,
                CASE WHEN @SpaceID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceID, NULL) END,
                @Kind,
                @TargetEntityID,
                @TargetRecordID,
                CASE WHEN @Label_Clear = 1 THEN NULL ELSE ISNULL(@Label, NULL) END,
                ISNULL(@Band, 'Shared'),
                ISNULL(@IsDefault, 0),
                CASE WHEN @Bindings_Clear = 1 THEN NULL ELSE ISNULL(@Bindings, NULL) END,
                CASE WHEN @Settings_Clear = 1 THEN NULL ELSE ISNULL(@Settings, NULL) END,
                ISNULL(@Mode, 'Extend'),
                ISNULL(@Sequence, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceGrant]
            (
                [SpaceTypeID],
                [SpaceID],
                [Kind],
                [TargetEntityID],
                [TargetRecordID],
                [Label],
                [Band],
                [IsDefault],
                [Bindings],
                [Settings],
                [Mode],
                [Sequence]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                CASE WHEN @SpaceTypeID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceTypeID, NULL) END,
                CASE WHEN @SpaceID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceID, NULL) END,
                @Kind,
                @TargetEntityID,
                @TargetRecordID,
                CASE WHEN @Label_Clear = 1 THEN NULL ELSE ISNULL(@Label, NULL) END,
                ISNULL(@Band, 'Shared'),
                ISNULL(@IsDefault, 0),
                CASE WHEN @Bindings_Clear = 1 THEN NULL ELSE ISNULL(@Bindings, NULL) END,
                CASE WHEN @Settings_Clear = 1 THEN NULL ELSE ISNULL(@Settings, NULL) END,
                ISNULL(@Mode, 'Extend'),
                ISNULL(@Sequence, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceGrants] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceGrant] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceGrant] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceGrant] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Grants */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceGrant] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceGrant] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceGrant] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spUpdateSpaceGrant
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceGrant
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceGrant]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceGrant];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceGrant]
    @ID uniqueidentifier,
    @SpaceTypeID_Clear bit = 0,
    @SpaceTypeID uniqueidentifier = NULL,
    @SpaceID_Clear bit = 0,
    @SpaceID uniqueidentifier = NULL,
    @Kind nvarchar(30) = NULL,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID nvarchar(450) = NULL,
    @Label_Clear bit = 0,
    @Label nvarchar(200) = NULL,
    @Band nvarchar(10) = NULL,
    @IsDefault bit = NULL,
    @Bindings_Clear bit = 0,
    @Bindings nvarchar(MAX) = NULL,
    @Settings_Clear bit = 0,
    @Settings nvarchar(MAX) = NULL,
    @Mode nvarchar(10) = NULL,
    @Sequence int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceGrant]
    SET
        [SpaceTypeID] = CASE WHEN @SpaceTypeID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceTypeID, [SpaceTypeID]) END,
        [SpaceID] = CASE WHEN @SpaceID_Clear = 1 THEN NULL ELSE ISNULL(@SpaceID, [SpaceID]) END,
        [Kind] = ISNULL(@Kind, [Kind]),
        [TargetEntityID] = ISNULL(@TargetEntityID, [TargetEntityID]),
        [TargetRecordID] = ISNULL(@TargetRecordID, [TargetRecordID]),
        [Label] = CASE WHEN @Label_Clear = 1 THEN NULL ELSE ISNULL(@Label, [Label]) END,
        [Band] = ISNULL(@Band, [Band]),
        [IsDefault] = ISNULL(@IsDefault, [IsDefault]),
        [Bindings] = CASE WHEN @Bindings_Clear = 1 THEN NULL ELSE ISNULL(@Bindings, [Bindings]) END,
        [Settings] = CASE WHEN @Settings_Clear = 1 THEN NULL ELSE ISNULL(@Settings, [Settings]) END,
        [Mode] = ISNULL(@Mode, [Mode]),
        [Sequence] = ISNULL(@Sequence, [Sequence]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceGrants] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceGrants]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceGrant] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceGrant] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceGrant] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceGrant table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceGrant]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceGrant];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceGrant
ON [${flyway:defaultSchema}].[SpaceGrant]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceGrant]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceGrant] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Grants */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceGrant] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceGrant] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceGrant] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Grants */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Grants
-- Item: spDeleteSpaceGrant
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceGrant
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceGrant]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceGrant];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceGrant]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceGrant]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceGrant] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceGrant] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceGrant] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Grants */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceGrant] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceGrant] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceGrant] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceItem */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceItem
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceItem_SpaceID ON [${flyway:defaultSchema}].[SpaceItem] ([SpaceID]);

-- Index for foreign key EntityID in table SpaceItem
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceItem_EntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'EntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceItem_EntityID ON [${flyway:defaultSchema}].[SpaceItem] ([EntityID]);

-- Index for foreign key PromotedByUserID in table SpaceItem
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'PromotedByUserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceItem_PromotedByUserID ON [${flyway:defaultSchema}].[SpaceItem] ([PromotedByUserID]);

-- Index for foreign key ArtifactVersionID in table SpaceItem
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceItem]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ArtifactVersionID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceItem_ArtifactVersionID ON [${flyway:defaultSchema}].[SpaceItem] ([ArtifactVersionID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: vwSpaceItems
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Items
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceItem
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceItems]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceItems];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceItems]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJEntity_EntityID.[Name] AS [Entity],
    MJUser_PromotedByUserID.[Name] AS [PromotedByUser],
    MJArtifactVersion_ArtifactVersionID.[Name] AS [ArtifactVersion]
FROM
    [${flyway:defaultSchema}].[SpaceItem] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_EntityID
  ON
    [s].[EntityID] = MJEntity_EntityID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_PromotedByUserID
  ON
    [s].[PromotedByUserID] = MJUser_PromotedByUserID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[ArtifactVersion] AS MJArtifactVersion_ArtifactVersionID
  ON
    [s].[ArtifactVersionID] = MJArtifactVersion_ArtifactVersionID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: Permissions for vwSpaceItems
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceItems] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spCreateSpaceItem
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceItem
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceItem]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceItem];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceItem]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @EntityID uniqueidentifier,
    @RecordID nvarchar(450),
    @Band nvarchar(20),
    @PromotedAt_Clear bit = 0,
    @PromotedAt datetimeoffset = NULL,
    @PromotedByUserID_Clear bit = 0,
    @PromotedByUserID uniqueidentifier = NULL,
    @Folder_Clear bit = 0,
    @Folder nvarchar(200) = NULL,
    @ArtifactVersionID_Clear bit = 0,
    @ArtifactVersionID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceItem]
            (
                [ID],
                [SpaceID],
                [EntityID],
                [RecordID],
                [Band],
                [PromotedAt],
                [PromotedByUserID],
                [Folder],
                [ArtifactVersionID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @EntityID,
                @RecordID,
                @Band,
                CASE WHEN @PromotedAt_Clear = 1 THEN NULL ELSE ISNULL(@PromotedAt, NULL) END,
                CASE WHEN @PromotedByUserID_Clear = 1 THEN NULL ELSE ISNULL(@PromotedByUserID, NULL) END,
                CASE WHEN @Folder_Clear = 1 THEN NULL ELSE ISNULL(@Folder, NULL) END,
                CASE WHEN @ArtifactVersionID_Clear = 1 THEN NULL ELSE ISNULL(@ArtifactVersionID, NULL) END
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceItem]
            (
                [SpaceID],
                [EntityID],
                [RecordID],
                [Band],
                [PromotedAt],
                [PromotedByUserID],
                [Folder],
                [ArtifactVersionID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @EntityID,
                @RecordID,
                @Band,
                CASE WHEN @PromotedAt_Clear = 1 THEN NULL ELSE ISNULL(@PromotedAt, NULL) END,
                CASE WHEN @PromotedByUserID_Clear = 1 THEN NULL ELSE ISNULL(@PromotedByUserID, NULL) END,
                CASE WHEN @Folder_Clear = 1 THEN NULL ELSE ISNULL(@Folder, NULL) END,
                CASE WHEN @ArtifactVersionID_Clear = 1 THEN NULL ELSE ISNULL(@ArtifactVersionID, NULL) END
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceItems] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceItem] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceItem] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceItem] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Items */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceItem] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceItem] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceItem] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spUpdateSpaceItem
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceItem
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceItem]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceItem];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceItem]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @EntityID uniqueidentifier = NULL,
    @RecordID nvarchar(450) = NULL,
    @Band nvarchar(20) = NULL,
    @PromotedAt_Clear bit = 0,
    @PromotedAt datetimeoffset = NULL,
    @PromotedByUserID_Clear bit = 0,
    @PromotedByUserID uniqueidentifier = NULL,
    @Folder_Clear bit = 0,
    @Folder nvarchar(200) = NULL,
    @ArtifactVersionID_Clear bit = 0,
    @ArtifactVersionID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceItem]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [EntityID] = ISNULL(@EntityID, [EntityID]),
        [RecordID] = ISNULL(@RecordID, [RecordID]),
        [Band] = ISNULL(@Band, [Band]),
        [PromotedAt] = CASE WHEN @PromotedAt_Clear = 1 THEN NULL ELSE ISNULL(@PromotedAt, [PromotedAt]) END,
        [PromotedByUserID] = CASE WHEN @PromotedByUserID_Clear = 1 THEN NULL ELSE ISNULL(@PromotedByUserID, [PromotedByUserID]) END,
        [Folder] = CASE WHEN @Folder_Clear = 1 THEN NULL ELSE ISNULL(@Folder, [Folder]) END,
        [ArtifactVersionID] = CASE WHEN @ArtifactVersionID_Clear = 1 THEN NULL ELSE ISNULL(@ArtifactVersionID, [ArtifactVersionID]) END,
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceItems] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceItems]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceItem] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceItem] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceItem] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceItem table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceItem]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceItem];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceItem
ON [${flyway:defaultSchema}].[SpaceItem]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceItem]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceItem] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Items */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceItem] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceItem] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceItem] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Items */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Items
-- Item: spDeleteSpaceItem
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceItem
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceItem]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceItem];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceItem]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceItem]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceItem] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceItem] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceItem] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Items */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceItem] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceItem] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceItem] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceMemberPin */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceMemberPin
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMemberPin_SpaceID ON [${flyway:defaultSchema}].[SpaceMemberPin] ([SpaceID]);

-- Index for foreign key UserID in table SpaceMemberPin
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'UserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMemberPin_UserID ON [${flyway:defaultSchema}].[SpaceMemberPin] ([UserID]);

-- Index for foreign key TargetEntityID in table SpaceMemberPin
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetEntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetEntityID ON [${flyway:defaultSchema}].[SpaceMemberPin] ([TargetEntityID]);

-- Index for foreign key GrantID in table SpaceMemberPin
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMemberPin]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'GrantID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMemberPin_GrantID ON [${flyway:defaultSchema}].[SpaceMemberPin] ([GrantID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: vwSpaceMemberPins
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Member Pins
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceMemberPin
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceMemberPins]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceMemberPins];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceMemberPins]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJUser_UserID.[Name] AS [User],
    MJEntity_TargetEntityID.[Name] AS [TargetEntity]
FROM
    [${flyway:defaultSchema}].[SpaceMemberPin] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_UserID
  ON
    [s].[UserID] = MJUser_UserID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_TargetEntityID
  ON
    [s].[TargetEntityID] = MJEntity_TargetEntityID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: Permissions for vwSpaceMemberPins
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceMemberPins] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spCreateSpaceMemberPin
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceMemberPin
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceMemberPin]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceMemberPin];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceMemberPin]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @UserID uniqueidentifier,
    @Kind nvarchar(20),
    @TargetEntityID_Clear bit = 0,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID_Clear bit = 0,
    @TargetRecordID nvarchar(450) = NULL,
    @GrantID_Clear bit = 0,
    @GrantID uniqueidentifier = NULL,
    @Sequence int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceMemberPin]
            (
                [ID],
                [SpaceID],
                [UserID],
                [Kind],
                [TargetEntityID],
                [TargetRecordID],
                [GrantID],
                [Sequence]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @UserID,
                @Kind,
                CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, NULL) END,
                CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, NULL) END,
                CASE WHEN @GrantID_Clear = 1 THEN NULL ELSE ISNULL(@GrantID, NULL) END,
                ISNULL(@Sequence, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceMemberPin]
            (
                [SpaceID],
                [UserID],
                [Kind],
                [TargetEntityID],
                [TargetRecordID],
                [GrantID],
                [Sequence]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @UserID,
                @Kind,
                CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, NULL) END,
                CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, NULL) END,
                CASE WHEN @GrantID_Clear = 1 THEN NULL ELSE ISNULL(@GrantID, NULL) END,
                ISNULL(@Sequence, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceMemberPins] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMemberPin] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMemberPin] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMemberPin] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Member Pins */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMemberPin] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMemberPin] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMemberPin] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spUpdateSpaceMemberPin
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceMemberPin
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceMemberPin]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceMemberPin];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceMemberPin]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @UserID uniqueidentifier = NULL,
    @Kind nvarchar(20) = NULL,
    @TargetEntityID_Clear bit = 0,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID_Clear bit = 0,
    @TargetRecordID nvarchar(450) = NULL,
    @GrantID_Clear bit = 0,
    @GrantID uniqueidentifier = NULL,
    @Sequence int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceMemberPin]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [UserID] = ISNULL(@UserID, [UserID]),
        [Kind] = ISNULL(@Kind, [Kind]),
        [TargetEntityID] = CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, [TargetEntityID]) END,
        [TargetRecordID] = CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, [TargetRecordID]) END,
        [GrantID] = CASE WHEN @GrantID_Clear = 1 THEN NULL ELSE ISNULL(@GrantID, [GrantID]) END,
        [Sequence] = ISNULL(@Sequence, [Sequence]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceMemberPins] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceMemberPins]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMemberPin] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMemberPin] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMemberPin] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceMemberPin table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceMemberPin]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceMemberPin];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceMemberPin
ON [${flyway:defaultSchema}].[SpaceMemberPin]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceMemberPin]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceMemberPin] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Member Pins */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMemberPin] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMemberPin] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMemberPin] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Member Pins */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Member Pins
-- Item: spDeleteSpaceMemberPin
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceMemberPin
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceMemberPin]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceMemberPin];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceMemberPin]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceMemberPin]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMemberPin] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMemberPin] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMemberPin] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Member Pins */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMemberPin] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMemberPin] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMemberPin] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceMember */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceMember
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMember_SpaceID ON [${flyway:defaultSchema}].[SpaceMember] ([SpaceID]);

-- Index for foreign key UserID in table SpaceMember
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMember_UserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'UserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMember_UserID ON [${flyway:defaultSchema}].[SpaceMember] ([UserID]);

-- Index for foreign key SpaceRoleTypeID in table SpaceMember
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceRoleTypeID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMember_SpaceRoleTypeID ON [${flyway:defaultSchema}].[SpaceMember] ([SpaceRoleTypeID]);

-- Index for foreign key PersonID in table SpaceMember
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMember_PersonID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceMember]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'PersonID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMember_PersonID ON [${flyway:defaultSchema}].[SpaceMember] ([PersonID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: vwSpaceMembers
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Members
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceMember
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceMembers]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceMembers];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceMembers]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJUser_UserID.[Name] AS [User],
    mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID.[Name] AS [SpaceRoleType],
    mjBizAppsCommonPerson_PersonID.[DisplayName] AS [Person]
FROM
    [${flyway:defaultSchema}].[SpaceMember] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_UserID
  ON
    [s].[UserID] = MJUser_UserID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceRoleType] AS mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID
  ON
    [s].[SpaceRoleTypeID] = mjBizAppsCollaborationSpaceRoleType_SpaceRoleTypeID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Person] AS mjBizAppsCommonPerson_PersonID
  ON
    [s].[PersonID] = mjBizAppsCommonPerson_PersonID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: Permissions for vwSpaceMembers
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceMembers] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spCreateSpaceMember
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceMember
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceMember]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceMember];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceMember]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @UserID uniqueidentifier,
    @SpaceRoleTypeID uniqueidentifier,
    @Band nvarchar(20),
    @Status nvarchar(20) = NULL,
    @SyncSource_Clear bit = 0,
    @SyncSource nvarchar(100) = NULL,
    @PersonID_Clear bit = 0,
    @PersonID uniqueidentifier = NULL,
    @ContactPrivacyMode nvarchar(20) = NULL,
    @HideContactEmailFromParticipants bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceMember]
            (
                [ID],
                [SpaceID],
                [UserID],
                [SpaceRoleTypeID],
                [Band],
                [Status],
                [SyncSource],
                [PersonID],
                [ContactPrivacyMode],
                [HideContactEmailFromParticipants]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @UserID,
                @SpaceRoleTypeID,
                @Band,
                ISNULL(@Status, 'Invited'),
                CASE WHEN @SyncSource_Clear = 1 THEN NULL ELSE ISNULL(@SyncSource, NULL) END,
                CASE WHEN @PersonID_Clear = 1 THEN NULL ELSE ISNULL(@PersonID, NULL) END,
                ISNULL(@ContactPrivacyMode, 'Inherit'),
                ISNULL(@HideContactEmailFromParticipants, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceMember]
            (
                [SpaceID],
                [UserID],
                [SpaceRoleTypeID],
                [Band],
                [Status],
                [SyncSource],
                [PersonID],
                [ContactPrivacyMode],
                [HideContactEmailFromParticipants]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @UserID,
                @SpaceRoleTypeID,
                @Band,
                ISNULL(@Status, 'Invited'),
                CASE WHEN @SyncSource_Clear = 1 THEN NULL ELSE ISNULL(@SyncSource, NULL) END,
                CASE WHEN @PersonID_Clear = 1 THEN NULL ELSE ISNULL(@PersonID, NULL) END,
                ISNULL(@ContactPrivacyMode, 'Inherit'),
                ISNULL(@HideContactEmailFromParticipants, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceMembers] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Members */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spUpdateSpaceMember
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceMember
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceMember]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceMember];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceMember]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @UserID uniqueidentifier = NULL,
    @SpaceRoleTypeID uniqueidentifier = NULL,
    @Band nvarchar(20) = NULL,
    @Status nvarchar(20) = NULL,
    @SyncSource_Clear bit = 0,
    @SyncSource nvarchar(100) = NULL,
    @PersonID_Clear bit = 0,
    @PersonID uniqueidentifier = NULL,
    @ContactPrivacyMode nvarchar(20) = NULL,
    @HideContactEmailFromParticipants bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceMember]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [UserID] = ISNULL(@UserID, [UserID]),
        [SpaceRoleTypeID] = ISNULL(@SpaceRoleTypeID, [SpaceRoleTypeID]),
        [Band] = ISNULL(@Band, [Band]),
        [Status] = ISNULL(@Status, [Status]),
        [SyncSource] = CASE WHEN @SyncSource_Clear = 1 THEN NULL ELSE ISNULL(@SyncSource, [SyncSource]) END,
        [PersonID] = CASE WHEN @PersonID_Clear = 1 THEN NULL ELSE ISNULL(@PersonID, [PersonID]) END,
        [ContactPrivacyMode] = ISNULL(@ContactPrivacyMode, [ContactPrivacyMode]),
        [HideContactEmailFromParticipants] = ISNULL(@HideContactEmailFromParticipants, [HideContactEmailFromParticipants]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceMembers] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceMembers]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceMember table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceMember]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceMember];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceMember
ON [${flyway:defaultSchema}].[SpaceMember]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceMember]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceMember] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Members */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Members */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Members
-- Item: spDeleteSpaceMember
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceMember
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceMember]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceMember];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceMember]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceMember]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Members */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceNote */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceNote
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNote]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNote]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceNote_SpaceID ON [${flyway:defaultSchema}].[SpaceNote] ([SpaceID]);

-- Index for foreign key AuthorUserID in table SpaceNote
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNote]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNote]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'AuthorUserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceNote_AuthorUserID ON [${flyway:defaultSchema}].[SpaceNote] ([AuthorUserID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: vwSpaceNotes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notes
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceNote
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceNotes]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceNotes];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceNotes]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJUser_AuthorUserID.[Name] AS [AuthorUser]
FROM
    [${flyway:defaultSchema}].[SpaceNote] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_AuthorUserID
  ON
    [s].[AuthorUserID] = MJUser_AuthorUserID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: Permissions for vwSpaceNotes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceNotes] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spCreateSpaceNote
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceNote
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceNote]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceNote];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceNote]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @Title nvarchar(200),
    @Body_Clear bit = 0,
    @Body nvarchar(MAX) = NULL,
    @Band nvarchar(10) = NULL,
    @Visibility nvarchar(10) = NULL,
    @AuthorUserID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceNote]
            (
                [ID],
                [SpaceID],
                [Title],
                [Body],
                [Band],
                [Visibility],
                [AuthorUserID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @Title,
                CASE WHEN @Body_Clear = 1 THEN NULL ELSE ISNULL(@Body, NULL) END,
                ISNULL(@Band, 'Team'),
                ISNULL(@Visibility, 'Space'),
                @AuthorUserID
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceNote]
            (
                [SpaceID],
                [Title],
                [Body],
                [Band],
                [Visibility],
                [AuthorUserID]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @Title,
                CASE WHEN @Body_Clear = 1 THEN NULL ELSE ISNULL(@Body, NULL) END,
                ISNULL(@Band, 'Team'),
                ISNULL(@Visibility, 'Space'),
                @AuthorUserID
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceNotes] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNote] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNote] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNote] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Notes */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNote] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNote] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNote] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spUpdateSpaceNote
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceNote
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceNote]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceNote];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceNote]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @Title nvarchar(200) = NULL,
    @Body_Clear bit = 0,
    @Body nvarchar(MAX) = NULL,
    @Band nvarchar(10) = NULL,
    @Visibility nvarchar(10) = NULL,
    @AuthorUserID uniqueidentifier = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceNote]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [Title] = ISNULL(@Title, [Title]),
        [Body] = CASE WHEN @Body_Clear = 1 THEN NULL ELSE ISNULL(@Body, [Body]) END,
        [Band] = ISNULL(@Band, [Band]),
        [Visibility] = ISNULL(@Visibility, [Visibility]),
        [AuthorUserID] = ISNULL(@AuthorUserID, [AuthorUserID]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceNotes] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceNotes]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNote] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNote] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNote] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNote table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceNote]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceNote];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceNote
ON [${flyway:defaultSchema}].[SpaceNote]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceNote]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceNote] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Notes */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNote] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNote] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNote] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Notes */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notes
-- Item: spDeleteSpaceNote
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceNote
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceNote]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceNote];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceNote]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceNote]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNote] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNote] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNote] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Notes */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNote] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNote] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNote] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceNoticeEvent */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceNoticeEvent
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNoticeEvent]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNoticeEvent]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_SpaceID ON [${flyway:defaultSchema}].[SpaceNoticeEvent] ([SpaceID]);

-- Index for foreign key ActorUserID in table SpaceNoticeEvent
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNoticeEvent]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNoticeEvent]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ActorUserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_ActorUserID ON [${flyway:defaultSchema}].[SpaceNoticeEvent] ([ActorUserID]);

-- Index for foreign key TargetEntityID in table SpaceNoticeEvent
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNoticeEvent]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceNoticeEvent]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetEntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetEntityID ON [${flyway:defaultSchema}].[SpaceNoticeEvent] ([TargetEntityID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: vwSpaceNoticeEvents
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notice Events
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceNoticeEvent
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceNoticeEvents]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceNoticeEvents];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceNoticeEvents]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJUser_ActorUserID.[Name] AS [ActorUser],
    MJEntity_TargetEntityID.[Name] AS [TargetEntity]
FROM
    [${flyway:defaultSchema}].[SpaceNoticeEvent] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_ActorUserID
  ON
    [s].[ActorUserID] = MJUser_ActorUserID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_TargetEntityID
  ON
    [s].[TargetEntityID] = MJEntity_TargetEntityID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: Permissions for vwSpaceNoticeEvents
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeEvents] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spCreateSpaceNoticeEvent
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceNoticeEvent
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceNoticeEvent]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @ActorUserID_Clear bit = 0,
    @ActorUserID uniqueidentifier = NULL,
    @EventKind nvarchar(50),
    @Band nvarchar(20) = NULL,
    @Title nvarchar(500),
    @Body_Clear bit = 0,
    @Body nvarchar(MAX) = NULL,
    @TargetEntityID_Clear bit = 0,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID_Clear bit = 0,
    @TargetRecordID nvarchar(450) = NULL,
    @MetadataJSON_Clear bit = 0,
    @MetadataJSON nvarchar(MAX) = NULL,
    @EventTimestamp datetimeoffset = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceNoticeEvent]
            (
                [ID],
                [SpaceID],
                [ActorUserID],
                [EventKind],
                [Band],
                [Title],
                [Body],
                [TargetEntityID],
                [TargetRecordID],
                [MetadataJSON],
                [EventTimestamp]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                CASE WHEN @ActorUserID_Clear = 1 THEN NULL ELSE ISNULL(@ActorUserID, NULL) END,
                @EventKind,
                ISNULL(@Band, 'Shared'),
                @Title,
                CASE WHEN @Body_Clear = 1 THEN NULL ELSE ISNULL(@Body, NULL) END,
                CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, NULL) END,
                CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, NULL) END,
                CASE WHEN @MetadataJSON_Clear = 1 THEN NULL ELSE ISNULL(@MetadataJSON, NULL) END,
                ISNULL(@EventTimestamp, getutcdate())
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceNoticeEvent]
            (
                [SpaceID],
                [ActorUserID],
                [EventKind],
                [Band],
                [Title],
                [Body],
                [TargetEntityID],
                [TargetRecordID],
                [MetadataJSON],
                [EventTimestamp]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                CASE WHEN @ActorUserID_Clear = 1 THEN NULL ELSE ISNULL(@ActorUserID, NULL) END,
                @EventKind,
                ISNULL(@Band, 'Shared'),
                @Title,
                CASE WHEN @Body_Clear = 1 THEN NULL ELSE ISNULL(@Body, NULL) END,
                CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, NULL) END,
                CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, NULL) END,
                CASE WHEN @MetadataJSON_Clear = 1 THEN NULL ELSE ISNULL(@MetadataJSON, NULL) END,
                ISNULL(@EventTimestamp, getutcdate())
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceNoticeEvents] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Notice Events */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeEvent] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spUpdateSpaceNoticeEvent
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceNoticeEvent
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @ActorUserID_Clear bit = 0,
    @ActorUserID uniqueidentifier = NULL,
    @EventKind nvarchar(50) = NULL,
    @Band nvarchar(20) = NULL,
    @Title nvarchar(500) = NULL,
    @Body_Clear bit = 0,
    @Body nvarchar(MAX) = NULL,
    @TargetEntityID_Clear bit = 0,
    @TargetEntityID uniqueidentifier = NULL,
    @TargetRecordID_Clear bit = 0,
    @TargetRecordID nvarchar(450) = NULL,
    @MetadataJSON_Clear bit = 0,
    @MetadataJSON nvarchar(MAX) = NULL,
    @EventTimestamp datetimeoffset = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceNoticeEvent]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [ActorUserID] = CASE WHEN @ActorUserID_Clear = 1 THEN NULL ELSE ISNULL(@ActorUserID, [ActorUserID]) END,
        [EventKind] = ISNULL(@EventKind, [EventKind]),
        [Band] = ISNULL(@Band, [Band]),
        [Title] = ISNULL(@Title, [Title]),
        [Body] = CASE WHEN @Body_Clear = 1 THEN NULL ELSE ISNULL(@Body, [Body]) END,
        [TargetEntityID] = CASE WHEN @TargetEntityID_Clear = 1 THEN NULL ELSE ISNULL(@TargetEntityID, [TargetEntityID]) END,
        [TargetRecordID] = CASE WHEN @TargetRecordID_Clear = 1 THEN NULL ELSE ISNULL(@TargetRecordID, [TargetRecordID]) END,
        [MetadataJSON] = CASE WHEN @MetadataJSON_Clear = 1 THEN NULL ELSE ISNULL(@MetadataJSON, [MetadataJSON]) END,
        [EventTimestamp] = ISNULL(@EventTimestamp, [EventTimestamp]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceNoticeEvents] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceNoticeEvents]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNoticeEvent table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceNoticeEvent]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceNoticeEvent];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceNoticeEvent
ON [${flyway:defaultSchema}].[SpaceNoticeEvent]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceNoticeEvent]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceNoticeEvent] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Notice Events */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeEvent] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Notice Events */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Events
-- Item: spDeleteSpaceNoticeEvent
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceNoticeEvent
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceNoticeEvent]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Notice Events */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeEvent] TO [cdp_Developer], [cdp_Integration];

/* Base View SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: vwSpaceNoticeWatermarks
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Notice Watermarks
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceNoticeWatermark
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceNoticeWatermarks]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpace_SpaceID.[Name] AS [Space],
    MJUser_UserID.[Name] AS [User]
FROM
    [${flyway:defaultSchema}].[SpaceNoticeWatermark] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_UserID
  ON
    [s].[UserID] = MJUser_UserID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: Permissions for vwSpaceNoticeWatermarks
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spCreateSpaceNoticeWatermark
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceNoticeWatermark
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark]
    @ID uniqueidentifier = NULL,
    @SpaceID uniqueidentifier,
    @UserID uniqueidentifier,
    @LastReadEventTimestamp datetimeoffset,
    @LastReadEventID_Clear bit = 0,
    @LastReadEventID uniqueidentifier = NULL,
    @LastReadAt datetimeoffset = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceNoticeWatermark]
            (
                [ID],
                [SpaceID],
                [UserID],
                [LastReadEventTimestamp],
                [LastReadEventID],
                [LastReadAt]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceID,
                @UserID,
                @LastReadEventTimestamp,
                CASE WHEN @LastReadEventID_Clear = 1 THEN NULL ELSE ISNULL(@LastReadEventID, NULL) END,
                ISNULL(@LastReadAt, getutcdate())
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceNoticeWatermark]
            (
                [SpaceID],
                [UserID],
                [LastReadEventTimestamp],
                [LastReadEventID],
                [LastReadAt]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceID,
                @UserID,
                @LastReadEventTimestamp,
                CASE WHEN @LastReadEventID_Clear = 1 THEN NULL ELSE ISNULL(@LastReadEventID, NULL) END,
                ISNULL(@LastReadAt, getutcdate())
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Notice Watermarks */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceNoticeWatermark] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spUpdateSpaceNoticeWatermark
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceNoticeWatermark
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark]
    @ID uniqueidentifier,
    @SpaceID uniqueidentifier = NULL,
    @UserID uniqueidentifier = NULL,
    @LastReadEventTimestamp datetimeoffset = NULL,
    @LastReadEventID_Clear bit = 0,
    @LastReadEventID uniqueidentifier = NULL,
    @LastReadAt datetimeoffset = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceNoticeWatermark]
    SET
        [SpaceID] = ISNULL(@SpaceID, [SpaceID]),
        [UserID] = ISNULL(@UserID, [UserID]),
        [LastReadEventTimestamp] = ISNULL(@LastReadEventTimestamp, [LastReadEventTimestamp]),
        [LastReadEventID] = CASE WHEN @LastReadEventID_Clear = 1 THEN NULL ELSE ISNULL(@LastReadEventID, [LastReadEventID]) END,
        [LastReadAt] = ISNULL(@LastReadAt, [LastReadAt]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceNoticeWatermarks]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceNoticeWatermark table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceNoticeWatermark]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceNoticeWatermark];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceNoticeWatermark
ON [${flyway:defaultSchema}].[SpaceNoticeWatermark]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceNoticeWatermark]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceNoticeWatermark] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Notice Watermarks */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceNoticeWatermark] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Notice Watermarks */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Notice Watermarks
-- Item: spDeleteSpaceNoticeWatermark
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceNoticeWatermark
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceNoticeWatermark]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Notice Watermarks */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceNoticeWatermark] TO [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Role Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spCreateSpaceRoleType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceRoleType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceRoleType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceRoleType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceRoleType]
    @ID uniqueidentifier = NULL,
    @Code nvarchar(40),
    @Name nvarchar(200),
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Level int,
    @MaxGrantableLevel int,
    @CanInvite bit = NULL,
    @CanPromoteBand bit = NULL,
    @CanSeeTeamBand bit = NULL,
    @IsOwnerRole bit = NULL,
    @DisplayRank int = NULL,
    @IsActive bit = NULL,
    @CanContribute bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceRoleType]
            (
                [ID],
                [Code],
                [Name],
                [Description],
                [Level],
                [MaxGrantableLevel],
                [CanInvite],
                [CanPromoteBand],
                [CanSeeTeamBand],
                [IsOwnerRole],
                [DisplayRank],
                [IsActive],
                [CanContribute]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @Code,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @Level,
                @MaxGrantableLevel,
                ISNULL(@CanInvite, 0),
                ISNULL(@CanPromoteBand, 0),
                ISNULL(@CanSeeTeamBand, 0),
                ISNULL(@IsOwnerRole, 0),
                ISNULL(@DisplayRank, 0),
                ISNULL(@IsActive, 1),
                ISNULL(@CanContribute, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceRoleType]
            (
                [Code],
                [Name],
                [Description],
                [Level],
                [MaxGrantableLevel],
                [CanInvite],
                [CanPromoteBand],
                [CanSeeTeamBand],
                [IsOwnerRole],
                [DisplayRank],
                [IsActive],
                [CanContribute]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @Code,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @Level,
                @MaxGrantableLevel,
                ISNULL(@CanInvite, 0),
                ISNULL(@CanPromoteBand, 0),
                ISNULL(@CanSeeTeamBand, 0),
                ISNULL(@IsOwnerRole, 0),
                ISNULL(@DisplayRank, 0),
                ISNULL(@IsActive, 1),
                ISNULL(@CanContribute, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceRoleTypes] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceRoleType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceRoleType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceRoleType] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Role Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceRoleType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceRoleType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceRoleType] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Role Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Role Types
-- Item: spUpdateSpaceRoleType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceRoleType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceRoleType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceRoleType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceRoleType]
    @ID uniqueidentifier,
    @Code nvarchar(40) = NULL,
    @Name nvarchar(200) = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Level int = NULL,
    @MaxGrantableLevel int = NULL,
    @CanInvite bit = NULL,
    @CanPromoteBand bit = NULL,
    @CanSeeTeamBand bit = NULL,
    @IsOwnerRole bit = NULL,
    @DisplayRank int = NULL,
    @IsActive bit = NULL,
    @CanContribute bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceRoleType]
    SET
        [Code] = ISNULL(@Code, [Code]),
        [Name] = ISNULL(@Name, [Name]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [Level] = ISNULL(@Level, [Level]),
        [MaxGrantableLevel] = ISNULL(@MaxGrantableLevel, [MaxGrantableLevel]),
        [CanInvite] = ISNULL(@CanInvite, [CanInvite]),
        [CanPromoteBand] = ISNULL(@CanPromoteBand, [CanPromoteBand]),
        [CanSeeTeamBand] = ISNULL(@CanSeeTeamBand, [CanSeeTeamBand]),
        [IsOwnerRole] = ISNULL(@IsOwnerRole, [IsOwnerRole]),
        [DisplayRank] = ISNULL(@DisplayRank, [DisplayRank]),
        [IsActive] = ISNULL(@IsActive, [IsActive]),
        [CanContribute] = ISNULL(@CanContribute, [CanContribute]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceRoleTypes] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceRoleTypes]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceRoleType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceRoleType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceRoleType] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceRoleType table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceRoleType]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceRoleType];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceRoleType
ON [${flyway:defaultSchema}].[SpaceRoleType]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceRoleType]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceRoleType] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Role Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceRoleType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceRoleType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceRoleType] TO [cdp_Developer], [cdp_Integration];

/* Base View SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: vwSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Type Status
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceTypeStatus
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceTypeStatus]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceTypeStatus];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceTypeStatus]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpaceType_SpaceTypeID.[Name] AS [SpaceType]
FROM
    [${flyway:defaultSchema}].[SpaceTypeStatus] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceType] AS mjBizAppsCollaborationSpaceType_SpaceTypeID
  ON
    [s].[SpaceTypeID] = mjBizAppsCollaborationSpaceType_SpaceTypeID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: Permissions for vwSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceTypeStatus] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spCreateSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceTypeStatus
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceTypeStatus]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceTypeStatus];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceTypeStatus]
    @ID uniqueidentifier = NULL,
    @SpaceTypeID uniqueidentifier,
    @Code nvarchar(40),
    @Name nvarchar(100),
    @Sequence int,
    @IsDefault bit = NULL,
    @ReadOnly bit = NULL,
    @Visible bit = NULL,
    @AgentRetrieval bit = NULL,
    @CanChangeAfter bit = NULL,
    @NotifyMembersOnEnter bit = NULL,
    @IsTerminal bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceTypeStatus]
            (
                [ID],
                [SpaceTypeID],
                [Code],
                [Name],
                [Sequence],
                [IsDefault],
                [ReadOnly],
                [Visible],
                [AgentRetrieval],
                [CanChangeAfter],
                [NotifyMembersOnEnter],
                [IsTerminal]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceTypeID,
                @Code,
                @Name,
                @Sequence,
                ISNULL(@IsDefault, 0),
                ISNULL(@ReadOnly, 0),
                ISNULL(@Visible, 1),
                ISNULL(@AgentRetrieval, 1),
                ISNULL(@CanChangeAfter, 1),
                ISNULL(@NotifyMembersOnEnter, 0),
                ISNULL(@IsTerminal, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceTypeStatus]
            (
                [SpaceTypeID],
                [Code],
                [Name],
                [Sequence],
                [IsDefault],
                [ReadOnly],
                [Visible],
                [AgentRetrieval],
                [CanChangeAfter],
                [NotifyMembersOnEnter],
                [IsTerminal]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceTypeID,
                @Code,
                @Name,
                @Sequence,
                ISNULL(@IsDefault, 0),
                ISNULL(@ReadOnly, 0),
                ISNULL(@Visible, 1),
                ISNULL(@AgentRetrieval, 1),
                ISNULL(@CanChangeAfter, 1),
                ISNULL(@NotifyMembersOnEnter, 0),
                ISNULL(@IsTerminal, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceTypeStatus] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceTypeStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceTypeStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceTypeStatus] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Type Status */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceTypeStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceTypeStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceTypeStatus] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spUpdateSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceTypeStatus
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceTypeStatus]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus]
    @ID uniqueidentifier,
    @SpaceTypeID uniqueidentifier = NULL,
    @Code nvarchar(40) = NULL,
    @Name nvarchar(100) = NULL,
    @Sequence int = NULL,
    @IsDefault bit = NULL,
    @ReadOnly bit = NULL,
    @Visible bit = NULL,
    @AgentRetrieval bit = NULL,
    @CanChangeAfter bit = NULL,
    @NotifyMembersOnEnter bit = NULL,
    @IsTerminal bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceTypeStatus]
    SET
        [SpaceTypeID] = ISNULL(@SpaceTypeID, [SpaceTypeID]),
        [Code] = ISNULL(@Code, [Code]),
        [Name] = ISNULL(@Name, [Name]),
        [Sequence] = ISNULL(@Sequence, [Sequence]),
        [IsDefault] = ISNULL(@IsDefault, [IsDefault]),
        [ReadOnly] = ISNULL(@ReadOnly, [ReadOnly]),
        [Visible] = ISNULL(@Visible, [Visible]),
        [AgentRetrieval] = ISNULL(@AgentRetrieval, [AgentRetrieval]),
        [CanChangeAfter] = ISNULL(@CanChangeAfter, [CanChangeAfter]),
        [NotifyMembersOnEnter] = ISNULL(@NotifyMembersOnEnter, [NotifyMembersOnEnter]),
        [IsTerminal] = ISNULL(@IsTerminal, [IsTerminal]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceTypeStatus] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceTypeStatus]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceTypeStatus table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceTypeStatus]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceTypeStatus];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceTypeStatus
ON [${flyway:defaultSchema}].[SpaceTypeStatus]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceTypeStatus]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceTypeStatus] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Type Status */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceTypeStatus] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Type Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Type Status
-- Item: spDeleteSpaceTypeStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceTypeStatus
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceTypeStatus]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceTypeStatus]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Type Status */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceTypeStatus] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for SpaceType */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key TargetApplicationID in table SpaceType
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceType]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceType]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetApplicationID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceType_TargetApplicationID ON [${flyway:defaultSchema}].[SpaceType] ([TargetApplicationID]);

/* Base View SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: vwSpaceTypes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Space Types
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  SpaceType
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaceTypes]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaceTypes];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaceTypes]
AS
SELECT
    s.*,
    MJApplication_TargetApplicationID.[Name] AS [TargetApplication]
FROM
    [${flyway:defaultSchema}].[SpaceType] AS s
LEFT OUTER JOIN
    [${mjSchema}].[Application] AS MJApplication_TargetApplicationID
  ON
    [s].[TargetApplicationID] = MJApplication_TargetApplicationID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: Permissions for vwSpaceTypes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaceTypes] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spCreateSpaceType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR SpaceType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpaceType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpaceType]
    @ID uniqueidentifier = NULL,
    @Code nvarchar(40),
    @Name nvarchar(200),
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Vocabulary nvarchar(50),
    @Discoverability nvarchar(20) = NULL,
    @JoinMode nvarchar(20) = NULL,
    @MessagingPanel bit = NULL,
    @LibraryPanel bit = NULL,
    @WorkPanel bit = NULL,
    @DefaultAgentRetrieval nvarchar(30) = NULL,
    @DefaultBand nvarchar(20) = NULL,
    @InviteApproval nvarchar(20) = NULL,
    @MemberCap_Clear bit = 0,
    @MemberCap int = NULL,
    @DisplayRank int = NULL,
    @IsActive bit = NULL,
    @DefaultAllowParentAssignees bit = NULL,
    @IconClass_Clear bit = 0,
    @IconClass nvarchar(100) = NULL,
    @Color_Clear bit = 0,
    @Color nvarchar(50) = NULL,
    @ServerDriverClass_Clear bit = 0,
    @ServerDriverClass nvarchar(255) = NULL,
    @UIDriverClass_Clear bit = 0,
    @UIDriverClass nvarchar(255) = NULL,
    @SpaceExtensionEntity_Clear bit = 0,
    @SpaceExtensionEntity nvarchar(255) = NULL,
    @Configuration_Clear bit = 0,
    @Configuration nvarchar(MAX) = NULL,
    @TargetApplicationID_Clear bit = 0,
    @TargetApplicationID uniqueidentifier = NULL,
    @DefaultAssistantIndexingPolicy nvarchar(20) = NULL,
    @DefaultContactPrivacyLevel nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[SpaceType]
            (
                [ID],
                [Code],
                [Name],
                [Description],
                [Vocabulary],
                [Discoverability],
                [JoinMode],
                [MessagingPanel],
                [LibraryPanel],
                [WorkPanel],
                [DefaultAgentRetrieval],
                [DefaultBand],
                [InviteApproval],
                [MemberCap],
                [DisplayRank],
                [IsActive],
                [DefaultAllowParentAssignees],
                [IconClass],
                [Color],
                [ServerDriverClass],
                [UIDriverClass],
                [SpaceExtensionEntity],
                [Configuration],
                [TargetApplicationID],
                [DefaultAssistantIndexingPolicy],
                [DefaultContactPrivacyLevel]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @Code,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @Vocabulary,
                ISNULL(@Discoverability, 'Hidden'),
                ISNULL(@JoinMode, 'InviteOnly'),
                ISNULL(@MessagingPanel, 1),
                ISNULL(@LibraryPanel, 0),
                ISNULL(@WorkPanel, 0),
                ISNULL(@DefaultAgentRetrieval, 'Included'),
                ISNULL(@DefaultBand, 'Team'),
                ISNULL(@InviteApproval, 'Approve'),
                CASE WHEN @MemberCap_Clear = 1 THEN NULL ELSE ISNULL(@MemberCap, NULL) END,
                ISNULL(@DisplayRank, 0),
                ISNULL(@IsActive, 1),
                ISNULL(@DefaultAllowParentAssignees, 1),
                CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, NULL) END,
                CASE WHEN @Color_Clear = 1 THEN NULL ELSE ISNULL(@Color, NULL) END,
                CASE WHEN @ServerDriverClass_Clear = 1 THEN NULL ELSE ISNULL(@ServerDriverClass, NULL) END,
                CASE WHEN @UIDriverClass_Clear = 1 THEN NULL ELSE ISNULL(@UIDriverClass, NULL) END,
                CASE WHEN @SpaceExtensionEntity_Clear = 1 THEN NULL ELSE ISNULL(@SpaceExtensionEntity, NULL) END,
                CASE WHEN @Configuration_Clear = 1 THEN NULL ELSE ISNULL(@Configuration, NULL) END,
                CASE WHEN @TargetApplicationID_Clear = 1 THEN NULL ELSE ISNULL(@TargetApplicationID, NULL) END,
                ISNULL(@DefaultAssistantIndexingPolicy, 'Included'),
                ISNULL(@DefaultContactPrivacyLevel, 'Standard')
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[SpaceType]
            (
                [Code],
                [Name],
                [Description],
                [Vocabulary],
                [Discoverability],
                [JoinMode],
                [MessagingPanel],
                [LibraryPanel],
                [WorkPanel],
                [DefaultAgentRetrieval],
                [DefaultBand],
                [InviteApproval],
                [MemberCap],
                [DisplayRank],
                [IsActive],
                [DefaultAllowParentAssignees],
                [IconClass],
                [Color],
                [ServerDriverClass],
                [UIDriverClass],
                [SpaceExtensionEntity],
                [Configuration],
                [TargetApplicationID],
                [DefaultAssistantIndexingPolicy],
                [DefaultContactPrivacyLevel]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @Code,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @Vocabulary,
                ISNULL(@Discoverability, 'Hidden'),
                ISNULL(@JoinMode, 'InviteOnly'),
                ISNULL(@MessagingPanel, 1),
                ISNULL(@LibraryPanel, 0),
                ISNULL(@WorkPanel, 0),
                ISNULL(@DefaultAgentRetrieval, 'Included'),
                ISNULL(@DefaultBand, 'Team'),
                ISNULL(@InviteApproval, 'Approve'),
                CASE WHEN @MemberCap_Clear = 1 THEN NULL ELSE ISNULL(@MemberCap, NULL) END,
                ISNULL(@DisplayRank, 0),
                ISNULL(@IsActive, 1),
                ISNULL(@DefaultAllowParentAssignees, 1),
                CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, NULL) END,
                CASE WHEN @Color_Clear = 1 THEN NULL ELSE ISNULL(@Color, NULL) END,
                CASE WHEN @ServerDriverClass_Clear = 1 THEN NULL ELSE ISNULL(@ServerDriverClass, NULL) END,
                CASE WHEN @UIDriverClass_Clear = 1 THEN NULL ELSE ISNULL(@UIDriverClass, NULL) END,
                CASE WHEN @SpaceExtensionEntity_Clear = 1 THEN NULL ELSE ISNULL(@SpaceExtensionEntity, NULL) END,
                CASE WHEN @Configuration_Clear = 1 THEN NULL ELSE ISNULL(@Configuration, NULL) END,
                CASE WHEN @TargetApplicationID_Clear = 1 THEN NULL ELSE ISNULL(@TargetApplicationID, NULL) END,
                ISNULL(@DefaultAssistantIndexingPolicy, 'Included'),
                ISNULL(@DefaultContactPrivacyLevel, 'Standard')
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceTypes] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Space Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spUpdateSpaceType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR SpaceType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpaceType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpaceType]
    @ID uniqueidentifier,
    @Code nvarchar(40) = NULL,
    @Name nvarchar(200) = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Vocabulary nvarchar(50) = NULL,
    @Discoverability nvarchar(20) = NULL,
    @JoinMode nvarchar(20) = NULL,
    @MessagingPanel bit = NULL,
    @LibraryPanel bit = NULL,
    @WorkPanel bit = NULL,
    @DefaultAgentRetrieval nvarchar(30) = NULL,
    @DefaultBand nvarchar(20) = NULL,
    @InviteApproval nvarchar(20) = NULL,
    @MemberCap_Clear bit = 0,
    @MemberCap int = NULL,
    @DisplayRank int = NULL,
    @IsActive bit = NULL,
    @DefaultAllowParentAssignees bit = NULL,
    @IconClass_Clear bit = 0,
    @IconClass nvarchar(100) = NULL,
    @Color_Clear bit = 0,
    @Color nvarchar(50) = NULL,
    @ServerDriverClass_Clear bit = 0,
    @ServerDriverClass nvarchar(255) = NULL,
    @UIDriverClass_Clear bit = 0,
    @UIDriverClass nvarchar(255) = NULL,
    @SpaceExtensionEntity_Clear bit = 0,
    @SpaceExtensionEntity nvarchar(255) = NULL,
    @Configuration_Clear bit = 0,
    @Configuration nvarchar(MAX) = NULL,
    @TargetApplicationID_Clear bit = 0,
    @TargetApplicationID uniqueidentifier = NULL,
    @DefaultAssistantIndexingPolicy nvarchar(20) = NULL,
    @DefaultContactPrivacyLevel nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[SpaceType]
    SET
        [Code] = ISNULL(@Code, [Code]),
        [Name] = ISNULL(@Name, [Name]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [Vocabulary] = ISNULL(@Vocabulary, [Vocabulary]),
        [Discoverability] = ISNULL(@Discoverability, [Discoverability]),
        [JoinMode] = ISNULL(@JoinMode, [JoinMode]),
        [MessagingPanel] = ISNULL(@MessagingPanel, [MessagingPanel]),
        [LibraryPanel] = ISNULL(@LibraryPanel, [LibraryPanel]),
        [WorkPanel] = ISNULL(@WorkPanel, [WorkPanel]),
        [DefaultAgentRetrieval] = ISNULL(@DefaultAgentRetrieval, [DefaultAgentRetrieval]),
        [DefaultBand] = ISNULL(@DefaultBand, [DefaultBand]),
        [InviteApproval] = ISNULL(@InviteApproval, [InviteApproval]),
        [MemberCap] = CASE WHEN @MemberCap_Clear = 1 THEN NULL ELSE ISNULL(@MemberCap, [MemberCap]) END,
        [DisplayRank] = ISNULL(@DisplayRank, [DisplayRank]),
        [IsActive] = ISNULL(@IsActive, [IsActive]),
        [DefaultAllowParentAssignees] = ISNULL(@DefaultAllowParentAssignees, [DefaultAllowParentAssignees]),
        [IconClass] = CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, [IconClass]) END,
        [Color] = CASE WHEN @Color_Clear = 1 THEN NULL ELSE ISNULL(@Color, [Color]) END,
        [ServerDriverClass] = CASE WHEN @ServerDriverClass_Clear = 1 THEN NULL ELSE ISNULL(@ServerDriverClass, [ServerDriverClass]) END,
        [UIDriverClass] = CASE WHEN @UIDriverClass_Clear = 1 THEN NULL ELSE ISNULL(@UIDriverClass, [UIDriverClass]) END,
        [SpaceExtensionEntity] = CASE WHEN @SpaceExtensionEntity_Clear = 1 THEN NULL ELSE ISNULL(@SpaceExtensionEntity, [SpaceExtensionEntity]) END,
        [Configuration] = CASE WHEN @Configuration_Clear = 1 THEN NULL ELSE ISNULL(@Configuration, [Configuration]) END,
        [TargetApplicationID] = CASE WHEN @TargetApplicationID_Clear = 1 THEN NULL ELSE ISNULL(@TargetApplicationID, [TargetApplicationID]) END,
        [DefaultAssistantIndexingPolicy] = ISNULL(@DefaultAssistantIndexingPolicy, [DefaultAssistantIndexingPolicy]),
        [DefaultContactPrivacyLevel] = ISNULL(@DefaultContactPrivacyLevel, [DefaultContactPrivacyLevel]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceTypes] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaceTypes]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the SpaceType table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpaceType]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpaceType];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpaceType
ON [${flyway:defaultSchema}].[SpaceType]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[SpaceType]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[SpaceType] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Space Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Space Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Types
-- Item: spDeleteSpaceType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR SpaceType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceType]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[SpaceType]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Space Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for Space */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceTypeID in table Space
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Space_SpaceTypeID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SpaceTypeID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Space_SpaceTypeID ON [${flyway:defaultSchema}].[Space] ([SpaceTypeID]);

-- Index for foreign key ParentID in table Space
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Space_ParentID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ParentID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Space_ParentID ON [${flyway:defaultSchema}].[Space] ([ParentID]);

-- Index for foreign key OwnerID in table Space
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Space_OwnerID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OwnerID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Space_OwnerID ON [${flyway:defaultSchema}].[Space] ([OwnerID]);

-- Index for foreign key StatusID in table Space
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Space_StatusID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Space]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'StatusID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Space_StatusID ON [${flyway:defaultSchema}].[Space] ([StatusID]);

/* Hierarchy Metadata Function SQL for MJ_BizApps_Collaboration: Spaces.ParentID */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fnSpaceParentID_GetHierarchyMeta
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
------------------------------------------------------------
----- HIERARCHY METADATA FUNCTION FOR: [Space].[ParentID]
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[fnSpaceParentID_GetHierarchyMeta]', 'IF') IS NOT NULL
    DROP FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetHierarchyMeta];
GO

CREATE FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetHierarchyMeta]
(
    @RecordID uniqueidentifier,
    @ParentID uniqueidentifier
)
RETURNS TABLE
AS
RETURN
(
    WITH CTE_Ancestors AS (
        SELECT
            [ID],
            [ParentID],
            0 AS [Depth],
            CAST('/' + CAST([ID] AS NVARCHAR(36)) + '/' AS NVARCHAR(MAX)) AS [Path]
        FROM
            [${flyway:defaultSchema}].[Space]
        WHERE
            [ID] = @RecordID

        UNION ALL

        SELECT
            p.[ID],
            p.[ParentID],
            c.[Depth] + 1 AS [Depth],
            CAST('/' + CAST(p.[ID] AS NVARCHAR(36)) + c.[Path] AS NVARCHAR(MAX)) AS [Path]
        FROM
            [${flyway:defaultSchema}].[Space] p
        INNER JOIN
            CTE_Ancestors c ON p.[ID] = c.[ParentID]
        WHERE
            c.[Depth] < 100
    )
    SELECT TOP 1
        a.[ID] AS [RootID],
        a.[Depth] AS [Depth],
        a.[Path] AS [Path],
        CAST(CASE WHEN ch.[ChildCount] > 0 THEN 0 ELSE 1 END AS BIT) AS [IsLeaf],
        ch.[ChildCount] AS [ChildCount]
    FROM
        CTE_Ancestors a
    OUTER APPLY (
        SELECT COUNT(1) AS [ChildCount]
        FROM [${flyway:defaultSchema}].[Space]
        WHERE [ParentID] = @RecordID
    ) ch
    WHERE
        a.[ParentID] IS NULL OR @ParentID IS NULL
    ORDER BY
        a.[Depth] DESC
);
GO

/* Descendants Traversal Function SQL for MJ_BizApps_Collaboration: Spaces.ParentID */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fnSpaceParentID_GetDescendants
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
------------------------------------------------------------
----- DESCENDANTS FUNCTION FOR: [Space].[ParentID]
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[fnSpaceParentID_GetDescendants]', 'IF') IS NOT NULL
    DROP FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetDescendants];
GO

CREATE FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetDescendants]
(
    @RootID uniqueidentifier,
    @MaxDepth INT = NULL
)
RETURNS TABLE
AS
RETURN
(
    WITH CTE_Descendants AS (
        SELECT
            [ID],
            [ParentID],
            0 AS [RelativeDepth],
            CAST('/' + CAST([ID] AS NVARCHAR(36)) + '/' AS NVARCHAR(MAX)) AS [Path]
        FROM
            [${flyway:defaultSchema}].[Space]
        WHERE
            [ID] = @RootID

        UNION ALL

        SELECT
            c.[ID],
            c.[ParentID],
            p.[RelativeDepth] + 1 AS [RelativeDepth],
            CAST(p.[Path] + CAST(c.[ID] AS NVARCHAR(36)) + '/' AS NVARCHAR(MAX)) AS [Path]
        FROM
            [${flyway:defaultSchema}].[Space] c
        INNER JOIN
            CTE_Descendants p ON c.[ParentID] = p.[ID]
        WHERE
            (@MaxDepth IS NULL OR p.[RelativeDepth] < @MaxDepth)
            AND p.[RelativeDepth] < 100
    )
    SELECT
        d.[ID] AS [ID],
        d.[RelativeDepth] AS [Depth],
        d.[Path],
        CAST(CASE WHEN EXISTS (SELECT 1 FROM [${flyway:defaultSchema}].[Space] WHERE [ParentID] = d.[ID]) THEN 0 ELSE 1 END AS BIT) AS [IsLeaf],
        (SELECT COUNT(1) FROM [${flyway:defaultSchema}].[Space] WHERE [ParentID] = d.[ID]) AS [ChildCount]
    FROM
        CTE_Descendants d
);
GO

/* Ancestors Traversal Function SQL for MJ_BizApps_Collaboration: Spaces.ParentID */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fnSpaceParentID_GetAncestors
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
------------------------------------------------------------
----- ANCESTORS FUNCTION FOR: [Space].[ParentID]
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[fnSpaceParentID_GetAncestors]', 'IF') IS NOT NULL
    DROP FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetAncestors];
GO

CREATE FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetAncestors]
(
    @RecordID uniqueidentifier
)
RETURNS TABLE
AS
RETURN
(
    WITH CTE_Ancestors AS (
        SELECT
            [ID],
            [ParentID],
            0 AS [LevelUp],
            CAST('/' + CAST([ID] AS NVARCHAR(36)) + '/' AS NVARCHAR(MAX)) AS [Path]
        FROM
            [${flyway:defaultSchema}].[Space]
        WHERE
            [ID] = @RecordID

        UNION ALL

        SELECT
            p.[ID],
            p.[ParentID],
            c.[LevelUp] + 1 AS [LevelUp],
            CAST('/' + CAST(p.[ID] AS NVARCHAR(36)) + c.[Path] AS NVARCHAR(MAX)) AS [Path]
        FROM
            [${flyway:defaultSchema}].[Space] p
        INNER JOIN
            CTE_Ancestors c ON p.[ID] = c.[ParentID]
        WHERE
            c.[LevelUp] < 100
    )
    SELECT
        a.[ID] AS [ID],
        a.[LevelUp],
        a.[Path]
    FROM
        CTE_Ancestors a
);
GO

/* Root ID Function SQL for MJ_BizApps_Collaboration: Spaces.ParentID */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: fnSpaceParentID_GetRootID
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
------------------------------------------------------------
----- ROOT ID FUNCTION FOR: [Space].[ParentID]
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[fnSpaceParentID_GetRootID]', 'IF') IS NOT NULL
    DROP FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetRootID];
GO

CREATE FUNCTION [${flyway:defaultSchema}].[fnSpaceParentID_GetRootID]
(
    @RecordID uniqueidentifier,
    @ParentID uniqueidentifier
)
RETURNS TABLE
AS
RETURN
(
    WITH CTE_RootParent AS (
        SELECT
            [ID],
            [ParentID],
            [ID] AS [RootParentID],
            0 AS [Depth]
        FROM
            [${flyway:defaultSchema}].[Space]
        WHERE
            [ID] = COALESCE(@ParentID, @RecordID)

        UNION ALL

        SELECT
            c.[ID],
            c.[ParentID],
            c.[ID] AS [RootParentID],
            p.[Depth] + 1 AS [Depth]
        FROM
            [${flyway:defaultSchema}].[Space] c
        INNER JOIN
            CTE_RootParent p ON c.[ID] = p.[ParentID]
        WHERE
            p.[Depth] < 100
    )
    SELECT TOP 1
        [RootParentID] AS RootID
    FROM
        CTE_RootParent
    WHERE
        [ParentID] IS NULL
    ORDER BY
        [RootParentID]
);
GO

/* Base View SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: vwSpaces
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Collaboration: Spaces
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  Space
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwSpaces]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwSpaces];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwSpaces]
AS
SELECT
    s.*,
    mjBizAppsCollaborationSpaceType_SpaceTypeID.[Name] AS [SpaceType],
    mjBizAppsCollaborationSpace_ParentID.[Name] AS [Parent],
    MJUser_OwnerID.[Name] AS [Owner],
    mjBizAppsCollaborationSpaceTypeStatus_StatusID.[Name] AS [Status],
    hier_ParentID.RootID AS [RootParentID],
    hier_ParentID.Depth AS [ParentIDDepth],
    hier_ParentID.Path AS [ParentIDPath],
    hier_ParentID.IsLeaf AS [ParentIDIsLeaf],
    hier_ParentID.ChildCount AS [ParentIDChildCount]
FROM
    [${flyway:defaultSchema}].[Space] AS s
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceType] AS mjBizAppsCollaborationSpaceType_SpaceTypeID
  ON
    [s].[SpaceTypeID] = mjBizAppsCollaborationSpaceType_SpaceTypeID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_ParentID
  ON
    [s].[ParentID] = mjBizAppsCollaborationSpace_ParentID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_OwnerID
  ON
    [s].[OwnerID] = MJUser_OwnerID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceTypeStatus] AS mjBizAppsCollaborationSpaceTypeStatus_StatusID
  ON
    [s].[StatusID] = mjBizAppsCollaborationSpaceTypeStatus_StatusID.[ID]
OUTER APPLY
    [${flyway:defaultSchema}].[fnSpaceParentID_GetHierarchyMeta]([s].[ID], [s].[ParentID]) AS hier_ParentID
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaces] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: Permissions for vwSpaces
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaces] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spCreateSpace
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR Space
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateSpace]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateSpace];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateSpace]
    @ID uniqueidentifier = NULL,
    @SpaceTypeID uniqueidentifier,
    @ParentID_Clear bit = 0,
    @ParentID uniqueidentifier = NULL,
    @Name nvarchar(200),
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @OwnerID uniqueidentifier,
    @InheritsMembership bit = NULL,
    @AgentRetrieval nvarchar(30) = NULL,
    @StartedAt_Clear bit = 0,
    @StartedAt datetimeoffset = NULL,
    @ClosedAt_Clear bit = 0,
    @ClosedAt datetimeoffset = NULL,
    @AllowParentAssignees bit = NULL,
    @PlannedCloseAt_Clear bit = 0,
    @PlannedCloseAt datetimeoffset = NULL,
    @IconClass_Clear bit = 0,
    @IconClass nvarchar(100) = NULL,
    @Color_Clear bit = 0,
    @Color nvarchar(50) = NULL,
    @BackgroundImageURL_Clear bit = 0,
    @BackgroundImageURL nvarchar(1000) = NULL,
    @Configuration_Clear bit = 0,
    @Configuration nvarchar(MAX) = NULL,
    @StatusID_Clear bit = 0,
    @StatusID uniqueidentifier = NULL,
    @ImageURL_Clear bit = 0,
    @ImageURL nvarchar(MAX) = NULL,
    @PriorityLevel nvarchar(20) = NULL,
    @ObjectiveSummary_Clear bit = 0,
    @ObjectiveSummary nvarchar(500) = NULL,
    @KpiTargetSummary_Clear bit = 0,
    @KpiTargetSummary nvarchar(500) = NULL,
    @CalendarSyncProvider nvarchar(20) = NULL,
    @CalendarSyncBindingID_Clear bit = 0,
    @CalendarSyncBindingID nvarchar(450) = NULL,
    @AssistantIndexingPolicy nvarchar(20) = NULL,
    @ContactPrivacyLevel nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[Space]
            (
                [ID],
                [SpaceTypeID],
                [ParentID],
                [Name],
                [Description],
                [OwnerID],
                [InheritsMembership],
                [AgentRetrieval],
                [StartedAt],
                [ClosedAt],
                [AllowParentAssignees],
                [PlannedCloseAt],
                [IconClass],
                [Color],
                [BackgroundImageURL],
                [Configuration],
                [StatusID],
                [ImageURL],
                [PriorityLevel],
                [ObjectiveSummary],
                [KpiTargetSummary],
                [CalendarSyncProvider],
                [CalendarSyncBindingID],
                [AssistantIndexingPolicy],
                [ContactPrivacyLevel]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @SpaceTypeID,
                CASE WHEN @ParentID_Clear = 1 THEN NULL ELSE ISNULL(@ParentID, NULL) END,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @OwnerID,
                ISNULL(@InheritsMembership, 0),
                ISNULL(@AgentRetrieval, 'Included'),
                CASE WHEN @StartedAt_Clear = 1 THEN NULL ELSE ISNULL(@StartedAt, NULL) END,
                CASE WHEN @ClosedAt_Clear = 1 THEN NULL ELSE ISNULL(@ClosedAt, NULL) END,
                ISNULL(@AllowParentAssignees, 1),
                CASE WHEN @PlannedCloseAt_Clear = 1 THEN NULL ELSE ISNULL(@PlannedCloseAt, NULL) END,
                CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, NULL) END,
                CASE WHEN @Color_Clear = 1 THEN NULL ELSE ISNULL(@Color, NULL) END,
                CASE WHEN @BackgroundImageURL_Clear = 1 THEN NULL ELSE ISNULL(@BackgroundImageURL, NULL) END,
                CASE WHEN @Configuration_Clear = 1 THEN NULL ELSE ISNULL(@Configuration, NULL) END,
                CASE WHEN @StatusID_Clear = 1 THEN NULL ELSE ISNULL(@StatusID, NULL) END,
                CASE WHEN @ImageURL_Clear = 1 THEN NULL ELSE ISNULL(@ImageURL, NULL) END,
                ISNULL(@PriorityLevel, 'Normal'),
                CASE WHEN @ObjectiveSummary_Clear = 1 THEN NULL ELSE ISNULL(@ObjectiveSummary, NULL) END,
                CASE WHEN @KpiTargetSummary_Clear = 1 THEN NULL ELSE ISNULL(@KpiTargetSummary, NULL) END,
                ISNULL(@CalendarSyncProvider, 'None'),
                CASE WHEN @CalendarSyncBindingID_Clear = 1 THEN NULL ELSE ISNULL(@CalendarSyncBindingID, NULL) END,
                ISNULL(@AssistantIndexingPolicy, 'Included'),
                ISNULL(@ContactPrivacyLevel, 'Standard')
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[Space]
            (
                [SpaceTypeID],
                [ParentID],
                [Name],
                [Description],
                [OwnerID],
                [InheritsMembership],
                [AgentRetrieval],
                [StartedAt],
                [ClosedAt],
                [AllowParentAssignees],
                [PlannedCloseAt],
                [IconClass],
                [Color],
                [BackgroundImageURL],
                [Configuration],
                [StatusID],
                [ImageURL],
                [PriorityLevel],
                [ObjectiveSummary],
                [KpiTargetSummary],
                [CalendarSyncProvider],
                [CalendarSyncBindingID],
                [AssistantIndexingPolicy],
                [ContactPrivacyLevel]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @SpaceTypeID,
                CASE WHEN @ParentID_Clear = 1 THEN NULL ELSE ISNULL(@ParentID, NULL) END,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @OwnerID,
                ISNULL(@InheritsMembership, 0),
                ISNULL(@AgentRetrieval, 'Included'),
                CASE WHEN @StartedAt_Clear = 1 THEN NULL ELSE ISNULL(@StartedAt, NULL) END,
                CASE WHEN @ClosedAt_Clear = 1 THEN NULL ELSE ISNULL(@ClosedAt, NULL) END,
                ISNULL(@AllowParentAssignees, 1),
                CASE WHEN @PlannedCloseAt_Clear = 1 THEN NULL ELSE ISNULL(@PlannedCloseAt, NULL) END,
                CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, NULL) END,
                CASE WHEN @Color_Clear = 1 THEN NULL ELSE ISNULL(@Color, NULL) END,
                CASE WHEN @BackgroundImageURL_Clear = 1 THEN NULL ELSE ISNULL(@BackgroundImageURL, NULL) END,
                CASE WHEN @Configuration_Clear = 1 THEN NULL ELSE ISNULL(@Configuration, NULL) END,
                CASE WHEN @StatusID_Clear = 1 THEN NULL ELSE ISNULL(@StatusID, NULL) END,
                CASE WHEN @ImageURL_Clear = 1 THEN NULL ELSE ISNULL(@ImageURL, NULL) END,
                ISNULL(@PriorityLevel, 'Normal'),
                CASE WHEN @ObjectiveSummary_Clear = 1 THEN NULL ELSE ISNULL(@ObjectiveSummary, NULL) END,
                CASE WHEN @KpiTargetSummary_Clear = 1 THEN NULL ELSE ISNULL(@KpiTargetSummary, NULL) END,
                ISNULL(@CalendarSyncProvider, 'None'),
                CASE WHEN @CalendarSyncBindingID_Clear = 1 THEN NULL ELSE ISNULL(@CalendarSyncBindingID, NULL) END,
                ISNULL(@AssistantIndexingPolicy, 'Included'),
                ISNULL(@ContactPrivacyLevel, 'Standard')
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaces] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Collaboration: Spaces */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spUpdateSpace
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR Space
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateSpace]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateSpace];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateSpace]
    @ID uniqueidentifier,
    @SpaceTypeID uniqueidentifier = NULL,
    @ParentID_Clear bit = 0,
    @ParentID uniqueidentifier = NULL,
    @Name nvarchar(200) = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @OwnerID uniqueidentifier = NULL,
    @InheritsMembership bit = NULL,
    @AgentRetrieval nvarchar(30) = NULL,
    @StartedAt_Clear bit = 0,
    @StartedAt datetimeoffset = NULL,
    @ClosedAt_Clear bit = 0,
    @ClosedAt datetimeoffset = NULL,
    @AllowParentAssignees bit = NULL,
    @PlannedCloseAt_Clear bit = 0,
    @PlannedCloseAt datetimeoffset = NULL,
    @IconClass_Clear bit = 0,
    @IconClass nvarchar(100) = NULL,
    @Color_Clear bit = 0,
    @Color nvarchar(50) = NULL,
    @BackgroundImageURL_Clear bit = 0,
    @BackgroundImageURL nvarchar(1000) = NULL,
    @Configuration_Clear bit = 0,
    @Configuration nvarchar(MAX) = NULL,
    @StatusID_Clear bit = 0,
    @StatusID uniqueidentifier = NULL,
    @ImageURL_Clear bit = 0,
    @ImageURL nvarchar(MAX) = NULL,
    @PriorityLevel nvarchar(20) = NULL,
    @ObjectiveSummary_Clear bit = 0,
    @ObjectiveSummary nvarchar(500) = NULL,
    @KpiTargetSummary_Clear bit = 0,
    @KpiTargetSummary nvarchar(500) = NULL,
    @CalendarSyncProvider nvarchar(20) = NULL,
    @CalendarSyncBindingID_Clear bit = 0,
    @CalendarSyncBindingID nvarchar(450) = NULL,
    @AssistantIndexingPolicy nvarchar(20) = NULL,
    @ContactPrivacyLevel nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[Space]
    SET
        [SpaceTypeID] = ISNULL(@SpaceTypeID, [SpaceTypeID]),
        [ParentID] = CASE WHEN @ParentID_Clear = 1 THEN NULL ELSE ISNULL(@ParentID, [ParentID]) END,
        [Name] = ISNULL(@Name, [Name]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [OwnerID] = ISNULL(@OwnerID, [OwnerID]),
        [InheritsMembership] = ISNULL(@InheritsMembership, [InheritsMembership]),
        [AgentRetrieval] = ISNULL(@AgentRetrieval, [AgentRetrieval]),
        [StartedAt] = CASE WHEN @StartedAt_Clear = 1 THEN NULL ELSE ISNULL(@StartedAt, [StartedAt]) END,
        [ClosedAt] = CASE WHEN @ClosedAt_Clear = 1 THEN NULL ELSE ISNULL(@ClosedAt, [ClosedAt]) END,
        [AllowParentAssignees] = ISNULL(@AllowParentAssignees, [AllowParentAssignees]),
        [PlannedCloseAt] = CASE WHEN @PlannedCloseAt_Clear = 1 THEN NULL ELSE ISNULL(@PlannedCloseAt, [PlannedCloseAt]) END,
        [IconClass] = CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, [IconClass]) END,
        [Color] = CASE WHEN @Color_Clear = 1 THEN NULL ELSE ISNULL(@Color, [Color]) END,
        [BackgroundImageURL] = CASE WHEN @BackgroundImageURL_Clear = 1 THEN NULL ELSE ISNULL(@BackgroundImageURL, [BackgroundImageURL]) END,
        [Configuration] = CASE WHEN @Configuration_Clear = 1 THEN NULL ELSE ISNULL(@Configuration, [Configuration]) END,
        [StatusID] = CASE WHEN @StatusID_Clear = 1 THEN NULL ELSE ISNULL(@StatusID, [StatusID]) END,
        [ImageURL] = CASE WHEN @ImageURL_Clear = 1 THEN NULL ELSE ISNULL(@ImageURL, [ImageURL]) END,
        [PriorityLevel] = ISNULL(@PriorityLevel, [PriorityLevel]),
        [ObjectiveSummary] = CASE WHEN @ObjectiveSummary_Clear = 1 THEN NULL ELSE ISNULL(@ObjectiveSummary, [ObjectiveSummary]) END,
        [KpiTargetSummary] = CASE WHEN @KpiTargetSummary_Clear = 1 THEN NULL ELSE ISNULL(@KpiTargetSummary, [KpiTargetSummary]) END,
        [CalendarSyncProvider] = ISNULL(@CalendarSyncProvider, [CalendarSyncProvider]),
        [CalendarSyncBindingID] = CASE WHEN @CalendarSyncBindingID_Clear = 1 THEN NULL ELSE ISNULL(@CalendarSyncBindingID, [CalendarSyncBindingID]) END,
        [AssistantIndexingPolicy] = ISNULL(@AssistantIndexingPolicy, [AssistantIndexingPolicy]),
        [ContactPrivacyLevel] = ISNULL(@ContactPrivacyLevel, [ContactPrivacyLevel]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaces] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwSpaces]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the Space table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateSpace]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateSpace];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateSpace
ON [${flyway:defaultSchema}].[Space]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[Space]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[Space] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Collaboration: Spaces */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Collaboration: Spaces */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Spaces
-- Item: spDeleteSpace
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR Space
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpace]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpace];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpace]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[Space]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Collaboration: Spaces */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] TO [cdp_Developer], [cdp_Integration];

/* SQL text to insert 7 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '2c4d71f5-d3e2-49e5-82d8-30b3cddc7c3b' OR (EntityID = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND Name = 'ConversationDetail')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '2c4d71f5-d3e2-49e5-82d8-30b3cddc7c3b',
            'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', -- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'),
            'ConversationDetail',
            'Conversation Detail',
            NULL,
            'nvarchar',
            200,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'c6ccbed0-9b9a-4e82-912f-5eb8d4806b0d' OR (EntityID = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND Name = 'AgentRun')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'c6ccbed0-9b9a-4e82-912f-5eb8d4806b0d',
            'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', -- Entity: MJ_BizApps_Collaboration: Space Agent Source Receipts
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31'),
            'AgentRun',
            'Agent Run',
            NULL,
            'nvarchar',
            510,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'fc3e7f78-6985-469c-b904-bbbd463a1ef4' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'RootParentID')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'fc3e7f78-6985-469c-b904-bbbd463a1ef4',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'RootParentID',
            'Root Parent ID',
            NULL,
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'ef69086a-ed5b-44e0-9131-6eb8dd228490' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ParentIDDepth')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'ef69086a-ed5b-44e0-9131-6eb8dd228490',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ParentIDDepth',
            'Parent ID Depth',
            NULL,
            'int',
            4,
            10,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '44a53d6a-1f6d-4e2e-9374-5e29dc56c890' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ParentIDPath')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '44a53d6a-1f6d-4e2e-9374-5e29dc56c890',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ParentIDPath',
            'Parent ID Path',
            NULL,
            'nvarchar',
            -1,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '09c2d121-a6b6-4b0c-aeb6-8c62ed215f6c' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ParentIDIsLeaf')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '09c2d121-a6b6-4b0c-aeb6-8c62ed215f6c',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ParentIDIsLeaf',
            'Parent ID Is Leaf',
            NULL,
            'bit',
            1,
            1,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'a9565cf6-5862-4207-8b81-7d85cc6cbbf7' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ParentIDChildCount')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'a9565cf6-5862-4207-8b81-7d85cc6cbbf7',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Entity: MJ_BizApps_Collaboration: Spaces
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
            'ParentIDChildCount',
            'Parent ID Child Count',
            NULL,
            'int',
            4,
            10,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

/* SQL text to update existing entity fields from schema (12 scoped entities) */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @EntityIDs='01596359-EC4B-449C-BA16-316DE4B92A4E,3648DC35-1DC4-4ED6-A1A6-5D87271A54DB,BFEB0850-AB22-4DCC-B13C-B82DC998E23C,E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51,E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53,41165FEC-A52B-469A-A880-3B108C39A65E,A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31,1DDE95B7-60B7-4A08-A886-57550B425C58,30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF,75E3ED25-C46B-45C1-96F7-91578D88DBE2,CB59DEA7-2155-4A33-B836-ADF2B268D2E9,A7873DEB-9B74-4E27-A95F-D84CA74F7B75', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';


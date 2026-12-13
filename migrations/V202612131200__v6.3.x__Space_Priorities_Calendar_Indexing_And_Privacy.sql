-- =============================================================================
-- Migration: V202612131200__v6.3.x__Space_Priorities_Calendar_Indexing_And_Privacy.sql
-- Adds Space/SpaceType/SpaceMember schema support for:
--   1. Priorities, Objectives / OKRs / Key Results, and KPI targets
--   2. Outlook / Teams / Google calendar sync bindings
--   3. Assistant indexing policy ('in' / 'self' / 'off') defaults and overrides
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
        [AssistantIndexingPolicy] NVARCHAR(10) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_Space_AssistantIndexingPolicy] DEFAULT (N'in'),
        [ContactPrivacyLevel] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_Space_ContactPrivacyLevel] DEFAULT (N'Standard'),
        CONSTRAINT [CK_Space_PriorityLevel]
            CHECK ([PriorityLevel] = N'Low' OR [PriorityLevel] = N'Normal' OR [PriorityLevel] = N'High' OR [PriorityLevel] = N'Critical'),
        CONSTRAINT [CK_Space_CalendarSyncProvider]
            CHECK ([CalendarSyncProvider] = N'None' OR [CalendarSyncProvider] = N'Outlook' OR [CalendarSyncProvider] = N'Teams' OR [CalendarSyncProvider] = N'Google'),
        CONSTRAINT [CK_Space_AssistantIndexingPolicy]
            CHECK ([AssistantIndexingPolicy] = N'in' OR [AssistantIndexingPolicy] = N'self' OR [AssistantIndexingPolicy] = N'off'),
        CONSTRAINT [CK_Space_ContactPrivacyLevel]
            CHECK ([ContactPrivacyLevel] = N'Standard' OR [ContactPrivacyLevel] = N'TeamOnly' OR [ContactPrivacyLevel] = N'Private');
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
    @value = N'Assistant indexing policy governing vector/search scope: in (included across ancestor/peer retrieval), self (indexed only when querying this space directly), or off (excluded from assistant indexing).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'AssistantIndexingPolicy';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Contact privacy visibility policy for members in this space (Standard, TeamOnly, or Private).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'Space',
    @level2type = N'COLUMN', @level2name = N'ContactPrivacyLevel';
GO

-- 2. SpaceType defaults
ALTER TABLE [${flyway:defaultSchema}].[SpaceType]
    ADD [DefaultAssistantIndexingPolicy] NVARCHAR(10) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_SpaceType_DefaultAssistantIndexingPolicy] DEFAULT (N'in'),
        [DefaultContactPrivacyLevel] NVARCHAR(20) COLLATE SQL_Latin1_General_CP1_CI_AS NOT NULL
            CONSTRAINT [DF_SpaceType_DefaultContactPrivacyLevel] DEFAULT (N'Standard'),
        CONSTRAINT [CK_SpaceType_DefaultAssistantIndexingPolicy]
            CHECK ([DefaultAssistantIndexingPolicy] = N'in' OR [DefaultAssistantIndexingPolicy] = N'self' OR [DefaultAssistantIndexingPolicy] = N'off'),
        CONSTRAINT [CK_SpaceType_DefaultContactPrivacyLevel]
            CHECK ([DefaultContactPrivacyLevel] = N'Standard' OR [DefaultContactPrivacyLevel] = N'TeamOnly' OR [DefaultContactPrivacyLevel] = N'Private');
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Default AssistantIndexingPolicy applied when creating new spaces of this type (in, self, or off).',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceType',
    @level2type = N'COLUMN', @level2name = N'DefaultAssistantIndexingPolicy';
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, TeamOnly, or Private).',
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
            CHECK ([ContactPrivacyMode] = N'Inherit' OR [ContactPrivacyMode] = N'TeamOnly' OR [ContactPrivacyMode] = N'Private');
GO

EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Member-level contact privacy override within the space (Inherit, TeamOnly, or Private).',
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
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

/* SQL text to update existing entities from schema */
EXEC [${mjSchema}].[spUpdateExistingEntitiesFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to insert 11 new entity field(s) */

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'd4bfa1dd-6acf-4244-8020-56257758731d' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'PriorityLevel')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        'd4bfa1dd-6acf-4244-8020-56257758731d',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'PriorityLevel',
        'Priority Level',
        'Execution priority tier for the space (Low, Normal, High, or Critical).',
        'nvarchar',
        40,
        0,
        0,
        0,
        '(''Normal'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'af226004-fcc7-4ce3-a3e4-3a27fff95521' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ObjectiveSummary')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        'af226004-fcc7-4ce3-a3e4-3a27fff95521',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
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
        'None',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '60b8e113-95f5-466d-8608-1934bb325465' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'KpiTargetSummary')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '60b8e113-95f5-466d-8608-1934bb325465',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'KpiTargetSummary',
        'KPI Target Summary',
        'Summary of KPI targets and measurable outcomes tracked for this space.',
        'nvarchar',
        1000,
        0,
        0,
        1,
        NULL,
        0,
        'None',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'a801a037-eb6b-4bf9-acc4-84e8e686ed84' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'CalendarSyncProvider')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        'a801a037-eb6b-4bf9-acc4-84e8e686ed84',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'CalendarSyncProvider',
        'Calendar Sync Provider',
        'External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).',
        'nvarchar',
        40,
        0,
        0,
        0,
        '(''None'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'd3b4e464-bdc8-4c09-9a17-4f5dcd7cc970' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'CalendarSyncBindingID')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        'd3b4e464-bdc8-4c09-9a17-4f5dcd7cc970',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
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
        'None',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '99af4b49-7226-4157-bbfd-7273a8ab033d' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'AssistantIndexingPolicy')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '99af4b49-7226-4157-bbfd-7273a8ab033d',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'AssistantIndexingPolicy',
        'Assistant Indexing Policy',
        'Assistant indexing policy governing vector/search scope: in (included across ancestor/peer retrieval), self (indexed only when querying this space directly), or off (excluded from assistant indexing).',
        'nvarchar',
        20,
        0,
        0,
        0,
        '(''in'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '5232240b-88e0-4d5e-9dad-64a0832aaa00' OR (EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB' AND Name = 'ContactPrivacyLevel')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '5232240b-88e0-4d5e-9dad-64a0832aaa00',
        '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'),
        'ContactPrivacyLevel',
        'Contact Privacy Level',
        'Contact privacy visibility policy for members in this space (Standard, TeamOnly, or Private).',
        'nvarchar',
        40,
        0,
        0,
        0,
        '(''Standard'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '9fe29b88-6883-495a-9246-a32e6667f649' OR (EntityID = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND Name = 'DefaultAssistantIndexingPolicy')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '9fe29b88-6883-495a-9246-a32e6667f649',
        '01596359-EC4B-449C-BA16-316DE4B92A4E',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E'),
        'DefaultAssistantIndexingPolicy',
        'Default Assistant Indexing Policy',
        'Default AssistantIndexingPolicy applied when creating new spaces of this type (in, self, or off).',
        'nvarchar',
        20,
        0,
        0,
        0,
        '(''in'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '4f0507e1-a819-4a26-80f3-2d1d07711083' OR (EntityID = '01596359-EC4B-449C-BA16-316DE4B92A4E' AND Name = 'DefaultContactPrivacyLevel')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '4f0507e1-a819-4a26-80f3-2d1d07711083',
        '01596359-EC4B-449C-BA16-316DE4B92A4E',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '01596359-EC4B-449C-BA16-316DE4B92A4E'),
        'DefaultContactPrivacyLevel',
        'Default Contact Privacy Level',
        'Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, TeamOnly, or Private).',
        'nvarchar',
        40,
        0,
        0,
        0,
        '(''Standard'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'b4aaa5d1-555e-4467-a125-05583595d958' OR (EntityID = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND Name = 'ContactPrivacyMode')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        'b4aaa5d1-555e-4467-a125-05583595d958',
        'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'),
        'ContactPrivacyMode',
        'Contact Privacy Mode',
        'Member-level contact privacy override within the space (Inherit, TeamOnly, or Private).',
        'nvarchar',
        40,
        0,
        0,
        0,
        '(''Inherit'')',
        0,
        'List',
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
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '4e249cc1-b2e1-4af6-9cf4-3bddaa723dc9' OR (EntityID = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND Name = 'HideContactEmailFromParticipants')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [ValueListType], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField],
        [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [DefaultInView], [IsPrimaryKey], [IsUnique], [RelatedEntityDisplayType],
        [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '4e249cc1-b2e1-4af6-9cf4-3bddaa723dc9',
        'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'),
        'HideContactEmailFromParticipants',
        'Hide Contact Email From Participants',
        'When 1, suppresses this member''s email and direct contact metadata from Shared-band Space Participants.',
        'bit',
        1,
        1,
        0,
        0,
        '((0))',
        0,
        'None',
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
    );
END;

/* SQL text to insert EntityFieldValue rows for new List fields */
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '6ff92b45-164f-4c10-bd2a-df74f3ac3735')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('6ff92b45-164f-4c10-bd2a-df74f3ac3735', 'd4bfa1dd-6acf-4244-8020-56257758731d', 1, N'Low', N'Low', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '50fe3d32-f998-4943-b67a-09f6f9c3a121')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('50fe3d32-f998-4943-b67a-09f6f9c3a121', 'd4bfa1dd-6acf-4244-8020-56257758731d', 2, N'Normal', N'Normal', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'ed9e41e5-2893-417b-9a1b-6ac2f93aa6b5')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('ed9e41e5-2893-417b-9a1b-6ac2f93aa6b5', 'd4bfa1dd-6acf-4244-8020-56257758731d', 3, N'High', N'High', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '232ce269-90cb-4bcd-a2f4-2c38821bcc37')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('232ce269-90cb-4bcd-a2f4-2c38821bcc37', 'd4bfa1dd-6acf-4244-8020-56257758731d', 4, N'Critical', N'Critical', NULL, GETUTCDATE(), GETUTCDATE());

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '4b38d49f-87e4-4923-a0d1-f9bbcfe2e507')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('4b38d49f-87e4-4923-a0d1-f9bbcfe2e507', 'a801a037-eb6b-4bf9-acc4-84e8e686ed84', 1, N'None', N'None', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'a37e7be1-e850-4471-b23b-223cf1c56e1d')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('a37e7be1-e850-4471-b23b-223cf1c56e1d', 'a801a037-eb6b-4bf9-acc4-84e8e686ed84', 2, N'Outlook', N'Outlook', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'becfee17-b9ef-4006-9566-3debd9cdbb91')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('becfee17-b9ef-4006-9566-3debd9cdbb91', 'a801a037-eb6b-4bf9-acc4-84e8e686ed84', 3, N'Teams', N'Teams', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'bdd97a7c-e0c0-441e-86ec-f1e508b14096')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('bdd97a7c-e0c0-441e-86ec-f1e508b14096', 'a801a037-eb6b-4bf9-acc4-84e8e686ed84', 4, N'Google', N'Google', NULL, GETUTCDATE(), GETUTCDATE());

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '6c9cfec8-5f7c-409c-a467-fe7a7692bb15')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('6c9cfec8-5f7c-409c-a467-fe7a7692bb15', '99af4b49-7226-4157-bbfd-7273a8ab033d', 1, N'in', N'in', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '8d7f0583-ba20-481e-8892-674f1ba1a245')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('8d7f0583-ba20-481e-8892-674f1ba1a245', '99af4b49-7226-4157-bbfd-7273a8ab033d', 2, N'self', N'self', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'd692094e-2b3b-4857-aeab-a228477638f9')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('d692094e-2b3b-4857-aeab-a228477638f9', '99af4b49-7226-4157-bbfd-7273a8ab033d', 3, N'off', N'off', NULL, GETUTCDATE(), GETUTCDATE());

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'a5708439-f6d8-4661-9223-f73005c445bf')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('a5708439-f6d8-4661-9223-f73005c445bf', '5232240b-88e0-4d5e-9dad-64a0832aaa00', 1, N'Standard', N'Standard', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '2136d3be-9a20-4a50-a300-2a95accb7322')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('2136d3be-9a20-4a50-a300-2a95accb7322', '5232240b-88e0-4d5e-9dad-64a0832aaa00', 2, N'TeamOnly', N'TeamOnly', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '6fe139f0-9ef9-4241-9420-e9e7c7c8e971')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('6fe139f0-9ef9-4241-9420-e9e7c7c8e971', '5232240b-88e0-4d5e-9dad-64a0832aaa00', 3, N'Private', N'Private', NULL, GETUTCDATE(), GETUTCDATE());

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '44378599-eee0-46c0-8db3-5c83e26db80d')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('44378599-eee0-46c0-8db3-5c83e26db80d', '9fe29b88-6883-495a-9246-a32e6667f649', 1, N'in', N'in', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '1ff600be-f628-4089-a39c-92082fb72da6')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('1ff600be-f628-4089-a39c-92082fb72da6', '9fe29b88-6883-495a-9246-a32e6667f649', 2, N'self', N'self', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '550c0f69-32d4-4b4f-8f87-d596adc0fd3e')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('550c0f69-32d4-4b4f-8f87-d596adc0fd3e', '9fe29b88-6883-495a-9246-a32e6667f649', 3, N'off', N'off', NULL, GETUTCDATE(), GETUTCDATE());

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '97fa725c-d1a3-4c4b-b24d-4778b060a44a')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('97fa725c-d1a3-4c4b-b24d-4778b060a44a', '4f0507e1-a819-4a26-80f3-2d1d07711083', 1, N'Standard', N'Standard', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '6ed49846-b08b-4d31-a827-37606b4fa1c7')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('6ed49846-b08b-4d31-a827-37606b4fa1c7', '4f0507e1-a819-4a26-80f3-2d1d07711083', 2, N'TeamOnly', N'TeamOnly', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '231a9af3-cbf4-4493-ab25-c83d951dcb18')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('231a9af3-cbf4-4493-ab25-c83d951dcb18', '4f0507e1-a819-4a26-80f3-2d1d07711083', 3, N'Private', N'Private', NULL, GETUTCDATE(), GETUTCDATE());

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '2917d0d0-1cd7-4487-ab47-c799e583f7af')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('2917d0d0-1cd7-4487-ab47-c799e583f7af', 'b4aaa5d1-555e-4467-a125-05583595d958', 1, N'Inherit', N'Inherit', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = '36674016-8a2a-4d47-83c4-1d899c5cfa09')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('36674016-8a2a-4d47-83c4-1d899c5cfa09', 'b4aaa5d1-555e-4467-a125-05583595d958', 2, N'TeamOnly', N'TeamOnly', NULL, GETUTCDATE(), GETUTCDATE());
IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [ID] = 'ca005787-a20a-4f0b-a20e-907826073694')
    INSERT INTO [${mjSchema}].[EntityFieldValue] ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Description], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES ('ca005787-a20a-4f0b-a20e-907826073694', 'b4aaa5d1-555e-4467-a125-05583595d958', 3, N'Private', N'Private', NULL, GETUTCDATE(), GETUTCDATE());

/* SQL text to update existing entity fields from schema */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync schema info from database schemas */
EXEC [${mjSchema}].[spUpdateSchemaInfoFromDatabase] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* Base View SQL for MJ_BizApps_Collaboration: Spaces */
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
    mjBizAppsCollaborationSpaceTypeStatus_StatusID.[Name] AS [Status]
FROM
    [${flyway:defaultSchema}].[Space] AS s
INNER JOIN
    [${flyway:defaultSchema}].[SpaceType] AS mjBizAppsCollaborationSpaceType_SpaceTypeID
  ON
    [s].[SpaceTypeID] = mjBizAppsCollaborationSpaceType_SpaceTypeID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_ParentID
  ON
    [s].[ParentID] = mjBizAppsCollaborationSpace_ParentID.[ID]
INNER JOIN
    [${mjSchema}].[User] AS MJUser_OwnerID
  ON
    [s].[OwnerID] = MJUser_OwnerID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[SpaceTypeStatus] AS mjBizAppsCollaborationSpaceTypeStatus_StatusID
  ON
    [s].[StatusID] = mjBizAppsCollaborationSpaceTypeStatus_StatusID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwSpaces] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwSpaces] TO [cdp_UI], [cdp_Developer], [cdp_Integration];
GO

/* CREATE PROCEDURE FOR Space */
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
    @AssistantIndexingPolicy nvarchar(10) = NULL,
    @ContactPrivacyLevel nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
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
                ISNULL(@AssistantIndexingPolicy, 'in'),
                ISNULL(@ContactPrivacyLevel, 'Standard')
            )
    END
    ELSE
    BEGIN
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
                ISNULL(@AssistantIndexingPolicy, 'in'),
                ISNULL(@ContactPrivacyLevel, 'Standard')
            )
    END
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaces] WHERE [ID] = (SELECT [ID] FROM @InsertedRow)
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] FROM [cdp_Developer]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpace] TO [cdp_Developer], [cdp_Integration];
GO

/* UPDATE PROCEDURE FOR Space */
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
    @AssistantIndexingPolicy nvarchar(10) = NULL,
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

    IF @@ROWCOUNT = 0
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaces] WHERE 1=0
    ELSE
        SELECT * FROM [${flyway:defaultSchema}].[vwSpaces] WHERE [ID] = @ID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpace] TO [cdp_Developer], [cdp_Integration];
GO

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
        UPDATE [${flyway:defaultSchema}].[Space]
        SET __mj_UpdatedAt = GETUTCDATE()
        FROM [${flyway:defaultSchema}].[Space] AS _organicTable
        INNER JOIN INSERTED AS I ON _organicTable.[ID] = I.[ID];
    END
END;
GO

IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpace]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpace];
GO
CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpace]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM [${flyway:defaultSchema}].[Space] WHERE [ID] = @ID;
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID]
    ELSE
        SELECT @ID AS [ID]
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpace] TO [cdp_Developer], [cdp_Integration];
GO

/* Base View SQL for MJ_BizApps_Collaboration: Space Types */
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
GO

/* CREATE PROCEDURE FOR SpaceType */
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
    @DefaultAssistantIndexingPolicy nvarchar(10) = NULL,
    @DefaultContactPrivacyLevel nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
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
                ISNULL(@DefaultAssistantIndexingPolicy, 'in'),
                ISNULL(@DefaultContactPrivacyLevel, 'Standard')
            )
    END
    ELSE
    BEGIN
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
                ISNULL(@DefaultAssistantIndexingPolicy, 'in'),
                ISNULL(@DefaultContactPrivacyLevel, 'Standard')
            )
    END
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceTypes] WHERE [ID] = (SELECT [ID] FROM @InsertedRow)
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] FROM [cdp_Developer]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceType] TO [cdp_Developer], [cdp_Integration];
GO

/* UPDATE PROCEDURE FOR SpaceType */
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
    @DefaultAssistantIndexingPolicy nvarchar(10) = NULL,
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

    IF @@ROWCOUNT = 0
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceTypes] WHERE 1=0
    ELSE
        SELECT * FROM [${flyway:defaultSchema}].[vwSpaceTypes] WHERE [ID] = @ID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceType] TO [cdp_Developer], [cdp_Integration];
GO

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
        UPDATE [${flyway:defaultSchema}].[SpaceType]
        SET __mj_UpdatedAt = GETUTCDATE()
        FROM [${flyway:defaultSchema}].[SpaceType] AS _organicTable
        INNER JOIN INSERTED AS I ON _organicTable.[ID] = I.[ID];
    END
END;
GO

IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceType];
GO
CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceType]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM [${flyway:defaultSchema}].[SpaceType] WHERE [ID] = @ID;
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID]
    ELSE
        SELECT @ID AS [ID]
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceType] TO [cdp_Developer], [cdp_Integration];
GO

/* Base View SQL for MJ_BizApps_Collaboration: Space Members */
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
INNER JOIN
    [${flyway:defaultSchema}].[Space] AS mjBizAppsCollaborationSpace_SpaceID
  ON
    [s].[SpaceID] = mjBizAppsCollaborationSpace_SpaceID.[ID]
INNER JOIN
    [${mjSchema}].[User] AS MJUser_UserID
  ON
    [s].[UserID] = MJUser_UserID.[ID]
INNER JOIN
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
GO

/* CREATE PROCEDURE FOR SpaceMember */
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
    SELECT * FROM [${flyway:defaultSchema}].[vwSpaceMembers] WHERE [ID] = (SELECT [ID] FROM @InsertedRow)
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] FROM [cdp_Developer]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateSpaceMember] TO [cdp_Developer], [cdp_Integration];
GO

/* UPDATE PROCEDURE FOR SpaceMember */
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

    IF @@ROWCOUNT = 0
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwSpaceMembers] WHERE 1=0
    ELSE
        SELECT * FROM [${flyway:defaultSchema}].[vwSpaceMembers] WHERE [ID] = @ID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateSpaceMember] TO [cdp_Developer], [cdp_Integration];
GO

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
        UPDATE [${flyway:defaultSchema}].[SpaceMember]
        SET __mj_UpdatedAt = GETUTCDATE()
        FROM [${flyway:defaultSchema}].[SpaceMember] AS _organicTable
        INNER JOIN INSERTED AS I ON _organicTable.[ID] = I.[ID];
    END
END;
GO

IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteSpaceMember]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceMember];
GO
CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteSpaceMember]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM [${flyway:defaultSchema}].[SpaceMember] WHERE [ID] = @ID;
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID]
    ELSE
        SELECT @ID AS [ID]
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteSpaceMember] TO [cdp_Developer], [cdp_Integration];
GO

/* SQL text to update existing entity fields from schema (3 scoped entities) */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @EntityIDs='3648DC35-1DC4-4ED6-A1A6-5D87271A54DB,01596359-EC4B-449C-BA16-316DE4B92A4E,BFEB0850-AB22-4DCC-B13C-B82DC998E23C', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

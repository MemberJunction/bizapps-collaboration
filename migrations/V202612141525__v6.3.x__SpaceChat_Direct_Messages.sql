-- =============================================================================
-- Migration: V202612141525__v6.3.x__SpaceChat_Direct_Messages.sql
-- Adds ParticipantUserID to SpaceChat, widens CK_SpaceChat_Kind to include
-- 'Direct' for 1-to-1 direct messages between two space participants, updates
-- CK_SpaceChat_AssistantOwner, and projects two User Tier-0 RecordAccessGrant
-- rows (OwnerUserID + ParticipantUserID) in trgSpaceChat_ProjectRecordAccessGrants.
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Add ParticipantUserID column and foreign key to User
ALTER TABLE [${flyway:defaultSchema}].[SpaceChat]
    ADD [ParticipantUserID] UNIQUEIDENTIFIER NULL,
    CONSTRAINT [FK_SpaceChat_ParticipantUser] FOREIGN KEY ([ParticipantUserID]) REFERENCES [${mjSchema}].[User] ([ID]);
GO

-- 2. Widen CK_SpaceChat_Kind to include 'Direct'
ALTER TABLE [${flyway:defaultSchema}].[SpaceChat]
    DROP CONSTRAINT [CK_SpaceChat_Kind];
GO

ALTER TABLE [${flyway:defaultSchema}].[SpaceChat]
    ADD CONSTRAINT [CK_SpaceChat_Kind] CHECK ([Kind] IN ('General', 'Private', 'Topic', 'Assistant', 'Direct'));
GO

-- 3. Update CK_SpaceChat_AssistantOwner to enforce participant invariants across all kinds
ALTER TABLE [${flyway:defaultSchema}].[SpaceChat]
    DROP CONSTRAINT [CK_SpaceChat_AssistantOwner];
GO

ALTER TABLE [${flyway:defaultSchema}].[SpaceChat]
    ADD CONSTRAINT [CK_SpaceChat_AssistantOwner] CHECK (
        ([Kind] = 'Assistant' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NULL)
        OR ([Kind] = 'Direct' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL AND [OwnerUserID] <> [ParticipantUserID])
        OR ([Kind] NOT IN ('Assistant', 'Direct') AND [OwnerUserID] IS NULL AND [ParticipantUserID] IS NULL)
    );
GO

-- 4. Column descriptions
EXEC sp_addextendedproperty @name = N'MS_Description',
    @value = N'For a Direct space chat (1-to-1 direct message): the second user participating in the direct message alongside OwnerUserID. Null on General, Private, Topic, and Assistant chats.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceChat',
    @level2type = N'COLUMN', @level2name = N'ParticipantUserID';
GO

EXEC sp_updateextendedproperty @name = N'MS_Description',
    @value = N'For an Assistant space chat (1-to-1 with an agent) or Direct space chat (1-to-1 direct message): the initiating user who owns the conversation. Null on General, Private, and Topic chats.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceChat',
    @level2type = N'COLUMN', @level2name = N'OwnerUserID';
GO

-- 4b. Deterministic persisted pair columns + filtered unique index enforcing symmetric active DM pair uniqueness atomically
ALTER TABLE [${flyway:defaultSchema}].[SpaceChat]
    ADD [DirectPairUserLowID] AS (
            CASE
                WHEN [Kind] = N'Direct' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL
                THEN CASE WHEN [OwnerUserID] <= [ParticipantUserID] THEN [OwnerUserID] ELSE [ParticipantUserID] END
                ELSE NULL
            END
        ) PERSISTED,
        [DirectPairUserHighID] AS (
            CASE
                WHEN [Kind] = N'Direct' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL
                THEN CASE WHEN [OwnerUserID] <= [ParticipantUserID] THEN [ParticipantUserID] ELSE [OwnerUserID] END
                ELSE NULL
            END
        ) PERSISTED;
GO

EXEC sp_addextendedproperty @name = N'MS_Description',
    @value = N'Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceChat',
    @level2type = N'COLUMN', @level2name = N'DirectPairUserLowID';
GO

EXEC sp_addextendedproperty @name = N'MS_Description',
    @value = N'Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE', @level1name = N'SpaceChat',
    @level2type = N'COLUMN', @level2name = N'DirectPairUserHighID';
GO

CREATE UNIQUE NONCLUSTERED INDEX [UQ_SpaceChat_Direct_ActivePair]
    ON [${flyway:defaultSchema}].[SpaceChat] ([SpaceID], [DirectPairUserLowID], [DirectPairUserHighID])
    WHERE [Kind] = N'Direct' AND [Status] = N'Active' AND [DirectPairUserLowID] IS NOT NULL AND [DirectPairUserHighID] IS NOT NULL;
GO

-- 5. Update RecordAccessGrant projection trigger so Direct chats:
--    (a) enforce symmetric 1:1 pair uniqueness (blocking concurrent A->B and B->A duplicates), and
--    (b) project User Tier-0 grants solely to active space members among OwnerUserID and ParticipantUserID
--        on both SpaceChat and MJ: Conversations.
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceChat_ProjectRecordAccessGrants]
ON [${flyway:defaultSchema}].[SpaceChat]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (
        SELECT 1
        FROM inserted AS i
        INNER JOIN [${flyway:defaultSchema}].[SpaceChat] AS sc
            ON sc.[SpaceID] = i.[SpaceID]
           AND sc.[Kind] = N'Direct'
           AND sc.[Status] = N'Active'
           AND sc.[ID] <> i.[ID]
           AND (
               (sc.[OwnerUserID] = i.[OwnerUserID] AND sc.[ParticipantUserID] = i.[ParticipantUserID])
               OR (sc.[OwnerUserID] = i.[ParticipantUserID] AND sc.[ParticipantUserID] = i.[OwnerUserID])
           )
        WHERE i.[Kind] = N'Direct'
          AND i.[Status] = N'Active'
    )
        THROW 50010, N'An active Direct conversation already exists between these two participants in this space.', 1;

    DECLARE @AffectedKeys TABLE (SourceKey NVARCHAR(250) NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedKeys (SourceKey)
    SELECT DISTINCT LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @AffectedKeys AS ak ON rag.[SourceRecordKey] = ak.SourceKey
    WHERE rag.[SourceEntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
      AND rag.[SourceKind] = N'Projector';

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        DECLARE @SpaceStatus TABLE (
            SpaceID  UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
            Visible  BIT NOT NULL,
            ReadOnly BIT NOT NULL
        );

        INSERT INTO @SpaceStatus (SpaceID, Visible, ReadOnly)
        SELECT DISTINCT
            s.[ID],
            CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT),
            CAST(COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN s.[ClosedAt] IS NULL THEN 0 ELSE 1 END) AS BIT)
        FROM [${flyway:defaultSchema}].[Space] AS s
        INNER JOIN (SELECT DISTINCT [SpaceID] FROM inserted) AS sc ON sc.[SpaceID] = s.[ID]
        LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = s.[StatusID]
        OUTER APPLY (
            SELECT TOP 1 d.[Visible], d.[ReadOnly]
            FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
            WHERE d.[SpaceTypeID] = s.[SpaceTypeID]
              AND ((s.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (s.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
            ORDER BY d.[Sequence]
        ) AS derived;

        -- SpaceChat grants: General/Topic/Private -> Space principal; Assistant -> OwnerUserID; Direct -> active members among OwnerUserID + ParticipantUserID
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            sc.[ID],
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN N'User' ELSE N'Space' END,
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN sc.[OwnerUserID] ELSE sc.[SpaceID] END,
            1,
            CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN CAST(0 AS TINYINT) WHEN sc.[Kind] = N'Private' THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END,
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN 0 ELSE 1 END,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            NULL
        FROM inserted AS sc
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
        WHERE st.Visible = 1
          AND (sc.[Kind] NOT IN (N'Assistant', N'Direct') OR (sc.[OwnerUserID] IS NOT NULL AND sc.[OwnerUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'))
          AND (
              sc.[Kind] <> N'Direct'
              OR EXISTS (
                  SELECT 1
                  FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
                  LEFT JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
                      ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                     AND rhc.[InheritanceScope] = N'Membership'
                     AND rhc.[AncestorUUID] = pgm.[PrincipalID]
                     AND rhc.[DescendantUUID] = sc.[SpaceID]
                  WHERE pgm.[PrincipalType] = N'Space'
                    AND pgm.[MemberType] = N'User'
                    AND pgm.[MemberID] = sc.[OwnerUserID]
                    AND pgm.[IsActive] = 1
                    AND (pgm.[PrincipalID] = sc.[SpaceID] OR rhc.[DescendantUUID] IS NOT NULL)
              )
          );

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            sc.[ID],
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            N'User',
            sc.[ParticipantUserID],
            1,
            CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CAST(0 AS TINYINT),
            0,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            NULL
        FROM inserted AS sc
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
        WHERE st.Visible = 1
          AND sc.[Kind] = N'Direct'
          AND sc.[ParticipantUserID] IS NOT NULL
          AND sc.[ParticipantUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'
          AND (sc.[OwnerUserID] IS NULL OR sc.[ParticipantUserID] <> sc.[OwnerUserID])
          AND EXISTS (
              SELECT 1
              FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
              LEFT JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
                  ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                 AND rhc.[InheritanceScope] = N'Membership'
                 AND rhc.[AncestorUUID] = pgm.[PrincipalID]
                 AND rhc.[DescendantUUID] = sc.[SpaceID]
              WHERE pgm.[PrincipalType] = N'Space'
                AND pgm.[MemberType] = N'User'
                AND pgm.[MemberID] = sc.[ParticipantUserID]
                AND pgm.[IsActive] = 1
                AND (pgm.[PrincipalID] = sc.[SpaceID] OR rhc.[DescendantUUID] IS NOT NULL)
          );

        -- Linked MJ: Conversations grants
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6',
            sc.[ConversationID],
            LOWER(CONVERT(NVARCHAR(36), sc.[ConversationID])),
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN N'User' ELSE N'Space' END,
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN sc.[OwnerUserID] ELSE sc.[SpaceID] END,
            1,
            CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN CAST(0 AS TINYINT) WHEN sc.[Kind] = N'Private' THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END,
            CASE WHEN sc.[Kind] IN (N'Assistant', N'Direct') THEN 0 ELSE 1 END,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            NULL
        FROM inserted AS sc
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
        WHERE st.Visible = 1
          AND sc.[ConversationID] IS NOT NULL
          AND (sc.[Kind] NOT IN (N'Assistant', N'Direct') OR (sc.[OwnerUserID] IS NOT NULL AND sc.[OwnerUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'))
          AND (
              sc.[Kind] <> N'Direct'
              OR EXISTS (
                  SELECT 1
                  FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
                  LEFT JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
                      ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                     AND rhc.[InheritanceScope] = N'Membership'
                     AND rhc.[AncestorUUID] = pgm.[PrincipalID]
                     AND rhc.[DescendantUUID] = sc.[SpaceID]
                  WHERE pgm.[PrincipalType] = N'Space'
                    AND pgm.[MemberType] = N'User'
                    AND pgm.[MemberID] = sc.[OwnerUserID]
                    AND pgm.[IsActive] = 1
                    AND (pgm.[PrincipalID] = sc.[SpaceID] OR rhc.[DescendantUUID] IS NOT NULL)
              )
          );

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6',
            sc.[ConversationID],
            LOWER(CONVERT(NVARCHAR(36), sc.[ConversationID])),
            N'User',
            sc.[ParticipantUserID],
            1,
            CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CAST(0 AS TINYINT),
            0,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            NULL
        FROM inserted AS sc
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
        WHERE st.Visible = 1
          AND sc.[Kind] = N'Direct'
          AND sc.[ConversationID] IS NOT NULL
          AND sc.[ParticipantUserID] IS NOT NULL
          AND sc.[ParticipantUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'
          AND (sc.[OwnerUserID] IS NULL OR sc.[ParticipantUserID] <> sc.[OwnerUserID])
          AND EXISTS (
              SELECT 1
              FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
              LEFT JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
                  ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                 AND rhc.[InheritanceScope] = N'Membership'
                 AND rhc.[AncestorUUID] = pgm.[PrincipalID]
                 AND rhc.[DescendantUUID] = sc.[SpaceID]
              WHERE pgm.[PrincipalType] = N'Space'
                AND pgm.[MemberType] = N'User'
                AND pgm.[MemberID] = sc.[ParticipantUserID]
                AND pgm.[IsActive] = 1
                AND (pgm.[PrincipalID] = sc.[SpaceID] OR rhc.[DescendantUUID] IS NOT NULL)
          );
    END;
END;
GO
-- 6. Cascade SpaceMember changes into Direct SpaceChat User grants so removing a member
--    immediately revokes their RLS access to Direct chats in the space (and inherited descendants).
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceMember_ProjectPrincipalGroupMember]
ON [${flyway:defaultSchema}].[SpaceMember]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([SpaceID]) OR UPDATE([UserID]) OR UPDATE([SpaceRoleTypeID]) OR UPDATE([Status]))
            RETURN;
    END;

    DECLARE @AffectedKeys TABLE (SourceKey NVARCHAR(250) NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedKeys (SourceKey)
    SELECT DISTINCT LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE pgm
    FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
    INNER JOIN @AffectedKeys AS ak ON pgm.[SourceRecordKey] = ak.SourceKey
    WHERE pgm.[SourceEntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
      AND pgm.[PrincipalType] = N'Space';

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[PrincipalGroupMember]
            ([PrincipalType], [PrincipalID], [PrincipalHierarchyEntityID], [PrincipalHierarchyScope],
             [MemberType], [MemberID], [TierLevel], [SourceEntityID], [SourceRecordKey], [IsActive], [ExpiresAt])
        SELECT
            N'Space',
            i.[SpaceID],
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            N'Membership',
            N'User',
            i.[UserID],
            CASE WHEN r.[CanSeeTeamBand] = 1 THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END,
            'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            1,
            NULL
        FROM inserted AS i
        INNER JOIN [${flyway:defaultSchema}].[SpaceRoleType] AS r
            ON r.[ID] = i.[SpaceRoleTypeID]
        WHERE i.[Status] = N'Active'
          AND i.[UserID] IS NOT NULL
          AND i.[UserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';
    END;

    -- Reconcile Direct SpaceChat User grants for any affected (UserID, Space subtree)
    DECLARE @AffectedUsers TABLE (UserID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    INSERT INTO @AffectedUsers (UserID)
    SELECT DISTINCT src.[UserID]
    FROM (
        SELECT [UserID] FROM deleted WHERE [UserID] IS NOT NULL
        UNION ALL
        SELECT [UserID] FROM inserted WHERE [UserID] IS NOT NULL
    ) AS src;

    DECLARE @AffectedSpaces TABLE (SpaceID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    INSERT INTO @AffectedSpaces (SpaceID)
    SELECT DISTINCT target.[SpaceID]
    FROM (
        SELECT [SpaceID] FROM deleted
        UNION ALL
        SELECT [SpaceID] FROM inserted
        UNION ALL
        SELECT rhc.[DescendantUUID] AS [SpaceID]
        FROM (
            SELECT [SpaceID] FROM deleted
            UNION ALL
            SELECT [SpaceID] FROM inserted
        ) AS base
        INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
            ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
           AND rhc.[InheritanceScope] = N'Membership'
           AND rhc.[AncestorUUID] = base.[SpaceID]
    ) AS target;

    DECLARE @DirectChats TABLE (
        ID                UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
        SpaceID           UNIQUEIDENTIFIER NOT NULL,
        ConversationID    UNIQUEIDENTIFIER NULL,
        Status            NVARCHAR(50) NOT NULL,
        OwnerUserID       UNIQUEIDENTIFIER NULL,
        ParticipantUserID UNIQUEIDENTIFIER NULL
    );

    INSERT INTO @DirectChats (ID, SpaceID, ConversationID, Status, OwnerUserID, ParticipantUserID)
    SELECT sc.[ID], sc.[SpaceID], sc.[ConversationID], sc.[Status], sc.[OwnerUserID], sc.[ParticipantUserID]
    FROM [${flyway:defaultSchema}].[SpaceChat] AS sc
    INNER JOIN @AffectedSpaces AS sp ON sp.SpaceID = sc.[SpaceID]
    WHERE sc.[Kind] = N'Direct'
      AND (
          sc.[OwnerUserID] IN (SELECT UserID FROM @AffectedUsers)
          OR sc.[ParticipantUserID] IN (SELECT UserID FROM @AffectedUsers)
      );

    IF EXISTS (SELECT 1 FROM @DirectChats)
    BEGIN
        DELETE rag
        FROM [${mjSchema}].[RecordAccessGrant] AS rag
        INNER JOIN @DirectChats AS dc ON rag.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(36), dc.ID))
        WHERE rag.[SourceEntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
          AND rag.[SourceKind] = N'Projector';

        DECLARE @DirectSpaceStatus TABLE (
            SpaceID  UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
            Visible  BIT NOT NULL,
            ReadOnly BIT NOT NULL
        );

        INSERT INTO @DirectSpaceStatus (SpaceID, Visible, ReadOnly)
        SELECT DISTINCT
            s.[ID],
            CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT),
            CAST(COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN s.[ClosedAt] IS NULL THEN 0 ELSE 1 END) AS BIT)
        FROM [${flyway:defaultSchema}].[Space] AS s
        INNER JOIN (SELECT DISTINCT SpaceID FROM @DirectChats) AS dc ON dc.SpaceID = s.[ID]
        LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = s.[StatusID]
        OUTER APPLY (
            SELECT TOP 1 d.[Visible], d.[ReadOnly]
            FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
            WHERE d.[SpaceTypeID] = s.[SpaceTypeID]
              AND ((s.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (s.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
            ORDER BY d.[Sequence]
        ) AS derived;

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            tgt.EntityID,
            tgt.RecordUUID,
            LOWER(CONVERT(NVARCHAR(36), tgt.RecordUUID)),
            N'User',
            u.UserID,
            1,
            CASE WHEN st.ReadOnly = 0 AND dc.Status = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CAST(0 AS TINYINT),
            0,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), dc.ID)),
            NULL
        FROM @DirectChats AS dc
        INNER JOIN @DirectSpaceStatus AS st ON st.SpaceID = dc.SpaceID
        CROSS APPLY (
            SELECT dc.OwnerUserID AS UserID WHERE dc.OwnerUserID IS NOT NULL
            UNION
            SELECT dc.ParticipantUserID AS UserID WHERE dc.ParticipantUserID IS NOT NULL
        ) AS u
        CROSS APPLY (
            SELECT '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AS EntityID, dc.ID AS RecordUUID
            UNION ALL
            SELECT '13248F34-2837-EF11-86D4-6045BDEE16E6' AS EntityID, dc.ConversationID AS RecordUUID WHERE dc.ConversationID IS NOT NULL
        ) AS tgt
        WHERE st.Visible = 1
          AND u.UserID <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'
          AND EXISTS (
              SELECT 1
              FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
              LEFT JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
                  ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                 AND rhc.[InheritanceScope] = N'Membership'
                 AND rhc.[AncestorUUID] = pgm.[PrincipalID]
                 AND rhc.[DescendantUUID] = dc.SpaceID
              WHERE pgm.[PrincipalType] = N'Space'
                AND pgm.[MemberType] = N'User'
                AND pgm.[MemberID] = u.UserID
                AND pgm.[IsActive] = 1
                AND (pgm.[PrincipalID] = dc.SpaceID OR rhc.[DescendantUUID] IS NOT NULL)
          );
    END;
END;
GO

-- 6b. Update trgSpace_ParentID_HierarchyClosure so hierarchy/inheritance changes reconcile
--     Direct SpaceChat + Conversation User RecordAccessGrant rows across affected descendants.
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpace_ParentID_HierarchyClosure]
ON [${flyway:defaultSchema}].[Space]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted AS i WHERE i.[ID] = i.[ParentID])
        THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): a record cannot be its own ancestor.', 1;

    DECLARE @IsUpdate BIT = CASE WHEN EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted) THEN 1 ELSE 0 END;

    IF @IsUpdate = 1
    BEGIN
        IF NOT (UPDATE([ParentID]) OR UPDATE([InheritsMembership]))
            RETURN;
    END;

    DECLARE @LockRes INT;
    EXEC @LockRes = sp_getapplock
        @Resource = N'MJ_RHC:3648DC35-1DC4-4ED6-A1A6-5D87271A54DB:Membership',
        @LockMode = 'Exclusive',
        @LockOwner = 'Transaction',
        @LockTimeout = 30000;
    IF @LockRes < 0
        THROW 50002, N'Failed to acquire hierarchy closure lock for MJ_BizApps_Collaboration: Spaces (ParentID).', 1;

    IF EXISTS (SELECT 1 FROM inserted) AND (NOT EXISTS (SELECT 1 FROM deleted) OR UPDATE([ParentID]))
    BEGIN
        DECLARE @HasPhysicalCycle BIT = 0;
        ;WITH _phys_anc AS (
            SELECT
                i.[ID] AS StartID,
                i.[ParentID] AS AncID,
                CONVERT(NVARCHAR(MAX), LOWER(CONVERT(NVARCHAR(36), i.[ID]))) AS VisitedPath
            FROM inserted AS i
            WHERE i.[ParentID] IS NOT NULL
              AND (
                  NOT EXISTS (SELECT 1 FROM deleted AS d WHERE d.[ID] = i.[ID])
                  OR EXISTS (
                      SELECT 1 FROM deleted AS d
                      WHERE d.[ID] = i.[ID]
                        AND (d.[ParentID] <> i.[ParentID] OR d.[ParentID] IS NULL)
                  )
              )
            UNION ALL
            SELECT
                p.StartID,
                t.[ParentID] AS AncID,
                p.VisitedPath + N',' + LOWER(CONVERT(NVARCHAR(36), p.AncID))
            FROM _phys_anc AS p
            INNER JOIN [${flyway:defaultSchema}].[Space] AS t ON t.[ID] = p.AncID
            WHERE t.[ParentID] IS NOT NULL
              AND p.AncID <> p.StartID
              AND CHARINDEX(LOWER(CONVERT(NVARCHAR(36), p.AncID)), p.VisitedPath) = 0
        )
        SELECT @HasPhysicalCycle = CASE WHEN EXISTS (SELECT 1 FROM _phys_anc WHERE AncID = StartID) THEN 1 ELSE 0 END
        OPTION (MAXRECURSION 0);
        IF @HasPhysicalCycle = 1
            THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): target parent is within subtree.', 1;
    END;

    IF @IsUpdate = 1
    BEGIN
        IF NOT EXISTS (
            SELECT 1
            FROM inserted AS i
            INNER JOIN deleted AS d ON i.[ID] = d.[ID]
            CROSS APPLY (
                SELECT
                    CASE WHEN i.[InheritsMembership] = 1 THEN i.[ParentID] ELSE NULL END AS NewEff,
                    CASE WHEN d.[InheritsMembership] = 1 THEN d.[ParentID] ELSE NULL END AS OldEff
            ) AS eff
            WHERE eff.NewEff <> eff.OldEff
               OR (eff.NewEff IS NULL AND eff.OldEff IS NOT NULL)
               OR (eff.NewEff IS NOT NULL AND eff.OldEff IS NULL)
        )
            RETURN;
    END;

    DECLARE @DeletedIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    DECLARE @InsertedIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NULL);
    DECLARE @MovedIds TABLE (ID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NULL);
    DECLARE @Reattach TABLE (ChildID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NOT NULL);

    INSERT INTO @DeletedIds (ID)
    SELECT d.[ID] FROM deleted AS d
    WHERE NOT EXISTS (SELECT 1 FROM inserted AS i WHERE i.[ID] = d.[ID]);

    INSERT INTO @InsertedIds (ID, NewParentID)
    SELECT i.[ID], CASE WHEN i.[InheritsMembership] = 1 THEN i.[ParentID] ELSE NULL END
    FROM inserted AS i
    WHERE NOT EXISTS (SELECT 1 FROM deleted AS d WHERE d.[ID] = i.[ID]);

    INSERT INTO @MovedIds (ID, NewParentID)
    SELECT i.[ID], eff.NewEff
    FROM inserted AS i
    INNER JOIN deleted AS d ON i.[ID] = d.[ID]
    CROSS APPLY (
        SELECT
            CASE WHEN i.[InheritsMembership] = 1 THEN i.[ParentID] ELSE NULL END AS NewEff,
            CASE WHEN d.[InheritsMembership] = 1 THEN d.[ParentID] ELSE NULL END AS OldEff
    ) AS eff
    WHERE eff.NewEff <> eff.OldEff
       OR (eff.NewEff IS NULL AND eff.OldEff IS NOT NULL)
       OR (eff.NewEff IS NOT NULL AND eff.OldEff IS NULL);

    INSERT INTO @Reattach (ChildID, NewParentID)
    SELECT [ID], [NewParentID] FROM @InsertedIds WHERE [NewParentID] IS NOT NULL
    UNION ALL
    SELECT [ID], [NewParentID] FROM @MovedIds WHERE [NewParentID] IS NOT NULL;

    IF EXISTS (SELECT 1 FROM @Reattach WHERE ChildID = NewParentID)
        THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): a record cannot be its own ancestor.', 1;

    IF EXISTS (SELECT 1 FROM @DeletedIds)
    BEGIN
        DELETE rhc
        FROM [${mjSchema}].[RecordHierarchyClosure] AS rhc
        WHERE rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
          AND rhc.[InheritanceScope] = N'Membership'
          AND (
              EXISTS (SELECT 1 FROM @DeletedIds AS del WHERE del.ID = rhc.[AncestorUUID])
              OR EXISTS (SELECT 1 FROM @DeletedIds AS del WHERE del.ID = rhc.[DescendantUUID])
          );
    END;

    IF EXISTS (SELECT 1 FROM @MovedIds)
    BEGIN
        DELETE rhc
        FROM [${mjSchema}].[RecordHierarchyClosure] AS rhc
        WHERE rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
          AND rhc.[InheritanceScope] = N'Membership'
          AND rhc.[Depth] > 0
          AND EXISTS (
              SELECT 1
              FROM @MovedIds AS m
              INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS up
                  ON up.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                 AND up.[InheritanceScope] = N'Membership'
                 AND up.[DescendantUUID] = m.ID
                 AND up.[AncestorUUID] = rhc.[AncestorUUID]
                 AND up.[Depth] > 0
              INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS dn
                  ON dn.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                 AND dn.[InheritanceScope] = N'Membership'
                 AND dn.[AncestorUUID] = m.ID
                 AND dn.[DescendantUUID] = rhc.[DescendantUUID]
          );
    END;

    IF EXISTS (SELECT 1 FROM @InsertedIds)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordHierarchyClosure]
            ([EntityID], [AncestorUUID], [DescendantUUID], [AncestorKey], [DescendantKey], [Depth], [InheritanceScope])
        SELECT
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            ins.ID,
            ins.ID,
            LOWER(CONVERT(NVARCHAR(36), ins.ID)),
            LOWER(CONVERT(NVARCHAR(36), ins.ID)),
            0,
            N'Membership'
        FROM @InsertedIds AS ins
        WHERE NOT EXISTS (
            SELECT 1 FROM [${mjSchema}].[RecordHierarchyClosure] AS ex
            WHERE ex.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
              AND ex.[InheritanceScope] = N'Membership'
              AND ex.[AncestorKey] = LOWER(CONVERT(NVARCHAR(36), ins.ID))
              AND ex.[DescendantKey] = LOWER(CONVERT(NVARCHAR(36), ins.ID))
        );
    END;

    DECLARE @Wave TABLE (ChildID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY, NewParentID UNIQUEIDENTIFIER NOT NULL);

    WHILE EXISTS (SELECT 1 FROM @Reattach)
    BEGIN
        DELETE FROM @Wave;

        INSERT INTO @Wave (ChildID, NewParentID)
        SELECT r.ChildID, r.NewParentID
        FROM @Reattach AS r
        WHERE NOT EXISTS (SELECT 1 FROM @Reattach AS r2 WHERE r2.ChildID = r.NewParentID);

        IF NOT EXISTS (SELECT 1 FROM @Wave)
            THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): cyclic parent chain.', 1;

        IF EXISTS (
            SELECT 1
            FROM @Wave AS w
            INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS ex
                ON ex.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
               AND ex.[InheritanceScope] = N'Membership'
               AND ex.[AncestorUUID] = w.ChildID
               AND ex.[DescendantUUID] = w.NewParentID
        )
            THROW 50001, N'Hierarchy cycle detected in MJ_BizApps_Collaboration: Spaces (ParentID): target parent is within subtree.', 1;

        IF EXISTS (
            SELECT 1
            FROM @Wave AS w
            INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS anc
                ON anc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
               AND anc.[InheritanceScope] = N'Membership'
               AND anc.[DescendantUUID] = w.NewParentID
            INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS dsc
                ON dsc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
               AND dsc.[InheritanceScope] = N'Membership'
               AND dsc.[AncestorUUID] = w.ChildID
            WHERE anc.[Depth] + 1 + dsc.[Depth] > 32
        )
            THROW 50001, N'Hierarchy maximum depth (32) exceeded in MJ_BizApps_Collaboration: Spaces (ParentID).', 1;

        INSERT INTO [${mjSchema}].[RecordHierarchyClosure]
            ([EntityID], [AncestorUUID], [DescendantUUID], [AncestorKey], [DescendantKey], [Depth], [InheritanceScope])
        SELECT
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            anc.[AncestorUUID],
            dsc.[DescendantUUID],
            anc.[AncestorKey],
            dsc.[DescendantKey],
            MIN(anc.[Depth] + 1 + dsc.[Depth]),
            N'Membership'
        FROM @Wave AS w
        INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS anc
            ON anc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
           AND anc.[InheritanceScope] = N'Membership'
           AND anc.[DescendantUUID] = w.NewParentID
        INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS dsc
            ON dsc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
           AND dsc.[InheritanceScope] = N'Membership'
           AND dsc.[AncestorUUID] = w.ChildID
        WHERE NOT EXISTS (
            SELECT 1 FROM [${mjSchema}].[RecordHierarchyClosure] AS ex
            WHERE ex.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
              AND ex.[InheritanceScope] = N'Membership'
              AND ex.[AncestorKey] = anc.[AncestorKey]
              AND ex.[DescendantKey] = dsc.[DescendantKey]
        )
        GROUP BY anc.[AncestorUUID], dsc.[DescendantUUID], anc.[AncestorKey], dsc.[DescendantKey];

        DELETE r FROM @Reattach AS r INNER JOIN @Wave AS w ON w.ChildID = r.ChildID;
    END;

    -- Reconcile Direct SpaceChat + MJ: Conversations User grants for affected spaces and their descendants
    DECLARE @ReconcileSpaces TABLE (SpaceID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);
    INSERT INTO @ReconcileSpaces (SpaceID)
    SELECT DISTINCT s.SpaceID
    FROM (
        SELECT [ID] AS SpaceID FROM @InsertedIds
        UNION ALL
        SELECT [ID] AS SpaceID FROM @MovedIds
        UNION ALL
        SELECT rhc.[DescendantUUID] AS SpaceID
        FROM (
            SELECT [ID] AS AncestorID FROM @InsertedIds
            UNION ALL
            SELECT [ID] AS AncestorID FROM @MovedIds
        ) AS base
        INNER JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
            ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
           AND rhc.[InheritanceScope] = N'Membership'
           AND rhc.[AncestorUUID] = base.AncestorID
    ) AS s;

    DECLARE @HierarchyDirectChats TABLE (
        ID                UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
        SpaceID           UNIQUEIDENTIFIER NOT NULL,
        ConversationID    UNIQUEIDENTIFIER NULL,
        Status            NVARCHAR(50) NOT NULL,
        OwnerUserID       UNIQUEIDENTIFIER NULL,
        ParticipantUserID UNIQUEIDENTIFIER NULL
    );

    INSERT INTO @HierarchyDirectChats (ID, SpaceID, ConversationID, Status, OwnerUserID, ParticipantUserID)
    SELECT sc.[ID], sc.[SpaceID], sc.[ConversationID], sc.[Status], sc.[OwnerUserID], sc.[ParticipantUserID]
    FROM [${flyway:defaultSchema}].[SpaceChat] AS sc
    INNER JOIN @ReconcileSpaces AS rs ON rs.SpaceID = sc.[SpaceID]
    WHERE sc.[Kind] = N'Direct';

    IF EXISTS (SELECT 1 FROM @HierarchyDirectChats)
    BEGIN
        DELETE rag
        FROM [${mjSchema}].[RecordAccessGrant] AS rag
        INNER JOIN @HierarchyDirectChats AS dc ON rag.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(36), dc.ID))
        WHERE rag.[SourceEntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'
          AND rag.[SourceKind] = N'Projector';

        DECLARE @HierarchySpaceStatus TABLE (
            SpaceID  UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
            Visible  BIT NOT NULL,
            ReadOnly BIT NOT NULL
        );

        INSERT INTO @HierarchySpaceStatus (SpaceID, Visible, ReadOnly)
        SELECT DISTINCT
            s.[ID],
            CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT),
            CAST(COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN s.[ClosedAt] IS NULL THEN 0 ELSE 1 END) AS BIT)
        FROM [${flyway:defaultSchema}].[Space] AS s
        INNER JOIN (SELECT DISTINCT SpaceID FROM @HierarchyDirectChats) AS dc ON dc.SpaceID = s.[ID]
        LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = s.[StatusID]
        OUTER APPLY (
            SELECT TOP 1 d.[Visible], d.[ReadOnly]
            FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
            WHERE d.[SpaceTypeID] = s.[SpaceTypeID]
              AND ((s.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (s.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
            ORDER BY d.[Sequence]
        ) AS derived;

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            tgt.EntityID,
            tgt.RecordUUID,
            LOWER(CONVERT(NVARCHAR(36), tgt.RecordUUID)),
            N'User',
            u.UserID,
            1,
            CASE WHEN st.ReadOnly = 0 AND dc.Status = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CAST(0 AS TINYINT),
            0,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), dc.ID)),
            NULL
        FROM @HierarchyDirectChats AS dc
        INNER JOIN @HierarchySpaceStatus AS st ON st.SpaceID = dc.SpaceID
        CROSS APPLY (
            SELECT dc.OwnerUserID AS UserID WHERE dc.OwnerUserID IS NOT NULL
            UNION
            SELECT dc.ParticipantUserID AS UserID WHERE dc.ParticipantUserID IS NOT NULL
        ) AS u
        CROSS APPLY (
            SELECT '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AS EntityID, dc.ID AS RecordUUID
            UNION ALL
            SELECT '13248F34-2837-EF11-86D4-6045BDEE16E6' AS EntityID, dc.ConversationID AS RecordUUID WHERE dc.ConversationID IS NOT NULL
        ) AS tgt
        WHERE st.Visible = 1
          AND u.UserID <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'
          AND EXISTS (
              SELECT 1
              FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
              LEFT JOIN [${mjSchema}].[RecordHierarchyClosure] AS rhc
                  ON rhc.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
                 AND rhc.[InheritanceScope] = N'Membership'
                 AND rhc.[AncestorUUID] = pgm.[PrincipalID]
                 AND rhc.[DescendantUUID] = dc.SpaceID
              WHERE pgm.[PrincipalType] = N'Space'
                AND pgm.[MemberType] = N'User'
                AND pgm.[MemberID] = u.UserID
                AND pgm.[IsActive] = 1
                AND (pgm.[PrincipalID] = dc.SpaceID OR rhc.[DescendantUUID] IS NOT NULL)
          );
    END;
END;
GO




















































-- =============================================================================
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

/* SQL text to update existing entities from schema */
EXEC [${mjSchema}].[spUpdateExistingEntitiesFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to insert 1 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '8e1a86e8-2712-4f34-8000-29e668914cd9' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'ParticipantUserID')) BEGIN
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
            '8e1a86e8-2712-4f34-8000-29e668914cd9',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2', -- Entity: MJ_BizApps_Collaboration: Space Chats
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'),
            'ParticipantUserID',
            'Participant User ID',
            'For a Direct space chat (1-to-1 direct message): the second user participating in the direct message alongside OwnerUserID. Null on General, Private, Topic, and Assistant chats.',
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            'E1238F34-2837-EF11-86D4-6045BDEE16E6',
            'ID',
            0,
            0,
            1,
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

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync Direct value for SpaceChat.Kind entity field ID A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C */
IF NOT EXISTS (
    SELECT 1
    FROM [${mjSchema}].[EntityFieldValue]
    WHERE [ID] = 'ab81def8-f1a7-450e-b925-00abd1f72d62'
       OR ([EntityFieldID] = 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C' AND [Value] = N'Direct')
)
BEGIN
    INSERT INTO [${mjSchema}].[EntityFieldValue]
        ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
    VALUES
        (
            'ab81def8-f1a7-450e-b925-00abd1f72d62',
            'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C',
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityFieldValue] WHERE [EntityFieldID] = 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C'),
            N'Direct',
            N'Direct',
            N'Check',
            GETUTCDATE(),
            GETUTCDATE()
        );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '7EE838A6-44C2-4E1E-813E-C25918B1F468' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'DirectPairUserLowID')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description], [Type], [Length], [Precision], [Scale],
        [AllowsNull], [DefaultValue], [AutoIncrement], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField], [IncludeInUserSearchAPI],
        [IncludeRelatedEntityNameFieldInBaseView], [DefaultInView], [IsPrimaryKey], [IsUnique],
        [RelatedEntityDisplayType], [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        '7EE838A6-44C2-4E1E-813E-C25918B1F468',
        '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'),
        N'DirectPairUserLowID',
        N'Direct Pair User Low ID',
        N'Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
        N'uniqueidentifier', 16, 0, 0, 1, NULL, 0, 0, 1, 1,
        NULL, NULL, 0, 0, 0, 0, 0, 0, N'Search', GETUTCDATE(), GETUTCDATE()
    );
END;

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'DD2FE7DA-71A5-404B-A6DC-1CC83471F282' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'DirectPairUserHighID')) BEGIN
    INSERT INTO [${mjSchema}].[EntityField]
    (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description], [Type], [Length], [Precision], [Scale],
        [AllowsNull], [DefaultValue], [AutoIncrement], [AllowUpdateAPI], [IsVirtual], [IsComputed],
        [RelatedEntityID], [RelatedEntityFieldName], [IsNameField], [IncludeInUserSearchAPI],
        [IncludeRelatedEntityNameFieldInBaseView], [DefaultInView], [IsPrimaryKey], [IsUnique],
        [RelatedEntityDisplayType], [__mj_CreatedAt], [__mj_UpdatedAt]
    )
    VALUES
    (
        'DD2FE7DA-71A5-404B-A6DC-1CC83471F282',
        '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'),
        N'DirectPairUserHighID',
        N'Direct Pair User High ID',
        N'Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
        N'uniqueidentifier', 16, 0, 0, 1, NULL, 0, 0, 1, 1,
        NULL, NULL, 0, 0, 0, 0, 0, 0, N'Search', GETUTCDATE(), GETUTCDATE()
    );
END;

/* Create Entity Relationship: MJ: Users -> MJ_BizApps_Collaboration: Space Chats (One To Many via ParticipantUserID) */
   IF NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[EntityRelationship] WHERE [ID] = '5159224e-9b2e-4198-9b6a-f8aee2ed08a3' OR ([EntityID] = 'E1238F34-2837-EF11-86D4-6045BDEE16E6' AND [RelatedEntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND [RelatedEntityJoinField] = 'ParticipantUserID')
   )
   BEGIN
      INSERT INTO [${mjSchema}].[EntityRelationship] ([ID], [EntityID], [RelatedEntityID], [RelatedEntityJoinField], [Type], [BundleInAPI], [DisplayInForm], [Sequence], [__mj_CreatedAt], [__mj_UpdatedAt])
                    VALUES ('5159224e-9b2e-4198-9b6a-f8aee2ed08a3', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'ParticipantUserID', 'One To Many', 1, 1, 191, GETUTCDATE(), GETUTCDATE())
   END;

/* SQL text to sync schema info from database schemas */
EXEC [${mjSchema}].[spUpdateSchemaInfoFromDatabase] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to update entity field related entity name field map for entity field ID 8E1A86E8-2712-4F34-8000-29E668914CD9 */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='8E1A86E8-2712-4F34-8000-29E668914CD9', @RelatedEntityNameFieldMap='ParticipantUser';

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

-- Index for foreign key ParticipantUserID in table SpaceChat
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID'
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
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ParticipantUserID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID ON [${flyway:defaultSchema}].[SpaceChat] ([ParticipantUserID]);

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
    MJUser_OwnerUserID.[Name] AS [OwnerUser],
    MJUser_ParticipantUserID.[Name] AS [ParticipantUser]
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
LEFT OUTER JOIN
    [${mjSchema}].[User] AS MJUser_ParticipantUserID
  ON
    [s].[ParticipantUserID] = MJUser_ParticipantUserID.[ID]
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
    @OwnerUserID uniqueidentifier = NULL,
    @ParticipantUserID_Clear bit = 0,
    @ParticipantUserID uniqueidentifier = NULL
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
                [OwnerUserID],
                [ParticipantUserID]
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
                CASE WHEN @OwnerUserID_Clear = 1 THEN NULL ELSE ISNULL(@OwnerUserID, NULL) END,
                CASE WHEN @ParticipantUserID_Clear = 1 THEN NULL ELSE ISNULL(@ParticipantUserID, NULL) END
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
                [OwnerUserID],
                [ParticipantUserID]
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
                CASE WHEN @OwnerUserID_Clear = 1 THEN NULL ELSE ISNULL(@OwnerUserID, NULL) END,
                CASE WHEN @ParticipantUserID_Clear = 1 THEN NULL ELSE ISNULL(@ParticipantUserID, NULL) END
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
    @OwnerUserID uniqueidentifier = NULL,
    @ParticipantUserID_Clear bit = 0,
    @ParticipantUserID uniqueidentifier = NULL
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
        [ParticipantUserID] = CASE WHEN @ParticipantUserID_Clear = 1 THEN NULL ELSE ISNULL(@ParticipantUserID, [ParticipantUserID]) END,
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

/* SQL text to insert 1 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '57e347c0-a6cb-42d3-9e15-fa031d114fae' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'ParticipantUser')) BEGIN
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
            '57e347c0-a6cb-42d3-9e15-fa031d114fae',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2', -- Entity: MJ_BizApps_Collaboration: Space Chats
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'),
            'ParticipantUser',
            'Participant User',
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

/* SQL text to update existing entity fields from schema (1 scoped entities) */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @EntityIDs='75E3ED25-C46B-45C1-96F7-91578D88DBE2', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync SpaceChat entity index */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '49a28e7c-921b-46e4-9c40-fb9eb7284d87', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4970bf74-d967-4e00-b217-29527796e34e', ei.[ID], '8E1A86E8-2712-4F34-8000-29E668914CD9', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @EntityIDs='75E3ED25-C46B-45C1-96F7-91578D88DBE2', @IncludedSchemaNames='${flyway:defaultSchema}';

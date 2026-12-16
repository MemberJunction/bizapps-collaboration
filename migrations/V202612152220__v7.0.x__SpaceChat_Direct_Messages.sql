-- =============================================================================
-- Migration: V202612152220__v7.0.x__SpaceChat_Direct_Messages.sql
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
    WHERE [Kind] = N'Direct' AND [Status] = N'Active' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL;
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
-- CODE GEN RUN
-- GENERATED BY MemberJunction CodeGen — DO NOT EDIT BY HAND
-- =============================================================================

/* SQL text to update existing entities from schema */
EXEC [${mjSchema}].[spUpdateExistingEntitiesFromSchema] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to insert 3 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '72ff4ac0-4830-416b-bd60-c4a4be9b2cc6' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'ParticipantUserID')) BEGIN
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
            '72ff4ac0-4830-416b-bd60-c4a4be9b2cc6',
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

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'ca561dad-80d6-43b3-95d5-e840f3f07401' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'DirectPairUserLowID')) BEGIN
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
            'ca561dad-80d6-43b3-95d5-e840f3f07401',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2', -- Entity: MJ_BizApps_Collaboration: Space Chats
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'),
            'DirectPairUserLowID',
            'Direct Pair User Low ID',
            'Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            1,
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

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '89d60055-e554-42a8-ab28-bc62971a2bf7' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'DirectPairUserHighID')) BEGIN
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
            '89d60055-e554-42a8-ab28-bc62971a2bf7',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2', -- Entity: MJ_BizApps_Collaboration: Space Chats
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2'),
            'DirectPairUserHighID',
            'Direct Pair User High ID',
            'Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.',
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            1,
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

/* SQL text to sync entity unique keys (1 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('7e63ce1f-c2d8-4e0d-8f0c-d0d174604afd', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'UQ_SpaceChat_Direct_ActivePair', 'SpaceID,DirectPairUserLowID,DirectPairUserHighID', '([Kind]=N''Direct'' AND [Status]=N''Active'' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL)');

/* SQL text to sync entity indexes (1 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a7dfd603-3bcb-463a-b536-db5d6c52040a', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'UQ_SpaceChat_Direct_ActivePair', 'BTree', 'NONCLUSTERED', 1, 0, 0, '([Kind]=N''Direct'' AND [Status]=N''Active'' AND [OwnerUserID] IS NOT NULL AND [ParticipantUserID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'UQ_SpaceChat_Direct_ActivePair');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '58eb6950-4956-42f1-af46-3c397fc2c993', ei.[ID], '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'UQ_SpaceChat_Direct_ActivePair' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '7c76c128-a684-483e-916f-0f90812939a6', ei.[ID], 'CA561DAD-80D6-43B3-95D5-E840F3F07401', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'UQ_SpaceChat_Direct_ActivePair' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'da576cca-fa37-4245-b437-6e0bfe38f4ec', ei.[ID], '89D60055-E554-42A8-AB28-BC62971A2BF7', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'UQ_SpaceChat_Direct_ActivePair' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync 4 entity field value row(s) for entity field ID A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C */
INSERT INTO [${mjSchema}].[EntityFieldValue]
                                       ([ID], [EntityFieldID], [Sequence], [Value], [Code], [Source], [__mj_CreatedAt], [__mj_UpdatedAt])
                                    VALUES
                                       ('d508976d-e4ec-4d87-97f9-204a027a40d8', 'A4A7C50E-BE15-4E6D-8415-6B7A2A981F8C', 2, 'Direct', 'Direct', 'Check', GETUTCDATE(), GETUTCDATE());
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=3 WHERE ID='34425842-E27B-4BC1-B6A7-8920D4AE03BA';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=4 WHERE ID='49D4845C-3432-48D8-8B53-760A7B468D7E';
UPDATE [${mjSchema}].[EntityFieldValue] SET Sequence=5 WHERE ID='D40C8FF6-EC0B-488A-9CC7-2464A132601D';


/* Create Entity Relationship: MJ: Users -> MJ_BizApps_Collaboration: Space Chats (One To Many via ParticipantUserID) */
   IF NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[EntityRelationship] WHERE [ID] = 'e381756f-4781-4ea2-9d8b-5ca643257399' OR ([EntityID] = 'E1238F34-2837-EF11-86D4-6045BDEE16E6' AND [RelatedEntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND [RelatedEntityJoinField] = 'ParticipantUserID')
   )
   BEGIN
      INSERT INTO [${mjSchema}].[EntityRelationship] ([ID], [EntityID], [RelatedEntityID], [RelatedEntityJoinField], [Type], [BundleInAPI], [DisplayInForm], [Sequence], [__mj_CreatedAt], [__mj_UpdatedAt])
                    VALUES ('e381756f-4781-4ea2-9d8b-5ca643257399', 'E1238F34-2837-EF11-86D4-6045BDEE16E6', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'ParticipantUserID', 'One To Many', 1, 1, 191, GETUTCDATE(), GETUTCDATE())
   END;

/* SQL text to sync schema info from database schemas */
EXEC [${mjSchema}].[spUpdateSchemaInfoFromDatabase] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to update entity field related entity name field map for entity field ID 72FF4AC0-4830-416B-BD60-C4A4BE9B2CC6 */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='72FF4AC0-4830-416B-BD60-C4A4BE9B2CC6', @RelatedEntityNameFieldMap='ParticipantUser';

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

-- Index for foreign key TargetRecordID in table SpaceAgentSourceReceipt
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID'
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
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetRecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID ON [${flyway:defaultSchema}].[SpaceAgentSourceReceipt] ([TargetRecordID]);

/* Index for Foreign Keys for SpaceAnchor */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Collaboration: Space Anchors
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key SpaceID in table SpaceAnchor
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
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
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceID ON [${flyway:defaultSchema}].[SpaceAnchor] ([SpaceID]);

-- Index for foreign key SpaceTypeID in table SpaceAnchor
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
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
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAnchor_SpaceTypeID ON [${flyway:defaultSchema}].[SpaceAnchor] ([SpaceTypeID]);

-- Index for foreign key EntityID in table SpaceAnchor
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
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
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAnchor_EntityID ON [${flyway:defaultSchema}].[SpaceAnchor] ([EntityID]);

-- Index for foreign key RecordID in table SpaceAnchor
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[SpaceAnchor]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'RecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID ON [${flyway:defaultSchema}].[SpaceAnchor] ([RecordID]);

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

-- Index for foreign key TargetRecordID in table SpaceGrant
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID'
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
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetRecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID ON [${flyway:defaultSchema}].[SpaceGrant] ([TargetRecordID]);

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

-- Index for foreign key RecordID in table SpaceItem
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID'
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
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'RecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceItem_RecordID ON [${flyway:defaultSchema}].[SpaceItem] ([RecordID]);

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

-- Index for foreign key TargetRecordID in table SpaceMemberPin
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID'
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
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetRecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID ON [${flyway:defaultSchema}].[SpaceMemberPin] ([TargetRecordID]);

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

-- Index for foreign key TargetRecordID in table SpaceNoticeEvent
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID'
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
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'TargetRecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID ON [${flyway:defaultSchema}].[SpaceNoticeEvent] ([TargetRecordID]);


/* SQL text to insert 1 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'a0c93b63-5c38-42dc-a248-83e3aacf62a5' OR (EntityID = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND Name = 'ParticipantUser')) BEGIN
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
            'a0c93b63-5c38-42dc-a248-83e3aacf62a5',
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

/* SQL text to sync entity indexes (7 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'eae7f7ad-2489-403a-b950-8e6ad0e31ab2', '1DDE95B7-60B7-4A08-A886-57550B425C58', 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'b9f450f0-7153-4d2f-9a27-8a96fd4a7b32', ei.[ID], 'A4B6E207-6E4D-4650-8C58-BB70B2804594', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '1DDE95B7-60B7-4A08-A886-57550B425C58' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceMemberPin_TargetRecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a68f0ad6-bc33-4901-8639-08ce0c1bb66f', '41165FEC-A52B-469A-A880-3B108C39A65E', 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '41b13c73-ceb4-4a7c-a0c5-8e60af080880', ei.[ID], '59A6AF00-0046-441A-80CF-4B743BA8A8D1', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceItem_RecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ab178cfa-c1ac-41e0-955d-eea7091ac402', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd4bbae6d-c8f1-4289-8af7-af88ff7fb136', ei.[ID], '72FF4AC0-4830-416B-BD60-C4A4BE9B2CC6', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceChat_ParticipantUserID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'f11c2233-22ed-4817-97b9-9fc370780f75', '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '11172a6b-c687-4cfb-9017-d6e567672dee', ei.[ID], '5C49D87B-ED1D-4FAB-8850-142E50D844F7', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAnchor_RecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '7cdf83c5-ebfe-43fc-930b-bc0dd7faf221', 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'cd639058-c98e-4f98-a138-a8c9d55bd098', ei.[ID], '060A8C3E-0E88-4DF9-929D-EF02EBA052E0', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A7873DEB-9B74-4E27-A95F-D84CA74F7B75' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceGrant_TargetRecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'b293388a-aa62-42dd-9329-9f76713d092d', 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '15639062-cdf6-40fd-855e-2eb04b9b6314', ei.[ID], 'B1000011-7D3F-4E8A-9B12-4C6D8E0F2A31', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceAgentSourceReceipt_TargetRecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6228764b-0ed8-463a-bf05-d99907b241bb', 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '14c8cca3-73f8-43ec-81db-bd3c363aecc8', ei.[ID], 'E8A10009-4F50-4A6B-8C9D-0E1F2A3B4C51', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_SpaceNoticeEvent_TargetRecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='sys,staging,dbo,${mjSchema}', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync entity indexes (3 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a0fd45e1-445a-4605-aa2d-ec1ece4b99b3', '75E3ED25-C46B-45C1-96F7-91578D88DBE2', 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND existing.[Name] = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '01bed6d7-797b-41bf-88c8-5ff70100325f', ei.[ID], '06F163A0-715A-4648-BD10-E716BDB75B95', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '9a5323b5-c753-4d73-ac79-cc733332ae61', ei.[ID], '6D59D0FC-A8B8-43CF-B410-B89FF83BEABD', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '9f855ea2-2790-448c-b775-a89989a02834', ei.[ID], 'D3FF7771-EEB6-46D1-A1CF-7D5977142EE1', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '75E3ED25-C46B-45C1-96F7-91578D88DBE2' AND ei.[Name] = 'IDX_RLS_SpaceChat_ConversationID_SpaceID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '06f56acf-5b08-4f27-89d8-98ef6fdc26d3', 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND existing.[Name] = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'dd3d153a-312f-4acd-a6f6-9f13ca56bc35', ei.[ID], '6A25C49E-8466-428C-889D-6FCB7B48ECFE', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a3238022-6ea4-425e-8114-7019c89cbcc8', ei.[ID], '6E6E95CD-F6A2-47E0-8945-0AE5F9B02913', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '83511c70-2600-4b19-a755-a2c2f228d1d0', ei.[ID], '508D368E-AEF1-4FFA-83DC-962109380754', NULL, 3, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 3);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '469d8ba9-2762-45c5-9116-c945abfe316c', ei.[ID], '0E14CF05-6787-4C37-88D8-25C8D644436C', NULL, 4, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C' AND ei.[Name] = 'IDX_RLS_SpaceMember_UserID_SpaceID_SpaceRoleTypeID_Status' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 4);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '5d94f75f-3b87-4f62-99bc-6ed73a4317e1', 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E', 'IDX_RLS_SpaceRoleType_CanContribute', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND existing.[Name] = 'IDX_RLS_SpaceRoleType_CanContribute');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '54835426-ced9-4165-ac8a-8e269961c09a', ei.[ID], '7DDD0E2E-5781-4008-825E-805BA799979E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'FB6F4556-8DD1-4B41-908F-D1F6ECAFA20E' AND ei.[Name] = 'IDX_RLS_SpaceRoleType_CanContribute' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);


-- Rolled-back check for one participant. Run against a database that has the Collaboration migrations and metadata push.
-- It inserts fixtures, asserts what that person can see, and rolls the transaction back.
SET XACT_ABORT ON;
BEGIN TRAN;

DECLARE @User uniqueidentifier = (SELECT TOP 1 ID FROM __mj.[User] WHERE IsActive = 1);
DECLARE @Other uniqueidentifier = (SELECT TOP 1 ID FROM __mj.[User] WHERE IsActive = 1 AND ID <> @User);
DECLARE @Participant uniqueidentifier = 'AAF434FD-EF58-4857-854E-2607ACAF763B';
DECLARE @Type uniqueidentifier = (SELECT TOP 1 ID FROM __mj_BizAppsCollaboration.SpaceType WHERE Code = 'workspace');
DECLARE @Guest uniqueidentifier = (SELECT TOP 1 ID FROM __mj_BizAppsCollaboration.SpaceRoleType WHERE Code = 'guest');
DECLARE @Ours uniqueidentifier = NEWID();
DECLARE @Sibling uniqueidentifier = NEWID();
DECLARE @Sealed uniqueidentifier = NEWID();

IF @User IS NULL OR @Other IS NULL THROW 50000, 'Need two active users for the persona.', 1;

INSERT INTO __mj_BizAppsCollaboration.Space (ID, SpaceTypeID, Name, OwnerID, InheritsMembership, AgentRetrieval)
VALUES
    (@Ours, @Type, N'Ours', @User, 1, N'Included'),
    (@Sibling, @Type, N'Sibling', @Other, 1, N'Included'),
    (@Sealed, @Type, N'Sealed', @Other, 0, N'Included');
UPDATE __mj_BizAppsCollaboration.Space SET ParentID = @Ours WHERE ID = @Sealed;

INSERT INTO __mj_BizAppsCollaboration.SpaceMember (SpaceID, UserID, SpaceRoleTypeID, Band, Status)
VALUES (@Ours, @User, @Guest, N'Shared', N'Active');

DECLARE @File uniqueidentifier = NEWID();
INSERT INTO __mj.[File] (ID, Name, ProviderID, Status)
VALUES (@File, N'Persona file', 'C4B9433E-F36B-1410-8DA0-00021F8B792E', N'Active');
INSERT INTO __mj_BizAppsCollaboration.SpaceItem (SpaceID, EntityID, RecordID, Band, PromotedAt, PromotedByUserID)
SELECT @Ours, e.ID, N'ID|' + CONVERT(nvarchar(36), @File), N'Shared', SYSUTCDATETIME(), @User
FROM __mj.Entity e WHERE e.Name = N'MJ: Files';
INSERT INTO __mj_BizAppsCollaboration.SpaceItem (SpaceID, EntityID, RecordID, Band)
SELECT @Ours, e.ID, N'ID|' + CONVERT(nvarchar(36), NEWID()), N'Team'
FROM __mj.Entity e WHERE e.Name = N'MJ: Files';

-- Stage 1 rows: an anchor on each space, three notes on ours (a Shared one for the space, a Team one, a Private one of the other
-- person's), a pin of each person on ours, and a grant of the space's and of the app's
DECLARE @FilesEntity uniqueidentifier = (SELECT TOP 1 ID FROM __mj.Entity WHERE Name = N'MJ: Files');
DECLARE @AgentsEntity uniqueidentifier = (SELECT TOP 1 ID FROM __mj.Entity WHERE Name = N'MJ: AI Agents');
DECLARE @OurAnchor uniqueidentifier = NEWID();
DECLARE @SiblingAnchor uniqueidentifier = NEWID();
INSERT INTO __mj_BizAppsCollaboration.SpaceAnchor (ID, SpaceID, SpaceTypeID, EntityID, RecordID, Role, IsPrimary, Sequence)
VALUES
    (@OurAnchor, @Ours, @Type, @FilesEntity, N'ID|' + CONVERT(nvarchar(36), @File), N'primary', 1, 0),
    (@SiblingAnchor, @Sibling, @Type, @FilesEntity, N'ID|' + CONVERT(nvarchar(36), NEWID()), N'primary', 1, 0);
DECLARE @SharedNote uniqueidentifier = NEWID();
DECLARE @TeamNote uniqueidentifier = NEWID();
DECLARE @PrivateNote uniqueidentifier = NEWID();
INSERT INTO __mj_BizAppsCollaboration.SpaceNote (ID, SpaceID, Title, Body, Band, Visibility, AuthorUserID)
VALUES
    (@SharedNote, @Ours, N'Shared note', NULL, N'Shared', N'Space', @Other),
    (@TeamNote, @Ours, N'Team note', NULL, N'Team', N'Space', @Other),
    (@PrivateNote, @Ours, N'Private note', NULL, N'Team', N'Private', @Other);
DECLARE @OurPin uniqueidentifier = NEWID();
DECLARE @OtherPin uniqueidentifier = NEWID();
INSERT INTO __mj_BizAppsCollaboration.SpaceMemberPin (ID, SpaceID, UserID, Kind, TargetEntityID, TargetRecordID, GrantID, Sequence)
VALUES
    (@OurPin, @Ours, @User, N'Record', @FilesEntity, N'ID|' + CONVERT(nvarchar(36), @File), NULL, 0),
    (@OtherPin, @Ours, @Other, N'Record', @FilesEntity, N'ID|' + CONVERT(nvarchar(36), @File), NULL, 0);
DECLARE @AnyAgent uniqueidentifier = (SELECT TOP 1 ID FROM __mj.AIAgent);
IF @AnyAgent IS NOT NULL
    INSERT INTO __mj_BizAppsCollaboration.SpaceGrant (SpaceTypeID, SpaceID, Kind, TargetEntityID, TargetRecordID, Band, IsDefault, Mode, Sequence)
    VALUES (NULL, @Sibling, N'Agent', @AgentsEntity, CONVERT(nvarchar(450), @AnyAgent), N'Shared', 0, N'Extend', 0);

DECLARE @Convo uniqueidentifier = NEWID();
DECLARE @OtherConvo uniqueidentifier = NEWID();
DECLARE @OurAssistantConvo uniqueidentifier = NEWID();
DECLARE @OtherAssistantConvo uniqueidentifier = NEWID();
DECLARE @Detail uniqueidentifier = NEWID();
DECLARE @OurAssistantDetail uniqueidentifier = NEWID();
DECLARE @OtherAssistantDetail uniqueidentifier = NEWID();
DECLARE @OurAssistantChat uniqueidentifier = NEWID();
DECLARE @OtherAssistantChat uniqueidentifier = NEWID();
INSERT INTO __mj.Conversation (ID, Name, UserID, LinkedEntityID, LinkedRecordID)
VALUES
    (@Convo, N'Ours', @Other, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', CONVERT(nvarchar(36), @Ours)),
    (@OtherConvo, N'Sibling', @Other, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', CONVERT(nvarchar(36), @Sibling)),
    (@OurAssistantConvo, N'Our Assistant', @User, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', CONVERT(nvarchar(36), @Ours)),
    (@OtherAssistantConvo, N'Other Assistant', @Other, '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', CONVERT(nvarchar(36), @Ours));
INSERT INTO __mj.ConversationDetail (ID, ConversationID, UserID, Role, Message, HiddenToUser, IsPinned, Status, OriginalMessageChanged, Sequence)
VALUES
    (@Detail, @Convo, @User, N'User', N'Hello', 0, 0, N'Complete', 0, 1),
    (@OurAssistantDetail, @OurAssistantConvo, @User, N'User', N'Ask my assistant', 0, 0, N'Complete', 0, 1),
    (@OtherAssistantDetail, @OtherAssistantConvo, @User, N'User', N'Intrude on other assistant', 0, 0, N'Complete', 0, 1);
-- The conversations filter reads a conversation through the space chat that binds it to a space
INSERT INTO __mj_BizAppsCollaboration.SpaceChat (ID, SpaceID, ConversationID, Name, Kind, Status, ArchivedOnSpaceClose, OwnerUserID)
VALUES
    (NEWID(), @Ours, @Convo, N'General', N'General', N'Active', 0, NULL),
    (NEWID(), @Sibling, @OtherConvo, N'General', N'General', N'Active', 0, NULL),
    (@OurAssistantChat, @Ours, @OurAssistantConvo, N'Our Assistant', N'Assistant', N'Active', 0, @User),
    (@OtherAssistantChat, @Ours, @OtherAssistantConvo, N'Other Assistant', N'Assistant', N'Active', 0, @Other);

DECLARE @Seen int = (
    SELECT COUNT(DISTINCT rag.RecordUUID)
    FROM __mj.RecordAccessGrant AS rag
    INNER JOIN __mj.vwUserEffectivePrincipals AS uep
        ON uep.PrincipalType = rag.PrincipalType
       AND uep.PrincipalID = rag.PrincipalID
    WHERE rag.EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND rag.RecordUUID IN (@Sibling, @Sealed)
      AND uep.UserID = @User
      AND rag.CanRead = 1
      AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier
      AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
      AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
);
IF EXISTS (
    SELECT 1 FROM __mj.Entity
    WHERE SchemaName = N'__mj_BizAppsCollaboration' AND AllowAllRowsAPI <> 0
)
    THROW 50000, 'A collaboration entity allows the All query.', 1;

IF @Seen <> 0 THROW 50000, 'Participant reached a sibling or a sealed space.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM __mj.RecordAccessGrant AS rag
    INNER JOIN __mj.vwUserEffectivePrincipals AS uep
        ON uep.PrincipalType = rag.PrincipalType
       AND uep.PrincipalID = rag.PrincipalID
    WHERE rag.EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND rag.RecordUUID = @Ours
      AND uep.UserID = @User
      AND rag.CanRead = 1
      AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier
      AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
      AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
)
    THROW 50000, 'Participant cannot see their own space.', 1;

IF EXISTS (
    SELECT 1
    FROM __mj.EntityPermission p
    INNER JOIN __mj.Entity e ON e.ID = p.EntityID
    WHERE p.CanRead = 1 AND p.ReadRLSFilterID IS NULL
      AND (
          (p.RoleID = @Participant)
          OR (p.RoleID = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E' AND e.Name IN (
              N'MJ_BizApps_Collaboration: Spaces',
              N'MJ_BizApps_Collaboration: Space Members',
              N'MJ_BizApps_Collaboration: Space Items',
              N'MJ_BizApps_Collaboration: Share Notices',
              N'MJ_BizApps_Collaboration: Item Uses'))
      )
)
    THROW 50000, 'A readable participant or UI row has no filter.', 1;

IF EXISTS (
    SELECT 1
    FROM __mj.EntityPermission p
    INNER JOIN __mj.Entity e ON e.ID = p.EntityID
    WHERE (
        (p.RoleID = @Participant AND e.Name NOT IN (
            N'MJ_BizApps_Collaboration: Spaces',
            N'MJ_BizApps_Collaboration: Space Members',
            N'MJ_BizApps_Collaboration: Space Items',
            -- MJ: AI Prompt Runs has no UserID/AgentRunID column at Create time (AIAgentRunStep.TargetLogID links it afterwards); UpdateRLSFilterID is enforced and the server turn gate blocks Create outside executeSpaceChatTurn
            N'MJ: AI Prompt Runs',
            -- the example subtype's row is the space's own: the space gate judges it (metadata-tests)
            N'MJ_BizApps_Collaboration_Examples: Example Boards'
        ) AND (
            (p.CanCreate = 1 AND p.CreateRLSFilterID IS NULL)
            OR (p.CanUpdate = 1 AND p.UpdateRLSFilterID IS NULL)
            OR (p.CanDelete = 1 AND p.DeleteRLSFilterID IS NULL)
        ))
        OR (p.RoleID = @Participant AND e.Name = N'MJ: AI Prompt Runs' AND (
            (p.CanUpdate = 1 AND p.UpdateRLSFilterID IS NULL)
            OR (p.CanDelete = 1 AND p.DeleteRLSFilterID IS NULL)
        ))
        OR (p.RoleID = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E' AND e.Name IN (
            N'MJ_BizApps_Collaboration: Share Notices',
            N'MJ_BizApps_Collaboration: Item Uses'
        ) AND p.CanCreate = 1 AND p.CreateRLSFilterID IS NULL)
    )
)
    THROW 50000, 'A participant or UI write operation is enabled without an RLS filter.', 1;

DECLARE @uid nvarchar(36) = CONVERT(nvarchar(36), @User);
DECLARE @n int;
DECLARE @pred nvarchar(max);
DECLARE @countSql nvarchar(max);

SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Spaces';
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaces WHERE ID = @id AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @Ours, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Spaces filter did not return the persona space.', 1;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @Sibling, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Spaces filter returned the sibling.', 1;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @Sealed, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Spaces filter returned the sealed space.', 1;

SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Items';
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaceItems WHERE Band = N''Shared'' AND SpaceID = @ours AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@ours uniqueidentifier, @out int OUTPUT', @Ours, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Items filter did not return the shared file.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaceItems WHERE Band = N''Team'' AND SpaceID = @ours AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@ours uniqueidentifier, @out int OUTPUT', @Ours, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Items filter returned the team item to a guest.', 1;

SET @pred = NULL;
SELECT @pred = REPLACE(REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N''), '{{IsAnonymous}}', N'0')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ: Files';
IF @pred IS NOT NULL
BEGIN
    SET @countSql = N'SELECT @out = COUNT(*) FROM __mj.vwFiles WHERE ID = @file AND ' + @pred;
    EXEC sys.sp_executesql @countSql, N'@file uniqueidentifier, @out int OUTPUT', @File, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Files filter did not return the persona file.', 1;
END
ELSE
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM __mj.RecordAccessGrant AS rag
        INNER JOIN __mj.vwUserEffectivePrincipals AS uep
            ON uep.PrincipalType = rag.PrincipalType
           AND uep.PrincipalID = rag.PrincipalID
        WHERE rag.EntityID = @FilesEntity
          AND rag.RecordUUID = @File
          AND uep.UserID = @User
          AND rag.CanRead = 1
          AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier
          AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
          AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
    )
        THROW 50000, 'Files RecordAccessGrant projection did not reach the persona file.', 1;
END

SET @pred = NULL;
SELECT @pred = REPLACE(REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N''), '{{IsAnonymous}}', N'0')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ: Conversations';
IF @pred IS NOT NULL
BEGIN
    SET @countSql = N'SELECT @out = COUNT(*) FROM __mj.vwConversations WHERE ID = @id AND ' + @pred;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @Convo, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Conversations filter missed the bound conversation.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OtherConvo, @n OUTPUT;
    IF @n <> 0 THROW 50000, 'Conversations filter returned the sibling conversation.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OurAssistantConvo, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Conversations filter missed the caller''s own Assistant conversation.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OtherAssistantConvo, @n OUTPUT;
    IF @n <> 0 THROW 50000, 'Conversations filter returned another user''s Assistant conversation.', 1;
END
ELSE
BEGIN
    DECLARE @ConvoEntity uniqueidentifier = (SELECT TOP 1 ID FROM __mj.Entity WHERE Name = N'MJ: Conversations');
    IF NOT EXISTS (
        SELECT 1 FROM __mj.RecordAccessGrant AS rag
        INNER JOIN __mj.vwUserEffectivePrincipals AS uep ON uep.PrincipalType = rag.PrincipalType AND uep.PrincipalID = rag.PrincipalID
        WHERE rag.EntityID = @ConvoEntity AND rag.RecordUUID = @Convo AND uep.UserID = @User AND rag.CanRead = 1
          AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
          AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
    )
        THROW 50000, 'Conversations RecordAccessGrant missed the bound conversation.', 1;
    IF EXISTS (
        SELECT 1 FROM __mj.RecordAccessGrant AS rag
        INNER JOIN __mj.vwUserEffectivePrincipals AS uep ON uep.PrincipalType = rag.PrincipalType AND uep.PrincipalID = rag.PrincipalID
        WHERE rag.EntityID = @ConvoEntity AND rag.RecordUUID = @OtherConvo AND uep.UserID = @User AND rag.CanRead = 1
          AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
          AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
    )
        THROW 50000, 'Conversations RecordAccessGrant returned the sibling conversation.', 1;
    IF NOT EXISTS (
        SELECT 1 FROM __mj.RecordAccessGrant AS rag
        INNER JOIN __mj.vwUserEffectivePrincipals AS uep ON uep.PrincipalType = rag.PrincipalType AND uep.PrincipalID = rag.PrincipalID
        WHERE rag.EntityID = @ConvoEntity AND rag.RecordUUID = @OurAssistantConvo AND uep.UserID = @User AND rag.CanRead = 1
          AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
          AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
    )
        THROW 50000, 'Conversations RecordAccessGrant missed the caller''s own Assistant conversation.', 1;
    IF EXISTS (
        SELECT 1 FROM __mj.RecordAccessGrant AS rag
        INNER JOIN __mj.vwUserEffectivePrincipals AS uep ON uep.PrincipalType = rag.PrincipalType AND uep.PrincipalID = rag.PrincipalID
        WHERE rag.EntityID = @ConvoEntity AND rag.RecordUUID = @OtherAssistantConvo AND uep.UserID = @User AND rag.CanRead = 1
          AND uep.MaxVisibilityTier <= rag.MaxVisibilityTier AND (rag.InheritUpHierarchy = 1 OR uep.ViaHierarchy = 0)
          AND (rag.ExpiresAt IS NULL OR rag.ExpiresAt > GETUTCDATE())
    )
        THROW 50000, 'Conversations RecordAccessGrant returned another user''s Assistant conversation.', 1;
END

SET @pred = NULL;
SELECT @pred = REPLACE(REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N''), '{{IsAnonymous}}', N'0')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ: Conversation Details';
IF @pred IS NOT NULL
BEGIN
    SET @countSql = N'SELECT @out = COUNT(*) FROM __mj.vwConversationDetails WHERE ID = @id AND ' + @pred;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @Detail, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Conversation details filter missed the bound detail.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OurAssistantDetail, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Conversation details filter missed the caller''s own Assistant detail.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OtherAssistantDetail, @n OUTPUT;
    IF @n <> 0 THROW 50000, 'Conversation details filter returned another user''s Assistant detail.', 1;
END

SET @pred = NULL;
SELECT @pred = REPLACE(REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N''), '{{IsAnonymous}}', N'0')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.CreateRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ: Conversation Details';
IF @pred IS NOT NULL
BEGIN
    SET @countSql = N'SELECT @out = COUNT(*) FROM __mj.vwConversationDetails WHERE ID = @id AND ' + @pred;
    -- As a read-only guest (CanContribute = 0), creating a message is refused even on one's own Assistant chat
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OurAssistantDetail, @n OUTPUT;
    IF @n <> 0 THROW 50000, 'Conversation details create filter allowed a read-only guest to write.', 1;
    -- Promoted to a contributing seat, the caller may write to their own Assistant chat and never to another user's
    DECLARE @Contributor uniqueidentifier = (SELECT TOP 1 ID FROM __mj_BizAppsCollaboration.SpaceRoleType WHERE CanContribute = 1);
    UPDATE __mj_BizAppsCollaboration.SpaceMember SET SpaceRoleTypeID = @Contributor WHERE SpaceID = @Ours AND UserID = @User;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OurAssistantDetail, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Conversation details create filter refused a contributing caller''s own Assistant detail.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OtherAssistantDetail, @n OUTPUT;
    IF @n <> 0 THROW 50000, 'Conversation details create filter allowed writing to another user''s Assistant conversation.', 1;
    UPDATE __mj_BizAppsCollaboration.SpaceMember SET SpaceRoleTypeID = @Guest WHERE SpaceID = @Ours AND UserID = @User;
END

SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Chats';
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaceChats WHERE ID = @id AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OurAssistantChat, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Space Chats filter missed the caller''s own Assistant chat.', 1;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @OtherAssistantChat, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Space Chats filter returned another user''s Assistant chat.', 1;

-- Anchors: a participant reads the anchors of the spaces they reach, and no other space's
SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Anchors';
IF @pred IS NULL THROW 50000, 'Participant has no read filter on Space Anchors.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaceAnchors WHERE ID IN (@a, @b) AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@a uniqueidentifier, @b uniqueidentifier, @out int OUTPUT', @OurAnchor, @SiblingAnchor, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Anchors filter did not return exactly the anchor of the reached space.', 1;

-- Notes: the Shared note of the space, not the Team note (the guest cannot see Team), not the other person's Private note
SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Notes';
IF @pred IS NULL THROW 50000, 'Participant has no read filter on Space Notes.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaceNotes WHERE ID = @id AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @SharedNote, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Notes filter missed the Shared note of the reached space.', 1;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @TeamNote, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Notes filter returned a Team note to a guest.', 1;
EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @PrivateNote, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Notes filter returned another person''s private note.', 1;

-- Pins: one's own, in spaces one reaches
SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Member Pins';
IF @pred IS NULL THROW 50000, 'Participant has no read filter on Space Member Pins.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwSpaceMemberPins WHERE ID IN (@a, @b) AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@a uniqueidentifier, @b uniqueidentifier, @out int OUTPUT', @OurPin, @OtherPin, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Pins filter did not return exactly one''s own pin.', 1;

-- Grants: a participant reads none (the server cuts a space''s configuration to what they may see)
IF EXISTS (
    SELECT 1 FROM __mj.EntityPermission p INNER JOIN __mj.Entity e ON e.ID = p.EntityID
    WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Grants' AND p.CanRead = 1
)
    THROW 50000, 'Participant can read Space Grants.', 1;

-- Statuses: a participant reads the statuses of active types, and an archived space is out of their reach
IF NOT EXISTS (
    SELECT 1 FROM __mj.EntityPermission p INNER JOIN __mj.Entity e ON e.ID = p.EntityID
    WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Space Type Status' AND p.CanRead = 1
)
    THROW 50000, 'Participant cannot read Space Type Status.', 1;
DECLARE @Archived uniqueidentifier = (SELECT TOP 1 ID FROM __mj_BizAppsCollaboration.SpaceTypeStatus WHERE SpaceTypeID = @Type AND Visible = 0);
IF @Archived IS NOT NULL
BEGIN
    UPDATE __mj_BizAppsCollaboration.Space SET StatusID = @Archived WHERE ID = @Ours;
    IF EXISTS (
        SELECT 1
        FROM __mj.RecordAccessGrant AS rag
        WHERE rag.EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
          AND rag.RecordUUID = @Ours
          AND rag.PrincipalType = N'Space'
          AND rag.SourceKind = N'Projector'
    )
        THROW 50000, 'Participant space-projector grant remained on a hidden (Archived) space.', 1;
    UPDATE __mj_BizAppsCollaboration.Space SET StatusID = NULL WHERE ID = @Ours;
END

DECLARE @Item uniqueidentifier = (
    SELECT TOP 1 ID FROM __mj_BizAppsCollaboration.SpaceItem WHERE SpaceID = @Ours AND Band = N'Shared'
);
INSERT INTO __mj_BizAppsCollaboration.ShareNotice (SpaceID, ItemID, RecipientUserID)
VALUES
    (@Ours, @Item, @User),
    (@Ours, @Item, @Other),
    (@Sibling, @Item, @User);
INSERT INTO __mj_BizAppsCollaboration.ItemUse (ItemID, UserID, UsedAt, Kind, SpaceID)
VALUES
    (@Item, @User, SYSUTCDATETIME(), N'open', @Ours),
    (@Item, @Other, SYSUTCDATETIME(), N'open', @Ours);

SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Share Notices';
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwShareNotices WHERE SpaceID = @ours AND RecipientUserID = @user AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@ours uniqueidentifier, @user uniqueidentifier, @out int OUTPUT', @Ours, @User, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Notices filter did not return the notice addressed to the caller.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwShareNotices WHERE SpaceID = @ours AND RecipientUserID = @other AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@ours uniqueidentifier, @other uniqueidentifier, @out int OUTPUT', @Ours, @Other, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Notices filter returned a notice addressed to someone else.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwShareNotices WHERE SpaceID = @sibling AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@sibling uniqueidentifier, @out int OUTPUT', @Sibling, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Notices filter returned the sibling notice.', 1;

SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
FROM __mj.RowLevelSecurityFilter f
INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
INNER JOIN __mj.Entity e ON e.ID = p.EntityID
WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration: Item Uses';
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwItemUses WHERE SpaceID = @ours AND UserID = @user AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@ours uniqueidentifier, @user uniqueidentifier, @out int OUTPUT', @Ours, @User, @n OUTPUT;
IF @n <> 1 THROW 50000, 'Item uses filter did not return the caller''s use.', 1;
SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollaboration.vwItemUses WHERE SpaceID = @ours AND UserID = @other AND ' + @pred;
EXEC sys.sp_executesql @countSql, N'@ours uniqueidentifier, @other uniqueidentifier, @out int OUTPUT', @Ours, @Other, @n OUTPUT;
IF @n <> 0 THROW 50000, 'Item uses filter returned someone else''s use.', 1;

DECLARE @Filter nvarchar(max), @Name nvarchar(255), @Schema sysname, @View sysname, @Table sysname, @sql nvarchar(max);
DECLARE filters CURSOR LOCAL FAST_FORWARD FOR
    SELECT f.Name, e.SchemaName, e.BaseView, e.BaseTable, f.FilterText
    FROM __mj.RowLevelSecurityFilter f
    INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
    INNER JOIN __mj.Entity e ON e.ID = p.EntityID
    WHERE p.RoleID = @Participant AND f.FilterText IS NOT NULL;
OPEN filters;
FETCH NEXT FROM filters INTO @Name, @Schema, @View, @Table, @Filter;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @sql = N'SELECT TOP 0 * FROM ' + QUOTENAME(@Schema) + N'.' + QUOTENAME(@View) + N' AS ' + QUOTENAME(@Table)
        + N' WHERE ' + REPLACE(REPLACE(REPLACE(@Filter, '{{UserID}}', CONVERT(nvarchar(36), @User)), '{{ScopeResourceID}}', N''), '{{IsAnonymous}}', N'0');
    BEGIN TRY
        EXEC sys.sp_executesql @sql;
    END TRY
    BEGIN CATCH
        DECLARE @msg nvarchar(400) = CONCAT('Filter failed: ', @Name, ' — ', ERROR_MESSAGE());
        THROW 50000, @msg, 1;
    END CATCH
    FETCH NEXT FROM filters INTO @Name, @Schema, @View, @Table, @Filter;
END
CLOSE filters;
DEALLOCATE filters;

-- Field-level security check: Space Participant must read only ID, name, email, photo, and link fields on People.
-- Any new column added to People without an explicit Deny for Space Participant will fail this check.
IF OBJECT_ID('__mj.EntityFieldPermission', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM __mj.Entity WHERE Name = N'MJ_BizApps_Common: People' AND EnableFieldLevelSecurity = 1
    )
        THROW 50000, 'MJ_BizApps_Common: People does not have EnableFieldLevelSecurity turned on.', 1;

    DECLARE @UnexpectedReadableFields int = (
        SELECT COUNT(*)
        FROM __mj.vwEntityFields ef
        JOIN __mj.Entity e ON ef.EntityID = e.ID
        LEFT JOIN __mj.EntityFieldPermission efp ON efp.EntityFieldID = ef.ID AND efp.RoleID = @Participant
        WHERE e.Name = N'MJ_BizApps_Common: People'
          AND ef.Name NOT LIKE N'[_][_]mj[_]%'
          AND ef.Name NOT IN (
              N'ID', N'FirstName', N'LastName', N'MiddleName', N'Prefix', N'Suffix',
              N'PreferredName', N'DisplayName', N'Email', N'PrimaryEmail',
              N'LinkedUserID', N'LinkedUser', N'PhotoURL'
          )
          AND (
              efp.ReadAccess = N'Allow' OR ISNULL(efp.ReadAccess, N'') <> N'Deny'
          )
    );
    IF @UnexpectedReadableFields > 0
        THROW 50000, 'Space Participant has access to unapproved fields on MJ_BizApps_Common: People.', 1;

    DECLARE @MissingAllowedFields int = (
        SELECT COUNT(*)
        FROM (VALUES
            (N'FirstName'), (N'LastName'), (N'MiddleName'), (N'Prefix'), (N'Suffix'),
            (N'PreferredName'), (N'DisplayName'), (N'Email'), (N'PrimaryEmail'),
            (N'LinkedUserID'), (N'LinkedUser'), (N'PhotoURL')
        ) AS a(Name)
        LEFT JOIN (
            SELECT ef.Name, efp.ReadAccess
            FROM __mj.vwEntityFields ef
            JOIN __mj.Entity e ON ef.EntityID = e.ID
            JOIN __mj.EntityFieldPermission efp ON efp.EntityFieldID = ef.ID AND efp.RoleID = @Participant
            WHERE e.Name = N'MJ_BizApps_Common: People'
        ) AS p ON p.Name = a.Name AND p.ReadAccess = N'Allow'
        WHERE p.Name IS NULL
    );
    IF @MissingAllowedFields > 0
        THROW 50000, 'Space Participant is missing required Allow on allowed People fields.', 1;
END

-- CT-8: External space participants never see internal staff owner names/IDs on MJ: AI Agents.
IF EXISTS (SELECT 1 FROM __mj.Entity WHERE Name = N'MJ: AI Agents')
BEGIN
    IF NOT EXISTS (SELECT 1 FROM __mj.Entity WHERE Name = N'MJ: AI Agents' AND EnableFieldLevelSecurity = 1)
        THROW 50000, 'Field-level security must be enabled on MJ: AI Agents to project out OwnerUser/OwnerUserID.', 1;

    IF EXISTS (
        SELECT 1
        FROM __mj.vwEntityFields ef
        JOIN __mj.Entity e ON ef.EntityID = e.ID
        LEFT JOIN __mj.EntityFieldPermission efp ON efp.EntityFieldID = ef.ID AND efp.RoleID = @Participant
        WHERE e.Name = N'MJ: AI Agents'
          AND ef.Name IN (N'OwnerUser', N'OwnerUserID')
          AND ISNULL(efp.ReadAccess, N'') <> N'Deny'
    )
        THROW 50000, 'Space Participant must be explicitly denied ReadAccess on MJ: AI Agents OwnerUser and OwnerUserID.', 1;

    DECLARE @MissingAgentAllowed int = (
        SELECT COUNT(*)
        FROM (VALUES (N'Name'), (N'Description'), (N'LogoURL'), (N'IconClass'), (N'Status'), (N'TypeID'), (N'Type')) AS a(Name)
        LEFT JOIN (
            SELECT ef.Name, efp.ReadAccess
            FROM __mj.vwEntityFields ef
            JOIN __mj.Entity e ON ef.EntityID = e.ID
            JOIN __mj.EntityFieldPermission efp ON efp.EntityFieldID = ef.ID AND efp.RoleID = @Participant
            WHERE e.Name = N'MJ: AI Agents'
        ) AS p ON p.Name = a.Name AND p.ReadAccess = N'Allow'
        WHERE p.Name IS NULL
    );
    IF @MissingAgentAllowed > 0
        THROW 50000, 'Space Participant is missing required Allow on safe readable MJ: AI Agents fields.', 1;
END

-- Stage 2 (B18, D28): a type's data reach. A participant seated on a chapter space reads that chapter's members through the
-- generated filter, and no other chapter's; the allow-list leaves DuesBalance out. Runs only where the example schema and the
-- generated filter are present (a test database after pnpm run mj:migrate:examples and mj:push:tests).
IF OBJECT_ID('__mj_BizAppsCollabExamples.ExampleChapterMember') IS NOT NULL
   AND EXISTS (SELECT 1 FROM __mj.RowLevelSecurityFilter WHERE Name = N'Collaboration: Data Reach - MJ_BizApps_Collaboration_Examples: Example Chapter Members')
BEGIN
    DECLARE @ChapterType uniqueidentifier = (SELECT TOP 1 ID FROM __mj_BizAppsCollaboration.SpaceType WHERE Code = 'example-chapter');
    DECLARE @ChaptersEntity uniqueidentifier = (SELECT TOP 1 ID FROM __mj.Entity WHERE Name = N'MJ_BizApps_Collaboration_Examples: Example Chapters');
    IF @ChapterType IS NULL OR @ChaptersEntity IS NULL THROW 50000, 'The example-chapter type or the chapters entity is missing (pnpm run mj:push:tests).', 1;
    DECLARE @ChapterA uniqueidentifier = NEWID();
    DECLARE @ChapterB uniqueidentifier = NEWID();
    INSERT INTO __mj_BizAppsCollabExamples.ExampleChapter (ID, Name, Status) VALUES (@ChapterA, N'Persona chapter A', N'Active'), (@ChapterB, N'Persona chapter B', N'Active');
    DECLARE @MemberA uniqueidentifier = NEWID();
    DECLARE @MemberB uniqueidentifier = NEWID();
    INSERT INTO __mj_BizAppsCollabExamples.ExampleChapterMember (ID, ChapterID, FirstName, LastName, DuesBalance, Status)
    VALUES (@MemberA, @ChapterA, N'Ann', N'A', 10, N'Active'), (@MemberB, @ChapterB, N'Bob', N'B', 20, N'Active');
    DECLARE @ChapterSpace uniqueidentifier = NEWID();
    INSERT INTO __mj_BizAppsCollaboration.Space (ID, SpaceTypeID, Name, OwnerID, InheritsMembership, AgentRetrieval)
    VALUES (@ChapterSpace, @ChapterType, N'Persona chapter space', @Other, 1, N'Included');
    INSERT INTO __mj_BizAppsCollaboration.SpaceMember (SpaceID, UserID, SpaceRoleTypeID, Band, Status) VALUES (@ChapterSpace, @User, @Guest, N'Shared', N'Active');
    INSERT INTO __mj_BizAppsCollaboration.SpaceAnchor (ID, SpaceID, SpaceTypeID, EntityID, RecordID, Role, IsPrimary, Sequence)
    VALUES (NEWID(), @ChapterSpace, @ChapterType, @ChaptersEntity, N'ID|' + CONVERT(nvarchar(36), @ChapterA), N'chapter', 1, 0);

    SELECT @pred = REPLACE(REPLACE(f.FilterText, '{{UserID}}', @uid), '{{ScopeResourceID}}', N'')
    FROM __mj.RowLevelSecurityFilter f
    INNER JOIN __mj.EntityPermission p ON p.ReadRLSFilterID = f.ID
    INNER JOIN __mj.Entity e ON e.ID = p.EntityID
    WHERE p.RoleID = @Participant AND e.Name = N'MJ_BizApps_Collaboration_Examples: Example Chapter Members';
    IF @pred IS NULL THROW 50000, 'Space Participant has no filtered read on the chapter members (the generated permission is missing).', 1;
    SET @countSql = N'SELECT @out = COUNT(*) FROM __mj_BizAppsCollabExamples.vwExampleChapterMembers WHERE ID = @id AND ' + @pred;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @MemberA, @n OUTPUT;
    IF @n <> 1 THROW 50000, 'Data reach filter did not return the member of the anchored chapter.', 1;
    EXEC sys.sp_executesql @countSql, N'@id uniqueidentifier, @out int OUTPUT', @MemberB, @n OUTPUT;
    IF @n <> 0 THROW 50000, 'Data reach filter returned a member of another chapter.', 1;

    -- The allow-list: FirstName has an Allow row, DuesBalance has none, and the entity's field-level flag is on so the gap denies
    IF NOT EXISTS (
        SELECT 1 FROM __mj.vwEntityFields ef JOIN __mj.Entity e ON ef.EntityID = e.ID
        JOIN __mj.EntityFieldPermission efp ON efp.EntityFieldID = ef.ID AND efp.RoleID = @Participant AND efp.ReadAccess = N'Allow'
        WHERE e.Name = N'MJ_BizApps_Collaboration_Examples: Example Chapter Members' AND ef.Name = N'FirstName')
        THROW 50000, 'Space Participant has no Allow on the chapter members'' FirstName.', 1;
    IF EXISTS (
        SELECT 1 FROM __mj.vwEntityFields ef JOIN __mj.Entity e ON ef.EntityID = e.ID
        JOIN __mj.EntityFieldPermission efp ON efp.EntityFieldID = ef.ID AND efp.RoleID = @Participant AND efp.ReadAccess = N'Allow'
        WHERE e.Name = N'MJ_BizApps_Collaboration_Examples: Example Chapter Members' AND ef.Name = N'DuesBalance')
        THROW 50000, 'Space Participant has an Allow on DuesBalance, which the type leaves out.', 1;
    IF NOT EXISTS (SELECT 1 FROM __mj.Entity WHERE Name = N'MJ_BizApps_Collaboration_Examples: Example Chapter Members' AND EnableFieldLevelSecurity = 1)
        THROW 50000, 'Field-level security is off on the chapter members, so the allow-list denies nothing.', 1;
END

ROLLBACK TRAN;

-- =============================================================================
-- Migration: V202612080930__v6.3.x__RecordAccess_Collaboration_Closures_Projections_And_Retire_TVFs.sql
-- Slice 5A: bizapps-collaboration Record Access Framework Adoption
-- =============================================================================
-- Plan: plans/mj-core-record-access-framework.md (Section 6.4 & Section 7 Slice 5)
--
-- Scope:
--   1. Least-privilege SELECT grants for [mj_rls_trigger_exec] on Collaboration source tables.
--   2. Persisted computed [RecordUUID] column + filtered index on [SpaceItem].
--   3. Cycle-safe, deadlock-free MaintainClosure trigger on Space.ParentID
--      (Scope = 'Membership', gated by InheritsMembership = 1, MaxDepth = 32).
--   4. SpaceMember -> __mj.PrincipalGroupMember projection triggers (+ SpaceRoleType cascade)
--      and Space.OwnerID -> __mj.RecordAccessGrant Tier-1 Owner trigger.
--   5. Clear Collaboration's 8 Core UI overrides + cross-app Space Participant overrides,
--      update Collaboration's own RLS filters to Native/Native predicates, and delete retired
--      cross-app / '* In Reach Or Outside Collaboration' filters BEFORE dropping functions.
--   6. Cleanly drop all 9 domain-authored fn* functions in reverse dependency order
--      (retaining CodeGen-owned fnSpaceParentID_GetRootID).
--   7. Atomic transaction: backfill Space closure, SpaceMember PrincipalGroupMember rows,
--      and Space / SpaceItem / SpaceChat / SpaceNote RecordAccessGrant projections, then
--      flip Entity.RecordAccessModel = 'RecordGrant' on Collaboration entities.
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- -----------------------------------------------------------------------------
-- 1. Least-privilege SELECT grants for [mj_rls_trigger_exec]
-- -----------------------------------------------------------------------------
IF DATABASE_PRINCIPAL_ID(N'mj_rls_trigger_exec') IS NOT NULL
BEGIN
    GRANT SELECT ON [${flyway:defaultSchema}].[Space] TO [mj_rls_trigger_exec];
    GRANT UPDATE ([StatusID]) ON [${flyway:defaultSchema}].[Space] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceMember] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceRoleType] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceType] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceTypeStatus] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceItem] TO [mj_rls_trigger_exec];
    GRANT UPDATE ([Band]) ON [${flyway:defaultSchema}].[SpaceItem] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceChat] TO [mj_rls_trigger_exec];
    GRANT UPDATE ([Status]) ON [${flyway:defaultSchema}].[SpaceChat] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceNote] TO [mj_rls_trigger_exec];
    GRANT UPDATE ([Visibility]) ON [${flyway:defaultSchema}].[SpaceNote] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${flyway:defaultSchema}].[SpaceGrant] TO [mj_rls_trigger_exec];
    GRANT SELECT ON [${mjSchema}].[ArtifactVersion] TO [mj_rls_trigger_exec];
END;
GO

-- -----------------------------------------------------------------------------
-- 2. Persisted computed [RecordUUID] + filtered index on [SpaceItem]
-- -----------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1
    FROM sys.columns
    WHERE object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[SpaceItem]')
      AND name = N'RecordUUID'
)
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[SpaceItem]
        ADD [RecordUUID] AS TRY_CONVERT(
            UNIQUEIDENTIFIER,
            CASE
                WHEN LEN(LTRIM(RTRIM([RecordID]))) = 39
                 AND UPPER(LEFT(LTRIM(RTRIM([RecordID])), 3)) = N'ID|'
                    THEN SUBSTRING(LTRIM(RTRIM([RecordID])), 4, 36)
                WHEN LEN(LTRIM(RTRIM([RecordID]))) = 36
                    THEN LTRIM(RTRIM([RecordID]))
                ELSE NULL
            END
        ) PERSISTED;
END;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[SpaceItem]')
      AND name = N'IDX_SpaceItem_EntityID_RecordUUID'
)
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_SpaceItem_EntityID_RecordUUID]
        ON [${flyway:defaultSchema}].[SpaceItem] ([EntityID], [RecordUUID])
        INCLUDE ([SpaceID], [Band], [ArtifactVersionID]);
END;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.fn_listextendedproperty(
        N'MS_Description',
        N'SCHEMA', N'${flyway:defaultSchema}',
        N'TABLE', N'SpaceItem',
        N'COLUMN', N'RecordUUID'
    )
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'Persisted computed UUID extracted deterministically from RecordID (raw UUID or ''ID|<uuid>'' CompositeKey format) for indexed RecordAccessGrant projections and lookups.',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE', @level1name = N'SpaceItem',
        @level2type = N'COLUMN', @level2name = N'RecordUUID';
END;
GO

-- -----------------------------------------------------------------------------
-- 3. Hierarchy closure trigger: Space.ParentID ('Membership', gated by InheritsMembership)
--    EntityID = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
-- -----------------------------------------------------------------------------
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
END;
GO

-- -----------------------------------------------------------------------------
-- 4a. SpaceMember -> PrincipalGroupMember projection trigger
--     SpaceMembers EntityID = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
--     Spaces EntityID       = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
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
END;
GO

-- -----------------------------------------------------------------------------
-- 4b. SpaceRoleType cascade trigger when CanSeeTeamBand changes
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceRoleType_ProjectPrincipalGroupMember]
ON [${flyway:defaultSchema}].[SpaceRoleType]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT UPDATE([CanSeeTeamBand])
        RETURN;

    UPDATE pgm
       SET [TierLevel] = CASE WHEN i.[CanSeeTeamBand] = 1 THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END
      FROM [${mjSchema}].[PrincipalGroupMember] AS pgm
      INNER JOIN [${flyway:defaultSchema}].[SpaceMember] AS m
          ON LOWER(CONVERT(NVARCHAR(36), m.[ID])) = pgm.[SourceRecordKey]
      INNER JOIN inserted AS i
          ON i.[ID] = m.[SpaceRoleTypeID]
      INNER JOIN deleted AS d
          ON d.[ID] = i.[ID]
     WHERE pgm.[SourceEntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
       AND pgm.[PrincipalType] = N'Space'
       AND i.[CanSeeTeamBand] <> d.[CanSeeTeamBand];
END;
GO

-- -----------------------------------------------------------------------------
-- 4c. Live grant projection trigger: Space (Owner + Space visibility + cascade on StatusID/ClosedAt)
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpace_ProjectEntityAccessPolicy]
ON [${flyway:defaultSchema}].[Space]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([ID]) OR UPDATE([OwnerID]) OR UPDATE([StatusID]) OR UPDATE([ClosedAt]) OR UPDATE([SpaceTypeID]))
            RETURN;
    END;

    DECLARE @AffectedSpaces TABLE (
        SpaceID   UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
        SourceKey NVARCHAR(250) NOT NULL
    );

    INSERT INTO @AffectedSpaces (SpaceID, SourceKey)
    SELECT DISTINCT src.[ID], LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @AffectedSpaces AS a ON rag.[SourceRecordKey] = a.SourceKey
    WHERE rag.[SourceEntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND rag.[SourceKind] IN (N'Owner', N'Projector');

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        DECLARE @EffStatus TABLE (
            SpaceID  UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
            Visible  BIT NOT NULL,
            ReadOnly BIT NOT NULL
        );

        INSERT INTO @EffStatus (SpaceID, Visible, ReadOnly)
        SELECT
            i.[ID],
            CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT),
            CAST(COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN i.[ClosedAt] IS NULL THEN 0 ELSE 1 END) AS BIT)
        FROM inserted AS i
        LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = i.[StatusID]
        OUTER APPLY (
            SELECT TOP 1 d.[Visible], d.[ReadOnly]
            FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
            WHERE d.[SpaceTypeID] = i.[SpaceTypeID]
              AND ((i.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (i.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
            ORDER BY d.[Sequence]
        ) AS derived;

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            i.[ID],
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            N'User',
            i.[OwnerID],
            1, 1, 0, 1, 0, 0, 1,
            N'Owner',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            NULL
        FROM inserted AS i
        WHERE i.[OwnerID] IS NOT NULL
          AND i.[OwnerID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            i.[ID],
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            N'Space',
            i.[ID],
            1,
            CASE WHEN st.ReadOnly = 1 THEN 0 ELSE 1 END,
            0, 0, 2, 1, 1,
            N'Projector',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            NULL
        FROM inserted AS i
        INNER JOIN @EffStatus AS st ON st.SpaceID = i.[ID]
        WHERE st.Visible = 1;

        -- Cascade visibility/read-only updates to child SpaceItem, SpaceChat, SpaceNote grants on status change
        IF EXISTS (SELECT 1 FROM deleted) AND (UPDATE([StatusID]) OR UPDATE([ClosedAt]) OR UPDATE([SpaceTypeID]))
        BEGIN
            UPDATE si SET si.[Band] = si.[Band]
            FROM [${flyway:defaultSchema}].[SpaceItem] AS si
            INNER JOIN @AffectedSpaces AS a ON a.SpaceID = si.[SpaceID];

            UPDATE sc SET sc.[Status] = sc.[Status]
            FROM [${flyway:defaultSchema}].[SpaceChat] AS sc
            INNER JOIN @AffectedSpaces AS a ON a.SpaceID = sc.[SpaceID];

            UPDATE sn SET sn.[Visibility] = sn.[Visibility]
            FROM [${flyway:defaultSchema}].[SpaceNote] AS sn
            INNER JOIN @AffectedSpaces AS a ON a.SpaceID = sn.[SpaceID];
        END;
    END;
END;
GO

-- -----------------------------------------------------------------------------
-- 4d. Live grant projection trigger: SpaceItem (+ polymorphic target + Artifact)
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceItem_ProjectRecordAccessGrants]
ON [${flyway:defaultSchema}].[SpaceItem]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    DECLARE @AffectedItems TABLE (
        ItemID      UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
        SourceKey   NVARCHAR(250) NOT NULL,
        ArtifactKey NVARCHAR(250) NOT NULL
    );

    INSERT INTO @AffectedItems (ItemID, SourceKey, ArtifactKey)
    SELECT DISTINCT
        src.[ID],
        LOWER(CONVERT(NVARCHAR(36), src.[ID])),
        LOWER(CONVERT(NVARCHAR(36), src.[ID])) + N'|artifact'
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    WHERE rag.[SourceEntityID] = '41165FEC-A52B-469A-A880-3B108C39A65E'
      AND rag.[SourceKind] = N'SpaceItem'
      AND (
          rag.[SourceRecordKey] IN (SELECT SourceKey FROM @AffectedItems)
          OR rag.[SourceRecordKey] IN (SELECT ArtifactKey FROM @AffectedItems)
      );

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
        INNER JOIN (SELECT DISTINCT [SpaceID] FROM inserted) AS si ON si.[SpaceID] = s.[ID]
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
            '41165FEC-A52B-469A-A880-3B108C39A65E',
            i.[ID],
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            N'Space',
            i.[SpaceID],
            1,
            CASE WHEN st.ReadOnly = 1 THEN 0 ELSE 1 END,
            0, 0,
            CASE WHEN i.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
            1, 1,
            N'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            NULL
        FROM inserted AS i
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = i.[SpaceID]
        WHERE st.Visible = 1;

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            i.[EntityID],
            i.[RecordUUID],
            CASE
                WHEN i.[RecordUUID] IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), i.[RecordUUID]))
                WHEN [${mjSchema}].[fn_mj_rls_utf8_byte_length](LOWER(TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[RecordID])))) <= 350
                    THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[RecordID]))))
                ELSE CONVERT(NVARCHAR(350), N'sha256:' + [${mjSchema}].[fn_mj_rls_utf8_sha256](LOWER(TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[RecordID])))))
            END,
            N'Space',
            i.[SpaceID],
            1,
            CASE WHEN st.ReadOnly = 1 THEN 0 ELSE 1 END,
            0, 0,
            CASE WHEN i.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
            1, 1,
            N'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            NULL
        FROM inserted AS i
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = i.[SpaceID]
        WHERE st.Visible = 1
          AND i.[EntityID] <> '41165FEC-A52B-469A-A880-3B108C39A65E'
          AND i.[RecordID] IS NOT NULL
          AND LEN(LTRIM(RTRIM(i.[RecordID]))) > 0;

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            'F48D2341-8667-40BB-BCA8-87D7F80E16CD',
            av.[ArtifactID],
            LOWER(CONVERT(NVARCHAR(36), av.[ArtifactID])),
            N'Space',
            i.[SpaceID],
            1, 0, 0, 0,
            CASE WHEN i.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
            1, 1,
            N'SpaceItem',
            '41165FEC-A52B-469A-A880-3B108C39A65E',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])) + N'|artifact',
            NULL
        FROM inserted AS i
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = i.[SpaceID]
        INNER JOIN [${mjSchema}].[ArtifactVersion] AS av ON av.[ID] = i.[ArtifactVersionID]
        WHERE st.Visible = 1
          AND i.[ArtifactVersionID] IS NOT NULL
          AND av.[ArtifactID] IS NOT NULL;
    END;
END;
GO

-- -----------------------------------------------------------------------------
-- 4e. Live grant projection trigger: SpaceChat (+ linked MJ: Conversations)
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceChat_ProjectRecordAccessGrants]
ON [${flyway:defaultSchema}].[SpaceChat]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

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

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            sc.[ID],
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            CASE WHEN sc.[Kind] = N'Assistant' THEN N'User' ELSE N'Space' END,
            CASE WHEN sc.[Kind] = N'Assistant' THEN sc.[OwnerUserID] ELSE sc.[SpaceID] END,
            1,
            CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CASE WHEN sc.[Kind] = N'Assistant' THEN CAST(0 AS TINYINT) WHEN sc.[Kind] = N'Private' THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END,
            CASE WHEN sc.[Kind] = N'Assistant' THEN 0 ELSE 1 END,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            NULL
        FROM inserted AS sc
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
        WHERE st.Visible = 1
          AND (sc.[Kind] <> N'Assistant' OR (sc.[OwnerUserID] IS NOT NULL AND sc.[OwnerUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'));

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            '13248F34-2837-EF11-86D4-6045BDEE16E6',
            sc.[ConversationID],
            LOWER(CONVERT(NVARCHAR(36), sc.[ConversationID])),
            CASE WHEN sc.[Kind] = N'Assistant' THEN N'User' ELSE N'Space' END,
            CASE WHEN sc.[Kind] = N'Assistant' THEN sc.[OwnerUserID] ELSE sc.[SpaceID] END,
            1,
            CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
            0, 0,
            CASE WHEN sc.[Kind] = N'Assistant' THEN CAST(0 AS TINYINT) WHEN sc.[Kind] = N'Private' THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END,
            CASE WHEN sc.[Kind] = N'Assistant' THEN 0 ELSE 1 END,
            1,
            N'Projector',
            '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
            LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
            NULL
        FROM inserted AS sc
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
        WHERE st.Visible = 1
          AND sc.[ConversationID] IS NOT NULL
          AND (sc.[Kind] <> N'Assistant' OR (sc.[OwnerUserID] IS NOT NULL AND sc.[OwnerUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'));
    END;
END;
GO

-- -----------------------------------------------------------------------------
-- 4f. Live grant projection trigger: SpaceNote (Author Owner + Space visibility)
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceNote_ProjectRecordAccessGrants]
ON [${flyway:defaultSchema}].[SpaceNote]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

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
    WHERE rag.[SourceEntityID] = 'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'
      AND rag.[SourceKind] IN (N'Owner', N'Projector');

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        DECLARE @SpaceStatus TABLE (
            SpaceID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
            Visible BIT NOT NULL
        );

        INSERT INTO @SpaceStatus (SpaceID, Visible)
        SELECT DISTINCT
            s.[ID],
            CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT)
        FROM [${flyway:defaultSchema}].[Space] AS s
        INNER JOIN (SELECT DISTINCT [SpaceID] FROM inserted) AS sn ON sn.[SpaceID] = s.[ID]
        LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = s.[StatusID]
        OUTER APPLY (
            SELECT TOP 1 d.[Visible]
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
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
            sn.[ID],
            LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
            N'User',
            sn.[AuthorUserID],
            1, 1, 1, 0, 0, 0, 0,
            N'Owner',
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
            LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
            NULL
        FROM inserted AS sn
        WHERE sn.[AuthorUserID] IS NOT NULL
          AND sn.[AuthorUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';

        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
            sn.[ID],
            LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
            N'Space',
            sn.[SpaceID],
            1, 0, 0, 0,
            CASE WHEN sn.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
            1, 0,
            N'Projector',
            'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
            LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
            NULL
        FROM inserted AS sn
        INNER JOIN @SpaceStatus AS st ON st.SpaceID = sn.[SpaceID]
        WHERE st.Visible = 1
          AND sn.[Visibility] = N'Space';
    END;
END;
GO

-- -----------------------------------------------------------------------------
-- 4g. Live cascade trigger: SpaceTypeStatus (Visible / ReadOnly / Default / Terminal)
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpaceTypeStatus_CascadeRecordAccessGrants]
ON [${flyway:defaultSchema}].[SpaceTypeStatus]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([Visible]) OR UPDATE([ReadOnly]) OR UPDATE([IsDefault]) OR UPDATE([IsTerminal]) OR UPDATE([Sequence]))
            RETURN;
    END;

    DECLARE @AffectedTypes TABLE (SpaceTypeID UNIQUEIDENTIFIER NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedTypes (SpaceTypeID)
    SELECT DISTINCT src.[SpaceTypeID]
    FROM (
        SELECT [SpaceTypeID] FROM deleted WHERE [SpaceTypeID] IS NOT NULL
        UNION
        SELECT [SpaceTypeID] FROM inserted WHERE [SpaceTypeID] IS NOT NULL
    ) AS src;

    IF NOT EXISTS (SELECT 1 FROM @AffectedTypes)
        RETURN;

    UPDATE s SET s.[StatusID] = s.[StatusID]
    FROM [${flyway:defaultSchema}].[Space] AS s
    INNER JOIN @AffectedTypes AS at ON at.SpaceTypeID = s.[SpaceTypeID];
END;
GO

-- -----------------------------------------------------------------------------
-- 5. Retire Core UI overrides, cross-app Space Participant overrides, and legacy
--    fn*-referencing RLS filter rows BEFORE dropping the 9 domain fn* functions.
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- 5a. Clear Collaboration's 8 Core UI ReadRLSFilterID overrides ('* In Reach Or Outside Collaboration')
UPDATE ep
   SET ep.[ReadRLSFilterID] = NULL
  FROM [${mjSchema}].[EntityPermission] AS ep
  INNER JOIN [${mjSchema}].[RowLevelSecurityFilter] AS f
      ON f.[ID] = ep.[ReadRLSFilterID]
 WHERE f.[ID] IN (
     '7F9B15C2-0405-4B42-9735-98AB9B8C0C7D', -- Collaboration: Files In Reach Or Outside Collaboration
     '8CBE6668-C2EF-4CFE-8053-6DC99D5A0084', -- Collaboration: Content Items In Reach Or Outside Collaboration
     '1A7C751F-F984-4D3D-9414-4AC2ADBBFF92', -- Collaboration: Entity Record Documents In Reach Or Outside Collaboration
     'A15F26E0-D096-436B-A4A4-694AE4EE3540', -- Collaboration: Content Item Chunks In Reach Or Outside Collaboration
     'EEB9402C-BBEB-4DD8-BCD1-54EF9B43DD94', -- Collaboration: Conversations In Reach Or Outside Collaboration
     '45BE6600-7F68-4E45-8C25-41BD49B2E0E1', -- Collaboration: Conversation Details In Reach Or Outside Collaboration
     'E9A10008-4F50-4A6B-8C9D-0E1F2A3B4C68', -- Collaboration: Artifacts In Reach Or Outside Collaboration
     'E9A10009-4F50-4A6B-8C9D-0E1F2A3B4C69'  -- Collaboration: Artifact Versions In Reach Or Outside Collaboration
 );

-- 5b. Remove Space Participant cross-app overrides referencing retired Collaboration cross-app RLS filters
DELETE ep
  FROM [${mjSchema}].[EntityPermission] AS ep
  INNER JOIN [${mjSchema}].[Role] AS r
      ON r.[ID] = ep.[RoleID]
  INNER JOIN [${mjSchema}].[Entity] AS e
      ON e.[ID] = ep.[EntityID]
 WHERE r.[Name] = N'Space Participant'
   AND e.[SchemaName] <> N'__mj_BizAppsCollaboration'
   AND (
       ep.[ReadRLSFilterID] IN (
           '3225E3AB-F9A3-49E2-AE33-4B49499DDDEC',
           '3CECF865-7204-48A1-A13C-B2A73FE3EB6D',
           '3539B489-C197-48EF-BDBA-96AD95B5F2A4',
           '13869C21-5AEB-44EA-B558-9028DDFCEA97',
           '012F2B79-FC3E-4EC6-B73D-8B668AF45E42',
           '3D1008D1-E327-459B-A836-C319E69888F9',
           '76439682-05D4-4769-8F8A-AA10083F2C70',
           '5B54EEF2-21DD-4E0D-B0BD-F09AA10B093D',
           'FA9FA7ED-A8DD-4B90-99C0-070A1840968D',
           '3513BDE0-D346-425B-8497-69D7B28DE59E',
           '7F2E4D18-9A3B-4C5E-8D61-1A2B3C4D5E61',
           '8A3F5E29-0B4C-4D6F-9E72-2B3C4D5E6F72',
           '9B4A6F30-1C5D-4E7A-AF83-3C4D5E6F7A83',
           '09A26A42-C582-4DB4-9576-2C7780F29774',
           'B2300001-1111-4111-8111-000000000001',
           'B2300002-1111-4111-8111-000000000002',
           'B2300003-1111-4111-8111-000000000003',
           'B2300004-1111-4111-8111-000000000004',
           'B2300005-1111-4111-8111-000000000005',
           'E9A10002-4F50-4A6B-8C9D-0E1F2A3B4C62',
           'E9A10003-4F50-4A6B-8C9D-0E1F2A3B4C63',
           'E9A10004-4F50-4A6B-8C9D-0E1F2A3B4C64',
           'E9A10005-4F50-4A6B-8C9D-0E1F2A3B4C65',
           'E9A10006-4F50-4A6B-8C9D-0E1F2A3B4C66',
           'E9A10007-4F50-4A6B-8C9D-0E1F2A3B4C67',
           '63EBE663-2420-4433-801F-EABFF5167F80',
           'EA4D9B49-1CC8-4990-A26B-5BAE8D7C007A',
           'E3F72710-966C-4365-BAF6-2723EE6CD86A',
           'E6282EA3-879A-4B7F-8333-09DE41F438B8',
           'D3DBD148-8DE3-4CF8-ADA8-F0099FAFFDDA'
       )
   );

-- 5c. Delete retired Collaboration cross-app & '* Outside Collaboration' RLS filters
DELETE FROM [${mjSchema}].[RowLevelSecurityFilter]
 WHERE [ID] IN (
     '7F9B15C2-0405-4B42-9735-98AB9B8C0C7D',
     '8CBE6668-C2EF-4CFE-8053-6DC99D5A0084',
     '1A7C751F-F984-4D3D-9414-4AC2ADBBFF92',
     'A15F26E0-D096-436B-A4A4-694AE4EE3540',
     'EEB9402C-BBEB-4DD8-BCD1-54EF9B43DD94',
     '45BE6600-7F68-4E45-8C25-41BD49B2E0E1',
     'E9A10008-4F50-4A6B-8C9D-0E1F2A3B4C68',
     'E9A10009-4F50-4A6B-8C9D-0E1F2A3B4C69',
     '3225E3AB-F9A3-49E2-AE33-4B49499DDDEC',
     '3CECF865-7204-48A1-A13C-B2A73FE3EB6D',
     '3539B489-C197-48EF-BDBA-96AD95B5F2A4',
     '13869C21-5AEB-44EA-B558-9028DDFCEA97',
     '012F2B79-FC3E-4EC6-B73D-8B668AF45E42',
     'C925B9C9-C33C-4D97-9526-5C5A578F875C',
     '3D1008D1-E327-459B-A836-C319E69888F9',
     '99FA70BA-D7C1-4B82-9CC0-0056AFBC9C36',
     'D782305C-C026-4F16-AA75-6BD8389237C0',
     'D3DBD148-8DE3-4CF8-ADA8-F0099FAFFDDA',
     '9786E4C7-F3A5-46E4-8289-ABC11BC0E2F6',
     'F3950945-D6A9-426B-BA67-811E5DF57A45',
     '76439682-05D4-4769-8F8A-AA10083F2C70',
     'A3E2641B-FF77-44F1-917E-00CFF82C5A96',
     '5B54EEF2-21DD-4E0D-B0BD-F09AA10B093D',
     'FA9FA7ED-A8DD-4B90-99C0-070A1840968D',
     '3513BDE0-D346-425B-8497-69D7B28DE59E',
     '7F2E4D18-9A3B-4C5E-8D61-1A2B3C4D5E61',
     '8A3F5E29-0B4C-4D6F-9E72-2B3C4D5E6F72',
     '9B4A6F30-1C5D-4E7A-AF83-3C4D5E6F7A83',
     '09A26A42-C582-4DB4-9576-2C7780F29774',
     'B2300001-1111-4111-8111-000000000001',
     'B2300002-1111-4111-8111-000000000002',
     'B2300003-1111-4111-8111-000000000003',
     'B2300004-1111-4111-8111-000000000004',
     'B2300005-1111-4111-8111-000000000005',
     'E9A10002-4F50-4A6B-8C9D-0E1F2A3B4C62',
     'E9A10003-4F50-4A6B-8C9D-0E1F2A3B4C63',
     'E9A10004-4F50-4A6B-8C9D-0E1F2A3B4C64',
     'E9A10005-4F50-4A6B-8C9D-0E1F2A3B4C65',
     'E9A10006-4F50-4A6B-8C9D-0E1F2A3B4C66',
     'E9A10007-4F50-4A6B-8C9D-0E1F2A3B4C67',
     'E9A10010-4F50-4A6B-8C9D-0E1F2A3B4C70',
     '63EBE663-2420-4433-801F-EABFF5167F80',
     'EA4D9B49-1CC8-4990-A26B-5BAE8D7C007A',
     'E3F72710-966C-4365-BAF6-2723EE6CD86A',
     'E6282EA3-879A-4B7F-8333-09DE41F438B8'
 )
   AND NOT EXISTS (
       SELECT 1 FROM [${mjSchema}].[EntityPermission] AS ep
       WHERE ep.[ReadRLSFilterID] = [${mjSchema}].[RowLevelSecurityFilter].[ID]
          OR ep.[CreateRLSFilterID] = [${mjSchema}].[RowLevelSecurityFilter].[ID]
          OR ep.[UpdateRLSFilterID] = [${mjSchema}].[RowLevelSecurityFilter].[ID]
          OR ep.[DeleteRLSFilterID] = [${mjSchema}].[RowLevelSecurityFilter].[ID]
   );
GO

-- -----------------------------------------------------------------------------
-- 6. Retire and drop ALL 9 domain-authored fn* functions in reverse dependency order
--    (CodeGen-owned fnSpaceParentID_GetRootID is intentionally retained.)
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationMeetingAccess];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationTasks];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationCommonAccess];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationSpaceAndAncestors];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationAncestorMembers];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationChatScope];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationAccess];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnEffectiveKnowledgeSourceGrants];
GO
DROP FUNCTION IF EXISTS [${flyway:defaultSchema}].[fnCollaborationSpaceStatuses];
GO

-- -----------------------------------------------------------------------------
-- 7. Atomic Backfill-Before-Flip Transaction
--    Backfills Space Membership closure, SpaceMember PrincipalGroupMember rows,
--    and Space / SpaceItem / SpaceChat / SpaceNote RecordAccessGrant rows
--    before flipping Entity.RecordAccessModel = 'RecordGrant'.
-- -----------------------------------------------------------------------------
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;

-- 7a. Backfill Space.ParentID ('Membership', gated by InheritsMembership = 1)
DECLARE @SpaceWalk TABLE (
    AncestorUUID   UNIQUEIDENTIFIER NOT NULL,
    DescendantUUID UNIQUEIDENTIFIER NOT NULL,
    Depth          INT NOT NULL,
    IsCycle        BIT NOT NULL
);

;WITH SpaceWalk AS (
    SELECT
        s.[ID] AS AncestorUUID,
        s.[ID] AS DescendantUUID,
        0 AS Depth,
        CASE WHEN s.[ParentID] = s.[ID] THEN 1 ELSE 0 END AS IsCycle
    FROM [${flyway:defaultSchema}].[Space] AS s
    UNION ALL
    SELECT
        w.AncestorUUID,
        c.[ID] AS DescendantUUID,
        w.Depth + 1,
        CASE WHEN c.[ID] = w.AncestorUUID THEN 1 ELSE 0 END AS IsCycle
    FROM SpaceWalk AS w
    INNER JOIN [${flyway:defaultSchema}].[Space] AS c
        ON c.[ParentID] = w.DescendantUUID
       AND c.[InheritsMembership] = 1
    WHERE w.Depth < 33 AND w.IsCycle = 0
)
INSERT INTO @SpaceWalk (AncestorUUID, DescendantUUID, Depth, IsCycle)
SELECT AncestorUUID, DescendantUUID, Depth, IsCycle
FROM SpaceWalk
OPTION (MAXRECURSION 100);

IF EXISTS (SELECT 1 FROM @SpaceWalk WHERE IsCycle = 1 OR Depth > 32)
    THROW 50001, N'Hierarchy integrity violation in MJ_BizApps_Collaboration: Spaces (ParentID) backfill: cycle or depth > 32 detected.', 1;

DELETE FROM [${mjSchema}].[RecordHierarchyClosure]
WHERE [EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
  AND [InheritanceScope] = N'Membership';

INSERT INTO [${mjSchema}].[RecordHierarchyClosure]
    ([EntityID], [AncestorUUID], [DescendantUUID], [AncestorKey], [DescendantKey], [Depth], [InheritanceScope])
SELECT
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    w.AncestorUUID,
    w.DescendantUUID,
    LOWER(CONVERT(NVARCHAR(36), w.AncestorUUID)),
    LOWER(CONVERT(NVARCHAR(36), w.DescendantUUID)),
    MIN(w.Depth),
    N'Membership'
FROM @SpaceWalk AS w
WHERE w.IsCycle = 0 AND w.Depth <= 32
GROUP BY w.AncestorUUID, w.DescendantUUID;

-- 7b. Backfill SpaceMember -> __mj.PrincipalGroupMember
DELETE FROM [${mjSchema}].[PrincipalGroupMember]
WHERE [SourceEntityID] = 'BFEB0850-AB22-4DCC-B13C-B82DC998E23C'
  AND [PrincipalType] = N'Space';

INSERT INTO [${mjSchema}].[PrincipalGroupMember]
    ([PrincipalType], [PrincipalID], [PrincipalHierarchyEntityID], [PrincipalHierarchyScope],
     [MemberType], [MemberID], [TierLevel], [SourceEntityID], [SourceRecordKey], [IsActive], [ExpiresAt])
SELECT
    N'Space',
    m.[SpaceID],
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    N'Membership',
    N'User',
    m.[UserID],
    CASE WHEN r.[CanSeeTeamBand] = 1 THEN CAST(1 AS TINYINT) ELSE CAST(2 AS TINYINT) END,
    'BFEB0850-AB22-4DCC-B13C-B82DC998E23C',
    LOWER(CONVERT(NVARCHAR(36), m.[ID])),
    1,
    NULL
FROM [${flyway:defaultSchema}].[SpaceMember] AS m
INNER JOIN [${flyway:defaultSchema}].[SpaceRoleType] AS r
    ON r.[ID] = m.[SpaceRoleTypeID]
WHERE m.[Status] = N'Active'
  AND m.[UserID] IS NOT NULL
  AND m.[UserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';

-- 7c. Resolve effective SpaceTypeStatus inline (replaces dropped fnCollaborationSpaceStatuses)
DECLARE @EffectiveSpaceStatus TABLE (
    SpaceID  UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
    Visible  BIT NOT NULL,
    ReadOnly BIT NOT NULL
);

INSERT INTO @EffectiveSpaceStatus (SpaceID, Visible, ReadOnly)
SELECT
    s.[ID],
    CAST(COALESCE(named.[Visible], derived.[Visible], 1) AS BIT),
    CAST(COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN s.[ClosedAt] IS NULL THEN 0 ELSE 1 END) AS BIT)
FROM [${flyway:defaultSchema}].[Space] AS s
LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named
    ON named.[ID] = s.[StatusID]
OUTER APPLY (
    SELECT TOP 1 d.[Visible], d.[ReadOnly]
    FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
    WHERE d.[SpaceTypeID] = s.[SpaceTypeID]
      AND ((s.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (s.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
    ORDER BY d.[Sequence]
) AS derived;

-- 7d. Clean stale Collaboration-sourced grants before re-projecting
DELETE FROM [${mjSchema}].[RecordAccessGrant]
WHERE [SourceEntityID] IN (
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Spaces
    '41165FEC-A52B-469A-A880-3B108C39A65E', -- Space Items
    '75E3ED25-C46B-45C1-96F7-91578D88DBE2', -- Space Chats
    'CB59DEA7-2155-4A33-B836-ADF2B268D2E9'  -- Space Notes
);

-- 7e. Backfill Space Owner + Space visibility grants
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'User',
    s.[OwnerID],
    1,
    1,
    0,
    1,
    0,
    0,
    1,
    N'Owner',
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Space] AS s
WHERE s.[OwnerID] IS NOT NULL
  AND s.[OwnerID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';

INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Space',
    s.[ID],
    1,
    CASE WHEN st.ReadOnly = 1 THEN 0 ELSE 1 END,
    0,
    0,
    2,
    1,
    1,
    N'Projector',
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Space] AS s
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = s.[ID]
WHERE st.Visible = 1;

-- 7f. Backfill SpaceItem grants (on SpaceItem itself + on target polymorphic record + optional ArtifactVersion -> Artifact)
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '41165FEC-A52B-469A-A880-3B108C39A65E',
    si.[ID],
    LOWER(CONVERT(NVARCHAR(36), si.[ID])),
    N'Space',
    si.[SpaceID],
    1,
    CASE WHEN st.ReadOnly = 1 THEN 0 ELSE 1 END,
    0,
    0,
    CASE WHEN si.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
    1,
    1,
    N'SpaceItem',
    '41165FEC-A52B-469A-A880-3B108C39A65E',
    LOWER(CONVERT(NVARCHAR(36), si.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[SpaceItem] AS si
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = si.[SpaceID]
WHERE st.Visible = 1;

INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    si.[EntityID],
    si.[RecordUUID],
    CASE
        WHEN si.[RecordUUID] IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), si.[RecordUUID]))
        WHEN [${mjSchema}].[fn_mj_rls_utf8_byte_length](LOWER(TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), si.[RecordID])))) <= 350
            THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), si.[RecordID]))))
        ELSE CONVERT(NVARCHAR(350), N'sha256:' + [${mjSchema}].[fn_mj_rls_utf8_sha256](LOWER(TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), si.[RecordID])))))
    END,
    N'Space',
    si.[SpaceID],
    1,
    CASE WHEN st.ReadOnly = 1 THEN 0 ELSE 1 END,
    0,
    0,
    CASE WHEN si.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
    1,
    1,
    N'SpaceItem',
    '41165FEC-A52B-469A-A880-3B108C39A65E',
    LOWER(CONVERT(NVARCHAR(36), si.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[SpaceItem] AS si
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = si.[SpaceID]
WHERE st.Visible = 1
  AND si.[EntityID] <> '41165FEC-A52B-469A-A880-3B108C39A65E'
  AND si.[RecordID] IS NOT NULL
  AND LEN(LTRIM(RTRIM(si.[RecordID]))) > 0;

INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    'F48D2341-8667-40BB-BCA8-87D7F80E16CD',
    av.[ArtifactID],
    LOWER(CONVERT(NVARCHAR(36), av.[ArtifactID])),
    N'Space',
    si.[SpaceID],
    1,
    0,
    0,
    0,
    CASE WHEN si.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
    1,
    1,
    N'SpaceItem',
    '41165FEC-A52B-469A-A880-3B108C39A65E',
    LOWER(CONVERT(NVARCHAR(36), si.[ID])) + N'|artifact',
    NULL
FROM [${flyway:defaultSchema}].[SpaceItem] AS si
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = si.[SpaceID]
INNER JOIN [${mjSchema}].[ArtifactVersion] AS av ON av.[ID] = si.[ArtifactVersionID]
WHERE st.Visible = 1
  AND si.[ArtifactVersionID] IS NOT NULL
  AND av.[ArtifactID] IS NOT NULL;

-- 7g. Backfill SpaceChat grants (on SpaceChat + linked MJ: Conversations)
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
    sc.[ID],
    LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
    CASE WHEN sc.[Kind] = N'Assistant' THEN N'User' ELSE N'Space' END,
    CASE WHEN sc.[Kind] = N'Assistant' THEN sc.[OwnerUserID] ELSE sc.[SpaceID] END,
    1,
    CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
    0,
    0,
    CASE
        WHEN sc.[Kind] = N'Assistant' THEN CAST(0 AS TINYINT)
        WHEN sc.[Kind] = N'Private' THEN CAST(1 AS TINYINT)
        ELSE CAST(2 AS TINYINT)
    END,
    CASE WHEN sc.[Kind] = N'Assistant' THEN 0 ELSE 1 END,
    1,
    N'Projector',
    '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
    LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[SpaceChat] AS sc
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
WHERE st.Visible = 1
  AND (sc.[Kind] <> N'Assistant' OR (sc.[OwnerUserID] IS NOT NULL AND sc.[OwnerUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'));

INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '13248F34-2837-EF11-86D4-6045BDEE16E6',
    sc.[ConversationID],
    LOWER(CONVERT(NVARCHAR(36), sc.[ConversationID])),
    CASE WHEN sc.[Kind] = N'Assistant' THEN N'User' ELSE N'Space' END,
    CASE WHEN sc.[Kind] = N'Assistant' THEN sc.[OwnerUserID] ELSE sc.[SpaceID] END,
    1,
    CASE WHEN st.ReadOnly = 0 AND sc.[Status] = N'Active' THEN 1 ELSE 0 END,
    0,
    0,
    CASE
        WHEN sc.[Kind] = N'Assistant' THEN CAST(0 AS TINYINT)
        WHEN sc.[Kind] = N'Private' THEN CAST(1 AS TINYINT)
        ELSE CAST(2 AS TINYINT)
    END,
    CASE WHEN sc.[Kind] = N'Assistant' THEN 0 ELSE 1 END,
    1,
    N'Projector',
    '75E3ED25-C46B-45C1-96F7-91578D88DBE2',
    LOWER(CONVERT(NVARCHAR(36), sc.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[SpaceChat] AS sc
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = sc.[SpaceID]
WHERE st.Visible = 1
  AND sc.[ConversationID] IS NOT NULL
  AND (sc.[Kind] <> N'Assistant' OR (sc.[OwnerUserID] IS NOT NULL AND sc.[OwnerUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008'));

-- 7h. Backfill SpaceNote grants (Author direct + Space band when Visibility = 'Space')
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
    sn.[ID],
    LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
    N'User',
    sn.[AuthorUserID],
    1,
    1,
    1,
    0,
    0,
    0,
    0,
    N'Owner',
    'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
    LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[SpaceNote] AS sn
WHERE sn.[AuthorUserID] IS NOT NULL
  AND sn.[AuthorUserID] <> '273910DF-28F1-45C1-A8F8-6E9AD8E5F008';

INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
    sn.[ID],
    LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
    N'Space',
    sn.[SpaceID],
    1,
    0,
    0,
    0,
    CASE WHEN sn.[Band] = N'Shared' THEN CAST(2 AS TINYINT) ELSE CAST(1 AS TINYINT) END,
    1,
    0,
    N'Projector',
    'CB59DEA7-2155-4A33-B836-ADF2B268D2E9',
    LOWER(CONVERT(NVARCHAR(36), sn.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[SpaceNote] AS sn
INNER JOIN @EffectiveSpaceStatus AS st ON st.SpaceID = sn.[SpaceID]
WHERE st.Visible = 1
  AND sn.[Visibility] = N'Space';

-- 7i. Atomic Entity.RecordAccessModel flip (strictly after backfill completes)
UPDATE [${mjSchema}].[Entity]
   SET [RecordAccessModel] = N'RecordGrant',
       [HasContainmentClosure] = 0
 WHERE [ID] IN (
     '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB', -- Spaces
     'BFEB0850-AB22-4DCC-B13C-B82DC998E23C', -- Space Members
     '41165FEC-A52B-469A-A880-3B108C39A65E', -- Space Items
     '75E3ED25-C46B-45C1-96F7-91578D88DBE2', -- Space Chats
     'CB59DEA7-2155-4A33-B836-ADF2B268D2E9', -- Space Notes
     '8B50058D-B5DC-4AE6-9990-17A5EB5B3A09', -- Space Anchors
     'A7873DEB-9B74-4E27-A95F-D84CA74F7B75', -- Space Grants
     'AEC10B96-8D9E-485A-9AAF-968E3105B506', -- Share Notices
     '30A2C585-555B-4CDB-BFF6-5A5E84EAD2AF', -- Item Uses
     '1DDE95B7-60B7-4A08-A886-57550B425C58', -- Space Member Pins
     'A9B4C2E1-7D3F-4E8A-9B12-4C6D8E0F2A31', -- Space Agent Source Receipts
     'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C51', -- Space Notice Events
     'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C52', -- Space Notice Watermarks
     'E8A1C2D3-4F50-4A6B-8C9D-0E1F2A3B4C53'  -- Space Digest Checkpoints
 );

COMMIT TRANSACTION;
GO

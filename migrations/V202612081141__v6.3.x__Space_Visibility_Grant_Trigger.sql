-- =============================================================================
-- Space visibility grants: a trigger of their own
--
-- V202612080930 maintains two kinds of RecordAccessGrant row for a Space in one hand-written
-- trigger, [trgSpace_ProjectEntityAccessPolicy]: the owner's grant (SourceKind 'Owner') and the
-- space's own visibility grant (SourceKind 'Projector', PrincipalType 'Space'), which is what lets
-- a member read the space they sit in.
--
-- That trigger name is the one MemberJunction CodeGen gives the trigger it compiles from an
-- entity's access policies (trg<Table>_ProjectEntityAccessPolicy). Space has such a policy
-- ("Collaboration: Space Owner Access"), so the first CodeGen run on a host replaces the
-- hand-written trigger with a compiled one that writes the owner's grant only. From then on a new
-- space gets no visibility grant, and its members cannot read it.
--
-- This migration moves the visibility grant, and the cascade that re-projects a space's items,
-- chats and notes when its status changes, into [trgSpace_ProjectSpaceVisibilityGrants]. The name
-- does not match CodeGen's pattern, so CodeGen leaves it alone. It is correct beside either form of
-- [trgSpace_ProjectEntityAccessPolicy]: each trigger deletes the space's 'Projector' rows before it
-- writes them, so the row is written once whichever fires last.
--
-- It then writes the visibility grant for every visible space that lacks one.
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgSpace_ProjectSpaceVisibilityGrants]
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
        IF NOT (UPDATE([ID]) OR UPDATE([StatusID]) OR UPDATE([ClosedAt]) OR UPDATE([SpaceTypeID]))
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
      AND rag.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
      AND rag.[SourceKind] = N'Projector';

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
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
            CASE WHEN COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN i.[ClosedAt] IS NULL THEN 0 ELSE 1 END) = 1 THEN 0 ELSE 1 END,
            0, 0, 2, 1, 1,
            N'Projector',
            '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
            LOWER(CONVERT(NVARCHAR(36), i.[ID])),
            NULL
        FROM inserted AS i
        LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = i.[StatusID]
        OUTER APPLY (
            SELECT TOP 1 d.[Visible], d.[ReadOnly]
            FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
            WHERE d.[SpaceTypeID] = i.[SpaceTypeID]
              AND ((i.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (i.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
            ORDER BY d.[Sequence]
        ) AS derived
        WHERE COALESCE(named.[Visible], derived.[Visible], 1) = 1;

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

-- Backfill: the visibility grant for every visible space that has none.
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
    CASE WHEN COALESCE(named.[ReadOnly], derived.[ReadOnly], CASE WHEN s.[ClosedAt] IS NULL THEN 0 ELSE 1 END) = 1 THEN 0 ELSE 1 END,
    0, 0, 2, 1, 1,
    N'Projector',
    '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB',
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Space] AS s
LEFT JOIN [${flyway:defaultSchema}].[SpaceTypeStatus] AS named ON named.[ID] = s.[StatusID]
OUTER APPLY (
    SELECT TOP 1 d.[Visible], d.[ReadOnly]
    FROM [${flyway:defaultSchema}].[SpaceTypeStatus] AS d
    WHERE d.[SpaceTypeID] = s.[SpaceTypeID]
      AND ((s.[ClosedAt] IS NULL AND d.[IsDefault] = 1) OR (s.[ClosedAt] IS NOT NULL AND d.[IsTerminal] = 1))
    ORDER BY d.[Sequence]
) AS derived
WHERE COALESCE(named.[Visible], derived.[Visible], 1) = 1
  AND NOT EXISTS (
      SELECT 1
      FROM [${mjSchema}].[RecordAccessGrant] AS rag
      WHERE rag.[EntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
        AND rag.[RecordUUID] = s.[ID]
        AND rag.[SourceKind] = N'Projector'
        AND rag.[SourceEntityID] = '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB'
        AND rag.[PrincipalType] = N'Space'
        AND rag.[PrincipalID] = s.[ID]
  );
GO

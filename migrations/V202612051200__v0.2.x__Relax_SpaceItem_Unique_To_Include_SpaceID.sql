-- =============================================================================
-- Migration: V202612051200__v0.2.x__Relax_SpaceItem_Unique_To_Include_SpaceID.sql
-- Relaxes SpaceItem's unique constraint from (EntityID, RecordID) to
-- (SpaceID, EntityID, RecordID) so a record (such as an MJ: Transcripts or
-- MJ: Notetaker Notes row) can be deliberately shared into multiple spaces,
-- while preserving a non-unique (EntityID, RecordID) index for UI RLS seeks.
-- =============================================================================

IF EXISTS (
    SELECT 1
    FROM sys.key_constraints kc
    INNER JOIN sys.tables t ON t.object_id = kc.parent_object_id
    INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = '${flyway:defaultSchema}'
      AND t.name = 'SpaceItem'
      AND kc.name = 'UQ_SpaceItem_Entity_Record'
)
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[SpaceItem]
        DROP CONSTRAINT [UQ_SpaceItem_Entity_Record];
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.key_constraints kc
    INNER JOIN sys.tables t ON t.object_id = kc.parent_object_id
    INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = '${flyway:defaultSchema}'
      AND t.name = 'SpaceItem'
      AND kc.name = 'UQ_SpaceItem_Space_Entity_Record'
)
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[SpaceItem]
        ADD CONSTRAINT [UQ_SpaceItem_Space_Entity_Record]
        UNIQUE NONCLUSTERED ([SpaceID], [EntityID], [RecordID]);
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes i
    INNER JOIN sys.tables t ON t.object_id = i.object_id
    INNER JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE s.name = '${flyway:defaultSchema}'
      AND t.name = 'SpaceItem'
      AND i.name = 'IX_SpaceItem_Entity_Record'
)
BEGIN
    CREATE NONCLUSTERED INDEX [IX_SpaceItem_Entity_Record]
        ON [${flyway:defaultSchema}].[SpaceItem] ([EntityID], [RecordID])
        INCLUDE ([SpaceID], [Band]);
END
GO

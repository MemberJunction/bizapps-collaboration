import { z } from "zod";


/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Item Uses
 */
export const mjBizAppsCollaborationItemUseSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    ItemID: z.string().describe(`
        * * Field Name: ItemID
        * * Display Name: Item ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Items (vwSpaceItems.ID)
        * * Description: The space item that was used.`),
    UserID: z.string().describe(`
        * * Field Name: UserID
        * * Display Name: User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: The member who opened, uploaded, or promoted the item.`),
    UsedAt: z.date().describe(`
        * * Field Name: UsedAt
        * * Display Name: Used At
        * * SQL Data Type: datetimeoffset
        * * Description: When the use happened.`),
    Kind: z.union([z.literal('open'), z.literal('promote'), z.literal('upload')]).describe(`
        * * Field Name: Kind
        * * Display Name: Kind
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * open
    *   * promote
    *   * upload
        * * Description: open, upload, or promote.`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space the use happened in. Required so the read filter can keep the row inside spaces the caller reaches.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    User: z.string().nullable().describe(`
        * * Field Name: User
        * * Display Name: User
        * * SQL Data Type: nvarchar(100)`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
});

export type mjBizAppsCollaborationItemUseEntityType = z.infer<typeof mjBizAppsCollaborationItemUseSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Share Notices
 */
export const mjBizAppsCollaborationShareNoticeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space the notice belongs to. The read filter keeps a caller inside spaces they reach.`),
    ItemID: z.string().describe(`
        * * Field Name: ItemID
        * * Display Name: Item ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Items (vwSpaceItems.ID)
        * * Description: The space item that was shared.`),
    RecipientUserID: z.string().describe(`
        * * Field Name: RecipientUserID
        * * Display Name: Recipient User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: The member the notice is for.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    RecipientUser: z.string().nullable().describe(`
        * * Field Name: RecipientUser
        * * Display Name: Recipient User
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsCollaborationShareNoticeEntityType = z.infer<typeof mjBizAppsCollaborationShareNoticeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Agent Source Receipts
 */
export const mjBizAppsCollaborationSpaceAgentSourceReceiptSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space that owns the source (for SpaceItem) or the chat anchor space (for KnowledgeSource).`),
    SpaceChatID: z.string().describe(`
        * * Field Name: SpaceChatID
        * * Display Name: Space Chat ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Chats (vwSpaceChats.ID)
        * * Description: The SpaceChat record in which the agent turn ran.`),
    ConversationID: z.string().describe(`
        * * Field Name: ConversationID
        * * Display Name: Conversation ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Conversations (vwConversations.ID)
        * * Description: The MJ Conversation in which the agent message was authored.`),
    ConversationDetailID: z.string().describe(`
        * * Field Name: ConversationDetailID
        * * Display Name: Conversation Detail ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Conversation Details (vwConversationDetails.ID)
        * * Description: The assistant ConversationDetail message this receipt belongs to.`),
    AgentRunID: z.string().nullable().describe(`
        * * Field Name: AgentRunID
        * * Display Name: Agent Run ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: AI Agent Runs (vwAIAgentRuns.ID)
        * * Description: The AI Agent Run associated with this answer turn, when available.`),
    SourceKind: z.union([z.literal('KnowledgeSource'), z.literal('SpaceItem')]).describe(`
        * * Field Name: SourceKind
        * * Display Name: Source Kind
        * * SQL Data Type: nvarchar(30)
    * * Value List Type: List
    * * Possible Values 
    *   * KnowledgeSource
    *   * SpaceItem
        * * Description: Discriminator identifying whether the source is a SpaceItem or a KnowledgeSource.`),
    SpaceItemID: z.string().nullable().describe(`
        * * Field Name: SpaceItemID
        * * Display Name: Space Item ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Items (vwSpaceItems.ID)
        * * Description: The in-reach SpaceItem supplied or cited when SourceKind is SpaceItem.`),
    ContentSourceID: z.string().nullable().describe(`
        * * Field Name: ContentSourceID
        * * Display Name: Content Source ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Content Sources (vwContentSources.ID)
        * * Description: The in-reach ContentSource supplied or cited when SourceKind is KnowledgeSource.`),
    TargetEntityID: z.string().nullable().describe(`
        * * Field Name: TargetEntityID
        * * Display Name: Target Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: The underlying target MJ Entity ID for this source (polymorphic pair with TargetRecordID).`),
    TargetRecordID: z.string().nullable().describe(`
        * * Field Name: TargetRecordID
        * * Display Name: Target Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: The canonical target record key (e.g. ID|<uuid>) for opening the in-reach source.`),
    SourceTitle: z.string().describe(`
        * * Field Name: SourceTitle
        * * Display Name: Source Title
        * * SQL Data Type: nvarchar(500)
        * * Description: Display title of the validated in-reach source captured at turn execution time.`),
    Band: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: Band
        * * Display Name: Band
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: Visibility band of the source (Shared or Team), strictly bounded by the chat audience.`),
    WasSupplied: z.boolean().describe(`
        * * Field Name: WasSupplied
        * * Display Name: Was Supplied
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: True when this source was supplied into the agent turn prompt or tools context.`),
    WasCited: z.boolean().describe(`
        * * Field Name: WasCited
        * * Display Name: Was Cited
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when this in-reach source was specifically cited in the generated agent answer.`),
    RetrievalRank: z.number().nullable().describe(`
        * * Field Name: RetrievalRank
        * * Display Name: Retrieval Rank
        * * SQL Data Type: int
        * * Description: 1-based retrieval rank assigned during bounded top-k retrieval.`),
    RelevanceScore: z.number().nullable().describe(`
        * * Field Name: RelevanceScore
        * * Display Name: Relevance Score
        * * SQL Data Type: decimal(12, 6)
        * * Description: Relevance score computed by vector search or lexical BM25 fallback.`),
    RankingMode: z.union([z.literal('grant'), z.literal('lexical'), z.literal('none'), z.literal('vector')]).describe(`
        * * Field Name: RankingMode
        * * Display Name: Ranking Mode
        * * SQL Data Type: nvarchar(20)
        * * Default Value: none
    * * Value List Type: List
    * * Possible Values 
    *   * grant
    *   * lexical
    *   * none
    *   * vector
        * * Description: How the source was selected for the turn: vector, lexical, grant, or none.`),
    CitationOrdinal: z.number().nullable().describe(`
        * * Field Name: CitationOrdinal
        * * Display Name: Citation Ordinal
        * * SQL Data Type: int
        * * Description: 1-based citation order within the generated answer when WasCited is true.`),
    EstimatedTokens: z.number().describe(`
        * * Field Name: EstimatedTokens
        * * Display Name: Estimated Tokens
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Estimated prompt tokens consumed by this source under the bounded context budget.`),
    WasTruncated: z.boolean().describe(`
        * * Field Name: WasTruncated
        * * Display Name: Was Truncated
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: True when source content was truncated to fit the per-source token ceiling.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 1
        * * Description: Deterministic display sequence of the receipt on the assistant message.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    OriginatingScopeID: z.string().nullable().describe(`
        * * Field Name: OriginatingScopeID
        * * Display Name: Originating Scope ID
        * * SQL Data Type: uniqueidentifier
        * * Description: Search Scope ID that originated this supplied or cited source hit.`),
    OriginatingScopeName: z.string().nullable().describe(`
        * * Field Name: OriginatingScopeName
        * * Display Name: Originating Scope Name
        * * SQL Data Type: nvarchar(200)
        * * Description: Human-readable Search Scope name that originated this supplied or cited source hit.`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    SpaceChat: z.string().nullable().describe(`
        * * Field Name: SpaceChat
        * * Display Name: Space Chat
        * * SQL Data Type: nvarchar(255)`),
    Conversation: z.string().nullable().describe(`
        * * Field Name: Conversation
        * * Display Name: Conversation
        * * SQL Data Type: nvarchar(255)`),
    ConversationDetail: z.string().nullable().describe(`
        * * Field Name: ConversationDetail
        * * Display Name: Conversation Detail
        * * SQL Data Type: nvarchar(100)`),
    AgentRun: z.string().nullable().describe(`
        * * Field Name: AgentRun
        * * Display Name: Agent Run
        * * SQL Data Type: nvarchar(255)`),
    ContentSource: z.string().nullable().describe(`
        * * Field Name: ContentSource
        * * Display Name: Content Source
        * * SQL Data Type: nvarchar(255)`),
    TargetEntity: z.string().nullable().describe(`
        * * Field Name: TargetEntity
        * * Display Name: Target Entity
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType = z.infer<typeof mjBizAppsCollaborationSpaceAgentSourceReceiptSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Anchors
 */
export const mjBizAppsCollaborationSpaceAnchorSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space.`),
    SpaceTypeID: z.string().describe(`
        * * Field Name: SpaceTypeID
        * * Display Name: Space Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
        * * Description: The space's type, denormalized so the primary-per-type index can hold; the server keeps it equal to the space's and rewrites it when the type changes.`),
    EntityID: z.string().describe(`
        * * Field Name: EntityID
        * * Display Name: Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: The entity of the anchored record.`),
    RecordID: z.string().describe(`
        * * Field Name: RecordID
        * * Display Name: Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: The record's key, in the canonical shape SpaceItem.RecordID uses.`),
    Role: z.string().describe(`
        * * Field Name: Role
        * * Display Name: Role
        * * SQL Data Type: nvarchar(100)
        * * Description: What the record is to the space, in the type's vocabulary: chapter, sponsor, event. Data reach (D28) names an anchor by this role.`),
    IsPrimary: z.boolean().describe(`
        * * Field Name: IsPrimary
        * * Display Name: Is Primary
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: The one anchor a space is found by. At most one per space.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Display order among the space's anchors.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    SpaceType: z.string().nullable().describe(`
        * * Field Name: SpaceType
        * * Display Name: Space Type
        * * SQL Data Type: nvarchar(200)`),
    Entity: z.string().nullable().describe(`
        * * Field Name: Entity
        * * Display Name: Entity
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsCollaborationSpaceAnchorEntityType = z.infer<typeof mjBizAppsCollaborationSpaceAnchorSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Chats
 */
export const mjBizAppsCollaborationSpaceChatSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)`),
    ConversationID: z.string().describe(`
        * * Field Name: ConversationID
        * * Display Name: Conversation ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Conversations (vwConversations.ID)`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(255)`),
    Subject: z.string().nullable().describe(`
        * * Field Name: Subject
        * * Display Name: Subject
        * * SQL Data Type: nvarchar(500)`),
    Kind: z.union([z.literal('Assistant'), z.literal('Direct'), z.literal('General'), z.literal('Private'), z.literal('Topic')]).describe(`
        * * Field Name: Kind
        * * Display Name: Kind
        * * SQL Data Type: nvarchar(50)
        * * Default Value: General
    * * Value List Type: List
    * * Possible Values 
    *   * Assistant
    *   * Direct
    *   * General
    *   * Private
    *   * Topic`),
    Status: z.union([z.literal('Active'), z.literal('Archived')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(50)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Archived`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    ArchivedOnSpaceClose: z.boolean().describe(`
        * * Field Name: ArchivedOnSpaceClose
        * * Display Name: Archived On Space Close
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Indicates whether this space chat conversation was archived when its space was closed so it can be restored on reopen.`),
    OwnerUserID: z.string().nullable().describe(`
        * * Field Name: OwnerUserID
        * * Display Name: Owner User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: For an Assistant space chat (1-to-1 with an agent) or Direct space chat (1-to-1 direct message): the initiating user who owns the conversation. Null on General, Private, and Topic chats.`),
    ParticipantUserID: z.string().nullable().describe(`
        * * Field Name: ParticipantUserID
        * * Display Name: Participant User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: For a Direct space chat (1-to-1 direct message): the second user participating in the direct message alongside OwnerUserID. Null on General, Private, Topic, and Assistant chats.`),
    DirectPairUserLowID: z.string().nullable().describe(`
        * * Field Name: DirectPairUserLowID
        * * Display Name: Direct Pair User Low ID
        * * SQL Data Type: uniqueidentifier
        * * Description: Deterministic persisted lower user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.`),
    DirectPairUserHighID: z.string().nullable().describe(`
        * * Field Name: DirectPairUserHighID
        * * Display Name: Direct Pair User High ID
        * * SQL Data Type: uniqueidentifier
        * * Description: Deterministic persisted higher user ID of a Direct space chat pair (NULL for non-Direct chats) used to enforce symmetric active pair uniqueness.`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    Conversation: z.string().nullable().describe(`
        * * Field Name: Conversation
        * * Display Name: Conversation
        * * SQL Data Type: nvarchar(255)`),
    OwnerUser: z.string().nullable().describe(`
        * * Field Name: OwnerUser
        * * Display Name: Owner User
        * * SQL Data Type: nvarchar(100)`),
    ParticipantUser: z.string().nullable().describe(`
        * * Field Name: ParticipantUser
        * * Display Name: Participant User
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsCollaborationSpaceChatEntityType = z.infer<typeof mjBizAppsCollaborationSpaceChatSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Digest Checkpoints
 */
export const mjBizAppsCollaborationSpaceDigestCheckpointSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    UserID: z.string().describe(`
        * * Field Name: UserID
        * * Display Name: User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: The digest recipient user.`),
    SpaceID: z.string().nullable().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: Optional specific space scope for the digest checkpoint, or NULL for a cross-space digest.`),
    Cadence: z.union([z.literal('Custom'), z.literal('Daily'), z.literal('Immediate'), z.literal('Weekly')]).describe(`
        * * Field Name: Cadence
        * * Display Name: Cadence
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Daily
    * * Value List Type: List
    * * Possible Values 
    *   * Custom
    *   * Daily
    *   * Immediate
    *   * Weekly
        * * Description: Digest cadence: Daily, Weekly, Immediate, or Custom.`),
    LastDeliveredTimestamp: z.date().describe(`
        * * Field Name: LastDeliveredTimestamp
        * * Display Name: Last Delivered Timestamp
        * * SQL Data Type: datetimeoffset
        * * Description: Timestamp component of the last delivered digest composite keyset cursor.`),
    LastDeliveredRecordID: z.string().nullable().describe(`
        * * Field Name: LastDeliveredRecordID
        * * Display Name: Last Delivered Record ID
        * * SQL Data Type: uniqueidentifier
        * * Description: Tie-breaker record ID component of the last delivered digest composite keyset cursor.`),
    LastDeliveredAt: z.date().describe(`
        * * Field Name: LastDeliveredAt
        * * Display Name: Last Delivered At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()
        * * Description: UTC timestamp when the last digest delivery completed.`),
    ItemsIncludedCount: z.number().describe(`
        * * Field Name: ItemsIncludedCount
        * * Display Name: Items Included Count
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Number of reach-verified items included in the last delivered digest.`),
    Status: z.union([z.literal('Active'), z.literal('Paused')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Paused
        * * Description: Checkpoint status: Active or Paused.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    User: z.string().nullable().describe(`
        * * Field Name: User
        * * Display Name: User
        * * SQL Data Type: nvarchar(100)`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
});

export type mjBizAppsCollaborationSpaceDigestCheckpointEntityType = z.infer<typeof mjBizAppsCollaborationSpaceDigestCheckpointSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Grants
 */
export const mjBizAppsCollaborationSpaceGrantSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceTypeID: z.string().nullable().describe(`
        * * Field Name: SpaceTypeID
        * * Display Name: Space Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
        * * Description: The type the grant belongs to; null with SpaceID null is the app's own row.`),
    SpaceID: z.string().nullable().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space the grant belongs to; never set together with SpaceTypeID.`),
    Kind: z.union([z.literal('Action'), z.literal('Agent'), z.literal('Component'), z.literal('Dashboard'), z.literal('KnowledgeSource'), z.literal('Query'), z.literal('View')]).describe(`
        * * Field Name: Kind
        * * Display Name: Kind
        * * SQL Data Type: nvarchar(30)
    * * Value List Type: List
    * * Possible Values 
    *   * Action
    *   * Agent
    *   * Component
    *   * Dashboard
    *   * KnowledgeSource
    *   * Query
    *   * View
        * * Description: Agent, Action, Query, View, Dashboard, Component or KnowledgeSource. TargetEntityID must be the kind's entity.`),
    TargetEntityID: z.string().describe(`
        * * Field Name: TargetEntityID
        * * Display Name: Target Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: The target's entity: MJ: AI Agents, MJ: Actions, MJ: Queries, MJ: User Views, MJ: Dashboards, MJ: Components or MJ: Content Sources, by Kind.`),
    TargetRecordID: z.string().describe(`
        * * Field Name: TargetRecordID
        * * Display Name: Target Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: The target record's key.`),
    Label: z.string().nullable().describe(`
        * * Field Name: Label
        * * Display Name: Label
        * * SQL Data Type: nvarchar(200)
        * * Description: What the space calls the target; null uses the target's own name.`),
    Band: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: Band
        * * Display Name: Band
        * * SQL Data Type: nvarchar(10)
        * * Default Value: Shared
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: The band that may use the grant (D31). A Team grant is not offered in a chat where anyone cannot see Team.`),
    IsDefault: z.boolean().describe(`
        * * Field Name: IsDefault
        * * Display Name: Is Default
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: For an Agent grant: the agent a chat at this level starts with. One per level.`),
    Bindings: z.any().nullable().describe(`
        * * Field Name: Bindings
        * * Display Name: Bindings
        * * SQL Data Type: nvarchar(MAX)
        * * JSON Type: mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings
        * * Description: JSON (SpaceGrantBindings): the target's parameter or property names mapped to where each value comes from: an anchor by role, a column of the space, a configuration key, the user, or a literal (D27).`),
    Settings: z.any().nullable().describe(`
        * * Field Name: Settings
        * * Display Name: Settings
        * * SQL Data Type: nvarchar(MAX)
        * * JSON Type: mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings
        * * Description: JSON (AgentGrantSettings) for an Agent grant: skills, plan mode, effort, memory writes and per-run limits, each only narrowing the agent's own definition (D31). Null for the other kinds.`),
    Mode: z.union([z.literal('Extend'), z.literal('Remove')]).describe(`
        * * Field Name: Mode
        * * Display Name: Mode
        * * SQL Data Type: nvarchar(10)
        * * Default Value: Extend
    * * Value List Type: List
    * * Possible Values 
    *   * Extend
    *   * Remove
        * * Description: Extend adds the target at this level; Remove takes a target granted above out of this level's list (D30).`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: Display order within the level.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    SpaceType: z.string().nullable().describe(`
        * * Field Name: SpaceType
        * * Display Name: Space Type
        * * SQL Data Type: nvarchar(200)`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    TargetEntity: z.string().nullable().describe(`
        * * Field Name: TargetEntity
        * * Display Name: Target Entity
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsCollaborationSpaceGrantEntityType = z.infer<typeof mjBizAppsCollaborationSpaceGrantSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Items
 */
export const mjBizAppsCollaborationSpaceItemSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)`),
    EntityID: z.string().describe(`
        * * Field Name: EntityID
        * * Display Name: Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: The entity the item points at. Same polymorphic pair TaskLink uses.`),
    RecordID: z.string().describe(`
        * * Field Name: RecordID
        * * Display Name: Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: Primary key of the pointed-at record, as text, matching TaskLink.RecordID.`),
    Band: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: Band
        * * Display Name: Band
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: Team (working material, not in the client-facing agent scope) or Shared (promoted, with an actor and a timestamp).`),
    PromotedAt: z.date().nullable().describe(`
        * * Field Name: PromotedAt
        * * Display Name: Promoted At
        * * SQL Data Type: datetimeoffset
        * * Description: When a Shared item was promoted. Null on Team items.`),
    PromotedByUserID: z.string().nullable().describe(`
        * * Field Name: PromotedByUserID
        * * Display Name: Promoted By User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: MJ user who promoted a Shared item. Required together with PromotedAt. Null on Team items.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Folder: z.string().nullable().describe(`
        * * Field Name: Folder
        * * Display Name: Folder
        * * SQL Data Type: nvarchar(200)
        * * Description: Folder label inside the space. Null means Unfiled. Collections cannot say everyone in the space, so the folder lives on the item.`),
    ArtifactVersionID: z.string().nullable().describe(`
        * * Field Name: ArtifactVersionID
        * * Display Name: Artifact Version ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Artifact Versions (vwArtifactVersions.ID)
        * * Description: For a document in the Library: the MJ Artifact Version (ContentMode File) wrapping the MJ: Files row the item points at, so the document has a type, a viewer and versions. NULL for items that are not files. Artifact Permissions are not used by the Library; the roster is the one sharing model.`),
    RecordUUID: z.string().nullable().describe(`
        * * Field Name: RecordUUID
        * * Display Name: Record UUID
        * * SQL Data Type: uniqueidentifier
        * * Description: Persisted computed UUID extracted deterministically from RecordID (raw UUID or 'ID|<uuid>' CompositeKey format) for indexed RecordAccessGrant projections and lookups.`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    Entity: z.string().nullable().describe(`
        * * Field Name: Entity
        * * Display Name: Entity
        * * SQL Data Type: nvarchar(255)`),
    PromotedByUser: z.string().nullable().describe(`
        * * Field Name: PromotedByUser
        * * Display Name: Promoted By User
        * * SQL Data Type: nvarchar(100)`),
    ArtifactVersion: z.string().nullable().describe(`
        * * Field Name: ArtifactVersion
        * * Display Name: Artifact Version
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsCollaborationSpaceItemEntityType = z.infer<typeof mjBizAppsCollaborationSpaceItemSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Member Pins
 */
export const mjBizAppsCollaborationSpaceMemberPinSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space the pin is in.`),
    UserID: z.string().describe(`
        * * Field Name: UserID
        * * Display Name: User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: Whose pin it is: the caller.`),
    Kind: z.union([z.literal('Grant'), z.literal('Record')]).describe(`
        * * Field Name: Kind
        * * Display Name: Kind
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Grant
    *   * Record
        * * Description: Record: a record of the space by entity and key. Grant: one of the space's grants.`),
    TargetEntityID: z.string().nullable().describe(`
        * * Field Name: TargetEntityID
        * * Display Name: Target Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: For a Record pin: the record's entity.`),
    TargetRecordID: z.string().nullable().describe(`
        * * Field Name: TargetRecordID
        * * Display Name: Target Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: For a Record pin: the record's key.`),
    GrantID: z.string().nullable().describe(`
        * * Field Name: GrantID
        * * Display Name: Grant ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Grants (vwSpaceGrants.ID)
        * * Description: For a Grant pin: the grant in force for the member's space and band.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 0
        * * Description: The member's order of pins.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    User: z.string().nullable().describe(`
        * * Field Name: User
        * * Display Name: User
        * * SQL Data Type: nvarchar(100)`),
    TargetEntity: z.string().nullable().describe(`
        * * Field Name: TargetEntity
        * * Display Name: Target Entity
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsCollaborationSpaceMemberPinEntityType = z.infer<typeof mjBizAppsCollaborationSpaceMemberPinSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Members
 */
export const mjBizAppsCollaborationSpaceMemberSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)`),
    UserID: z.string().describe(`
        * * Field Name: UserID
        * * Display Name: User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)`),
    SpaceRoleTypeID: z.string().describe(`
        * * Field Name: SpaceRoleTypeID
        * * Display Name: Space Role Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Role Types (vwSpaceRoleTypes.ID)`),
    Band: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: Band
        * * Display Name: Band
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: Team or Shared. Set by the server from the role: CanSeeTeamBand seats the person on Team, otherwise Shared. The filter reads the role, not this column.`),
    Status: z.union([z.literal('Active'), z.literal('Invited'), z.literal('Removed')]).describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Invited
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Invited
    *   * Removed
        * * Description: Invited, Active, or Removed. New rows start Invited unless the type auto-approves.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    SyncSource: z.string().nullable().describe(`
        * * Field Name: SyncSource
        * * Display Name: Sync Source
        * * SQL Data Type: nvarchar(100)`),
    PersonID: z.string().nullable().describe(`
        * * Field Name: PersonID
        * * Display Name: Person ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)`),
    ContactPrivacyMode: z.union([z.literal('Inherit'), z.literal('Private'), z.literal('Team Only')]).describe(`
        * * Field Name: ContactPrivacyMode
        * * Display Name: Contact Privacy Mode
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Inherit
    * * Value List Type: List
    * * Possible Values 
    *   * Inherit
    *   * Private
    *   * Team Only
        * * Description: Member-level contact privacy override within the space (Inherit, Team Only, or Private).`),
    HideContactEmailFromParticipants: z.boolean().describe(`
        * * Field Name: HideContactEmailFromParticipants
        * * Display Name: Hide Contact Email From Participants
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: When 1, suppresses this member's email and direct contact metadata from Shared-band Space Participants.`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    User: z.string().nullable().describe(`
        * * Field Name: User
        * * Display Name: User
        * * SQL Data Type: nvarchar(100)`),
    SpaceRoleType: z.string().nullable().describe(`
        * * Field Name: SpaceRoleType
        * * Display Name: Space Role Type
        * * SQL Data Type: nvarchar(200)`),
    Person: z.string().nullable().describe(`
        * * Field Name: Person
        * * Display Name: Person
        * * SQL Data Type: nvarchar(250)`),
});

export type mjBizAppsCollaborationSpaceMemberEntityType = z.infer<typeof mjBizAppsCollaborationSpaceMemberSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Notes
 */
export const mjBizAppsCollaborationSpaceNoteSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space the note belongs to.`),
    Title: z.string().describe(`
        * * Field Name: Title
        * * Display Name: Title
        * * SQL Data Type: nvarchar(200)
        * * Description: The note's title.`),
    Body: z.string().nullable().describe(`
        * * Field Name: Body
        * * Display Name: Body
        * * SQL Data Type: nvarchar(MAX)
        * * Description: The note's body, Markdown.`),
    Band: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: Band
        * * Display Name: Band
        * * SQL Data Type: nvarchar(10)
        * * Default Value: Team
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: Team or Shared: who in the space may read it. A Team note moves to Shared only when the plan's call 15 allows it.`),
    Visibility: z.union([z.literal('Private'), z.literal('Space')]).describe(`
        * * Field Name: Visibility
        * * Display Name: Visibility
        * * SQL Data Type: nvarchar(10)
        * * Default Value: Space
    * * Value List Type: List
    * * Possible Values 
    *   * Private
    *   * Space
        * * Description: Space: the band reads it. Private: the author alone, and then the band is Team.`),
    AuthorUserID: z.string().describe(`
        * * Field Name: AuthorUserID
        * * Display Name: Author User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: Who wrote the note: the caller on create, and the only one who edits or deletes it.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    AuthorUser: z.string().nullable().describe(`
        * * Field Name: AuthorUser
        * * Display Name: Author User
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsCollaborationSpaceNoteEntityType = z.infer<typeof mjBizAppsCollaborationSpaceNoteSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Notice Events
 */
export const mjBizAppsCollaborationSpaceNoticeEventSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space in which the notice event occurred.`),
    ActorUserID: z.string().nullable().describe(`
        * * Field Name: ActorUserID
        * * Display Name: Actor User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: The acting user who triggered the event, or NULL for system-generated events.`),
    EventKind: z.union([z.literal('Announcement'), z.literal('Approval'), z.literal('Mention'), z.literal('Reply'), z.literal('Share'), z.literal('StatusChanged'), z.literal('System'), z.literal('Task')]).describe(`
        * * Field Name: EventKind
        * * Display Name: Event Kind
        * * SQL Data Type: nvarchar(50)
    * * Value List Type: List
    * * Possible Values 
    *   * Announcement
    *   * Approval
    *   * Mention
    *   * Reply
    *   * Share
    *   * StatusChanged
    *   * System
    *   * Task
        * * Description: Event category: Share, StatusChanged, Mention, Reply, Task, Approval, Announcement, or System.`),
    Band: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: Band
        * * Display Name: Band
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Shared
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: Visibility band (Shared or Team) governing which space members may read this notice event.`),
    Title: z.string().describe(`
        * * Field Name: Title
        * * Display Name: Title
        * * SQL Data Type: nvarchar(500)
        * * Description: Short domain-neutral notice headline.`),
    Body: z.string().nullable().describe(`
        * * Field Name: Body
        * * Display Name: Body
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Optional detailed notice summary text.`),
    TargetEntityID: z.string().nullable().describe(`
        * * Field Name: TargetEntityID
        * * Display Name: Target Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: Optional target MJ Entity ID for deep-linking to the underlying record (polymorphic pair with TargetRecordID).`),
    TargetRecordID: z.string().nullable().describe(`
        * * Field Name: TargetRecordID
        * * Display Name: Target Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: Optional canonical target record key (e.g. ID|<uuid>) paired with TargetEntityID.`),
    MetadataJSON: z.string().nullable().describe(`
        * * Field Name: MetadataJSON
        * * Display Name: Metadata JSON
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Optional structured JSON payload carrying additional event context.`),
    EventTimestamp: z.date().describe(`
        * * Field Name: EventTimestamp
        * * Display Name: Event Timestamp
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()
        * * Description: UTC timestamp at which the notice event occurred, used with ID as the deterministic composite keyset cursor.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    ActorUser: z.string().nullable().describe(`
        * * Field Name: ActorUser
        * * Display Name: Actor User
        * * SQL Data Type: nvarchar(100)`),
    TargetEntity: z.string().nullable().describe(`
        * * Field Name: TargetEntity
        * * Display Name: Target Entity
        * * SQL Data Type: nvarchar(255)`),
});

export type mjBizAppsCollaborationSpaceNoticeEventEntityType = z.infer<typeof mjBizAppsCollaborationSpaceNoticeEventSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Notice Watermarks
 */
export const mjBizAppsCollaborationSpaceNoticeWatermarkSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceID: z.string().describe(`
        * * Field Name: SpaceID
        * * Display Name: Space ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: The space this read watermark applies to.`),
    UserID: z.string().describe(`
        * * Field Name: UserID
        * * Display Name: User ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: The member whose read watermark is tracked.`),
    LastReadEventTimestamp: z.date().describe(`
        * * Field Name: LastReadEventTimestamp
        * * Display Name: Last Read Event Timestamp
        * * SQL Data Type: datetimeoffset
        * * Description: Timestamp component of the member's monotonic composite read watermark (LastReadEventTimestamp, LastReadEventID).`),
    LastReadEventID: z.string().nullable().describe(`
        * * Field Name: LastReadEventID
        * * Display Name: Last Read Event ID
        * * SQL Data Type: uniqueidentifier
        * * Description: Tie-breaker SpaceNoticeEvent ID component of the member's monotonic composite read watermark.`),
    LastReadAt: z.date().describe(`
        * * Field Name: LastReadAt
        * * Display Name: Last Read At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()
        * * Description: UTC timestamp when the member last advanced this watermark.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Space: z.string().nullable().describe(`
        * * Field Name: Space
        * * Display Name: Space
        * * SQL Data Type: nvarchar(200)`),
    User: z.string().nullable().describe(`
        * * Field Name: User
        * * Display Name: User
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsCollaborationSpaceNoticeWatermarkEntityType = z.infer<typeof mjBizAppsCollaborationSpaceNoticeWatermarkSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Role Types
 */
export const mjBizAppsCollaborationSpaceRoleTypeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(40)`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(200)`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)`),
    Level: z.number().describe(`
        * * Field Name: Level
        * * Display Name: Level
        * * SQL Data Type: int
        * * Description: This role's own authority. A grant must be of a role whose Level is <= the grantor's MaxGrantableLevel.`),
    MaxGrantableLevel: z.number().describe(`
        * * Field Name: MaxGrantableLevel
        * * Display Name: Max Grantable Level
        * * SQL Data Type: int
        * * Description: Highest Level this role may grant. Always <= Level.`),
    CanInvite: z.boolean().describe(`
        * * Field Name: CanInvite
        * * Display Name: Can Invite
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Holder may invite members into a space they belong to, inside their own subtree, at or below MaxGrantableLevel.`),
    CanPromoteBand: z.boolean().describe(`
        * * Field Name: CanPromoteBand
        * * Display Name: Can Promote Band
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Holder may move an item from Team to Shared.`),
    CanSeeTeamBand: z.boolean().describe(`
        * * Field Name: CanSeeTeamBand
        * * Display Name: Can See Team Band
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Holder may read Team-band items. Shared-band items do not need this flag.`),
    IsOwnerRole: z.boolean().describe(`
        * * Field Name: IsOwnerRole
        * * Display Name: Is Owner Role
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: The role that defines ownership of a space. The engine reads the flag, not the name.`),
    DisplayRank: z.number().describe(`
        * * Field Name: DisplayRank
        * * Display Name: Display Rank
        * * SQL Data Type: int
        * * Default Value: 0`),
    IsActive: z.boolean().describe(`
        * * Field Name: IsActive
        * * Display Name: Is Active
        * * SQL Data Type: bit
        * * Default Value: 1`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    CanContribute: z.boolean().describe(`
        * * Field Name: CanContribute
        * * Display Name: Can Contribute
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: 1 if the role may contribute content (create, update, or post items, tasks, and messages); 0 for read-only roles.`),
});

export type mjBizAppsCollaborationSpaceRoleTypeEntityType = z.infer<typeof mjBizAppsCollaborationSpaceRoleTypeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Type Status
 */
export const mjBizAppsCollaborationSpaceTypeStatusSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceTypeID: z.string().describe(`
        * * Field Name: SpaceTypeID
        * * Display Name: Space Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
        * * Description: The type this status belongs to.`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(40)
        * * Description: The status's key within its type: active, paused, closed, archived, or a type's own.`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: What the status is called on screen.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Description: The definitive order of the type's statuses, for display and for the rule that a terminal status may only move forward.`),
    IsDefault: z.boolean().describe(`
        * * Field Name: IsDefault
        * * Display Name: Is Default
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: The status a new space of the type starts in; one per type.`),
    ReadOnly: z.boolean().describe(`
        * * Field Name: ReadOnly
        * * Display Name: Read Only
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Members may read but not post, upload, assign or edit while the space is in this status.`),
    Visible: z.boolean().describe(`
        * * Field Name: Visible
        * * Display Name: Visible
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: The space is listed and reachable by its members; off hides it from everyone but its owner and staff.`),
    AgentRetrieval: z.boolean().describe(`
        * * Field Name: AgentRetrieval
        * * Display Name: Agent Retrieval
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: An agent may quote the space's material while it is in this status.`),
    CanChangeAfter: z.boolean().describe(`
        * * Field Name: CanChangeAfter
        * * Display Name: Can Change After
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: Once a space reaches this status it may still move to another; off freezes it there. A frozen status must be terminal.`),
    NotifyMembersOnEnter: z.boolean().describe(`
        * * Field Name: NotifyMembersOnEnter
        * * Display Name: Notify Members On Enter
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Entering this status sends the space's "status changed" notice, one per member, through MJ's notification chain.`),
    IsTerminal: z.boolean().describe(`
        * * Field Name: IsTerminal
        * * Display Name: Is Terminal
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Entering this status stamps Space.ClosedAt; retention and the closed views count from it. From a terminal status a space may move only to a higher Sequence, never back to an open one.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    SpaceType: z.string().nullable().describe(`
        * * Field Name: SpaceType
        * * Display Name: Space Type
        * * SQL Data Type: nvarchar(200)`),
});

export type mjBizAppsCollaborationSpaceTypeStatusEntityType = z.infer<typeof mjBizAppsCollaborationSpaceTypeStatusSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Space Types
 */
export const mjBizAppsCollaborationSpaceTypeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    Code: z.string().describe(`
        * * Field Name: Code
        * * Display Name: Code
        * * SQL Data Type: nvarchar(40)
        * * Description: Stable metadata key. The engine does not branch on it.`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(200)
        * * Description: Display name of the type.`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)`),
    Vocabulary: z.string().describe(`
        * * Field Name: Vocabulary
        * * Display Name: Vocabulary
        * * SQL Data Type: nvarchar(50)
        * * Description: Human noun for spaces of this type (workspace, committee, cohort, community). Open set.`),
    Discoverability: z.union([z.literal('Hidden'), z.literal('Listed'), z.literal('Open')]).describe(`
        * * Field Name: Discoverability
        * * Display Name: Discoverability
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Hidden
    * * Value List Type: List
    * * Possible Values 
    *   * Hidden
    *   * Listed
    *   * Open
        * * Description: Hidden, Listed, or Open. Modelled now; the community surface that uses Listed and Open is a later release.`),
    JoinMode: z.union([z.literal('InviteOnly'), z.literal('RequestToJoin'), z.literal('SelfServe')]).describe(`
        * * Field Name: JoinMode
        * * Display Name: Join Mode
        * * SQL Data Type: nvarchar(20)
        * * Default Value: InviteOnly
    * * Value List Type: List
    * * Possible Values 
    *   * InviteOnly
    *   * RequestToJoin
    *   * SelfServe
        * * Description: InviteOnly, RequestToJoin, or SelfServe.`),
    MessagingPanel: z.boolean().describe(`
        * * Field Name: MessagingPanel
        * * Display Name: Messaging Panel
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: Conversation panel is on for spaces of this type.`),
    LibraryPanel: z.boolean().describe(`
        * * Field Name: LibraryPanel
        * * Display Name: Library Panel
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: File library panel is on.`),
    WorkPanel: z.boolean().describe(`
        * * Field Name: WorkPanel
        * * Display Name: Work Panel
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Task / work panel is on.`),
    DefaultAgentRetrieval: z.union([z.literal('ExcludedEntirely'), z.literal('ExcludedFromParentScope'), z.literal('Included')]).describe(`
        * * Field Name: DefaultAgentRetrieval
        * * Display Name: Default Agent Retrieval
        * * SQL Data Type: nvarchar(30)
        * * Default Value: Included
    * * Value List Type: List
    * * Possible Values 
    *   * ExcludedEntirely
    *   * ExcludedFromParentScope
    *   * Included
        * * Description: Default AgentRetrieval for a new space of this type.`),
    DefaultBand: z.union([z.literal('Shared'), z.literal('Team')]).describe(`
        * * Field Name: DefaultBand
        * * Display Name: Default Band
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Team
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
        * * Description: Default Team or Shared band for a new item in a space of this type.`),
    InviteApproval: z.union([z.literal('Approve'), z.literal('AutoApprove')]).describe(`
        * * Field Name: InviteApproval
        * * Display Name: Invite Approval
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Approve
    * * Value List Type: List
    * * Possible Values 
    *   * Approve
    *   * AutoApprove
        * * Description: Approve: a new member stays Invited until an owner of the space sets them Active. AutoApprove: the server creates the member Active. The invited person does not activate themselves.`),
    MemberCap: z.number().nullable().describe(`
        * * Field Name: MemberCap
        * * Display Name: Member Cap
        * * SQL Data Type: int
        * * Description: Maximum members in one space of this type. Null means no cap.`),
    DisplayRank: z.number().describe(`
        * * Field Name: DisplayRank
        * * Display Name: Display Rank
        * * SQL Data Type: int
        * * Default Value: 0`),
    IsActive: z.boolean().describe(`
        * * Field Name: IsActive
        * * Display Name: Is Active
        * * SQL Data Type: bit
        * * Default Value: 1`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    DefaultAllowParentAssignees: z.boolean().describe(`
        * * Field Name: DefaultAllowParentAssignees
        * * Display Name: Default Allow Parent Assignees
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: Default AllowParentAssignees setting for new spaces of this type.`),
    IconClass: z.string().nullable().describe(`
        * * Field Name: IconClass
        * * Display Name: Icon Class
        * * SQL Data Type: nvarchar(100)
        * * Description: Font Awesome icon class representing the space type (e.g., fa-solid fa-compass).`),
    Color: z.string().nullable().describe(`
        * * Field Name: Color
        * * Display Name: Color
        * * SQL Data Type: nvarchar(50)
        * * Description: Hex color code representing the space type (e.g., #0076b6).`),
    ServerDriverClass: z.string().nullable().describe(`
        * * Field Name: ServerDriverClass
        * * Display Name: Server Driver Class
        * * SQL Data Type: nvarchar(255)`),
    UIDriverClass: z.string().nullable().describe(`
        * * Field Name: UIDriverClass
        * * Display Name: UI Driver Class
        * * SQL Data Type: nvarchar(255)`),
    SpaceExtensionEntity: z.string().nullable().describe(`
        * * Field Name: SpaceExtensionEntity
        * * Display Name: Space Extension Entity
        * * SQL Data Type: nvarchar(255)`),
    Configuration: z.any().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * JSON Type: mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings`),
    TargetApplicationID: z.string().nullable().describe(`
        * * Field Name: TargetApplicationID
        * * Display Name: Target Application ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Applications (vwApplications.ID)
        * * Description: Optional target MJ Application ID that invited users land in for spaces of this type. NULL defaults to the Collaboration application.`),
    DefaultAssistantIndexingPolicy: z.union([z.literal('Excluded'), z.literal('Included'), z.literal('Self Only')]).describe(`
        * * Field Name: DefaultAssistantIndexingPolicy
        * * Display Name: Default Assistant Indexing Policy
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Included
    * * Value List Type: List
    * * Possible Values 
    *   * Excluded
    *   * Included
    *   * Self Only
        * * Description: Default AssistantIndexingPolicy applied when creating new spaces of this type (Included, Self Only, or Excluded).`),
    DefaultContactPrivacyLevel: z.union([z.literal('Private'), z.literal('Standard'), z.literal('Team Only')]).describe(`
        * * Field Name: DefaultContactPrivacyLevel
        * * Display Name: Default Contact Privacy Level
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Standard
    * * Value List Type: List
    * * Possible Values 
    *   * Private
    *   * Standard
    *   * Team Only
        * * Description: Default ContactPrivacyLevel applied when creating new spaces of this type (Standard, Team Only, or Private).`),
    TargetApplication: z.string().nullable().describe(`
        * * Field Name: TargetApplication
        * * Display Name: Target Application
        * * SQL Data Type: nvarchar(100)`),
});

export type mjBizAppsCollaborationSpaceTypeEntityType = z.infer<typeof mjBizAppsCollaborationSpaceTypeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Collaboration: Spaces
 */
export const mjBizAppsCollaborationSpaceSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()`),
    SpaceTypeID: z.string().describe(`
        * * Field Name: SpaceTypeID
        * * Display Name: Space Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)`),
    ParentID: z.string().nullable().describe(`
        * * Field Name: ParentID
        * * Display Name: Parent ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
        * * Description: Parent space. Null on a root. It does not carry the IsHierarchy flag, so CodeGen emits no path columns.`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(200)
        * * Description: Designated name of the space.`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)`),
    OwnerID: z.string().describe(`
        * * Field Name: OwnerID
        * * Display Name: Owner ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
        * * Description: MJ user who owns the space.`),
    InheritsMembership: z.boolean().describe(`
        * * Field Name: InheritsMembership
        * * Display Name: Inherits Membership
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: 1: members of this space are members of its descendants. 0: this sub-space keeps its own roster.`),
    AgentRetrieval: z.union([z.literal('ExcludedEntirely'), z.literal('ExcludedFromParentScope'), z.literal('Included')]).describe(`
        * * Field Name: AgentRetrieval
        * * Display Name: Agent Retrieval
        * * SQL Data Type: nvarchar(30)
        * * Default Value: Included
    * * Value List Type: List
    * * Possible Values 
    *   * ExcludedEntirely
    *   * ExcludedFromParentScope
    *   * Included
        * * Description: Included, ExcludedFromParentScope, or ExcludedEntirely. A human may read a space that no agent may quote.`),
    StartedAt: z.date().nullable().describe(`
        * * Field Name: StartedAt
        * * Display Name: Started At
        * * SQL Data Type: datetimeoffset
        * * Description: When this space (usually a sub-space) started. The root outlives its children.`),
    ClosedAt: z.date().nullable().describe(`
        * * Field Name: ClosedAt
        * * Display Name: Closed At
        * * SQL Data Type: datetimeoffset
        * * Description: When this space closed. Closure is a timestamp on the sub-space, not a delete of the root.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    AllowParentAssignees: z.boolean().describe(`
        * * Field Name: AllowParentAssignees
        * * Display Name: Allow Parent Assignees
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: 1 if participants in this space may assign people seated on ancestor spaces whose membership reaches this space; 0 to restrict assignment to seats in this space or below. Only staff may change this switch.`),
    PlannedCloseAt: z.date().nullable().describe(`
        * * Field Name: PlannedCloseAt
        * * Display Name: Planned Close At
        * * SQL Data Type: datetimeoffset
        * * Description: Target or planned close date/time for the space. Actual closure is recorded in ClosedAt.`),
    IconClass: z.string().nullable().describe(`
        * * Field Name: IconClass
        * * Display Name: Icon Class
        * * SQL Data Type: nvarchar(100)
        * * Description: Font Awesome icon class representing the space (e.g., fa-solid fa-folder-tree, fa-solid fa-briefcase). Overrides SpaceType.IconClass if set.`),
    Color: z.string().nullable().describe(`
        * * Field Name: Color
        * * Display Name: Color
        * * SQL Data Type: nvarchar(50)
        * * Description: Hex color code representing the space (e.g., #0076b6, #10b981). Overrides SpaceType.Color if set.`),
    BackgroundImageURL: z.string().nullable().describe(`
        * * Field Name: BackgroundImageURL
        * * Display Name: Background Image URL
        * * SQL Data Type: nvarchar(1000)
        * * Description: URL of an optional hero banner or background image displayed in the space header and overview.`),
    Configuration: z.any().nullable().describe(`
        * * Field Name: Configuration
        * * Display Name: Configuration
        * * SQL Data Type: nvarchar(MAX)
        * * JSON Type: mjBizAppsCollaborationSpaceEntity_CollaborationSettings`),
    StatusID: z.string().nullable().describe(`
        * * Field Name: StatusID
        * * Display Name: Status ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Type Status (vwSpaceTypeStatus.ID)
        * * Description: The status the space is in, one of its type's (SpaceTypeStatus). NULL until the server stamps it: then the type's default while ClosedAt is null, and the type's first terminal status once ClosedAt is set, as fnCollaborationSpaceStatuses derives it.`),
    ImageURL: z.string().nullable().describe(`
        * * Field Name: ImageURL
        * * Display Name: Image URL
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Optional square avatar/logo URL or 128x128 WebP data URI for the Space.`),
    PriorityLevel: z.union([z.literal('Critical'), z.literal('High'), z.literal('Low'), z.literal('Normal')]).describe(`
        * * Field Name: PriorityLevel
        * * Display Name: Priority Level
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Normal
    * * Value List Type: List
    * * Possible Values 
    *   * Critical
    *   * High
    *   * Low
    *   * Normal
        * * Description: Execution priority tier for the space (Low, Normal, High, or Critical).`),
    ObjectiveSummary: z.string().nullable().describe(`
        * * Field Name: ObjectiveSummary
        * * Display Name: Objective Summary
        * * SQL Data Type: nvarchar(500)
        * * Description: Summary of top-level objectives and OKRs / Key Results anchored to this space.`),
    KpiTargetSummary: z.string().nullable().describe(`
        * * Field Name: KpiTargetSummary
        * * Display Name: Kpi Target Summary
        * * SQL Data Type: nvarchar(500)
        * * Description: Summary of KPI targets and measurable outcomes tracked for this space.`),
    CalendarSyncProvider: z.union([z.literal('Google'), z.literal('None'), z.literal('Outlook'), z.literal('Teams')]).describe(`
        * * Field Name: CalendarSyncProvider
        * * Display Name: Calendar Sync Provider
        * * SQL Data Type: nvarchar(20)
        * * Default Value: None
    * * Value List Type: List
    * * Possible Values 
    *   * Google
    *   * None
    *   * Outlook
    *   * Teams
        * * Description: External calendar sync provider binding for space meetings (None, Outlook, Teams, or Google).`),
    CalendarSyncBindingID: z.string().nullable().describe(`
        * * Field Name: CalendarSyncBindingID
        * * Display Name: Calendar Sync Binding ID
        * * SQL Data Type: nvarchar(450)
        * * Description: External calendar or Teams channel/calendar identifier bound to this space when CalendarSyncProvider is enabled.`),
    AssistantIndexingPolicy: z.union([z.literal('Excluded'), z.literal('Included'), z.literal('Self Only')]).describe(`
        * * Field Name: AssistantIndexingPolicy
        * * Display Name: Assistant Indexing Policy
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Included
    * * Value List Type: List
    * * Possible Values 
    *   * Excluded
    *   * Included
    *   * Self Only
        * * Description: Assistant indexing policy governing vector/search scope: Included (included across ancestor/peer retrieval), Self Only (indexed only when querying this space directly), or Excluded (excluded from assistant indexing).`),
    ContactPrivacyLevel: z.union([z.literal('Private'), z.literal('Standard'), z.literal('Team Only')]).describe(`
        * * Field Name: ContactPrivacyLevel
        * * Display Name: Contact Privacy Level
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Standard
    * * Value List Type: List
    * * Possible Values 
    *   * Private
    *   * Standard
    *   * Team Only
        * * Description: Contact privacy visibility policy for members in this space (Standard, Team Only, or Private).`),
    OrganizationID: z.string().nullable().describe(`
        * * Field Name: OrganizationID
        * * Display Name: Organization ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: Organizations (vwOrganizations.ID)
        * * Description: The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space's tree is one organization: a sub-space carries its parent's, and the value does not change once the space is saved.`),
    SpaceType: z.string().nullable().describe(`
        * * Field Name: SpaceType
        * * Display Name: Space Type
        * * SQL Data Type: nvarchar(200)`),
    Parent: z.string().nullable().describe(`
        * * Field Name: Parent
        * * Display Name: Parent
        * * SQL Data Type: nvarchar(200)`),
    Owner: z.string().nullable().describe(`
        * * Field Name: Owner
        * * Display Name: Owner
        * * SQL Data Type: nvarchar(100)`),
    Status: z.string().nullable().describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(100)`),
    Organization: z.string().nullable().describe(`
        * * Field Name: Organization
        * * Display Name: Organization
        * * SQL Data Type: nvarchar(255)`),
    RootParentID: z.string().nullable().describe(`
        * * Field Name: RootParentID
        * * Display Name: Root Parent ID
        * * SQL Data Type: uniqueidentifier`),
    ParentIDDepth: z.number().nullable().describe(`
        * * Field Name: ParentIDDepth
        * * Display Name: Parent ID Depth
        * * SQL Data Type: int`),
    ParentIDPath: z.string().nullable().describe(`
        * * Field Name: ParentIDPath
        * * Display Name: Parent ID Path
        * * SQL Data Type: nvarchar(MAX)`),
    ParentIDIsLeaf: z.boolean().nullable().describe(`
        * * Field Name: ParentIDIsLeaf
        * * Display Name: Parent ID Is Leaf
        * * SQL Data Type: bit`),
    ParentIDChildCount: z.number().nullable().describe(`
        * * Field Name: ParentIDChildCount
        * * Display Name: Parent ID Child Count
        * * SQL Data Type: int`),
});

export type mjBizAppsCollaborationSpaceEntityType = z.infer<typeof mjBizAppsCollaborationSpaceSchema>;

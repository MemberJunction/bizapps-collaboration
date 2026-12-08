import { BaseEntity, EntitySaveOptions, EntityDeleteOptions, CompositeKey, ValidationResult, ValidationErrorInfo, ValidationErrorType, Metadata, ProviderType, DatabaseProviderBase, RunView } from "@memberjunction/core";
import { RegisterClass, UUIDsEqual } from "@memberjunction/global";
export * from '../schemas/__mj_BizAppsCollaboration.js';
import type {
  mjBizAppsCollaborationItemUseEntityType,
  mjBizAppsCollaborationShareNoticeEntityType,
  mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType,
  mjBizAppsCollaborationSpaceAnchorEntityType,
  mjBizAppsCollaborationSpaceChatEntityType,
  mjBizAppsCollaborationSpaceDigestCheckpointEntityType,
  mjBizAppsCollaborationSpaceGrantEntityType,
  mjBizAppsCollaborationSpaceItemEntityType,
  mjBizAppsCollaborationSpaceMemberPinEntityType,
  mjBizAppsCollaborationSpaceMemberEntityType,
  mjBizAppsCollaborationSpaceNoteEntityType,
  mjBizAppsCollaborationSpaceNoticeEventEntityType,
  mjBizAppsCollaborationSpaceNoticeWatermarkEntityType,
  mjBizAppsCollaborationSpaceRoleTypeEntityType,
  mjBizAppsCollaborationSpaceTypeStatusEntityType,
  mjBizAppsCollaborationSpaceTypeEntityType,
  mjBizAppsCollaborationSpaceEntityType
} from '../schemas/__mj_BizAppsCollaboration.js';

/**
 * MJ_BizApps_Collaboration: Item Uses - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: ItemUse
 * * Base View: vwItemUses
 * * @description A record that a member opened, uploaded, or promoted an item.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Item Uses')
export class mjBizAppsCollaborationItemUseEntity extends BaseEntity<mjBizAppsCollaborationItemUseEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Item Uses record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Item Uses record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationItemUseEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: ItemID
    * * Display Name: Item ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Items (vwSpaceItems.ID)
    * * Description: The space item that was used.
    */
    get ItemID(): string {
        return this.Get('ItemID');
    }
    set ItemID(value: string) {
        this.Set('ItemID', value);
    }

    /**
    * * Field Name: UserID
    * * Display Name: User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: The member who opened, uploaded, or promoted the item.
    */
    get UserID(): string {
        return this.Get('UserID');
    }
    set UserID(value: string) {
        this.Set('UserID', value);
    }

    /**
    * * Field Name: UsedAt
    * * Display Name: Used At
    * * SQL Data Type: datetimeoffset
    * * Description: When the use happened.
    */
    get UsedAt(): Date {
        return this.Get('UsedAt');
    }
    set UsedAt(value: Date) {
        this.Set('UsedAt', value);
    }

    /**
    * * Field Name: Kind
    * * Display Name: Kind
    * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * open
    *   * promote
    *   * upload
    * * Description: open, upload, or promote.
    */
    get Kind(): 'open' | 'promote' | 'upload' {
        return this.Get('Kind');
    }
    set Kind(value: 'open' | 'promote' | 'upload') {
        this.Set('Kind', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space the use happened in. Required so the read filter can keep the row inside spaces the caller reaches.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: User
    * * Display Name: User
    * * SQL Data Type: nvarchar(100)
    */
    get User(): string | null {
        return this.Get('User');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }
}


/**
 * MJ_BizApps_Collaboration: Share Notices - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: ShareNotice
 * * Base View: vwShareNotices
 * * @description A notice that an item in this space was shared with a member.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Share Notices')
export class mjBizAppsCollaborationShareNoticeEntity extends BaseEntity<mjBizAppsCollaborationShareNoticeEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Share Notices record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Share Notices record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationShareNoticeEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space the notice belongs to. The read filter keeps a caller inside spaces they reach.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: ItemID
    * * Display Name: Item ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Items (vwSpaceItems.ID)
    * * Description: The space item that was shared.
    */
    get ItemID(): string {
        return this.Get('ItemID');
    }
    set ItemID(value: string) {
        this.Set('ItemID', value);
    }

    /**
    * * Field Name: RecipientUserID
    * * Display Name: Recipient User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: The member the notice is for.
    */
    get RecipientUserID(): string {
        return this.Get('RecipientUserID');
    }
    set RecipientUserID(value: string) {
        this.Set('RecipientUserID', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: RecipientUser
    * * Display Name: Recipient User
    * * SQL Data Type: nvarchar(100)
    */
    get RecipientUser(): string | null {
        return this.Get('RecipientUser');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Agent Source Receipts - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceAgentSourceReceipt
 * * Base View: vwSpaceAgentSourceReceipts
 * * @description Relational provenance receipt on a space agent answer message, recording each in-reach space item or knowledge source supplied to the turn and whether it was cited in the answer.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Agent Source Receipts')
export class mjBizAppsCollaborationSpaceAgentSourceReceiptEntity extends BaseEntity<mjBizAppsCollaborationSpaceAgentSourceReceiptEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Agent Source Receipts record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Agent Source Receipts record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceAgentSourceReceiptEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Agent Source Receipts entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * EstimatedTokens: Estimated tokens must be 0 or greater.
    * * RetrievalRank: Retrieval rank must be at least 1 when specified
    * * Sequence: Sequence must be at least 1 to ensure a valid ordering position
    * * Table-Level: Uncited sources cannot have a citation ordinal, while cited sources must have a citation ordinal of at least 1
    * * Table-Level: When the source kind is SpaceItem, a SpaceItemID must be provided and ContentSourceID must be empty; when the source kind is KnowledgeSource, a ContentSourceID must be provided and SpaceItemID must be empty
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateEstimatedTokensNonNegative(result);
        this.ValidateRetrievalRankMinimum(result);
        this.ValidateSequenceMinimum(result);
        this.ValidateCitationOrdinalComparedToWasCitedFlag(result);
        this.ValidateSourceKindAndSourceIDs(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Estimated tokens must be 0 or greater.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateEstimatedTokensNonNegative(result: ValidationResult) {
    	if (this.EstimatedTokens != null && this.EstimatedTokens < 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"EstimatedTokens",
    			"Estimated tokens must be 0 or greater.",
    			this.EstimatedTokens,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * Retrieval rank must be at least 1 when specified
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateRetrievalRankMinimum(result: ValidationResult) {
    	if (this.RetrievalRank != null && this.RetrievalRank < 1) {
    		result.Errors.push(new ValidationErrorInfo(
    			"RetrievalRank",
    			"Retrieval rank must be at least 1.",
    			this.RetrievalRank,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * Sequence must be at least 1 to ensure a valid ordering position
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateSequenceMinimum(result: ValidationResult) {
    	if (this.Sequence < 1) {
    		result.Errors.push(new ValidationErrorInfo(
    			"Sequence",
    			"Sequence must be at least 1.",
    			this.Sequence,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * Uncited sources cannot have a citation ordinal, while cited sources must have a citation ordinal of at least 1
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateCitationOrdinalComparedToWasCitedFlag(result: ValidationResult) {
    	if (!this.WasCited && this.CitationOrdinal != null) {
    		result.Errors.push(new ValidationErrorInfo(
    			"CitationOrdinal",
    			"Citation ordinal must be empty when the source was not cited.",
    			this.CitationOrdinal,
    			ValidationErrorType.Failure
    		));
    	} else if (this.WasCited && (this.CitationOrdinal == null || this.CitationOrdinal < 1)) {
    		result.Errors.push(new ValidationErrorInfo(
    			"CitationOrdinal",
    			"Citation ordinal must be at least 1 when the source was cited.",
    			this.CitationOrdinal,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * When the source kind is SpaceItem, a SpaceItemID must be provided and ContentSourceID must be empty; when the source kind is KnowledgeSource, a ContentSourceID must be provided and SpaceItemID must be empty
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateSourceKindAndSourceIDs(result: ValidationResult) {
    	if (this.SourceKind === 'SpaceItem') {
    		if (this.SpaceItemID == null || this.ContentSourceID != null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"SpaceItemID",
    				"When SourceKind is 'SpaceItem', SpaceItemID must be set and ContentSourceID must be empty.",
    				this.SpaceItemID,
    				ValidationErrorType.Failure
    			));
    		}
    	} else if (this.SourceKind === 'KnowledgeSource') {
    		if (this.ContentSourceID == null || this.SpaceItemID != null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"ContentSourceID",
    				"When SourceKind is 'KnowledgeSource', ContentSourceID must be set and SpaceItemID must be empty.",
    				this.ContentSourceID,
    				ValidationErrorType.Failure
    			));
    		}
    	} else {
    		result.Errors.push(new ValidationErrorInfo(
    			"SourceKind",
    			"SourceKind must be either 'SpaceItem' or 'KnowledgeSource'.",
    			this.SourceKind,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space that owns the source (for SpaceItem) or the chat anchor space (for KnowledgeSource).
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: SpaceChatID
    * * Display Name: Space Chat ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Chats (vwSpaceChats.ID)
    * * Description: The SpaceChat record in which the agent turn ran.
    */
    get SpaceChatID(): string {
        return this.Get('SpaceChatID');
    }
    set SpaceChatID(value: string) {
        this.Set('SpaceChatID', value);
    }

    /**
    * * Field Name: ConversationID
    * * Display Name: Conversation ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Conversations (vwConversations.ID)
    * * Description: The MJ Conversation in which the agent message was authored.
    */
    get ConversationID(): string {
        return this.Get('ConversationID');
    }
    set ConversationID(value: string) {
        this.Set('ConversationID', value);
    }

    /**
    * * Field Name: ConversationDetailID
    * * Display Name: Conversation Detail ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Conversation Details (vwConversationDetails.ID)
    * * Description: The assistant ConversationDetail message this receipt belongs to.
    */
    get ConversationDetailID(): string {
        return this.Get('ConversationDetailID');
    }
    set ConversationDetailID(value: string) {
        this.Set('ConversationDetailID', value);
    }

    /**
    * * Field Name: AgentRunID
    * * Display Name: Agent Run ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: AI Agent Runs (vwAIAgentRuns.ID)
    * * Description: The AI Agent Run associated with this answer turn, when available.
    */
    get AgentRunID(): string | null {
        return this.Get('AgentRunID');
    }
    set AgentRunID(value: string | null) {
        this.Set('AgentRunID', value);
    }

    /**
    * * Field Name: SourceKind
    * * Display Name: Source Kind
    * * SQL Data Type: nvarchar(30)
    * * Value List Type: List
    * * Possible Values 
    *   * KnowledgeSource
    *   * SpaceItem
    * * Description: Discriminator identifying whether the source is a SpaceItem or a KnowledgeSource.
    */
    get SourceKind(): 'KnowledgeSource' | 'SpaceItem' {
        return this.Get('SourceKind');
    }
    set SourceKind(value: 'KnowledgeSource' | 'SpaceItem') {
        this.Set('SourceKind', value);
    }

    /**
    * * Field Name: SpaceItemID
    * * Display Name: Space Item ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Items (vwSpaceItems.ID)
    * * Description: The in-reach SpaceItem supplied or cited when SourceKind is SpaceItem.
    */
    get SpaceItemID(): string | null {
        return this.Get('SpaceItemID');
    }
    set SpaceItemID(value: string | null) {
        this.Set('SpaceItemID', value);
    }

    /**
    * * Field Name: ContentSourceID
    * * Display Name: Content Source ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Content Sources (vwContentSources.ID)
    * * Description: The in-reach ContentSource supplied or cited when SourceKind is KnowledgeSource.
    */
    get ContentSourceID(): string | null {
        return this.Get('ContentSourceID');
    }
    set ContentSourceID(value: string | null) {
        this.Set('ContentSourceID', value);
    }

    /**
    * * Field Name: TargetEntityID
    * * Display Name: Target Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: The underlying target MJ Entity ID for this source (polymorphic pair with TargetRecordID).
    */
    get TargetEntityID(): string | null {
        return this.Get('TargetEntityID');
    }
    set TargetEntityID(value: string | null) {
        this.Set('TargetEntityID', value);
    }

    /**
    * * Field Name: TargetRecordID
    * * Display Name: Target Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: The canonical target record key (e.g. ID|<uuid>) for opening the in-reach source.
    */
    get TargetRecordID(): string | null {
        return this.Get('TargetRecordID');
    }
    set TargetRecordID(value: string | null) {
        this.Set('TargetRecordID', value);
    }

    /**
    * * Field Name: SourceTitle
    * * Display Name: Source Title
    * * SQL Data Type: nvarchar(500)
    * * Description: Display title of the validated in-reach source captured at turn execution time.
    */
    get SourceTitle(): string {
        return this.Get('SourceTitle');
    }
    set SourceTitle(value: string) {
        this.Set('SourceTitle', value);
    }

    /**
    * * Field Name: Band
    * * Display Name: Band
    * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: Visibility band of the source (Shared or Team), strictly bounded by the chat audience.
    */
    get Band(): 'Shared' | 'Team' {
        return this.Get('Band');
    }
    set Band(value: 'Shared' | 'Team') {
        this.Set('Band', value);
    }

    /**
    * * Field Name: WasSupplied
    * * Display Name: Was Supplied
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: True when this source was supplied into the agent turn prompt or tools context.
    */
    get WasSupplied(): boolean {
        return this.Get('WasSupplied');
    }
    set WasSupplied(value: boolean) {
        this.Set('WasSupplied', value);
    }

    /**
    * * Field Name: WasCited
    * * Display Name: Was Cited
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: True when this in-reach source was specifically cited in the generated agent answer.
    */
    get WasCited(): boolean {
        return this.Get('WasCited');
    }
    set WasCited(value: boolean) {
        this.Set('WasCited', value);
    }

    /**
    * * Field Name: RetrievalRank
    * * Display Name: Retrieval Rank
    * * SQL Data Type: int
    * * Description: 1-based retrieval rank assigned during bounded top-k retrieval.
    */
    get RetrievalRank(): number | null {
        return this.Get('RetrievalRank');
    }
    set RetrievalRank(value: number | null) {
        this.Set('RetrievalRank', value);
    }

    /**
    * * Field Name: RelevanceScore
    * * Display Name: Relevance Score
    * * SQL Data Type: decimal(12, 6)
    * * Description: Relevance score computed by vector search or lexical BM25 fallback.
    */
    get RelevanceScore(): number | null {
        return this.Get('RelevanceScore');
    }
    set RelevanceScore(value: number | null) {
        this.Set('RelevanceScore', value);
    }

    /**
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
    * * Description: How the source was selected for the turn: vector, lexical, grant, or none.
    */
    get RankingMode(): 'grant' | 'lexical' | 'none' | 'vector' {
        return this.Get('RankingMode');
    }
    set RankingMode(value: 'grant' | 'lexical' | 'none' | 'vector') {
        this.Set('RankingMode', value);
    }

    /**
    * * Field Name: CitationOrdinal
    * * Display Name: Citation Ordinal
    * * SQL Data Type: int
    * * Description: 1-based citation order within the generated answer when WasCited is true.
    */
    get CitationOrdinal(): number | null {
        return this.Get('CitationOrdinal');
    }
    set CitationOrdinal(value: number | null) {
        this.Set('CitationOrdinal', value);
    }

    /**
    * * Field Name: EstimatedTokens
    * * Display Name: Estimated Tokens
    * * SQL Data Type: int
    * * Default Value: 0
    * * Description: Estimated prompt tokens consumed by this source under the bounded context budget.
    */
    get EstimatedTokens(): number {
        return this.Get('EstimatedTokens');
    }
    set EstimatedTokens(value: number) {
        this.Set('EstimatedTokens', value);
    }

    /**
    * * Field Name: WasTruncated
    * * Display Name: Was Truncated
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: True when source content was truncated to fit the per-source token ceiling.
    */
    get WasTruncated(): boolean {
        return this.Get('WasTruncated');
    }
    set WasTruncated(value: boolean) {
        this.Set('WasTruncated', value);
    }

    /**
    * * Field Name: Sequence
    * * Display Name: Sequence
    * * SQL Data Type: int
    * * Default Value: 1
    * * Description: Deterministic display sequence of the receipt on the assistant message.
    */
    get Sequence(): number {
        return this.Get('Sequence');
    }
    set Sequence(value: number) {
        this.Set('Sequence', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: OriginatingScopeID
    * * Display Name: Originating Scope ID
    * * SQL Data Type: uniqueidentifier
    * * Description: Search Scope ID that originated this supplied or cited source hit.
    */
    get OriginatingScopeID(): string | null {
        return this.Get('OriginatingScopeID');
    }
    set OriginatingScopeID(value: string | null) {
        this.Set('OriginatingScopeID', value);
    }

    /**
    * * Field Name: OriginatingScopeName
    * * Display Name: Originating Scope Name
    * * SQL Data Type: nvarchar(200)
    * * Description: Human-readable Search Scope name that originated this supplied or cited source hit.
    */
    get OriginatingScopeName(): string | null {
        return this.Get('OriginatingScopeName');
    }
    set OriginatingScopeName(value: string | null) {
        this.Set('OriginatingScopeName', value);
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: SpaceChat
    * * Display Name: Space Chat
    * * SQL Data Type: nvarchar(255)
    */
    get SpaceChat(): string | null {
        return this.Get('SpaceChat');
    }

    /**
    * * Field Name: Conversation
    * * Display Name: Conversation
    * * SQL Data Type: nvarchar(255)
    */
    get Conversation(): string | null {
        return this.Get('Conversation');
    }

    /**
    * * Field Name: ConversationDetail
    * * Display Name: Conversation Detail
    * * SQL Data Type: nvarchar(100)
    */
    get ConversationDetail(): string | null {
        return this.Get('ConversationDetail');
    }

    /**
    * * Field Name: AgentRun
    * * Display Name: Agent Run
    * * SQL Data Type: nvarchar(255)
    */
    get AgentRun(): string | null {
        return this.Get('AgentRun');
    }

    /**
    * * Field Name: ContentSource
    * * Display Name: Content Source
    * * SQL Data Type: nvarchar(255)
    */
    get ContentSource(): string | null {
        return this.Get('ContentSource');
    }

    /**
    * * Field Name: TargetEntity
    * * Display Name: Target Entity
    * * SQL Data Type: nvarchar(255)
    */
    get TargetEntity(): string | null {
        return this.Get('TargetEntity');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Anchors - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceAnchor
 * * Base View: vwSpaceAnchors
 * * @description A record a space is about (D26: a space may have several). The primary anchor is the one EnsureSpaceForRecord finds a space by; one per space, and one space per (type, record) as primary.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Anchors')
export class mjBizAppsCollaborationSpaceAnchorEntity extends BaseEntity<mjBizAppsCollaborationSpaceAnchorEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Anchors record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Anchors record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceAnchorEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Anchors entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Role: Role cannot be empty or contain only whitespace.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateRoleNotEmpty(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Role cannot be empty or contain only whitespace.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateRoleNotEmpty(result: ValidationResult) {
    	if (this.Role == null || this.Role.trim().length === 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"Role",
    			"Role cannot be empty or contain only whitespace.",
    			this.Role,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: SpaceTypeID
    * * Display Name: Space Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
    * * Description: The space's type, denormalized so the primary-per-type index can hold; the server keeps it equal to the space's and rewrites it when the type changes.
    */
    get SpaceTypeID(): string {
        return this.Get('SpaceTypeID');
    }
    set SpaceTypeID(value: string) {
        this.Set('SpaceTypeID', value);
    }

    /**
    * * Field Name: EntityID
    * * Display Name: Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: The entity of the anchored record.
    */
    get EntityID(): string {
        return this.Get('EntityID');
    }
    set EntityID(value: string) {
        this.Set('EntityID', value);
    }

    /**
    * * Field Name: RecordID
    * * Display Name: Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: The record's key, in the canonical shape SpaceItem.RecordID uses.
    */
    get RecordID(): string {
        return this.Get('RecordID');
    }
    set RecordID(value: string) {
        this.Set('RecordID', value);
    }

    /**
    * * Field Name: Role
    * * Display Name: Role
    * * SQL Data Type: nvarchar(100)
    * * Description: What the record is to the space, in the type's vocabulary: chapter, sponsor, event. Data reach (D28) names an anchor by this role.
    */
    get Role(): string {
        return this.Get('Role');
    }
    set Role(value: string) {
        this.Set('Role', value);
    }

    /**
    * * Field Name: IsPrimary
    * * Display Name: Is Primary
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: The one anchor a space is found by. At most one per space.
    */
    get IsPrimary(): boolean {
        return this.Get('IsPrimary');
    }
    set IsPrimary(value: boolean) {
        this.Set('IsPrimary', value);
    }

    /**
    * * Field Name: Sequence
    * * Display Name: Sequence
    * * SQL Data Type: int
    * * Default Value: 0
    * * Description: Display order among the space's anchors.
    */
    get Sequence(): number {
        return this.Get('Sequence');
    }
    set Sequence(value: number) {
        this.Set('Sequence', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: SpaceType
    * * Display Name: Space Type
    * * SQL Data Type: nvarchar(200)
    */
    get SpaceType(): string | null {
        return this.Get('SpaceType');
    }

    /**
    * * Field Name: Entity
    * * Display Name: Entity
    * * SQL Data Type: nvarchar(255)
    */
    get Entity(): string | null {
        return this.Get('Entity');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Chats - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceChat
 * * Base View: vwSpaceChats
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Chats')
export class mjBizAppsCollaborationSpaceChatEntity extends BaseEntity<mjBizAppsCollaborationSpaceChatEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Chats record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Chats record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceChatEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Chats entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: Assistant records must have an owner user assigned, while non-assistant records cannot have an owner user assigned
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateOwnerUserIDByKind(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Assistant records must have an owner user assigned, while non-assistant records cannot have an owner user assigned
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateOwnerUserIDByKind(result: ValidationResult) {
    	if (this.Kind === 'Assistant' && this.OwnerUserID == null) {
    		result.Errors.push(new ValidationErrorInfo(
    			"OwnerUserID",
    			"Owner User is required when Kind is Assistant.",
    			this.OwnerUserID,
    			ValidationErrorType.Failure
    		));
    	} else if (this.Kind !== 'Assistant' && this.OwnerUserID != null) {
    		result.Errors.push(new ValidationErrorInfo(
    			"OwnerUserID",
    			"Owner User must not be set when Kind is not Assistant.",
    			this.OwnerUserID,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: ConversationID
    * * Display Name: Conversation ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Conversations (vwConversations.ID)
    */
    get ConversationID(): string {
        return this.Get('ConversationID');
    }
    set ConversationID(value: string) {
        this.Set('ConversationID', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(255)
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Subject
    * * Display Name: Subject
    * * SQL Data Type: nvarchar(500)
    */
    get Subject(): string | null {
        return this.Get('Subject');
    }
    set Subject(value: string | null) {
        this.Set('Subject', value);
    }

    /**
    * * Field Name: Kind
    * * Display Name: Kind
    * * SQL Data Type: nvarchar(50)
    * * Default Value: General
    * * Value List Type: List
    * * Possible Values 
    *   * Assistant
    *   * General
    *   * Private
    *   * Topic
    */
    get Kind(): 'Assistant' | 'General' | 'Private' | 'Topic' {
        return this.Get('Kind');
    }
    set Kind(value: 'Assistant' | 'General' | 'Private' | 'Topic') {
        this.Set('Kind', value);
    }

    /**
    * * Field Name: Status
    * * Display Name: Status
    * * SQL Data Type: nvarchar(50)
    * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Archived
    */
    get Status(): 'Active' | 'Archived' {
        return this.Get('Status');
    }
    set Status(value: 'Active' | 'Archived') {
        this.Set('Status', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: ArchivedOnSpaceClose
    * * Display Name: Archived On Space Close
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Indicates whether this space chat conversation was archived when its space was closed so it can be restored on reopen.
    */
    get ArchivedOnSpaceClose(): boolean {
        return this.Get('ArchivedOnSpaceClose');
    }
    set ArchivedOnSpaceClose(value: boolean) {
        this.Set('ArchivedOnSpaceClose', value);
    }

    /**
    * * Field Name: OwnerUserID
    * * Display Name: Owner User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: For an Assistant space chat (1-to-1 with an agent): the user who owns the conversation. Null on General, Private, and Topic chats.
    */
    get OwnerUserID(): string | null {
        return this.Get('OwnerUserID');
    }
    set OwnerUserID(value: string | null) {
        this.Set('OwnerUserID', value);
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: Conversation
    * * Display Name: Conversation
    * * SQL Data Type: nvarchar(255)
    */
    get Conversation(): string | null {
        return this.Get('Conversation');
    }

    /**
    * * Field Name: OwnerUser
    * * Display Name: Owner User
    * * SQL Data Type: nvarchar(100)
    */
    get OwnerUser(): string | null {
        return this.Get('OwnerUser');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Digest Checkpoints - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceDigestCheckpoint
 * * Base View: vwSpaceDigestCheckpoints
 * * @description Keyset cursor checkpoint per recipient and cadence for scheduled scoped digest delivery.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Digest Checkpoints')
export class mjBizAppsCollaborationSpaceDigestCheckpointEntity extends BaseEntity<mjBizAppsCollaborationSpaceDigestCheckpointEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Digest Checkpoints record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Digest Checkpoints record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceDigestCheckpointEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Digest Checkpoints entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * ItemsIncludedCount: The number of items included must be zero or greater
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateItemsIncludedCountNonNegative(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * The number of items included must be zero or greater
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateItemsIncludedCountNonNegative(result: ValidationResult) {
    	if (this.ItemsIncludedCount < 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"ItemsIncludedCount",
    			"Items included count must be 0 or greater.",
    			this.ItemsIncludedCount,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: UserID
    * * Display Name: User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: The digest recipient user.
    */
    get UserID(): string {
        return this.Get('UserID');
    }
    set UserID(value: string) {
        this.Set('UserID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: Optional specific space scope for the digest checkpoint, or NULL for a cross-space digest.
    */
    get SpaceID(): string | null {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string | null) {
        this.Set('SpaceID', value);
    }

    /**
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
    * * Description: Digest cadence: Daily, Weekly, Immediate, or Custom.
    */
    get Cadence(): 'Custom' | 'Daily' | 'Immediate' | 'Weekly' {
        return this.Get('Cadence');
    }
    set Cadence(value: 'Custom' | 'Daily' | 'Immediate' | 'Weekly') {
        this.Set('Cadence', value);
    }

    /**
    * * Field Name: LastDeliveredTimestamp
    * * Display Name: Last Delivered Timestamp
    * * SQL Data Type: datetimeoffset
    * * Description: Timestamp component of the last delivered digest composite keyset cursor.
    */
    get LastDeliveredTimestamp(): Date {
        return this.Get('LastDeliveredTimestamp');
    }
    set LastDeliveredTimestamp(value: Date) {
        this.Set('LastDeliveredTimestamp', value);
    }

    /**
    * * Field Name: LastDeliveredRecordID
    * * Display Name: Last Delivered Record ID
    * * SQL Data Type: uniqueidentifier
    * * Description: Tie-breaker record ID component of the last delivered digest composite keyset cursor.
    */
    get LastDeliveredRecordID(): string | null {
        return this.Get('LastDeliveredRecordID');
    }
    set LastDeliveredRecordID(value: string | null) {
        this.Set('LastDeliveredRecordID', value);
    }

    /**
    * * Field Name: LastDeliveredAt
    * * Display Name: Last Delivered At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    * * Description: UTC timestamp when the last digest delivery completed.
    */
    get LastDeliveredAt(): Date {
        return this.Get('LastDeliveredAt');
    }
    set LastDeliveredAt(value: Date) {
        this.Set('LastDeliveredAt', value);
    }

    /**
    * * Field Name: ItemsIncludedCount
    * * Display Name: Items Included Count
    * * SQL Data Type: int
    * * Default Value: 0
    * * Description: Number of reach-verified items included in the last delivered digest.
    */
    get ItemsIncludedCount(): number {
        return this.Get('ItemsIncludedCount');
    }
    set ItemsIncludedCount(value: number) {
        this.Set('ItemsIncludedCount', value);
    }

    /**
    * * Field Name: Status
    * * Display Name: Status
    * * SQL Data Type: nvarchar(20)
    * * Default Value: Active
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Paused
    * * Description: Checkpoint status: Active or Paused.
    */
    get Status(): 'Active' | 'Paused' {
        return this.Get('Status');
    }
    set Status(value: 'Active' | 'Paused') {
        this.Set('Status', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: User
    * * Display Name: User
    * * SQL Data Type: nvarchar(100)
    */
    get User(): string | null {
        return this.Get('User');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }
}


/**
 * A space grant's bindings (MJ_BizApps_Collaboration: Space Grants.Bindings): the target's parameter or property names mapped
 * to where each value comes from (D27). The source of truth is packages/Core/src/grants.ts; this copy is what CodeGen reads.
 */

/** Where a bound value comes from (D27). A literal is a `Value`; anything else is resolved on the server. */
export type mjBizAppsCollaborationSpaceGrantEntity_BindingExpression =
    | { From: `Anchor:${string}` | `Space.${string}` | `Config:${string}` | 'User.ID' | 'User.Email' | 'User.PersonID' }
    | { Value: string | number | boolean };

/** A grant's bindings: a parameter or property name of the target, mapped to where its value comes from. */
export type mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings = Record<string, mjBizAppsCollaborationSpaceGrantEntity_BindingExpression>;

/**
 * An agent grant's settings (MJ_BizApps_Collaboration: Space Grants.Settings): each may only narrow the agent's own definition
 * (D31, item 148). The source of truth is packages/Core/src/grants.ts; this copy is what CodeGen reads.
 */

/** An agent grant's settings (D31). Each can only narrow what the agent's own definition allows (item 148). */
export interface mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings {
    /** The skills this space's chats may use: none, or skills the agent accepts. Absent means the agent's own. */
    Skills?: 'None' | string[];
    /** Off, allowed or required; only where the agent sets SupportsPlanMode. */
    PlanMode?: 'Off' | 'Allowed' | 'Required';
    EffortLevel?: number;
    /** Whether the agent may write memory notes in this space. */
    MemoryWrites?: boolean;
    /** Per-run limits, each at most the agent's own, named as MJ's agent columns are. */
    Limits?: Partial<Record<mjBizAppsCollaborationSpaceGrantEntity_AgentLimitName, number>>;
}

/** MJ's four per-run limits, named as its agent columns are (packages/Core/src/grants.ts holds the list as a constant). */
export type mjBizAppsCollaborationSpaceGrantEntity_AgentLimitName = 'MaxCostPerRun' | 'MaxTokensPerRun' | 'MaxIterationsPerRun' | 'MaxTimePerRun';

/**
 * MJ_BizApps_Collaboration: Space Grants - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceGrant
 * * Base View: vwSpaceGrants
 * * @description Something the app, a space type or a space offers in its spaces (D27's seven kinds): an agent, an action, a query, a view, a dashboard, a component or a knowledge source, with the band that may use it, bindings from the space to the target's parameters, and an agent's narrowed settings. Replaces SpaceAgent, SpaceAgentSkill and SpaceKnowledgeSource.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Grants')
export class mjBizAppsCollaborationSpaceGrantEntity extends BaseEntity<mjBizAppsCollaborationSpaceGrantEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Grants record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Grants record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceGrantEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Grants entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: Only records with Kind set to 'Agent' can be marked as default
    * * Table-Level: A record cannot be associated with both a space type and a specific space at the same time
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateIsDefaultRequiresAgentKind(result);
        this.ValidateSpaceTypeIDAndSpaceIDMutuallyExclusive(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Only records with Kind set to 'Agent' can be marked as default
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateIsDefaultRequiresAgentKind(result: ValidationResult) {
    	if (this.IsDefault && this.Kind !== 'Agent') {
    		result.Errors.push(new ValidationErrorInfo(
    			"IsDefault",
    			"Only records with Kind set to 'Agent' can be marked as default.",
    			this.IsDefault,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * A record cannot be associated with both a space type and a specific space at the same time
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateSpaceTypeIDAndSpaceIDMutuallyExclusive(result: ValidationResult) {
    	if (this.SpaceTypeID != null && this.SpaceID != null) {
    		result.Errors.push(new ValidationErrorInfo(
    			"SpaceTypeID",
    			"Cannot specify both a Space Type and a Space at the same time.",
    			this.SpaceTypeID,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceTypeID
    * * Display Name: Space Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
    * * Description: The type the grant belongs to; null with SpaceID null is the app's own row.
    */
    get SpaceTypeID(): string | null {
        return this.Get('SpaceTypeID');
    }
    set SpaceTypeID(value: string | null) {
        this.Set('SpaceTypeID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space the grant belongs to; never set together with SpaceTypeID.
    */
    get SpaceID(): string | null {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string | null) {
        this.Set('SpaceID', value);
    }

    /**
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
    * * Description: Agent, Action, Query, View, Dashboard, Component or KnowledgeSource. TargetEntityID must be the kind's entity.
    */
    get Kind(): 'Action' | 'Agent' | 'Component' | 'Dashboard' | 'KnowledgeSource' | 'Query' | 'View' {
        return this.Get('Kind');
    }
    set Kind(value: 'Action' | 'Agent' | 'Component' | 'Dashboard' | 'KnowledgeSource' | 'Query' | 'View') {
        this.Set('Kind', value);
    }

    /**
    * * Field Name: TargetEntityID
    * * Display Name: Target Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: The target's entity: MJ: AI Agents, MJ: Actions, MJ: Queries, MJ: User Views, MJ: Dashboards, MJ: Components or MJ: Content Sources, by Kind.
    */
    get TargetEntityID(): string {
        return this.Get('TargetEntityID');
    }
    set TargetEntityID(value: string) {
        this.Set('TargetEntityID', value);
    }

    /**
    * * Field Name: TargetRecordID
    * * Display Name: Target Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: The target record's key.
    */
    get TargetRecordID(): string {
        return this.Get('TargetRecordID');
    }
    set TargetRecordID(value: string) {
        this.Set('TargetRecordID', value);
    }

    /**
    * * Field Name: Label
    * * Display Name: Label
    * * SQL Data Type: nvarchar(200)
    * * Description: What the space calls the target; null uses the target's own name.
    */
    get Label(): string | null {
        return this.Get('Label');
    }
    set Label(value: string | null) {
        this.Set('Label', value);
    }

    /**
    * * Field Name: Band
    * * Display Name: Band
    * * SQL Data Type: nvarchar(10)
    * * Default Value: Shared
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: The band that may use the grant (D31). A Team grant is not offered in a chat where anyone cannot see Team.
    */
    get Band(): 'Shared' | 'Team' {
        return this.Get('Band');
    }
    set Band(value: 'Shared' | 'Team') {
        this.Set('Band', value);
    }

    /**
    * * Field Name: IsDefault
    * * Display Name: Is Default
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: For an Agent grant: the agent a chat at this level starts with. One per level.
    */
    get IsDefault(): boolean {
        return this.Get('IsDefault');
    }
    set IsDefault(value: boolean) {
        this.Set('IsDefault', value);
    }

    /**
    * * Field Name: Bindings
    * * Display Name: Bindings
    * * SQL Data Type: nvarchar(MAX)
    * * JSON Type: mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings
    * * Description: JSON (SpaceGrantBindings): the target's parameter or property names mapped to where each value comes from: an anchor by role, a column of the space, a configuration key, the user, or a literal (D27).
    */
    get Bindings(): string | null {
        return this.Get('Bindings');
    }
    set Bindings(value: string | null) {
        this.Set('Bindings', value);
    }

    /**
    * Typed accessor for Bindings — a live view of the parsed JSON as mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings.
    * Edits made through it, at any depth (`obj.a.b = 1`, `arr.push(x)`, `delete obj.k`), update the
    * underlying Bindings field, so it becomes dirty and Save() persists them. If the raw value changes by
    * any other route (Load, Set, revert) the next read re-parses, and objects obtained earlier are
    * detached: writing through one throws. To clone, structuredClone or postMessage the value use
    * ToPlainJSON() from @memberjunction/core.
    */
    get BindingsObject(): mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings | null {
        return this.GetJSONFieldObject<mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings>('Bindings');
    }
    set BindingsObject(value: mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings | null) {
        this.SetJSONFieldObject<mjBizAppsCollaborationSpaceGrantEntity_SpaceGrantBindings>('Bindings', value);
    }

    /**
    * * Field Name: Settings
    * * Display Name: Settings
    * * SQL Data Type: nvarchar(MAX)
    * * JSON Type: mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings
    * * Description: JSON (AgentGrantSettings) for an Agent grant: skills, plan mode, effort, memory writes and per-run limits, each only narrowing the agent's own definition (D31). Null for the other kinds.
    */
    get Settings(): string | null {
        return this.Get('Settings');
    }
    set Settings(value: string | null) {
        this.Set('Settings', value);
    }

    /**
    * Typed accessor for Settings — a live view of the parsed JSON as mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings.
    * Edits made through it, at any depth (`obj.a.b = 1`, `arr.push(x)`, `delete obj.k`), update the
    * underlying Settings field, so it becomes dirty and Save() persists them. If the raw value changes by
    * any other route (Load, Set, revert) the next read re-parses, and objects obtained earlier are
    * detached: writing through one throws. To clone, structuredClone or postMessage the value use
    * ToPlainJSON() from @memberjunction/core.
    */
    get SettingsObject(): mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings | null {
        return this.GetJSONFieldObject<mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings>('Settings');
    }
    set SettingsObject(value: mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings | null) {
        this.SetJSONFieldObject<mjBizAppsCollaborationSpaceGrantEntity_AgentGrantSettings>('Settings', value);
    }

    /**
    * * Field Name: Mode
    * * Display Name: Mode
    * * SQL Data Type: nvarchar(10)
    * * Default Value: Extend
    * * Value List Type: List
    * * Possible Values 
    *   * Extend
    *   * Remove
    * * Description: Extend adds the target at this level; Remove takes a target granted above out of this level's list (D30).
    */
    get Mode(): 'Extend' | 'Remove' {
        return this.Get('Mode');
    }
    set Mode(value: 'Extend' | 'Remove') {
        this.Set('Mode', value);
    }

    /**
    * * Field Name: Sequence
    * * Display Name: Sequence
    * * SQL Data Type: int
    * * Default Value: 0
    * * Description: Display order within the level.
    */
    get Sequence(): number {
        return this.Get('Sequence');
    }
    set Sequence(value: number) {
        this.Set('Sequence', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: SpaceType
    * * Display Name: Space Type
    * * SQL Data Type: nvarchar(200)
    */
    get SpaceType(): string | null {
        return this.Get('SpaceType');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: TargetEntity
    * * Display Name: Target Entity
    * * SQL Data Type: nvarchar(255)
    */
    get TargetEntity(): string | null {
        return this.Get('TargetEntity');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Items - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceItem
 * * Base View: vwSpaceItems
 * * @description An item in exactly one space: EntityID + RecordID, plus Team or Shared. Unique on (EntityID, RecordID) so an item cannot have two parents.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Items')
export class mjBizAppsCollaborationSpaceItemEntity extends BaseEntity<mjBizAppsCollaborationSpaceItemEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Items record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Items record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceItemEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Items entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: Items in the 'Team' band must not have a promotion date or promoting user set, while items in the 'Shared' band must have both a promotion date and a promoting user.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateBandPromotionFields(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Items in the 'Team' band must not have a promotion date or promoting user set, while items in the 'Shared' band must have both a promotion date and a promoting user.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateBandPromotionFields(result: ValidationResult) {
    	const isTeamValid = this.Band === 'Team' && this.PromotedAt == null && this.PromotedByUserID == null;
    	const isSharedValid = this.Band === 'Shared' && this.PromotedAt != null && this.PromotedByUserID != null;
    	if (!isTeamValid && !isSharedValid) {
    		result.Errors.push(new ValidationErrorInfo(
    			"Band",
    			"Team items cannot have promotion details, and Shared items must have both PromotedAt and PromotedByUserID set.",
    			this.Band,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: EntityID
    * * Display Name: Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: The entity the item points at. Same polymorphic pair TaskLink uses.
    */
    get EntityID(): string {
        return this.Get('EntityID');
    }
    set EntityID(value: string) {
        this.Set('EntityID', value);
    }

    /**
    * * Field Name: RecordID
    * * Display Name: Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: Primary key of the pointed-at record, as text, matching TaskLink.RecordID.
    */
    get RecordID(): string {
        return this.Get('RecordID');
    }
    set RecordID(value: string) {
        this.Set('RecordID', value);
    }

    /**
    * * Field Name: Band
    * * Display Name: Band
    * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: Team (working material, not in the client-facing agent scope) or Shared (promoted, with an actor and a timestamp).
    */
    get Band(): 'Shared' | 'Team' {
        return this.Get('Band');
    }
    set Band(value: 'Shared' | 'Team') {
        this.Set('Band', value);
    }

    /**
    * * Field Name: PromotedAt
    * * Display Name: Promoted At
    * * SQL Data Type: datetimeoffset
    * * Description: When a Shared item was promoted. Null on Team items.
    */
    get PromotedAt(): Date | null {
        return this.Get('PromotedAt');
    }
    set PromotedAt(value: Date | null) {
        this.Set('PromotedAt', value);
    }

    /**
    * * Field Name: PromotedByUserID
    * * Display Name: Promoted By User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: MJ user who promoted a Shared item. Required together with PromotedAt. Null on Team items.
    */
    get PromotedByUserID(): string | null {
        return this.Get('PromotedByUserID');
    }
    set PromotedByUserID(value: string | null) {
        this.Set('PromotedByUserID', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Folder
    * * Display Name: Folder
    * * SQL Data Type: nvarchar(200)
    * * Description: Folder label inside the space. Null means Unfiled. Collections cannot say everyone in the space, so the folder lives on the item.
    */
    get Folder(): string | null {
        return this.Get('Folder');
    }
    set Folder(value: string | null) {
        this.Set('Folder', value);
    }

    /**
    * * Field Name: ArtifactVersionID
    * * Display Name: Artifact Version ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Artifact Versions (vwArtifactVersions.ID)
    * * Description: For a document in the Library: the MJ Artifact Version (ContentMode File) wrapping the MJ: Files row the item points at, so the document has a type, a viewer and versions. NULL for items that are not files. Artifact Permissions are not used by the Library; the roster is the one sharing model.
    */
    get ArtifactVersionID(): string | null {
        return this.Get('ArtifactVersionID');
    }
    set ArtifactVersionID(value: string | null) {
        this.Set('ArtifactVersionID', value);
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: Entity
    * * Display Name: Entity
    * * SQL Data Type: nvarchar(255)
    */
    get Entity(): string | null {
        return this.Get('Entity');
    }

    /**
    * * Field Name: PromotedByUser
    * * Display Name: Promoted By User
    * * SQL Data Type: nvarchar(100)
    */
    get PromotedByUser(): string | null {
        return this.Get('PromotedByUser');
    }

    /**
    * * Field Name: ArtifactVersion
    * * Display Name: Artifact Version
    * * SQL Data Type: nvarchar(255)
    */
    get ArtifactVersion(): string | null {
        return this.Get('ArtifactVersion');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Member Pins - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceMemberPin
 * * Base View: vwSpaceMemberPins
 * * @description Something a member keeps at the top of a space (B22): a record of the space (an item, a note, a task) or one of the space's grants (a view, a dashboard, a component). The member's own; Home lists pins from the spaces they still reach.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Member Pins')
export class mjBizAppsCollaborationSpaceMemberPinEntity extends BaseEntity<mjBizAppsCollaborationSpaceMemberPinEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Member Pins record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Member Pins record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceMemberPinEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Member Pins entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: When Kind is 'Record', both TargetEntityID and TargetRecordID must be provided and GrantID must be empty; when Kind is 'Grant', GrantID must be provided and both TargetEntityID and TargetRecordID must be empty.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateKindTargetAndGrantFields(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * When Kind is 'Record', both TargetEntityID and TargetRecordID must be provided and GrantID must be empty; when Kind is 'Grant', GrantID must be provided and both TargetEntityID and TargetRecordID must be empty.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateKindTargetAndGrantFields(result: ValidationResult) {
    	if (this.Kind === 'Record') {
    		if (this.TargetEntityID == null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"TargetEntityID",
    				"TargetEntityID is required when Kind is 'Record'.",
    				this.TargetEntityID,
    				ValidationErrorType.Failure
    			));
    		}
    		if (this.TargetRecordID == null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"TargetRecordID",
    				"TargetRecordID is required when Kind is 'Record'.",
    				this.TargetRecordID,
    				ValidationErrorType.Failure
    			));
    		}
    		if (this.GrantID != null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"GrantID",
    				"GrantID must be empty when Kind is 'Record'.",
    				this.GrantID,
    				ValidationErrorType.Failure
    			));
    		}
    	} else if (this.Kind === 'Grant') {
    		if (this.GrantID == null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"GrantID",
    				"GrantID is required when Kind is 'Grant'.",
    				this.GrantID,
    				ValidationErrorType.Failure
    			));
    		}
    		if (this.TargetEntityID != null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"TargetEntityID",
    				"TargetEntityID must be empty when Kind is 'Grant'.",
    				this.TargetEntityID,
    				ValidationErrorType.Failure
    			));
    		}
    		if (this.TargetRecordID != null) {
    			result.Errors.push(new ValidationErrorInfo(
    				"TargetRecordID",
    				"TargetRecordID must be empty when Kind is 'Grant'.",
    				this.TargetRecordID,
    				ValidationErrorType.Failure
    			));
    		}
    	} else {
    		result.Errors.push(new ValidationErrorInfo(
    			"Kind",
    			"Kind must be either 'Record' or 'Grant'.",
    			this.Kind,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space the pin is in.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: UserID
    * * Display Name: User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: Whose pin it is: the caller.
    */
    get UserID(): string {
        return this.Get('UserID');
    }
    set UserID(value: string) {
        this.Set('UserID', value);
    }

    /**
    * * Field Name: Kind
    * * Display Name: Kind
    * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Grant
    *   * Record
    * * Description: Record: a record of the space by entity and key. Grant: one of the space's grants.
    */
    get Kind(): 'Grant' | 'Record' {
        return this.Get('Kind');
    }
    set Kind(value: 'Grant' | 'Record') {
        this.Set('Kind', value);
    }

    /**
    * * Field Name: TargetEntityID
    * * Display Name: Target Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: For a Record pin: the record's entity.
    */
    get TargetEntityID(): string | null {
        return this.Get('TargetEntityID');
    }
    set TargetEntityID(value: string | null) {
        this.Set('TargetEntityID', value);
    }

    /**
    * * Field Name: TargetRecordID
    * * Display Name: Target Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: For a Record pin: the record's key.
    */
    get TargetRecordID(): string | null {
        return this.Get('TargetRecordID');
    }
    set TargetRecordID(value: string | null) {
        this.Set('TargetRecordID', value);
    }

    /**
    * * Field Name: GrantID
    * * Display Name: Grant ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Grants (vwSpaceGrants.ID)
    * * Description: For a Grant pin: the grant in force for the member's space and band.
    */
    get GrantID(): string | null {
        return this.Get('GrantID');
    }
    set GrantID(value: string | null) {
        this.Set('GrantID', value);
    }

    /**
    * * Field Name: Sequence
    * * Display Name: Sequence
    * * SQL Data Type: int
    * * Default Value: 0
    * * Description: The member's order of pins.
    */
    get Sequence(): number {
        return this.Get('Sequence');
    }
    set Sequence(value: number) {
        this.Set('Sequence', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: User
    * * Display Name: User
    * * SQL Data Type: nvarchar(100)
    */
    get User(): string | null {
        return this.Get('User');
    }

    /**
    * * Field Name: TargetEntity
    * * Display Name: Target Entity
    * * SQL Data Type: nvarchar(255)
    */
    get TargetEntity(): string | null {
        return this.Get('TargetEntity');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Members - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceMember
 * * Base View: vwSpaceMembers
 * * @description One roster row per user per space. Staff and outsiders are both MJ users. Status Active is the row the membership filter accepts.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Members')
export class mjBizAppsCollaborationSpaceMemberEntity extends BaseEntity<mjBizAppsCollaborationSpaceMemberEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Members record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Members record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceMemberEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: UserID
    * * Display Name: User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    */
    get UserID(): string {
        return this.Get('UserID');
    }
    set UserID(value: string) {
        this.Set('UserID', value);
    }

    /**
    * * Field Name: SpaceRoleTypeID
    * * Display Name: Space Role Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Role Types (vwSpaceRoleTypes.ID)
    */
    get SpaceRoleTypeID(): string {
        return this.Get('SpaceRoleTypeID');
    }
    set SpaceRoleTypeID(value: string) {
        this.Set('SpaceRoleTypeID', value);
    }

    /**
    * * Field Name: Band
    * * Display Name: Band
    * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: Team or Shared. Set by the server from the role: CanSeeTeamBand seats the person on Team, otherwise Shared. The filter reads the role, not this column.
    */
    get Band(): 'Shared' | 'Team' {
        return this.Get('Band');
    }
    set Band(value: 'Shared' | 'Team') {
        this.Set('Band', value);
    }

    /**
    * * Field Name: Status
    * * Display Name: Status
    * * SQL Data Type: nvarchar(20)
    * * Default Value: Invited
    * * Value List Type: List
    * * Possible Values 
    *   * Active
    *   * Invited
    *   * Removed
    * * Description: Invited, Active, or Removed. New rows start Invited unless the type auto-approves.
    */
    get Status(): 'Active' | 'Invited' | 'Removed' {
        return this.Get('Status');
    }
    set Status(value: 'Active' | 'Invited' | 'Removed') {
        this.Set('Status', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: SyncSource
    * * Display Name: Sync Source
    * * SQL Data Type: nvarchar(100)
    */
    get SyncSource(): string | null {
        return this.Get('SyncSource');
    }
    set SyncSource(value: string | null) {
        this.Set('SyncSource', value);
    }

    /**
    * * Field Name: PersonID
    * * Display Name: Person ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
    */
    get PersonID(): string | null {
        return this.Get('PersonID');
    }
    set PersonID(value: string | null) {
        this.Set('PersonID', value);
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: User
    * * Display Name: User
    * * SQL Data Type: nvarchar(100)
    */
    get User(): string | null {
        return this.Get('User');
    }

    /**
    * * Field Name: SpaceRoleType
    * * Display Name: Space Role Type
    * * SQL Data Type: nvarchar(200)
    */
    get SpaceRoleType(): string | null {
        return this.Get('SpaceRoleType');
    }

    /**
    * * Field Name: Person
    * * Display Name: Person
    * * SQL Data Type: nvarchar(250)
    */
    get Person(): string | null {
        return this.Get('Person');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Notes - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceNote
 * * Base View: vwSpaceNotes
 * * @description A light note in a space (B21): the space's own row on a band, not a library item, so the move-and-promote rules do not apply and it needs no ItemUse. Private notes are the author's alone.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 * @deprecated This entity is deprecated and will be removed in a future version. Using it will result in console warnings.
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Notes')
export class mjBizAppsCollaborationSpaceNoteEntity extends BaseEntity<mjBizAppsCollaborationSpaceNoteEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Notes record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Notes record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceNoteEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Notes entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: Items must either have Visibility set to 'Space' or Band set to 'Team'
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateVisibilityOrBand(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Items must either have Visibility set to 'Space' or Band set to 'Team'
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateVisibilityOrBand(result: ValidationResult) {
    	if (this.Visibility !== 'Space' && this.Band !== 'Team') {
    		result.Errors.push(new ValidationErrorInfo(
    			"Visibility",
    			"Visibility must be 'Space' or Band must be 'Team'.",
    			this.Visibility,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space the note belongs to.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: Title
    * * Display Name: Title
    * * SQL Data Type: nvarchar(200)
    * * Description: The note's title.
    */
    get Title(): string {
        return this.Get('Title');
    }
    set Title(value: string) {
        this.Set('Title', value);
    }

    /**
    * * Field Name: Body
    * * Display Name: Body
    * * SQL Data Type: nvarchar(MAX)
    * * Description: The note's body, Markdown.
    */
    get Body(): string | null {
        return this.Get('Body');
    }
    set Body(value: string | null) {
        this.Set('Body', value);
    }

    /**
    * * Field Name: Band
    * * Display Name: Band
    * * SQL Data Type: nvarchar(10)
    * * Default Value: Team
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: Team or Shared: who in the space may read it. A Team note moves to Shared only when the plan's call 15 allows it.
    */
    get Band(): 'Shared' | 'Team' {
        return this.Get('Band');
    }
    set Band(value: 'Shared' | 'Team') {
        this.Set('Band', value);
    }

    /**
    * * Field Name: Visibility
    * * Display Name: Visibility
    * * SQL Data Type: nvarchar(10)
    * * Default Value: Space
    * * Value List Type: List
    * * Possible Values 
    *   * Private
    *   * Space
    * * Description: Space: the band reads it. Private: the author alone, and then the band is Team.
    */
    get Visibility(): 'Private' | 'Space' {
        return this.Get('Visibility');
    }
    set Visibility(value: 'Private' | 'Space') {
        this.Set('Visibility', value);
    }

    /**
    * * Field Name: AuthorUserID
    * * Display Name: Author User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: Who wrote the note: the caller on create, and the only one who edits or deletes it.
    */
    get AuthorUserID(): string {
        return this.Get('AuthorUserID');
    }
    set AuthorUserID(value: string) {
        this.Set('AuthorUserID', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: AuthorUser
    * * Display Name: Author User
    * * SQL Data Type: nvarchar(100)
    */
    get AuthorUser(): string | null {
        return this.Get('AuthorUser');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Notice Events - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceNoticeEvent
 * * Base View: vwSpaceNoticeEvents
 * * @description Fan-out-on-read space notice event stream. Publishing an event writes a single row per space event rather than per-member inbox copies.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Notice Events')
export class mjBizAppsCollaborationSpaceNoticeEventEntity extends BaseEntity<mjBizAppsCollaborationSpaceNoticeEventEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Notice Events record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Notice Events record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceNoticeEventEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space in which the notice event occurred.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: ActorUserID
    * * Display Name: Actor User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: The acting user who triggered the event, or NULL for system-generated events.
    */
    get ActorUserID(): string | null {
        return this.Get('ActorUserID');
    }
    set ActorUserID(value: string | null) {
        this.Set('ActorUserID', value);
    }

    /**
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
    * * Description: Event category: Share, StatusChanged, Mention, Reply, Task, Approval, Announcement, or System.
    */
    get EventKind(): 'Announcement' | 'Approval' | 'Mention' | 'Reply' | 'Share' | 'StatusChanged' | 'System' | 'Task' {
        return this.Get('EventKind');
    }
    set EventKind(value: 'Announcement' | 'Approval' | 'Mention' | 'Reply' | 'Share' | 'StatusChanged' | 'System' | 'Task') {
        this.Set('EventKind', value);
    }

    /**
    * * Field Name: Band
    * * Display Name: Band
    * * SQL Data Type: nvarchar(20)
    * * Default Value: Shared
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: Visibility band (Shared or Team) governing which space members may read this notice event.
    */
    get Band(): 'Shared' | 'Team' {
        return this.Get('Band');
    }
    set Band(value: 'Shared' | 'Team') {
        this.Set('Band', value);
    }

    /**
    * * Field Name: Title
    * * Display Name: Title
    * * SQL Data Type: nvarchar(500)
    * * Description: Short domain-neutral notice headline.
    */
    get Title(): string {
        return this.Get('Title');
    }
    set Title(value: string) {
        this.Set('Title', value);
    }

    /**
    * * Field Name: Body
    * * Display Name: Body
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Optional detailed notice summary text.
    */
    get Body(): string | null {
        return this.Get('Body');
    }
    set Body(value: string | null) {
        this.Set('Body', value);
    }

    /**
    * * Field Name: TargetEntityID
    * * Display Name: Target Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: Optional target MJ Entity ID for deep-linking to the underlying record (polymorphic pair with TargetRecordID).
    */
    get TargetEntityID(): string | null {
        return this.Get('TargetEntityID');
    }
    set TargetEntityID(value: string | null) {
        this.Set('TargetEntityID', value);
    }

    /**
    * * Field Name: TargetRecordID
    * * Display Name: Target Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: Optional canonical target record key (e.g. ID|<uuid>) paired with TargetEntityID.
    */
    get TargetRecordID(): string | null {
        return this.Get('TargetRecordID');
    }
    set TargetRecordID(value: string | null) {
        this.Set('TargetRecordID', value);
    }

    /**
    * * Field Name: MetadataJSON
    * * Display Name: Metadata JSON
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Optional structured JSON payload carrying additional event context.
    */
    get MetadataJSON(): string | null {
        return this.Get('MetadataJSON');
    }
    set MetadataJSON(value: string | null) {
        this.Set('MetadataJSON', value);
    }

    /**
    * * Field Name: EventTimestamp
    * * Display Name: Event Timestamp
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    * * Description: UTC timestamp at which the notice event occurred, used with ID as the deterministic composite keyset cursor.
    */
    get EventTimestamp(): Date {
        return this.Get('EventTimestamp');
    }
    set EventTimestamp(value: Date) {
        this.Set('EventTimestamp', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: ActorUser
    * * Display Name: Actor User
    * * SQL Data Type: nvarchar(100)
    */
    get ActorUser(): string | null {
        return this.Get('ActorUser');
    }

    /**
    * * Field Name: TargetEntity
    * * Display Name: Target Entity
    * * SQL Data Type: nvarchar(255)
    */
    get TargetEntity(): string | null {
        return this.Get('TargetEntity');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Notice Watermarks - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceNoticeWatermark
 * * Base View: vwSpaceNoticeWatermarks
 * * @description Per-member read watermark per space enabling O(1) fan-out-on-read unread resolution.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Notice Watermarks')
export class mjBizAppsCollaborationSpaceNoticeWatermarkEntity extends BaseEntity<mjBizAppsCollaborationSpaceNoticeWatermarkEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Notice Watermarks record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Notice Watermarks record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceNoticeWatermarkEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceID
    * * Display Name: Space ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: The space this read watermark applies to.
    */
    get SpaceID(): string {
        return this.Get('SpaceID');
    }
    set SpaceID(value: string) {
        this.Set('SpaceID', value);
    }

    /**
    * * Field Name: UserID
    * * Display Name: User ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: The member whose read watermark is tracked.
    */
    get UserID(): string {
        return this.Get('UserID');
    }
    set UserID(value: string) {
        this.Set('UserID', value);
    }

    /**
    * * Field Name: LastReadEventTimestamp
    * * Display Name: Last Read Event Timestamp
    * * SQL Data Type: datetimeoffset
    * * Description: Timestamp component of the member's monotonic composite read watermark (LastReadEventTimestamp, LastReadEventID).
    */
    get LastReadEventTimestamp(): Date {
        return this.Get('LastReadEventTimestamp');
    }
    set LastReadEventTimestamp(value: Date) {
        this.Set('LastReadEventTimestamp', value);
    }

    /**
    * * Field Name: LastReadEventID
    * * Display Name: Last Read Event ID
    * * SQL Data Type: uniqueidentifier
    * * Description: Tie-breaker SpaceNoticeEvent ID component of the member's monotonic composite read watermark.
    */
    get LastReadEventID(): string | null {
        return this.Get('LastReadEventID');
    }
    set LastReadEventID(value: string | null) {
        this.Set('LastReadEventID', value);
    }

    /**
    * * Field Name: LastReadAt
    * * Display Name: Last Read At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    * * Description: UTC timestamp when the member last advanced this watermark.
    */
    get LastReadAt(): Date {
        return this.Get('LastReadAt');
    }
    set LastReadAt(value: Date) {
        this.Set('LastReadAt', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Space
    * * Display Name: Space
    * * SQL Data Type: nvarchar(200)
    */
    get Space(): string | null {
        return this.Get('Space');
    }

    /**
    * * Field Name: User
    * * Display Name: User
    * * SQL Data Type: nvarchar(100)
    */
    get User(): string | null {
        return this.Get('User');
    }
}


/**
 * MJ_BizApps_Collaboration: Space Role Types - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceRoleType
 * * Base View: vwSpaceRoleTypes
 * * @description What a space member is allowed to do. The engine reads Level and the BIT flags. It never compares Code or Name.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Role Types')
export class mjBizAppsCollaborationSpaceRoleTypeEntity extends BaseEntity<mjBizAppsCollaborationSpaceRoleTypeEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Role Types record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Role Types record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceRoleTypeEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Role Types entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: Level and Max Grantable Level must be non-negative numbers, and Max Grantable Level cannot exceed Level.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateLevelAndMaxGrantableLevel(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Level and Max Grantable Level must be non-negative numbers, and Max Grantable Level cannot exceed Level.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateLevelAndMaxGrantableLevel(result: ValidationResult) {
    	if (this.Level < 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"Level",
    			"Level must be 0 or greater.",
    			this.Level,
    			ValidationErrorType.Failure
    		));
    	}
    	if (this.MaxGrantableLevel < 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"MaxGrantableLevel",
    			"Max Grantable Level must be 0 or greater.",
    			this.MaxGrantableLevel,
    			ValidationErrorType.Failure
    		));
    	}
    	if (this.MaxGrantableLevel > this.Level) {
    		result.Errors.push(new ValidationErrorInfo(
    			"MaxGrantableLevel",
    			"Max Grantable Level cannot be greater than Level.",
    			this.MaxGrantableLevel,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: Code
    * * Display Name: Code
    * * SQL Data Type: nvarchar(40)
    */
    get Code(): string {
        return this.Get('Code');
    }
    set Code(value: string) {
        this.Set('Code', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(200)
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Description
    * * Display Name: Description
    * * SQL Data Type: nvarchar(MAX)
    */
    get Description(): string | null {
        return this.Get('Description');
    }
    set Description(value: string | null) {
        this.Set('Description', value);
    }

    /**
    * * Field Name: Level
    * * Display Name: Level
    * * SQL Data Type: int
    * * Description: This role's own authority. A grant must be of a role whose Level is <= the grantor's MaxGrantableLevel.
    */
    get Level(): number {
        return this.Get('Level');
    }
    set Level(value: number) {
        this.Set('Level', value);
    }

    /**
    * * Field Name: MaxGrantableLevel
    * * Display Name: Max Grantable Level
    * * SQL Data Type: int
    * * Description: Highest Level this role may grant. Always <= Level.
    */
    get MaxGrantableLevel(): number {
        return this.Get('MaxGrantableLevel');
    }
    set MaxGrantableLevel(value: number) {
        this.Set('MaxGrantableLevel', value);
    }

    /**
    * * Field Name: CanInvite
    * * Display Name: Can Invite
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Holder may invite members into a space they belong to, inside their own subtree, at or below MaxGrantableLevel.
    */
    get CanInvite(): boolean {
        return this.Get('CanInvite');
    }
    set CanInvite(value: boolean) {
        this.Set('CanInvite', value);
    }

    /**
    * * Field Name: CanPromoteBand
    * * Display Name: Can Promote Band
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Holder may move an item from Team to Shared.
    */
    get CanPromoteBand(): boolean {
        return this.Get('CanPromoteBand');
    }
    set CanPromoteBand(value: boolean) {
        this.Set('CanPromoteBand', value);
    }

    /**
    * * Field Name: CanSeeTeamBand
    * * Display Name: Can See Team Band
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Holder may read Team-band items. Shared-band items do not need this flag.
    */
    get CanSeeTeamBand(): boolean {
        return this.Get('CanSeeTeamBand');
    }
    set CanSeeTeamBand(value: boolean) {
        this.Set('CanSeeTeamBand', value);
    }

    /**
    * * Field Name: IsOwnerRole
    * * Display Name: Is Owner Role
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: The role that defines ownership of a space. The engine reads the flag, not the name.
    */
    get IsOwnerRole(): boolean {
        return this.Get('IsOwnerRole');
    }
    set IsOwnerRole(value: boolean) {
        this.Set('IsOwnerRole', value);
    }

    /**
    * * Field Name: DisplayRank
    * * Display Name: Display Rank
    * * SQL Data Type: int
    * * Default Value: 0
    */
    get DisplayRank(): number {
        return this.Get('DisplayRank');
    }
    set DisplayRank(value: number) {
        this.Set('DisplayRank', value);
    }

    /**
    * * Field Name: IsActive
    * * Display Name: Is Active
    * * SQL Data Type: bit
    * * Default Value: 1
    */
    get IsActive(): boolean {
        return this.Get('IsActive');
    }
    set IsActive(value: boolean) {
        this.Set('IsActive', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: CanContribute
    * * Display Name: Can Contribute
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: 1 if the role may contribute content (create, update, or post items, tasks, and messages); 0 for read-only roles.
    */
    get CanContribute(): boolean {
        return this.Get('CanContribute');
    }
    set CanContribute(value: boolean) {
        this.Set('CanContribute', value);
    }
}


/**
 * MJ_BizApps_Collaboration: Space Type Status - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceTypeStatus
 * * Base View: vwSpaceTypeStatus
 * * @description A status a space type offers its spaces: Active, Paused, Closed and Archived ship for every type; a type may add its own. A space is in exactly one of its type's statuses (Space.StatusID) and may only choose among them. The attributes say what a space in the status allows; the type's driver may still refuse a change.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Type Status')
export class mjBizAppsCollaborationSpaceTypeStatusEntity extends BaseEntity<mjBizAppsCollaborationSpaceTypeStatusEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Type Status record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Type Status record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceTypeStatusEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Type Status entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Code: Code cannot be empty or consist only of whitespace
    * * Table-Level: A record must either be marked as terminal or allow changes afterward; both options cannot be disabled at the same time.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateCodeNotEmpty(result);
        this.ValidateIsTerminalOrCanChangeAfter(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Code cannot be empty or consist only of whitespace
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateCodeNotEmpty(result: ValidationResult) {
    	if (this.Code == null || this.Code.trim().length === 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"Code",
    			"Code cannot be empty or consist only of whitespace.",
    			this.Code,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * A record must either be marked as terminal or allow changes afterward; both options cannot be disabled at the same time.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateIsTerminalOrCanChangeAfter(result: ValidationResult) {
    	if (!this.IsTerminal && !this.CanChangeAfter) {
    		result.Errors.push(new ValidationErrorInfo(
    			"IsTerminal",
    			"Either IsTerminal or CanChangeAfter must be enabled.",
    			this.IsTerminal,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceTypeID
    * * Display Name: Space Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
    * * Description: The type this status belongs to.
    */
    get SpaceTypeID(): string {
        return this.Get('SpaceTypeID');
    }
    set SpaceTypeID(value: string) {
        this.Set('SpaceTypeID', value);
    }

    /**
    * * Field Name: Code
    * * Display Name: Code
    * * SQL Data Type: nvarchar(40)
    * * Description: The status's key within its type: active, paused, closed, archived, or a type's own.
    */
    get Code(): string {
        return this.Get('Code');
    }
    set Code(value: string) {
        this.Set('Code', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(100)
    * * Description: What the status is called on screen.
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Sequence
    * * Display Name: Sequence
    * * SQL Data Type: int
    * * Description: The definitive order of the type's statuses, for display and for the rule that a terminal status may only move forward.
    */
    get Sequence(): number {
        return this.Get('Sequence');
    }
    set Sequence(value: number) {
        this.Set('Sequence', value);
    }

    /**
    * * Field Name: IsDefault
    * * Display Name: Is Default
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: The status a new space of the type starts in; one per type.
    */
    get IsDefault(): boolean {
        return this.Get('IsDefault');
    }
    set IsDefault(value: boolean) {
        this.Set('IsDefault', value);
    }

    /**
    * * Field Name: ReadOnly
    * * Display Name: Read Only
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Members may read but not post, upload, assign or edit while the space is in this status.
    */
    get ReadOnly(): boolean {
        return this.Get('ReadOnly');
    }
    set ReadOnly(value: boolean) {
        this.Set('ReadOnly', value);
    }

    /**
    * * Field Name: Visible
    * * Display Name: Visible
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: The space is listed and reachable by its members; off hides it from everyone but its owner and staff.
    */
    get Visible(): boolean {
        return this.Get('Visible');
    }
    set Visible(value: boolean) {
        this.Set('Visible', value);
    }

    /**
    * * Field Name: AgentRetrieval
    * * Display Name: Agent Retrieval
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: An agent may quote the space's material while it is in this status.
    */
    get AgentRetrieval(): boolean {
        return this.Get('AgentRetrieval');
    }
    set AgentRetrieval(value: boolean) {
        this.Set('AgentRetrieval', value);
    }

    /**
    * * Field Name: CanChangeAfter
    * * Display Name: Can Change After
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: Once a space reaches this status it may still move to another; off freezes it there. A frozen status must be terminal.
    */
    get CanChangeAfter(): boolean {
        return this.Get('CanChangeAfter');
    }
    set CanChangeAfter(value: boolean) {
        this.Set('CanChangeAfter', value);
    }

    /**
    * * Field Name: NotifyMembersOnEnter
    * * Display Name: Notify Members On Enter
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Entering this status sends the space's "status changed" notice, one per member, through MJ's notification chain.
    */
    get NotifyMembersOnEnter(): boolean {
        return this.Get('NotifyMembersOnEnter');
    }
    set NotifyMembersOnEnter(value: boolean) {
        this.Set('NotifyMembersOnEnter', value);
    }

    /**
    * * Field Name: IsTerminal
    * * Display Name: Is Terminal
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Entering this status stamps Space.ClosedAt; retention and the closed views count from it. From a terminal status a space may move only to a higher Sequence, never back to an open one.
    */
    get IsTerminal(): boolean {
        return this.Get('IsTerminal');
    }
    set IsTerminal(value: boolean) {
        this.Set('IsTerminal', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: SpaceType
    * * Display Name: Space Type
    * * SQL Data Type: nvarchar(200)
    */
    get SpaceType(): string | null {
        return this.Get('SpaceType');
    }
}


/**
 * Collaboration's settings shape (MJ_BizApps_Collaboration: Space Types.Configuration and Spaces.Configuration): one shape at
 * every level, the app's, a type's and a space's, resolved most-specific-first within SpaceOverridable (D20). The source of truth
 * is packages/Core/src/configuration.ts; this copy is what CodeGen reads, and it holds types only: CodeGen inlines it into the
 * generated entities file once per field that names it, so a function or a constant here would be declared twice.
 */

/** D27's seven kinds of thing a grant can offer (packages/Core/src/grants.ts). */
export type mjBizAppsCollaborationSpaceTypeEntity_GrantKind = 'Agent' | 'Action' | 'Query' | 'View' | 'Dashboard' | 'Component' | 'KnowledgeSource';

export type mjBizAppsCollaborationSpaceTypeEntity_ConfigurationValue =
    | string
    | number
    | boolean
    | null
    | mjBizAppsCollaborationSpaceTypeEntity_ConfigurationValue[]
    | { [key: string]: mjBizAppsCollaborationSpaceTypeEntity_ConfigurationValue };

/** Per-root delivery principal configuration (CA-4). */
export interface mjBizAppsCollaborationSpaceTypeEntity_DeliveryPrincipalConfig {
    UserID?: string | null;
    AllowedPrincipalUserIDs?: string[];
    AllowFallbackToCaller?: false;
}

/**
 * The single typed settings shape for BizApps Collaboration at every level
 * (App, SpaceType, Space, SubSpace).
 */
export interface mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings {
    /** Target storage account ID for file uploads. Resolves hierarchically. */
    StorageAccountID?: string | null;
    /** Chat behavior rules. */
    Chats?: {
        /** Who may start a chat. Default 'Anyone': anyone whose seat can post (a guest who can't post can't start one either). 'Owners' narrows it to owners. */
        WhoCanStart?: 'Anyone' | 'Owners';
        /** Who may post writes in space chats (non-loosening narrowing across Type -> Root -> Space). Default 'Contributors'. */
        WhoCanWrite?: 'Contributors' | 'TeamOnly' | 'Owners';
        /** When an agent replies. Default 'MentionOrOneToOne'. */
        AgentReplyMode?: 'MentionOrOneToOne' | 'MentionOnly' | 'Always';
        /** The choice preselected when someone is added to an existing chat. Default 'None'. */
        HistoryOnAdd?: 'None' | 'All' | 'Since';
    };
    /** Agent inheritance rules. */
    Agents?: {
        /** How this level's SpaceAgent rows combine with the list above. Default 'Extend'. */
        ListMode?: 'Extend' | 'Replace';
        /** When true, action grants with server-side bindings are exposed to space agents with hidden bound params stripped (CX-3). */
        EnableBoundActionGrants?: boolean;
    };
    /** Per-root delivery principal configuration (CA-4). */
    DeliveryPrincipal?: mjBizAppsCollaborationSpaceTypeEntity_DeliveryPrincipalConfig;
    /** Word overrides, e.g. { Tabs: { Library: 'Papers', People: 'Members' } }. */
    Labels?: {
        Tabs?: Record<string, string>;
    };
    /** Types that may be created under a space of this type. */
    Children?: {
        AllowedTypeCodes?: string[];
        MaxOpen?: number;
    };
    /** Dotted keys a space may override, for example 'StorageAccountID', 'Chats.WhoCanStart'. */
    SpaceOverridable?: string[];
    /** Who a type seats (item 142). 'StaffOnly' lets the type carry grants of a view, query or component; absent means 'StaffAndParticipants', which fails closed. A type's key; a space may not set it. */
    Seats?: {
        Audience?: 'StaffOnly' | 'StaffAndParticipants';
    };
    /** How this level's grants of each kind combine with the level above (D30). Default 'Extend'. */
    Grants?: Partial<Record<mjBizAppsCollaborationSpaceTypeEntity_GrantKind, { ListMode?: 'Extend' | 'Replace' }>>;
    /** The entities a type's participants may read through an anchor (D28). A type's declaration; a space has none. */
    DataReach?: mjBizAppsCollaborationSpaceTypeEntity_DataReachDeclaration[];
    /** Behavior switches that the type's own drivers read, keyed by app. */
    Extensions?: Record<string, Record<string, mjBizAppsCollaborationSpaceTypeEntity_ConfigurationValue>>;
}

/** One entity a type's participants may read, by a path to an anchor role (D28). */
export interface mjBizAppsCollaborationSpaceTypeEntity_DataReachDeclaration {
    /** The MJ entity name. */
    Entity: string;
    /** A column of Entity, or one foreign-key hop: 'MemberID.ChapterID'. */
    Path: string;
    AnchorRole: string;
    Band: 'Team' | 'Shared';
    /** The allow-list of fields participants may read. */
    Fields: string[];
}

export interface mjBizAppsCollaborationSpaceTypeEntity_ISpaceRules extends mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings {}
export interface mjBizAppsCollaborationSpaceTypeEntity_ISpaceTypeConfiguration extends mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings {}
export interface mjBizAppsCollaborationSpaceTypeEntity_ISpaceConfiguration extends mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings {}

/**
 * MJ_BizApps_Collaboration: Space Types - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: SpaceType
 * * Base View: vwSpaceTypes
 * * @description Kind of space: vocabulary, which panels are on, retention and agent defaults, and how outsiders join. Behavior lives in these columns, not in code branched on the name.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Space Types')
export class mjBizAppsCollaborationSpaceTypeEntity extends BaseEntity<mjBizAppsCollaborationSpaceTypeEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Space Types record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Space Types record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceTypeEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Space Types entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * MemberCap: Member cap must be greater than zero when specified
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateMemberCapGreaterThanZero(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Member cap must be greater than zero when specified
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateMemberCapGreaterThanZero(result: ValidationResult) {
    	if (this.MemberCap != null && this.MemberCap <= 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"MemberCap",
    			"Member cap must be greater than zero.",
    			this.MemberCap,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: Code
    * * Display Name: Code
    * * SQL Data Type: nvarchar(40)
    * * Description: Stable metadata key. The engine does not branch on it.
    */
    get Code(): string {
        return this.Get('Code');
    }
    set Code(value: string) {
        this.Set('Code', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(200)
    * * Description: Display name of the type.
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Description
    * * Display Name: Description
    * * SQL Data Type: nvarchar(MAX)
    */
    get Description(): string | null {
        return this.Get('Description');
    }
    set Description(value: string | null) {
        this.Set('Description', value);
    }

    /**
    * * Field Name: Vocabulary
    * * Display Name: Vocabulary
    * * SQL Data Type: nvarchar(50)
    * * Description: Human noun for spaces of this type (workspace, committee, cohort, community). Open set.
    */
    get Vocabulary(): string {
        return this.Get('Vocabulary');
    }
    set Vocabulary(value: string) {
        this.Set('Vocabulary', value);
    }

    /**
    * * Field Name: Discoverability
    * * Display Name: Discoverability
    * * SQL Data Type: nvarchar(20)
    * * Default Value: Hidden
    * * Value List Type: List
    * * Possible Values 
    *   * Hidden
    *   * Listed
    *   * Open
    * * Description: Hidden, Listed, or Open. Modelled now; the community surface that uses Listed and Open is a later release.
    */
    get Discoverability(): 'Hidden' | 'Listed' | 'Open' {
        return this.Get('Discoverability');
    }
    set Discoverability(value: 'Hidden' | 'Listed' | 'Open') {
        this.Set('Discoverability', value);
    }

    /**
    * * Field Name: JoinMode
    * * Display Name: Join Mode
    * * SQL Data Type: nvarchar(20)
    * * Default Value: InviteOnly
    * * Value List Type: List
    * * Possible Values 
    *   * InviteOnly
    *   * RequestToJoin
    *   * SelfServe
    * * Description: InviteOnly, RequestToJoin, or SelfServe.
    */
    get JoinMode(): 'InviteOnly' | 'RequestToJoin' | 'SelfServe' {
        return this.Get('JoinMode');
    }
    set JoinMode(value: 'InviteOnly' | 'RequestToJoin' | 'SelfServe') {
        this.Set('JoinMode', value);
    }

    /**
    * * Field Name: MessagingPanel
    * * Display Name: Messaging Panel
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: Conversation panel is on for spaces of this type.
    */
    get MessagingPanel(): boolean {
        return this.Get('MessagingPanel');
    }
    set MessagingPanel(value: boolean) {
        this.Set('MessagingPanel', value);
    }

    /**
    * * Field Name: LibraryPanel
    * * Display Name: Library Panel
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: File library panel is on.
    */
    get LibraryPanel(): boolean {
        return this.Get('LibraryPanel');
    }
    set LibraryPanel(value: boolean) {
        this.Set('LibraryPanel', value);
    }

    /**
    * * Field Name: WorkPanel
    * * Display Name: Work Panel
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Task / work panel is on.
    */
    get WorkPanel(): boolean {
        return this.Get('WorkPanel');
    }
    set WorkPanel(value: boolean) {
        this.Set('WorkPanel', value);
    }

    /**
    * * Field Name: DefaultAgentRetrieval
    * * Display Name: Default Agent Retrieval
    * * SQL Data Type: nvarchar(30)
    * * Default Value: Included
    * * Value List Type: List
    * * Possible Values 
    *   * ExcludedEntirely
    *   * ExcludedFromParentScope
    *   * Included
    * * Description: Default AgentRetrieval for a new space of this type.
    */
    get DefaultAgentRetrieval(): 'ExcludedEntirely' | 'ExcludedFromParentScope' | 'Included' {
        return this.Get('DefaultAgentRetrieval');
    }
    set DefaultAgentRetrieval(value: 'ExcludedEntirely' | 'ExcludedFromParentScope' | 'Included') {
        this.Set('DefaultAgentRetrieval', value);
    }

    /**
    * * Field Name: DefaultBand
    * * Display Name: Default Band
    * * SQL Data Type: nvarchar(20)
    * * Default Value: Team
    * * Value List Type: List
    * * Possible Values 
    *   * Shared
    *   * Team
    * * Description: Default Team or Shared band for a new item in a space of this type.
    */
    get DefaultBand(): 'Shared' | 'Team' {
        return this.Get('DefaultBand');
    }
    set DefaultBand(value: 'Shared' | 'Team') {
        this.Set('DefaultBand', value);
    }

    /**
    * * Field Name: InviteApproval
    * * Display Name: Invite Approval
    * * SQL Data Type: nvarchar(20)
    * * Default Value: Approve
    * * Value List Type: List
    * * Possible Values 
    *   * Approve
    *   * AutoApprove
    * * Description: Approve: a new member stays Invited until an owner of the space sets them Active. AutoApprove: the server creates the member Active. The invited person does not activate themselves.
    */
    get InviteApproval(): 'Approve' | 'AutoApprove' {
        return this.Get('InviteApproval');
    }
    set InviteApproval(value: 'Approve' | 'AutoApprove') {
        this.Set('InviteApproval', value);
    }

    /**
    * * Field Name: MemberCap
    * * Display Name: Member Cap
    * * SQL Data Type: int
    * * Description: Maximum members in one space of this type. Null means no cap.
    */
    get MemberCap(): number | null {
        return this.Get('MemberCap');
    }
    set MemberCap(value: number | null) {
        this.Set('MemberCap', value);
    }

    /**
    * * Field Name: DisplayRank
    * * Display Name: Display Rank
    * * SQL Data Type: int
    * * Default Value: 0
    */
    get DisplayRank(): number {
        return this.Get('DisplayRank');
    }
    set DisplayRank(value: number) {
        this.Set('DisplayRank', value);
    }

    /**
    * * Field Name: IsActive
    * * Display Name: Is Active
    * * SQL Data Type: bit
    * * Default Value: 1
    */
    get IsActive(): boolean {
        return this.Get('IsActive');
    }
    set IsActive(value: boolean) {
        this.Set('IsActive', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: DefaultAllowParentAssignees
    * * Display Name: Default Allow Parent Assignees
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: Default AllowParentAssignees setting for new spaces of this type.
    */
    get DefaultAllowParentAssignees(): boolean {
        return this.Get('DefaultAllowParentAssignees');
    }
    set DefaultAllowParentAssignees(value: boolean) {
        this.Set('DefaultAllowParentAssignees', value);
    }

    /**
    * * Field Name: IconClass
    * * Display Name: Icon Class
    * * SQL Data Type: nvarchar(100)
    * * Description: Font Awesome icon class representing the space type (e.g., fa-solid fa-compass).
    */
    get IconClass(): string | null {
        return this.Get('IconClass');
    }
    set IconClass(value: string | null) {
        this.Set('IconClass', value);
    }

    /**
    * * Field Name: Color
    * * Display Name: Color
    * * SQL Data Type: nvarchar(50)
    * * Description: Hex color code representing the space type (e.g., #0076b6).
    */
    get Color(): string | null {
        return this.Get('Color');
    }
    set Color(value: string | null) {
        this.Set('Color', value);
    }

    /**
    * * Field Name: ServerDriverClass
    * * Display Name: Server Driver Class
    * * SQL Data Type: nvarchar(255)
    */
    get ServerDriverClass(): string | null {
        return this.Get('ServerDriverClass');
    }
    set ServerDriverClass(value: string | null) {
        this.Set('ServerDriverClass', value);
    }

    /**
    * * Field Name: UIDriverClass
    * * Display Name: UI Driver Class
    * * SQL Data Type: nvarchar(255)
    */
    get UIDriverClass(): string | null {
        return this.Get('UIDriverClass');
    }
    set UIDriverClass(value: string | null) {
        this.Set('UIDriverClass', value);
    }

    /**
    * * Field Name: SpaceExtensionEntity
    * * Display Name: Space Extension Entity
    * * SQL Data Type: nvarchar(255)
    */
    get SpaceExtensionEntity(): string | null {
        return this.Get('SpaceExtensionEntity');
    }
    set SpaceExtensionEntity(value: string | null) {
        this.Set('SpaceExtensionEntity', value);
    }

    /**
    * * Field Name: Configuration
    * * Display Name: Configuration
    * * SQL Data Type: nvarchar(MAX)
    * * JSON Type: mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings
    */
    get Configuration(): string | null {
        return this.Get('Configuration');
    }
    set Configuration(value: string | null) {
        this.Set('Configuration', value);
    }

    /**
    * Typed accessor for Configuration — a live view of the parsed JSON as mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings.
    * Edits made through it, at any depth (`obj.a.b = 1`, `arr.push(x)`, `delete obj.k`), update the
    * underlying Configuration field, so it becomes dirty and Save() persists them. If the raw value changes by
    * any other route (Load, Set, revert) the next read re-parses, and objects obtained earlier are
    * detached: writing through one throws. To clone, structuredClone or postMessage the value use
    * ToPlainJSON() from @memberjunction/core.
    */
    get ConfigurationObject(): mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings | null {
        return this.GetJSONFieldObject<mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings>('Configuration');
    }
    set ConfigurationObject(value: mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings | null) {
        this.SetJSONFieldObject<mjBizAppsCollaborationSpaceTypeEntity_CollaborationSettings>('Configuration', value);
    }

    /**
    * * Field Name: TargetApplicationID
    * * Display Name: Target Application ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Applications (vwApplications.ID)
    * * Description: Optional target MJ Application ID that invited users land in for spaces of this type. NULL defaults to the Collaboration application.
    */
    get TargetApplicationID(): string | null {
        return this.Get('TargetApplicationID');
    }
    set TargetApplicationID(value: string | null) {
        this.Set('TargetApplicationID', value);
    }

    /**
    * * Field Name: TargetApplication
    * * Display Name: Target Application
    * * SQL Data Type: nvarchar(100)
    */
    get TargetApplication(): string | null {
        return this.Get('TargetApplication');
    }
}


/**
 * Collaboration's settings shape (MJ_BizApps_Collaboration: Space Types.Configuration and Spaces.Configuration): one shape at
 * every level, the app's, a type's and a space's, resolved most-specific-first within SpaceOverridable (D20). The source of truth
 * is packages/Core/src/configuration.ts; this copy is what CodeGen reads, and it holds types only: CodeGen inlines it into the
 * generated entities file once per field that names it, so a function or a constant here would be declared twice.
 */

/** D27's seven kinds of thing a grant can offer (packages/Core/src/grants.ts). */
export type mjBizAppsCollaborationSpaceEntity_GrantKind = 'Agent' | 'Action' | 'Query' | 'View' | 'Dashboard' | 'Component' | 'KnowledgeSource';

export type mjBizAppsCollaborationSpaceEntity_ConfigurationValue =
    | string
    | number
    | boolean
    | null
    | mjBizAppsCollaborationSpaceEntity_ConfigurationValue[]
    | { [key: string]: mjBizAppsCollaborationSpaceEntity_ConfigurationValue };

/** Per-root delivery principal configuration (CA-4). */
export interface mjBizAppsCollaborationSpaceEntity_DeliveryPrincipalConfig {
    UserID?: string | null;
    AllowedPrincipalUserIDs?: string[];
    AllowFallbackToCaller?: false;
}

/**
 * The single typed settings shape for BizApps Collaboration at every level
 * (App, SpaceType, Space, SubSpace).
 */
export interface mjBizAppsCollaborationSpaceEntity_CollaborationSettings {
    /** Target storage account ID for file uploads. Resolves hierarchically. */
    StorageAccountID?: string | null;
    /** Chat behavior rules. */
    Chats?: {
        /** Who may start a chat. Default 'Anyone': anyone whose seat can post (a guest who can't post can't start one either). 'Owners' narrows it to owners. */
        WhoCanStart?: 'Anyone' | 'Owners';
        /** Who may post writes in space chats (non-loosening narrowing across Type -> Root -> Space). Default 'Contributors'. */
        WhoCanWrite?: 'Contributors' | 'TeamOnly' | 'Owners';
        /** When an agent replies. Default 'MentionOrOneToOne'. */
        AgentReplyMode?: 'MentionOrOneToOne' | 'MentionOnly' | 'Always';
        /** The choice preselected when someone is added to an existing chat. Default 'None'. */
        HistoryOnAdd?: 'None' | 'All' | 'Since';
    };
    /** Agent inheritance rules. */
    Agents?: {
        /** How this level's SpaceAgent rows combine with the list above. Default 'Extend'. */
        ListMode?: 'Extend' | 'Replace';
        /** When true, action grants with server-side bindings are exposed to space agents with hidden bound params stripped (CX-3). */
        EnableBoundActionGrants?: boolean;
    };
    /** Per-root delivery principal configuration (CA-4). */
    DeliveryPrincipal?: mjBizAppsCollaborationSpaceEntity_DeliveryPrincipalConfig;
    /** Word overrides, e.g. { Tabs: { Library: 'Papers', People: 'Members' } }. */
    Labels?: {
        Tabs?: Record<string, string>;
    };
    /** Types that may be created under a space of this type. */
    Children?: {
        AllowedTypeCodes?: string[];
        MaxOpen?: number;
    };
    /** Dotted keys a space may override, for example 'StorageAccountID', 'Chats.WhoCanStart'. */
    SpaceOverridable?: string[];
    /** Who a type seats (item 142). 'StaffOnly' lets the type carry grants of a view, query or component; absent means 'StaffAndParticipants', which fails closed. A type's key; a space may not set it. */
    Seats?: {
        Audience?: 'StaffOnly' | 'StaffAndParticipants';
    };
    /** How this level's grants of each kind combine with the level above (D30). Default 'Extend'. */
    Grants?: Partial<Record<mjBizAppsCollaborationSpaceEntity_GrantKind, { ListMode?: 'Extend' | 'Replace' }>>;
    /** The entities a type's participants may read through an anchor (D28). A type's declaration; a space has none. */
    DataReach?: mjBizAppsCollaborationSpaceEntity_DataReachDeclaration[];
    /** Behavior switches that the type's own drivers read, keyed by app. */
    Extensions?: Record<string, Record<string, mjBizAppsCollaborationSpaceEntity_ConfigurationValue>>;
}

/** One entity a type's participants may read, by a path to an anchor role (D28). */
export interface mjBizAppsCollaborationSpaceEntity_DataReachDeclaration {
    /** The MJ entity name. */
    Entity: string;
    /** A column of Entity, or one foreign-key hop: 'MemberID.ChapterID'. */
    Path: string;
    AnchorRole: string;
    Band: 'Team' | 'Shared';
    /** The allow-list of fields participants may read. */
    Fields: string[];
}

export interface mjBizAppsCollaborationSpaceEntity_ISpaceRules extends mjBizAppsCollaborationSpaceEntity_CollaborationSettings {}
export interface mjBizAppsCollaborationSpaceEntity_ISpaceTypeConfiguration extends mjBizAppsCollaborationSpaceEntity_CollaborationSettings {}
export interface mjBizAppsCollaborationSpaceEntity_ISpaceConfiguration extends mjBizAppsCollaborationSpaceEntity_CollaborationSettings {}

/**
 * MJ_BizApps_Collaboration: Spaces - strongly typed entity sub-class
 * * Schema: __mj_BizAppsCollaboration
 * * Base Table: Space
 * * Base View: vwSpaces
 * * @description The container. Permission boundary and agent retrieval boundary, as a tree: one root per relationship, sub-spaces for the work inside it.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Collaboration: Spaces')
export class mjBizAppsCollaborationSpaceEntity extends BaseEntity<mjBizAppsCollaborationSpaceEntityType> {
    /**
    * Loads the MJ_BizApps_Collaboration: Spaces record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Collaboration: Spaces record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsCollaborationSpaceEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Collaboration: Spaces entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: When both a start date and a closed date are provided, the closed date must be on or after the start date.
    * * Table-Level: A record cannot be its own parent; if a parent is specified, it must be different from the record's own ID.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateClosedAtOnOrAfterStartedAt(result);
        this.ValidateParentIDNotEqualToID(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * When both a start date and a closed date are provided, the closed date must be on or after the start date.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateClosedAtOnOrAfterStartedAt(result: ValidationResult) {
    	if (this.StartedAt != null && this.ClosedAt != null && this.ClosedAt < this.StartedAt) {
    		result.Errors.push(new ValidationErrorInfo(
    			"ClosedAt",
    			"Closed date must be on or after the start date.",
    			this.ClosedAt,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * A record cannot be its own parent; if a parent is specified, it must be different from the record's own ID.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateParentIDNotEqualToID(result: ValidationResult) {
    	if (this.ParentID != null && UUIDsEqual(this.ParentID, this.ID)) {
    		result.Errors.push(new ValidationErrorInfo(
    			"ParentID",
    			"A record cannot be its own parent.",
    			this.ParentID,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: SpaceTypeID
    * * Display Name: Space Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Types (vwSpaceTypes.ID)
    */
    get SpaceTypeID(): string {
        return this.Get('SpaceTypeID');
    }
    set SpaceTypeID(value: string) {
        this.Set('SpaceTypeID', value);
    }

    /**
    * * Field Name: ParentID
    * * Display Name: Parent ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Spaces (vwSpaces.ID)
    * * Description: Parent space. Null on a root. It does not carry the IsHierarchy flag, so CodeGen emits no path columns.
    */
    get ParentID(): string | null {
        return this.Get('ParentID');
    }
    set ParentID(value: string | null) {
        this.Set('ParentID', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(200)
    * * Description: Designated name of the space.
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Description
    * * Display Name: Description
    * * SQL Data Type: nvarchar(MAX)
    */
    get Description(): string | null {
        return this.Get('Description');
    }
    set Description(value: string | null) {
        this.Set('Description', value);
    }

    /**
    * * Field Name: OwnerID
    * * Display Name: Owner ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Users (vwUsers.ID)
    * * Description: MJ user who owns the space.
    */
    get OwnerID(): string {
        return this.Get('OwnerID');
    }
    set OwnerID(value: string) {
        this.Set('OwnerID', value);
    }

    /**
    * * Field Name: InheritsMembership
    * * Display Name: Inherits Membership
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: 1: members of this space are members of its descendants. 0: this sub-space keeps its own roster.
    */
    get InheritsMembership(): boolean {
        return this.Get('InheritsMembership');
    }
    set InheritsMembership(value: boolean) {
        this.Set('InheritsMembership', value);
    }

    /**
    * * Field Name: AgentRetrieval
    * * Display Name: Agent Retrieval
    * * SQL Data Type: nvarchar(30)
    * * Default Value: Included
    * * Value List Type: List
    * * Possible Values 
    *   * ExcludedEntirely
    *   * ExcludedFromParentScope
    *   * Included
    * * Description: Included, ExcludedFromParentScope, or ExcludedEntirely. A human may read a space that no agent may quote.
    */
    get AgentRetrieval(): 'ExcludedEntirely' | 'ExcludedFromParentScope' | 'Included' {
        return this.Get('AgentRetrieval');
    }
    set AgentRetrieval(value: 'ExcludedEntirely' | 'ExcludedFromParentScope' | 'Included') {
        this.Set('AgentRetrieval', value);
    }

    /**
    * * Field Name: StartedAt
    * * Display Name: Started At
    * * SQL Data Type: datetimeoffset
    * * Description: When this space (usually a sub-space) started. The root outlives its children.
    */
    get StartedAt(): Date | null {
        return this.Get('StartedAt');
    }
    set StartedAt(value: Date | null) {
        this.Set('StartedAt', value);
    }

    /**
    * * Field Name: ClosedAt
    * * Display Name: Closed At
    * * SQL Data Type: datetimeoffset
    * * Description: When this space closed. Closure is a timestamp on the sub-space, not a delete of the root.
    */
    get ClosedAt(): Date | null {
        return this.Get('ClosedAt');
    }
    set ClosedAt(value: Date | null) {
        this.Set('ClosedAt', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: AllowParentAssignees
    * * Display Name: Allow Parent Assignees
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: 1 if participants in this space may assign people seated on ancestor spaces whose membership reaches this space; 0 to restrict assignment to seats in this space or below. Only staff may change this switch.
    */
    get AllowParentAssignees(): boolean {
        return this.Get('AllowParentAssignees');
    }
    set AllowParentAssignees(value: boolean) {
        this.Set('AllowParentAssignees', value);
    }

    /**
    * * Field Name: PlannedCloseAt
    * * Display Name: Planned Close At
    * * SQL Data Type: datetimeoffset
    * * Description: Target or planned close date/time for the space. Actual closure is recorded in ClosedAt.
    */
    get PlannedCloseAt(): Date | null {
        return this.Get('PlannedCloseAt');
    }
    set PlannedCloseAt(value: Date | null) {
        this.Set('PlannedCloseAt', value);
    }

    /**
    * * Field Name: IconClass
    * * Display Name: Icon Class
    * * SQL Data Type: nvarchar(100)
    * * Description: Font Awesome icon class representing the space (e.g., fa-solid fa-folder-tree, fa-solid fa-briefcase). Overrides SpaceType.IconClass if set.
    */
    get IconClass(): string | null {
        return this.Get('IconClass');
    }
    set IconClass(value: string | null) {
        this.Set('IconClass', value);
    }

    /**
    * * Field Name: Color
    * * Display Name: Color
    * * SQL Data Type: nvarchar(50)
    * * Description: Hex color code representing the space (e.g., #0076b6, #10b981). Overrides SpaceType.Color if set.
    */
    get Color(): string | null {
        return this.Get('Color');
    }
    set Color(value: string | null) {
        this.Set('Color', value);
    }

    /**
    * * Field Name: BackgroundImageURL
    * * Display Name: Background Image URL
    * * SQL Data Type: nvarchar(1000)
    * * Description: URL of an optional hero banner or background image displayed in the space header and overview.
    */
    get BackgroundImageURL(): string | null {
        return this.Get('BackgroundImageURL');
    }
    set BackgroundImageURL(value: string | null) {
        this.Set('BackgroundImageURL', value);
    }

    /**
    * * Field Name: Configuration
    * * Display Name: Configuration
    * * SQL Data Type: nvarchar(MAX)
    * * JSON Type: mjBizAppsCollaborationSpaceEntity_CollaborationSettings
    */
    get Configuration(): string | null {
        return this.Get('Configuration');
    }
    set Configuration(value: string | null) {
        this.Set('Configuration', value);
    }

    /**
    * Typed accessor for Configuration — a live view of the parsed JSON as mjBizAppsCollaborationSpaceEntity_CollaborationSettings.
    * Edits made through it, at any depth (`obj.a.b = 1`, `arr.push(x)`, `delete obj.k`), update the
    * underlying Configuration field, so it becomes dirty and Save() persists them. If the raw value changes by
    * any other route (Load, Set, revert) the next read re-parses, and objects obtained earlier are
    * detached: writing through one throws. To clone, structuredClone or postMessage the value use
    * ToPlainJSON() from @memberjunction/core.
    */
    get ConfigurationObject(): mjBizAppsCollaborationSpaceEntity_CollaborationSettings | null {
        return this.GetJSONFieldObject<mjBizAppsCollaborationSpaceEntity_CollaborationSettings>('Configuration');
    }
    set ConfigurationObject(value: mjBizAppsCollaborationSpaceEntity_CollaborationSettings | null) {
        this.SetJSONFieldObject<mjBizAppsCollaborationSpaceEntity_CollaborationSettings>('Configuration', value);
    }

    /**
    * * Field Name: StatusID
    * * Display Name: Status ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Collaboration: Space Type Status (vwSpaceTypeStatus.ID)
    * * Description: The status the space is in, one of its type's (SpaceTypeStatus). NULL until the server stamps it: then the type's default while ClosedAt is null, and the type's first terminal status once ClosedAt is set, as fnCollaborationSpaceStatuses derives it.
    */
    get StatusID(): string | null {
        return this.Get('StatusID');
    }
    set StatusID(value: string | null) {
        this.Set('StatusID', value);
    }

    /**
    * * Field Name: OrganizationID
    * * Display Name: Organization ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Common: Organizations (vwOrganizations.ID)
    * * Description: The organization this space belongs to, a MJ_BizApps_Common: Organizations row, or NULL for none. A space's tree is one organization: a sub-space carries its parent's, the value does not change once the space is saved, and a seat never reaches across a change of organization.
    */
    get OrganizationID(): string | null {
        return this.Get('OrganizationID');
    }
    set OrganizationID(value: string | null) {
        this.Set('OrganizationID', value);
    }

    /**
    * * Field Name: ImageURL
    * * Display Name: Image URL
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Optional square avatar/logo URL or 128x128 WebP data URI for the Space.
    */
    get ImageURL(): string | null {
        return this.Get('ImageURL');
    }
    set ImageURL(value: string | null) {
        this.Set('ImageURL', value);
    }

    /**
    * * Field Name: SpaceType
    * * Display Name: Space Type
    * * SQL Data Type: nvarchar(200)
    */
    get SpaceType(): string | null {
        return this.Get('SpaceType');
    }

    /**
    * * Field Name: Parent
    * * Display Name: Parent
    * * SQL Data Type: nvarchar(200)
    */
    get Parent(): string | null {
        return this.Get('Parent');
    }

    /**
    * * Field Name: Owner
    * * Display Name: Owner
    * * SQL Data Type: nvarchar(100)
    */
    get Owner(): string | null {
        return this.Get('Owner');
    }

    /**
    * * Field Name: Status
    * * Display Name: Status
    * * SQL Data Type: nvarchar(100)
    */
    get Status(): string | null {
        return this.Get('Status');
    }

    /**
    * * Field Name: Organization
    * * Display Name: Organization
    * * SQL Data Type: nvarchar(255)
    */
    get Organization(): string | null {
        return this.Get('Organization');
    }

    /**
    * * Field Name: RootParentID
    * * Display Name: Root Parent ID
    * * SQL Data Type: uniqueidentifier
    */
    get RootParentID(): string | null {
        return this.Get('RootParentID');
    }

    /**
    * * Field Name: ParentIDDepth
    * * Display Name: Parent ID Depth
    * * SQL Data Type: int
    */
    get ParentIDDepth(): number | null {
        return this.Get('ParentIDDepth');
    }

    /**
    * * Field Name: ParentIDPath
    * * Display Name: Parent ID Path
    * * SQL Data Type: nvarchar(MAX)
    */
    get ParentIDPath(): string | null {
        return this.Get('ParentIDPath');
    }

    /**
    * * Field Name: ParentIDIsLeaf
    * * Display Name: Parent ID Is Leaf
    * * SQL Data Type: bit
    */
    get ParentIDIsLeaf(): boolean | null {
        return this.Get('ParentIDIsLeaf');
    }

    /**
    * * Field Name: ParentIDChildCount
    * * Display Name: Parent ID Child Count
    * * SQL Data Type: int
    */
    get ParentIDChildCount(): number | null {
        return this.Get('ParentIDChildCount');
    }
}

export interface GraphQLExecutor {
    ExecuteGQL: (query: string, variables?: Record<string, string | number | boolean | null | undefined | object>) => Promise<Record<string, object | null | undefined>>;
}

export interface MintSpaceLinkInput {
    SpaceID: string;
    Email: string;
    RoleID: string;
}

export interface MintSpaceLinkPayload {
    Success: boolean;
    Sent?: boolean;
    RedemptionUrl?: string;
    /** On success: what happened (seated, Invited awaiting approval, already seated, whether a link went out). */
    Message?: string;
    ErrorMessage?: string;
}

export interface UploadSpaceFileInput {
    SpaceID: string;
    FileName: string;
    MimeType?: string;
    Base64Data: string;
    Folder?: string | null;
    /** The band the person chose. Left out, the space type's default applies. */
    Band?: 'Shared' | 'Team';
    /** When set, appends a new file version onto this existing SpaceItem instead of creating a new row. */
    SpaceItemID?: string | null;
    /** Optional change note stored on the new artifact version. */
    VersionNote?: string | null;
}

export interface UploadSpaceFilePayload {
    Success: boolean;
    ItemID?: string;
    FileID?: string;
    VersionNumber?: number;
    ErrorMessage?: string;
}

export interface PromoteSpaceNoteToDocGraphQLInput {
    SpaceID: string;
    NoteID?: string | null;
    Title?: string | null;
    Body?: string | null;
    Band?: 'Team' | 'Shared';
    Visibility?: 'Space' | 'Private';
    Folder?: string | null;
}

export interface PromoteSpaceNoteToDocGraphQLPayload {
    Success: boolean;
    SpaceItemID?: string;
    ArtifactID?: string;
    VersionID?: string;
    VersionNumber?: number;
    Title?: string;
    Band?: 'Team' | 'Shared';
    Visibility?: 'Space' | 'Private';
    Folder?: string | null;
    DelegateEntityID?: string;
    DelegateRecordID?: string;
    ArtifactTypeName?: string;
    ContentMode?: string;
    SourceNoteID?: string | null;
    ErrorCode?: string;
    ErrorMessage?: string;
}

export interface CreateSpaceTaskInput {
    SpaceID: string;
    Name: string;
    Band?: 'Team' | 'Shared';
}

export interface CreateSpaceTaskPayload {
    Success: boolean;
    TaskID?: string;
    ItemID?: string;
    ErrorMessage?: string;
}

export interface CreateSpaceMeetingInput {
    SpaceID: string;
    Name: string;
    StartsAt: string;
    EndsAt: string;
    TimeZone: string;
    Description?: string | null;
    TypeID?: string | null;
    LocationType?: 'Virtual' | 'InPerson' | 'Hybrid' | 'Phone';
    Location?: string | null;
    VideoJoinURL?: string | null;
    Visibility?: 'Standard' | 'Private';
}

export interface CreateSpaceMeetingPayload {
    Success: boolean;
    MeetingID?: string;
    LinkID?: string;
    ItemID?: string;
    Band?: 'Team' | 'Shared';
    ErrorMessage?: string;
}

export interface EnsureMeetingSpaceChatInput {
    SpaceID: string;
    MeetingID: string;
    MeetingName?: string | null;
    Visibility?: 'Standard' | 'Private';
}

export interface EnsureMeetingSpaceChatPayload {
    Success: boolean;
    SpaceChatID?: string;
    ConversationID?: string;
    Created?: boolean;
    ErrorMessage?: string;
}

export interface PostSpaceMessageGraphQLInput {
    SpaceID: string;
    Text: string;
    ConversationID?: string;
    ParentDetailID?: string;
}

export interface PostSpaceMessageGraphQLPayload {
    Success: boolean;
    DetailID?: string;
    ErrorMessage?: string;
}

export interface ExecuteSpaceChatTurnGraphQLInput {
    SpaceID: string;
    ConversationID: string;
    UserMessageID: string;
    AgentID?: string;
    Route?: string;
    RetrievalScope?: 'ThisSpace' | 'Subtree' | 'Everything';
    /**
     * Answer as soon as the reply row is written In-Progress, and send the run's progress and text to this session as it goes
     * (the messages MemberJunction's chat follows). Without it the call returns when the reply is final.
     */
    Background?: boolean;
}

export interface ExecuteSpaceChatTurnGraphQLPayload {
    Success: boolean;
    ReplyDetailIDs?: string[];
    AgentRunID?: string;
    QuotedCount?: number;
    AllowedItemNames?: string[];
    /** Candidate items in retrieval scope for the turn (sources-in-scope chips), as JSON. */
    CitationsJSON?: string;
    /** Validated in-reach source receipts persisted for the turn (supplied and cited), as JSON. */
    SourceReceiptsJSON?: string;
    /** The turn's tools (B20) as JSON: audience, actionIds, dataGrantNames, knowledgeSourceIds, withheld. */
    ToolsJSON?: string;
    ErrorMessage?: string;
}

export interface CreateSpaceConversationGraphQLInput {
    SpaceID: string;
    Name: string;
    Kind?: 'General' | 'Topic' | 'Private' | 'Assistant' | 'Direct';
    ParticipantUserID?: string;
}

export interface CreateSpaceConversationGraphQLPayload {
    Success: boolean;
    ConversationID?: string;
    SpaceChatID?: string;
    Name?: string;
    Kind?: string;
    ErrorMessage?: string;
}

/** The grant operations (B17, D29). `ValuesJSON` is a JSON object of the target's own parameters or properties; a value for a bound name is refused. */
export interface GrantRunGraphQLInput {
    SpaceID: string;
    GrantID: string;
    ValuesJSON?: string | null;
}

export interface GrantRunRowsGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    /** The rows, as a JSON array. */
    RowsJSON?: string;
    RowCount?: number;
}

export interface SpaceDashboardGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    DashboardID?: string;
    PropertiesJSON?: string;
}

/** `EnsureSpaceForRecord`: the space of a type anchored to a record, created the first time (sealed by default). Needs update rights on the record. */
export interface EnsureSpaceForRecordGraphQLInput {
    TypeCode: string;
    EntityName: string;
    RecordID: string;
    SpaceName?: string | null;
    AnchorRole?: string | null;
    InheritsMembership?: boolean | null;
    Details?: string | null;
    /** The organization a new top-level space belongs to. A sub-space takes its parent's. */
    OrganizationID?: string | null;
}

export interface EnsureSpaceForRecordGraphQLPayload {
    Success: boolean;
    SpaceID?: string;
    ErrorMessage?: string;
}

/** `GetSpaceConfiguration`: the space's effective configuration (B16), cut to the caller. `ConfigurationJSON` parses to Core's `EffectiveSpaceConfiguration`. */
export interface SpaceConfigurationGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    ConfigurationJSON?: string;
    CanSeeTeam: boolean;
    Full: boolean;
}

export interface SpaceChatHostRulesGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    AgentReplyMode: 'Always' | 'MentionOnly';
    AllowedAgentIDs: string[];
    DefaultAgentID?: string;
    DefaultAgentName?: string;
    AgentHistoryFrom?: string;
    CanStartConversation: boolean;
    AllowedConversationKinds: string[];
    /** The largest upload the host takes. */
    UploadMaxBytes?: number;
    /** Whether the host has a Decision model configured for multi-party chat routing. */
    DecisionRoutingAvailable?: boolean;
    MentionPeople: {
        ID: string;
        Name: string;
        Email?: string;
    }[];
}


const CREATE_SPACE_CONVERSATION_MUTATION = `
mutation CreateSpaceConversation($input: CreateSpaceConversationInput!) {
    CreateSpaceConversation(input: $input) {
        Success
        ConversationID
        SpaceChatID
        Name
        Kind
        ErrorMessage
    }
}
`;

/** What closing a space would do, read from the server. */
export interface CloseConsequenceGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    /** ReadOnly, ReadOnlyWithAgent or None. */
    /** The status the close moves the space to (its type's first terminal status), by code and name; absent for a type with no statuses. */
    StatusCode?: string;
    StatusName?: string;
    /** What that status allows. */
    ReadOnly?: boolean;
    Visible?: boolean;
    AgentRetrieval?: boolean;
    KeeperUserID?: string;
    KeeperName?: string;
    KeeperCanReopen?: boolean;
}

/** A new space: its type, its name, and the subtype's own columns by field name. */
export interface CreateSpaceGraphQLInput {
    TypeID: string;
    Name: string;
    Description?: string;
    /** The parent, for a sub-space; absent for a top-level space. */
    ParentID?: string;
    /** D22: whether a sub-space's members come from its parent. Read only with a parent. */
    InheritsMembership?: boolean;
    /** Optional Font Awesome icon class overriding the space type default. */
    IconClass?: string | null;
    /** Optional accent hex color overriding the space type default. */
    Color?: string | null;
    /** Optional square avatar/logo URL or 128x128 WebP data URI. */
    ImageURL?: string | null;
    /** Optional hero banner or background image URL. */
    BackgroundImageURL?: string | null;
    /** The organization a top-level space belongs to. A sub-space takes its parent's. */
    OrganizationID?: string;
    Details?: Record<string, {} | null | undefined>;
}

export interface CreateSpaceGraphQLPayload {
    Success: boolean;
    SpaceID?: string;
    ErrorMessage?: string;
}

const CREATE_SPACE_MUTATION = `
mutation CreateSpace($input: CreateSpaceInput!) {
    CreateSpace(input: $input) {
        Success
        SpaceID
        ErrorMessage
    }
}
`;

/** What Home counts across every space the signed-in person reaches. */
export interface HomeCountsGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    SharedFiles?: number;
    OpenTasks?: number;
    AwaitingApproval?: number;
}

/** An invitation waiting on an owner. */
export interface HomeInvitationGraphQL {
    SeatID: string;
    SpaceID: string;
    SpaceName: string;
    Person: string;
    RoleName: string;
    InvitedAt?: string | null;
}

/** An open task filed in one of the person's spaces. */
export interface HomeOpenTaskGraphQL {
    TaskID: string;
    Name: string;
    Status: string;
    Priority?: string | null;
    DueAt?: string | null;
    SpaceID: string;
    SpaceName: string;
}

/** The rows behind Home's counts. */
export interface HomeListsGraphQLPayload {
    Success: boolean;
    ErrorMessage?: string;
    Invitations?: HomeInvitationGraphQL[];
    OpenTasks?: HomeOpenTaskGraphQL[];
}

const GET_HOME_LISTS_QUERY = `
query GetHomeLists {
    GetHomeLists {
        Success
        ErrorMessage
        Invitations { SeatID SpaceID SpaceName Person RoleName InvitedAt }
        OpenTasks { TaskID Name Status Priority DueAt SpaceID SpaceName }
    }
}
`;

const GET_HOME_COUNTS_QUERY = `
query GetHomeCounts {
    GetHomeCounts {
        Success
        ErrorMessage
        SharedFiles
        OpenTasks
        AwaitingApproval
    }
}
`;

const GET_CLOSE_CONSEQUENCE_QUERY = `
query GetCloseConsequence($spaceId: String!) {
    GetCloseConsequence(spaceId: $spaceId) {
        Success
        ErrorMessage
        StatusCode
        StatusName
        ReadOnly
        Visible
        AgentRetrieval
        KeeperUserID
        KeeperName
        KeeperCanReopen
    }
}
`;

const GET_SPACE_CHAT_HOST_RULES_QUERY = `
query GetSpaceChatHostRules($spaceId: String!, $conversationId: String) {
    GetSpaceChatHostRules(spaceId: $spaceId, conversationId: $conversationId) {
        Success
        ErrorMessage
        AgentReplyMode
        AllowedAgentIDs
        DefaultAgentID
        DefaultAgentName
        AgentHistoryFrom
        CanStartConversation
        AllowedConversationKinds
        UploadMaxBytes
        DecisionRoutingAvailable
        MentionPeople {
            ID
            Name
            Email
        }
    }
}
`;

const RUN_SPACE_VIEW_MUTATION = `
mutation RunSpaceView($input: GrantRunInput!) {
    RunSpaceView(input: $input) {
        Success
        ErrorMessage
        RowsJSON
        RowCount
    }
}
`;

const RUN_SPACE_QUERY_MUTATION = `
mutation RunSpaceQuery($input: GrantRunInput!) {
    RunSpaceQuery(input: $input) {
        Success
        ErrorMessage
        RowsJSON
        RowCount
    }
}
`;

const GET_SPACE_DASHBOARD_QUERY = `
query GetSpaceDashboard($spaceId: String!, $grantId: String!) {
    GetSpaceDashboard(spaceId: $spaceId, grantId: $grantId) {
        Success
        ErrorMessage
        DashboardID
        PropertiesJSON
    }
}
`;

const GET_SPACE_COMPONENT_QUERY = `
query GetSpaceComponent($spaceId: String!, $grantId: String!) {
    GetSpaceComponent(spaceId: $spaceId, grantId: $grantId) {
        Success
        ErrorMessage
        ComponentID
        Name
        Title
        SpecificationJSON
        PropsJSON
    }
}
`;

const ENSURE_SPACE_FOR_RECORD_MUTATION = `
mutation EnsureSpaceForRecord($input: EnsureSpaceForRecordInput!) {
    EnsureSpaceForRecord(input: $input) {
        Success
        SpaceID
        ErrorMessage
    }
}
`;

const GET_SPACE_CONFIGURATION_QUERY = `
query GetSpaceConfiguration($spaceId: String!) {
    GetSpaceConfiguration(spaceId: $spaceId) {
        Success
        ErrorMessage
        ConfigurationJSON
        CanSeeTeam
        Full
    }
}
`;

const MINT_SPACE_LINK_MUTATION = `
mutation MintSpaceLink($input: MintSpaceLinkInput!) {
    MintSpaceLink(input: $input) {
        Success
        Sent
        RedemptionUrl
        Message
        ErrorMessage
    }
}
`;

const UPLOAD_SPACE_FILE_MUTATION = `
mutation UploadSpaceFile($input: UploadSpaceFileInput!) {
    UploadSpaceFile(input: $input) {
        Success
        ItemID
        FileID
        VersionNumber
        ErrorMessage
    }
}
`;

const PROMOTE_SPACE_NOTE_TO_DOC_MUTATION = `
mutation PromoteSpaceNoteToDoc($input: PromoteSpaceNoteToDocInput!) {
    PromoteSpaceNoteToDoc(input: $input) {
        Success
        SpaceItemID
        ArtifactID
        VersionID
        VersionNumber
        Title
        Band
        Visibility
        Folder
        DelegateEntityID
        DelegateRecordID
        ArtifactTypeName
        ContentMode
        SourceNoteID
        ErrorCode
        ErrorMessage
    }
}
`;

const CREATE_SPACE_TASK_MUTATION = `
mutation CreateSpaceTask($input: CreateSpaceTaskInput!) {
    CreateSpaceTask(input: $input) {
        Success
        TaskID
        ItemID
        ErrorMessage
    }
}
`;

const CREATE_SPACE_MEETING_MUTATION = `
mutation CreateSpaceMeeting($input: CreateSpaceMeetingInput!) {
    CreateSpaceMeeting(input: $input) {
        Success
        MeetingID
        LinkID
        ItemID
        Band
        ErrorMessage
    }
}
`;

const ENSURE_MEETING_SPACE_CHAT_MUTATION = `
mutation EnsureMeetingSpaceChat($input: EnsureMeetingSpaceChatInput!) {
    EnsureMeetingSpaceChat(input: $input) {
        Success
        SpaceChatID
        ConversationID
        Created
        ErrorMessage
    }
}
`;

const POST_SPACE_MESSAGE_MUTATION = `
mutation PostSpaceMessage($input: PostSpaceMessageInput!) {
    PostSpaceMessage(input: $input) {
        Success
        DetailID
        ErrorMessage
    }
}
`;

const EXECUTE_SPACE_CHAT_TURN_MUTATION = `
mutation ExecuteSpaceChatTurn($input: ExecuteSpaceChatTurnInput!) {
    ExecuteSpaceChatTurn(input: $input) {
        Success
        ReplyDetailIDs
        AgentRunID
        QuotedCount
        AllowedItemNames
        CitationsJSON
        SourceReceiptsJSON
        ToolsJSON
        ErrorMessage
    }
}
`;


export function hasExecuteGQL(target: object | null | undefined): target is GraphQLExecutor {
    return target != null && 'ExecuteGQL' in target && typeof (target as { ExecuteGQL?: () => Promise<Record<string, object | null | undefined>> }).ExecuteGQL === 'function';
}

/**
 * Typed client for Collaboration GraphQL mutations:
 * MintSpaceLink, UploadSpaceFile, CreateSpaceTask, PostSpaceMessage.
 */
/** `GetSpaceComponent` (B19): the granted component's specification and its props, bound on the server. */
export interface SpaceComponentPayload {
    Success: boolean;
    ErrorMessage?: string;
    ComponentID?: string;
    Name?: string;
    Title?: string;
    /** The component's specification, a JSON object for MJ's React host. */
    SpecificationJSON?: string;
    /** The bound props, a JSON object. */
    PropsJSON?: string;
}

export class CollaborationClient {
    constructor(private readonly executor: GraphQLExecutor) {
        if (!hasExecuteGQL(executor)) {
            throw new Error('GraphQL execution requires a provider with ExecuteGQL configured.');
        }
    }

    static isAvailable(target: object | null | undefined): target is GraphQLExecutor {
        return hasExecuteGQL(target);
    }

    private get activeExecutor(): GraphQLExecutor {
        return this.executor;
    }

    async MintSpaceLink(input: MintSpaceLinkInput): Promise<MintSpaceLinkPayload> {
        const res = await this.activeExecutor.ExecuteGQL(MINT_SPACE_LINK_MUTATION, { input });
        return (res?.MintSpaceLink as MintSpaceLinkPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async UploadSpaceFile(input: UploadSpaceFileInput): Promise<UploadSpaceFilePayload> {
        const res = await this.activeExecutor.ExecuteGQL(UPLOAD_SPACE_FILE_MUTATION, { input });
        return (res?.UploadSpaceFile as UploadSpaceFilePayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async PromoteSpaceNoteToDoc(input: PromoteSpaceNoteToDocGraphQLInput): Promise<PromoteSpaceNoteToDocGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(PROMOTE_SPACE_NOTE_TO_DOC_MUTATION, { input });
        return (res?.PromoteSpaceNoteToDoc as PromoteSpaceNoteToDocGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async CreateSpaceTask(input: CreateSpaceTaskInput): Promise<CreateSpaceTaskPayload> {
        const res = await this.activeExecutor.ExecuteGQL(CREATE_SPACE_TASK_MUTATION, { input });
        return (res?.CreateSpaceTask as CreateSpaceTaskPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async CreateSpaceMeeting(input: CreateSpaceMeetingInput): Promise<CreateSpaceMeetingPayload> {
        const res = await this.activeExecutor.ExecuteGQL(CREATE_SPACE_MEETING_MUTATION, { input });
        return (res?.CreateSpaceMeeting as CreateSpaceMeetingPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async EnsureMeetingSpaceChat(input: EnsureMeetingSpaceChatInput): Promise<EnsureMeetingSpaceChatPayload> {
        const res = await this.activeExecutor.ExecuteGQL(ENSURE_MEETING_SPACE_CHAT_MUTATION, { input });
        return (res?.EnsureMeetingSpaceChat as EnsureMeetingSpaceChatPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async PostSpaceMessage(input: PostSpaceMessageGraphQLInput): Promise<PostSpaceMessageGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(POST_SPACE_MESSAGE_MUTATION, { input });
        return (res?.PostSpaceMessage as PostSpaceMessageGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async ExecuteSpaceChatTurn(input: ExecuteSpaceChatTurnGraphQLInput): Promise<ExecuteSpaceChatTurnGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(EXECUTE_SPACE_CHAT_TURN_MUTATION, { input });
        return (res?.ExecuteSpaceChatTurn as ExecuteSpaceChatTurnGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async CreateSpaceConversation(input: CreateSpaceConversationGraphQLInput): Promise<CreateSpaceConversationGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(CREATE_SPACE_CONVERSATION_MUTATION, { input });
        return (res?.CreateSpaceConversation as CreateSpaceConversationGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }


    async GetHomeCounts(): Promise<HomeCountsGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_HOME_COUNTS_QUERY, {});
        return (res?.GetHomeCounts as HomeCountsGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    /** Makes a top-level space and seats the signed-in person as its owner, in one transaction. */
    async CreateSpace(input: CreateSpaceGraphQLInput): Promise<CreateSpaceGraphQLPayload> {
        const { Details, ...rest } = input;
        const res = await this.activeExecutor.ExecuteGQL(CREATE_SPACE_MUTATION, { input: { ...rest, ...(Details ? { Details: JSON.stringify(Details) } : {}) } });
        return (res?.CreateSpace as CreateSpaceGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async GetHomeLists(): Promise<HomeListsGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_HOME_LISTS_QUERY, {});
        return (res?.GetHomeLists as HomeListsGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async GetCloseConsequence(spaceId: string): Promise<CloseConsequenceGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_CLOSE_CONSEQUENCE_QUERY, { spaceId });
        return (res?.GetCloseConsequence as CloseConsequenceGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async RunSpaceView(input: GrantRunGraphQLInput): Promise<GrantRunRowsGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(RUN_SPACE_VIEW_MUTATION, { input });
        return (res?.RunSpaceView as GrantRunRowsGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async RunSpaceQuery(input: GrantRunGraphQLInput): Promise<GrantRunRowsGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(RUN_SPACE_QUERY_MUTATION, { input });
        return (res?.RunSpaceQuery as GrantRunRowsGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async GetSpaceComponent(spaceId: string, grantId: string): Promise<SpaceComponentPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_SPACE_COMPONENT_QUERY, { spaceId, grantId });
        return (res?.GetSpaceComponent as SpaceComponentPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async GetSpaceDashboard(spaceId: string, grantId: string): Promise<SpaceDashboardGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_SPACE_DASHBOARD_QUERY, { spaceId, grantId });
        return (res?.GetSpaceDashboard as SpaceDashboardGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async EnsureSpaceForRecord(input: EnsureSpaceForRecordGraphQLInput): Promise<EnsureSpaceForRecordGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(ENSURE_SPACE_FOR_RECORD_MUTATION, { input });
        return (res?.EnsureSpaceForRecord as EnsureSpaceForRecordGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned' };
    }

    async GetSpaceConfiguration(spaceId: string): Promise<SpaceConfigurationGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_SPACE_CONFIGURATION_QUERY, { spaceId });
        return (res?.GetSpaceConfiguration as SpaceConfigurationGraphQLPayload) ?? { Success: false, ErrorMessage: 'No payload returned', CanSeeTeam: false, Full: false };
    }

    async GetSpaceChatHostRules(spaceId: string, conversationId?: string): Promise<SpaceChatHostRulesGraphQLPayload> {
        const res = await this.activeExecutor.ExecuteGQL(GET_SPACE_CHAT_HOST_RULES_QUERY, { spaceId, conversationId });
        return (res?.GetSpaceChatHostRules as SpaceChatHostRulesGraphQLPayload) ?? {
            Success: false,
            ErrorMessage: 'No payload returned',
            AgentReplyMode: 'MentionOnly',
            MentionPeople: [],
            CanStartConversation: false,
            AllowedConversationKinds: [],
        };
    }
}

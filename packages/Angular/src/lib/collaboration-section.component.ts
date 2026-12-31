import { Component, ChangeDetectionStrategy, ChangeDetectorRef, ElementRef, HostListener, OnInit, OnDestroy, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NormalizeUUID, RegisterClass, UUIDMap, UUIDSet, UUIDsEqual } from '@memberjunction/global';
import { type BaseEntity, CompositeKey, LogError, Metadata, RunView, type UserInfo } from '@memberjunction/core';
import { BaseResourceComponent, SharedService } from '@memberjunction/ng-shared';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import { FormResolverService } from '@memberjunction/ng-base-forms';
import { MJAlertComponent, MJPageLayoutComponent, MJPageBodyComponent, MJButtonDirective, type ViewToggleOption } from '@memberjunction/ng-ui-components';
import { UserInfoEngine, type MJConversationDetailEntity, type ResourceData, type MJUserEntity } from '@memberjunction/core-entities';

import { buildConversationEntries, chooseActiveConversation } from './logic/conversation-list.js';
import { rulesForSpace, rulesFromServerDocument, sameRules } from './logic/space-rules';
import { recordLinkKeyPairs } from './logic/record-link.js';
import {
    ARTIFACTS_ENTITY_NAME,
    artifactIconClass,
    detectArtifactFileKind,
    extractArtifactIdFromRecordLink,
    isArtifactEntityName,
    parsePinTarget,
} from './logic/artifact-open.js';
import { spaceTurnFailure, spaceTurnInput, spaceTurnResult, type SpaceTurnResult } from './logic/agent-turn.js';
import {
    buildActiveKnowledgeSourceBands,
    buildClientReceiptReachContext,
    filterAndMapSourceReceipts,
    type LiveReceiptSourcesContext,
    mergeAnswerSourceReceipts,
    parseTurnSourceReceiptsPayload,
    resolveSourceReceiptOpenTarget,
} from './logic/source-receipts.js';
import { chatState, HostRulesWanted, type ChatState, type SeatLookup } from './logic/chat-state.js';
import { openSpaceFile, openUseFields } from './logic/open-file.js';
import { applySettingsChanges, buildSettingsModel, DEFAULT_TYPE_COLOR, SettingsSession } from './logic/settings-model.js';
import {
    createDefaultCalendarConnectionPreferences,
    createDefaultCollaborationNotificationPreferences,
    createDefaultContactPrivacyPreferences,
    createEmptySpacePrioritiesPayload,
    DEFAULT_SPACE_RULES,
    GrantsForViewer,
    isContactPrivacyMode,
    isSpaceContactPrivacyLevel,
    notePromotionVerdict,
    projectParticipantContactForViewer,
    promotionConsequence,
    SPACE_UPLOAD_MAX_BYTES,
    uploadBandChoice,
    type CalendarConnectionPreferences,
    type CollaborationUserNotificationPreferences,
    type ContactPrivacyMode,
    type ContactPrivacyPreferences,
    type EffectiveSpaceConfiguration,
    type EffectiveSpaceRules,
    type NeedsYouItem,
    type ProvisionMeetingLinkResult,
    type ShareCheckFinding,
    type ShareCheckScanResult,
    type SpaceContactPrivacyLevel,
    type SpacePrioritiesPayload,
    type SpaceOutcomeCheckin,
    type SpaceOutcomeKind,
    type SpaceOutcomeStatus,
    type SpaceKeyRoleAssignment,
    type SpaceSubTeam,
    type SpaceTaskSignOff,
} from '@mj-biz-apps/collaboration-core';
import {
    buildPromotedDocumentLibraryRow,
    buildPromoteSpaceNoteInput,
    evaluateNoteTurnIntoDocument,
    navigateToPromotedArtifactDocument,
    parsePromoteSpaceNotePayload,
    upsertPromotedDocumentRow,
    type PromotedNoteDocumentResult,
} from './logic/note-to-document.js';
import { notesVisibleTo } from './logic/visible-notes.js';
import { summarizeSeats } from './logic/seat-summary.js';
import { photosByUser, type PersonPhotoRow, type UserPhotoRow } from './logic/member-photos.js';
import { LatestOnly } from './logic/latest-only.js';
import { formatDate as formatDateLocale, formatDateTime } from './logic/format-date.js';
import { taskAssigneeLabels, type AssigneeKind, type TaskAssignmentRow } from './logic/task-assignee.js';
import { freshSelectionState, LoadingFlag } from './logic/selection-reset.js';
import { runBeforeHookSafely } from './logic/before-hook.js';
import { resolveDriverSafely } from './logic/ui-driver-safe.js';
import { settingsAccess, type SettingsAccess } from './logic/settings-access.js';
import { countLabel, countText, invitationRows, taskRows, type HomeListKind, type HomeRowModel } from './logic/home-lists.js';
import { NewSpaceDraft, SpaceDetails } from './logic/space-details.js';
import { planDetailsView, type DetailsViewModel } from './logic/details-view.js';
import { NewSpacePicks } from './logic/new-space-picks.js';
import { SpaceDetailsViewComponent } from './space-details-view.component';
import { newSpaceKinds, subSpaceKinds, type NewSpaceKind } from './logic/new-space-types.js';
import { decideEmptyWorkspace, type EmptyWorkspaceDecision, type OwnerRoleReadiness } from './logic/empty-workspace.js';
import { closeConsequence, readFromPayload, type CloseConsequenceState } from './logic/close-consequence.js';
import { buildSpaceTabs, buildSpaceTabsSafely, resolveTabId, tabIdFromUrl, type SpaceTabModel } from './logic/space-tabs.js';
import { railFlags } from './logic/rail-flags.js';
import { seatActions } from './logic/seat-actions.js';
import { grantableRoles, type RoleOption } from './logic/grantable-roles.js';
import { accessChain, nearestSeats } from './logic/reached-people.js';
import { shareAudience } from './logic/share-audience.js';
import { toOverviewMessages } from './logic/overview-messages.js';
import { guardedLoad, isSelectionCurrent } from './logic/selection-guard.js';
import {
    CollaborationClient,
    type HomeInvitationGraphQL,
    type HomeOpenTaskGraphQL,
    type GraphQLExecutor,
    mjBizAppsCollaborationSpaceEntity,
    mjBizAppsCollaborationSpaceChatEntity,
    mjBizAppsCollaborationSpaceItemEntity,
    mjBizAppsCollaborationSpaceMemberEntity,
    type mjBizAppsCollaborationSpaceRoleTypeEntity,
    mjBizAppsCollaborationItemUseEntity,
    mjBizAppsCollaborationSpaceNoteEntity,
    mjBizAppsCollaborationSpaceMemberPinEntity,
    type mjBizAppsCollaborationSpaceTypeStatusEntity,
} from '@mj-biz-apps/collaboration-entities';
import {
    TaskEntity,
    type mjBizAppsTasksMeetingAgendaItemEntity,
    type mjBizAppsTasksMeetingAttendeeEntity,
    type mjBizAppsTasksTaskAssignmentEntity,
    type mjBizAppsTasksTaskCommentEntity,
    type mjBizAppsTasksTaskDependencyEntity,
} from '@mj-biz-apps/tasks-entities';
import {
    ADVANCE_SPACE_NOTICE_WATERMARK_OPERATION_KEY,
    APPLY_SHARE_CHECK_OPERATION_KEY,
    CollaborationEngineBase,
    CREATE_SPACE_DOC_OPERATION_KEY,
    GET_CALENDAR_CONNECTION_OPERATION_KEY,
    GET_CONTACT_PRIVACY_OPERATION_KEY,
    GET_SPACE_NOTICES_OPERATION_KEY,
    GET_SPACE_PRIORITIES_OPERATION_KEY,
    GET_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
    invokeCollaborationCalendarOperation,
    invokeCollaborationContactPrivacyOperation,
    invokeCollaborationNotificationOperation,
    invokeCollaborationPrioritiesOperation,
    invokeCollaborationRemoteOperation,
    invokeCollaborationDiscardSpaceDocDraftOperation,
    invokeCollaborationShareCheckOperation,
    invokeCollaborationUpdateSpaceDocOperation,
    PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
    PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
    ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY,
    SAVE_SPACE_PRIORITY_OPERATION_KEY,
    SCAN_SHARE_CHECK_OPERATION_KEY,
    SET_ACTIVE_AI_VERSION_OPERATION_KEY,
    UNSHARE_SPACE_ITEM_OPERATION_KEY,
    UPDATE_CALENDAR_CONNECTION_OPERATION_KEY,
    UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
    UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
    type AdvanceSpaceNoticeWatermarkInput,
    type AdvanceSpaceNoticeWatermarkResult,
    type ApplyShareCheckAndPromoteInput,
    type ApplyShareCheckAndPromoteResult,
    type CreateSpaceDocInput,
    type CreateSpaceDocResult,
    type GetCalendarConnectionInput,
    type GetCalendarConnectionResult,
    type GetContactPrivacyInput,
    type GetContactPrivacyResult,
    type GetSpaceNoticesInput,
    type GetSpaceNoticesResult,
    type GetSpacePrioritiesAndKpisInput,
    type GetSpacePrioritiesAndKpisResult,
    type GetUserNotificationPreferencesInput,
    type GetUserNotificationPreferencesResult,
    type ProvisionMeetingJoinLinkInput,
    type RollbackSpaceDocVersionInput,
    type RollbackSpaceDocVersionResult,
    type CollaborationSpacePriorityOkr,
    type SaveSpacePriorityOrKpiInput,
    type SaveSpacePriorityOrKpiResult,
    type ScanSpaceItemForShareCheckInput,
    type SetActiveArtifactVersionForAIInput,
    type SetActiveArtifactVersionForAIResult,
    type SpaceNoticeEventDTO,
    type UnshareSpaceItemInput,
    type UnshareSpaceItemResult,
    type UpdateCalendarConnectionInput,
    type UpdateCalendarConnectionResult,
    type UpdateContactPrivacyInput,
    type UpdateContactPrivacyResult,
    type UpdateSpaceDocResult,
    type PublishSpaceNoticeEventInput,
    type PublishSpaceNoticeEventResult,
    type UpdateUserNotificationPreferencesInput,
    type UpdateUserNotificationPreferencesResult,
} from '@mj-biz-apps/collaboration-engine-base';
import { PEOPLE_ENTITY, ResolvePersonIDForUser, ResolvePersonIDsForUsers } from '@mj-biz-apps/common-entities';
import type { TaskPriorityValue, TaskStatusValue, TaskWidgetItem } from '@mj-biz-apps/tasks-ng-widgets';
import {
    type BeforeKanbanStatusChangeEvent,
    type BeforeStatusChangeEvent,
    type TaskGanttDependencyInput,
} from '@mj-biz-apps/tasks-ng';
import type {
    AgentReplyMode,
    AgentTurnHandler,
    AgentTurnRequest,
    AgentTurnResult,
} from '@memberjunction/ng-conversations';
import {
    CollabArtifactSlideoverComponent,
    COLLAB_OPEN_ARTIFACT,
    normalizeArtifactOpenRequest,
    type SpaceArtifactOpenCallback,
    type SpaceArtifactOpenRequest,
    type SpaceArtifactViewMode,
    type SpaceArtifactVersionSavedEvent,
    CollabUiStylesComponent,
    CollabIconComponent,
    CollabDialogComponent,
    CollabToastComponent,
    CollabToastService,
    type CollabIconName,
    CollabDec11HomeComponent,
    type CollabDec11HomeFileItem,
    type CollabDec11HomeMeetingItem,
    type CollabDec11HomeNeedsItem,
    type CollabDec11HomeSinceItem,
    type CollabDec11HomeSpace,
    type CollabDec11HomeTab,
    type CollabDec11HomeTaskItem,
    type CollabDec11HomeWaitingItem,
    CollabDec11BriefComponent,
    type CollabDec11ActivityItem,
    type CollabDec11AgreedOutcome,
    type CollabDec11ChildSpace,
    type CollabDec11KeyRole,
    type CollabDec11KeyRoleAssignment,
    type CollabDec11OutcomeCheckinEvent,
    type CollabDec11OutcomeSaveEvent,
    type CollabDec11OutcomeTask,
    type CollabDec11KeyContact,
    type CollabDec11MainChat,
    type CollabDec11NeedsYouItem,
    type CollabDec11OutcomeItem,
    type CollabDec11PinnedFile,
    type CollabDec11SinceItem,
    CollabDec11FilesComponent,
    CollabPeopleWhoDrawerComponent,
    type CollabDec11FolderRenameEvent,
    CollabFileDeleteDialogComponent,
    CollabFileNewVersionDialogComponent,
    CollabFileUnshareDialogComponent,
    type CollabFileNewVersionSubmit,
    type CollabFileVersion,
    type CollabPeoplePersonDetail,
    type CollabPeopleSubTeam,
    type CollabPeopleSubTeamSave,
    type CollabTaskSignOffDecisionEvent,
    type SpaceMeetingAudienceGroup,
    buildMeetingIcsContent,
    type CollabDec11BulkMoveEvent,
    type CollabDec11FileItem,
    type CollabDec11FileVersionEvent,
    CollabDec11TasksComponent,
    type CollabDec11PriorityProgressEvent,
    type CollabDec11TaskItem,
    type CollabDec11TaskOutcomeItem,
    type CollabKpiEditEvent,
    CollabTaskDrawerComponent,
    CollabTaskNewDialogComponent,
    type CollabTaskCommentEvent,
    type CollabTaskCreateEvent,
    type CollabTaskOutcomeOption,
    type CollabTaskDescriptionSaveEvent,
    type CollabTaskDrawerComment,
    type CollabTaskDrawerSubTask,
    type CollabTaskDrawerTask,
    type CollabTaskPerson,
    type CollabTaskStatusChangeEvent,
    type CollabTaskSubTaskAddEvent,
    type CollabTaskSubTaskToggleEvent,
    type CollabDec11TasksViewMode,
    CollabItemPreviewComponent,
    CollabShareCheckDialogComponent,
    CollabUploadDialogComponent,
    CollabSpaceChatComponent,
    CollabSpacePeopleComponent,
    type CollabDirectoryUser,
    CollabSpaceSettingsComponent,
    CollabNewConversationDialogComponent,
    CollabNewSpaceDialogComponent,
    type HomeListRow,
    type NewConversationSubmitPayload,
    type NewConversationAbout,
    type NewConversationPerson,
    type NewDirectMessageSubmitPayload,
    type SpaceChatConversationItem,
    type SpaceChatDirectPerson,
    type SpaceChatMessageFollowUp,
    type NewSpaceSubmitPayload,
    type NewSpaceParentOption,
    type TabItem,
    assembleSpaceContributions,
    BaseSpaceOverviewCard,
    BaseSpaceSettingsSection,
    BaseSpaceTab,
    BaseSpaceTypeUIDriver,
    type BeforeInviteEvent,
    type BeforePostMessageEvent,
    type BeforeStartChatEvent,
    type SpaceChatAnswerSourceReceipt,
    type SpaceChatCitationModel,
    type SpaceHeaderActionDescriptor,
    type SpaceHeaderChipDescriptor,
    type SpaceOverviewCardDescriptor,
    type SpaceSettingsSectionDescriptor,
    type SpaceTabDescriptor,
    type SpaceUIContext,
    UIDriverRegistry,
    type RailSpaceNode,
    type BreadcrumbItem,
    type NeedsYouItemModel,
    type ItemCardModel,
    type ItemRowModel,
    type LibraryRowModel,
    type RoomMiniMessage,
    type SubSpaceSummary,
    type LibraryCollection,
    type LibrarySmartView,
    type FindingModel,
    type RecipientPersonModel,
    type FileKind,
    type SpaceBand,
    type RecentUseModel,
    type AvatarItem,
    AvatarTintOf,
    InitialsOf,
    type CollabUploadSubmitPayload,
    type TaskItemModel,
    type SpaceMemberModel,
    type SpaceSettingsModel,
    type SpaceDetailsFormDescriptor,
    type SpaceConversationItem,
    CollabSpaceNotesComponent,
    CollabPinnedStripComponent,
    CollabSpaceDataComponent,
    type NoteDraft,
    type NoteModel,
    type PromotedNoteDocLink,
    type PinModel,
    type DataEntryModel,
    type DataRunModel,
    type WorkstreamLinkedItem,
    type ChatRecordLink,
    type WorkstreamLinkTaskOption,
    type WorkstreamLinkFileOption,
    SpaceMeetingsTabComponent,
    SpaceMeetingsWidgetAgendaProvider,
    clearSpaceMeetingsCache,
    collectSpaceAgendaItems,
    invalidateSpaceMeetingsCache,
    loadSpaceMeetingsWithRollup,
    primeSpaceMeetingsCache,
    sanitizeMeetingJoinUrl,
    type NewSpaceMeetingDraft,
    type RawSpaceMeetingLinkRow,
    type RawSpaceMeetingRow,
    type SpaceChildSummary,
    type SpaceMeetingCardItem,
    COLLAB_TOKENS_CSS,
    type CollabBellNotificationItem,
    CollabUserProfileComponent,
    type CollabUserProfileState,
    type CollabSpaceNotifyOption,
    type CollabTaskNotifyOption,
    type CollabSpaceNotifyToggleEvent,
    type CollabCalendarPrefsChangeEvent,
    CollabMjDocsEditorComponent,
    type CollabMjDocModel,
    type CollabMjDocVersion,
    type CollabMjDocSaveEvent,
    CollabSpaceSwitcherPopoverComponent,
    type CollabSpaceSwitcherItem,
    CollabQuickJumpDialogComponent,
    type CollabQuickJumpResult,
    type CollabDeliverableSignOffEvent,
    type CollabDeliverableSignOffItem,
    type CollabKpiCreateEvent,
    type CollabKpiUpdateEvent,
    type CollabPriorityCreateEvent,
    type CollabPriorityTaskItem,
    type CollabSpaceIconTintEvent,
    type CollabWorkViewMode,
    CollabSpaceAssistantPanelComponent,
    type CollabAssistantMessage,
    type CollabAssistantPlanStep,
    type CollabAssistantSourceReceipt,
    type CollabAssistantSpaceOption,
    type CollabAssistantSendEvent,
    type CollabAssistantScopeMode,
    CollabChatBranchDialogComponent,
    resolveEffectiveBranchBand,
    type CollabChatBranchSubmitEvent,
    type CollabScopedFileItem,
    type CollabChatReadonlyState,
    CollabSpaceMeetingDrawerComponent,
    type CollabMeetingDrawerItem,
    type CollabMeetingAgendaToggleEvent,
    type CollabMeetingLinkedDocument,
    type CollabMeetingFilter,
    type SpaceChatBranchRequest,
} from '@mj-biz-apps/collaboration-ng-widgets';
import {
    collectCustomFolders,
    mapBriefActivity,
    mapBriefChildSpaces,
    mapBriefKeyContacts,
    mapBriefMainChat,
    mapBriefNeedsYouItems,
    mapBriefOutcomes,
    mapBriefPinnedFiles,
    mapBriefProgress,
    mapBriefSinceItems,
    mapHomeFilesForDec11,
    mapHomeMeetingsForDec11,
    mapHomeNeedsForDec11,
    mapHomeSinceForDec11,
    mapHomeSpacesForDec11,
    mapHomeTasksForDec11,
    mapHomeWaitingForDec11,
    mapLibraryRowsToDec11Files,
    mapTaskDrawerSubTasks,
    mapTaskDrawerTask,
    mapTaskPeople,
    mapTasksToDec11Tasks,
    resolveDec11FileRowMatch,
    TASK_ENTITY_STATUS,
    dateFromIsoDay,
    type Dec11HomeCrossSpaceFile,
} from './logic/dec11-view-mappers.js';
import {
    buildBellNotifications,
    buildQuickJumpResults,
    buildShareCheckRedactionInstructions,
    buildUserProfileState,
    filterConversationsForAudience,
    filterLibraryRowsForAudience,
    filterTabsForClientPreview,
    isMarkdownArtifactRow,
    mapLibraryRowsToScopedFiles,
    mapShareCheckFindingsToDialogModels,
    mapSpacePrioritiesToWidgetModels,
    mergeBellAckKeySet,
    readBellAckKeys,
    readStandaloneModePreference,
    resolveEffectiveAudienceForPreview,
    shouldSkipHomeForClientPortal,
    writeBellAckKeys,
    writeStandaloneModePreference,
    type EffectiveAudienceState,
    type MappedPrioritiesViewModel,
} from './logic/dec11-shell-state.js';
import type { AgendaItem } from '@mj-biz-apps/collaboration-core';
import { CollabContributedTabHostDirective, type ContributedMeetingTabInstance } from './contributed-tab-host.directive';
import { MJReactModule } from '@memberjunction/ng-react';
import type { ComponentSpec } from '@memberjunction/interactive-component-types';
import { chooseTaskSpace } from './logic/task-space.js';
import { resolveDeepLinkedSpace } from './logic/space-deep-link.js';
import { pinRows } from './logic/home-lists.js';
import {
    collectSpaceHeaderChips,
    collectSpaceNeedsYouItems,
    normalizeHeaderActions,
    normalizeHeaderChips,
    normalizeSettingsSections,
} from './logic/space-extensions.js';

/** A pin's record key, bare: `ID|<uuid>` and `<uuid>` name the same record. */
const bareRecordId = (recordId: string): string => (recordId.toLowerCase().startsWith('id|') ? recordId.slice(3) : recordId);
interface PinRow { ID: string; SpaceID: string; UserID: string; Kind: 'Record' | 'Grant'; TargetEntityID: string | null; TargetRecordID: string | null; GrantID: string | null; Sequence: number }
interface NoteRow { ID: string; SpaceID: string; Title: string | null; Body: string | null; Band: SpaceBand; Visibility: 'Space' | 'Private'; AuthorUserID: string; AuthorUser?: string | null; __mj_UpdatedAt: string }
interface AnchorRow { ID: string; Role: string; Entity: string; EntityID: string; RecordID: string; IsPrimary: boolean }
interface RawSpaceItemRow {
    ID: string;
    SpaceID: string;
    EntityID: string;
    Entity?: string;
    RecordID: string;
    ArtifactVersionID?: string | null;
    Band: SpaceBand;
    Folder?: string | null;
    PromotedAt?: string | null;
    PromotedByUser?: string | null;
    __mj_CreatedAt: string;
    __mj_UpdatedAt: string;
}
interface RawSpaceChatRow {
    ID: string;
    SpaceID: string;
    ConversationID: string;
    Name: string;
    Subject?: string | null;
    Kind: string;
    Status: string;
    OwnerUserID?: string | null;
    ParticipantUserID?: string | null;
    __mj_CreatedAt: string;
    __mj_UpdatedAt: string;
}
interface RawSpaceMemberRow {
    ID: string;
    SpaceID: string;
    UserID: string;
    User?: string | null;
    UserEmail?: MJUserEntity['Email'];
    HideContactEmailFromParticipants?: boolean | null;
    ContactPrivacyMode?: string | null;
    SpaceRoleType?: string | null;
    SpaceRoleTypeID?: string | null;
    Space?: string | null;
    Band: SpaceBand;
    Status: string;
    __mj_CreatedAt: string;
}
interface OverviewDetailRow {
    ID: string;
    Role: string;
    Message: string;
    User?: string;
    UserID?: string | null;
    __mj_CreatedAt: string;
}
interface RawTaskRow {
    ID: string;
    Name: string;
    Description?: string | null;
    Status?: TaskStatusValue | null;
    Priority?: TaskPriorityValue | null;
    PercentComplete?: number | null;
    DueAt?: string | null;
    StartedAt?: string | null;
    ParentID?: string | null;
    RootParentID?: string | null;
    Sequence?: number | null;
    BlockedReason?: string | null;
    TypeID?: string | null;
    Type?: string | null;
    HoursEstimated?: number | null;
    HoursActual?: number | null;
}
import { MentionParser, type MentionPerson } from '@memberjunction/conversations-runtime';
import { CollaborationNoAccessComponent } from './no-access.component';

/** Page width choices of the Collaboration surface. */
type CollabPageWidth = 'center' | 'full';

/** UserInfoEngine key holding the person's page width choice. */
const PAGE_WIDTH_PREFERENCE_KEY = 'Collaboration.Shell.PageWidth.v1';

interface RawSpaceRecord {
    ID: mjBizAppsCollaborationSpaceEntity['ID'];
    Name: mjBizAppsCollaborationSpaceEntity['Name'];
    Description?: mjBizAppsCollaborationSpaceEntity['Description'];
    ParentID?: mjBizAppsCollaborationSpaceEntity['ParentID'];
    /** The organization the space belongs to; read with every other column, so the engine's reach cache keeps the boundary. */
    OrganizationID?: string | null;
    IconClass?: mjBizAppsCollaborationSpaceEntity['IconClass'];
    Color?: mjBizAppsCollaborationSpaceEntity['Color'];
    ImageURL?: mjBizAppsCollaborationSpaceEntity['ImageURL'];
    BackgroundImageURL?: mjBizAppsCollaborationSpaceEntity['BackgroundImageURL'];
    SpaceType?: string;
    SpaceTypeID: mjBizAppsCollaborationSpaceEntity['SpaceTypeID'];
    InheritsMembership?: mjBizAppsCollaborationSpaceEntity['InheritsMembership'];
    AgentRetrieval?: mjBizAppsCollaborationSpaceEntity['AgentRetrieval'];
    ClosedAt?: mjBizAppsCollaborationSpaceEntity['ClosedAt'];
    StatusID?: mjBizAppsCollaborationSpaceEntity['StatusID'];
    OwnerID?: mjBizAppsCollaborationSpaceEntity['OwnerID'];
    Configuration?: mjBizAppsCollaborationSpaceEntity['Configuration'];
    ContactPrivacyLevel?: string | null;
}

/** What the load-error page says: the cause goes to the log, not to the person. */
const LOAD_FAILED_MESSAGE = "Collaboration couldn't load your spaces. Please try again.";

const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
function isValidUuid(id?: string | null): boolean {
    return !!id && UUID_REGEX.test(id.trim());
}

export type WorkViewMode = 'wbs' | 'list' | 'kanban' | 'gantt';

/**
 * Collaboration section resource host for MemberJunction Explorer (L3).
 * Owns NavigationService, deep-linking query parameters, and tab/record routing.
 */
@Component({
    selector: 'mjc-collaboration-section',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        SharedGenericModule,
        SpaceDetailsViewComponent,
        MJPageLayoutComponent,
        MJPageBodyComponent,
        MJButtonDirective,
        MJAlertComponent,
        CollabUiStylesComponent,
        CollabIconComponent,
        CollabDialogComponent,
        CollabToastComponent,
        CollabDec11HomeComponent,
        CollabDec11BriefComponent,
        CollabDec11FilesComponent,
        CollabPeopleWhoDrawerComponent,
        CollabFileDeleteDialogComponent,
        CollabFileNewVersionDialogComponent,
        CollabFileUnshareDialogComponent,
        CollabDec11TasksComponent,
        CollabItemPreviewComponent,
        CollabShareCheckDialogComponent,
        CollabUploadDialogComponent,
        CollabSpaceChatComponent,
        CollabSpacePeopleComponent,
        CollabSpaceSettingsComponent,
        CollabNewConversationDialogComponent,
        CollabNewSpaceDialogComponent,
        CollabSpaceNotesComponent,
        CollabPinnedStripComponent,
        CollabSpaceDataComponent,
        CollabContributedTabHostDirective,
        CollabArtifactSlideoverComponent,
        CollabUserProfileComponent,
        CollabMjDocsEditorComponent,
        CollabSpaceSwitcherPopoverComponent,
        CollabQuickJumpDialogComponent,
        CollabSpaceAssistantPanelComponent,
        CollabChatBranchDialogComponent,
        CollabSpaceMeetingDrawerComponent,
        CollabTaskDrawerComponent,
        CollabTaskNewDialogComponent,
        MJReactModule,
        CollaborationNoAccessComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: COLLAB_OPEN_ARTIFACT,
            useFactory: (): SpaceArtifactOpenCallback => {
                const host = inject(CollaborationSectionResource);
                return (request: string | SpaceArtifactOpenRequest): void => host.openArtifactSlideover(request);
            },
        },
    ],
    styles: [COLLAB_TOKENS_CSS, `
        :host {
            display: flex;
            flex-direction: column;
            flex: 1 1 auto;
            align-self: stretch;
            justify-self: stretch;
            place-self: stretch;
            width: 100%;
            height: 100%;
            min-height: 0;
            min-width: 0;
            overflow: hidden;
        }
        /* The page shell is the only child. It has to grow, or a short state sits at the end of the pane. */
        mj-page-layout {
            display: flex;
            flex: 1 1 auto;
            flex-direction: column;
            align-self: stretch;
            width: 100%;
            height: 100%;
            min-height: 0;
            min-width: 0;
        }
        /* The dialog measures the nearest .mjc-ui. This frame is that surface for setup and for the shell. */
        .collab-frame {
            flex: 1 1 auto;
            align-self: stretch;
            width: 100%;
            height: 100%;
            min-height: 0;
            min-width: 0;
            position: relative;
        }
        /* Home draws its own bottom bar on a phone: stack it under the page. */
        @container app (max-width: 719px) {
            .workspace:has(> mjc-dec11-home) { flex-direction: column; }
        }
        .tab-placeholder {
            padding: 32px;
            color: var(--mj-text-secondary);
            font-size: 14px;
        }
        .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        .config-card { margin: 16px; padding: 14px 16px; border: 1px solid var(--mj-border-default); border-radius: 10px; background: var(--mj-bg-surface-card); }
        .config-title { font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px; }
        .config-sub { margin: 4px 0 12px; font-size: 12px; color: var(--mj-text-muted); }
        .config-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
        .config-h { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--mj-text-muted); margin-bottom: 6px; }
        .config-row { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; padding: 6px 8px; border-radius: 8px; font-size: 13px; cursor: pointer; }
        .config-row.static { cursor: default; }
        .config-row:not(.static):hover { background: var(--mj-bg-surface-sunken); }
        .config-kind { font-size: 11px; font-weight: 700; color: var(--mj-brand-primary); align-self: center; }
        .config-main { font-weight: 600; overflow-wrap: anywhere; }
        .config-meta { grid-column: 2; font-size: 11px; color: var(--mj-text-muted); overflow-wrap: anywhere; }
        .config-empty { font-size: 12px; color: var(--mj-text-muted); }
        .collab-loading-state,
        .collab-error-state,
        .collab-gate {
            display: flex;
            flex: 1 1 auto;
            align-self: stretch;
            justify-self: stretch;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 100%;
            min-height: 0;
            min-width: 0;
            box-sizing: border-box;
        }
        .collab-loading-state {
            min-height: 400px;
        }
        .collab-error-state {
            flex-direction: column;
            min-height: 400px;
            gap: 12px;
            color: var(--mj-text-secondary);
            padding: 40px;
            text-align: center;
        }
        .collab-gate {
            flex-direction: column;
            overflow: auto;
            background: var(--mj-bg-surface);
            padding: var(--mj-space-6);
        }
        .collab-setup {
            width: min(100%, 560px);
            margin: auto;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: var(--mj-space-4);
            padding: var(--mj-space-6);
            border: 1px solid var(--mj-border-default);
            border-radius: var(--mj-radius-lg);
            background: var(--mj-bg-surface-card);
            color: var(--mj-text-primary);
            box-sizing: border-box;
        }
        .collab-setup-mark {
            align-self: center;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 48px;
            height: 48px;
            border-radius: var(--mj-radius-lg);
            background: var(--mj-bg-surface-sunken);
            color: var(--mj-brand-primary);
            font-size: var(--mj-text-lg);
        }
        .collab-setup h2 {
            margin: 0;
            text-align: center;
            font-size: var(--mj-text-lg);
            font-weight: 700;
            color: var(--mj-text-primary);
        }
        .collab-setup-lead,
        .collab-setup-blocked {
            margin: 0;
            text-align: center;
            font-size: var(--mj-text-sm);
            line-height: 1.45;
            color: var(--mj-text-secondary);
        }
        .collab-setup-checks {
            list-style: none;
            margin: 0;
            padding: 0;
            display: flex;
            flex-direction: column;
            gap: var(--mj-space-3);
        }
        .collab-setup-checks li {
            display: flex;
            align-items: flex-start;
            gap: var(--mj-space-3);
            text-align: left;
        }
        .collab-setup-checks li > i {
            flex: none;
            margin-top: 2px;
            color: var(--mj-status-warning);
        }
        .collab-setup-checks li[data-ready='true'] > i {
            color: var(--mj-status-success);
        }
        .collab-setup-check-label,
        .collab-setup-check-detail {
            display: block;
        }
        .collab-setup-check-label {
            font-size: var(--mj-text-sm);
            font-weight: 600;
            color: var(--mj-text-primary);
        }
        .collab-setup-check-detail {
            margin-top: var(--mj-space-1);
            font-size: var(--mj-text-xs);
            line-height: 1.45;
            color: var(--mj-text-muted);
        }
        .collab-setup > button {
            align-self: center;
        }
        /* Out of the flex flow. The dialog stays a descendant of .collab-frame, which is the .mjc-ui it measures,
           so a zero-size host here does not make the dialog treat the workspace as a phone. */
        .collab-dialog-host {
            position: absolute;
            width: 0;
            height: 0;
            min-height: 0;
            overflow: visible;
            background: transparent;
            pointer-events: none;
        }
        .collab-dialog-host mjc-new-space-dialog {
            pointer-events: auto;
        }
        .collab-error-state i {
            font-size: 32px;
            color: var(--mj-status-warning);
        }
        .collab-error-state h3 {
            margin: 0;
            font-size: 16px;
            font-weight: 600;
            color: var(--mj-text-primary);
        }
        .collab-error-state p {
            margin: 0;
            font-size: 13.5px;
            max-width: 480px;
        }
    `],
    template: `
        <mj-page-layout>
            <mj-page-body [Padding]="false" [Flex]="true">
                <mjc-ui-styles />
                <div class="mjc-ui collab-frame">
                @if (isLoading) {
                    <div class="collab-loading-state">
                        <mj-loading Text="Loading workspace..."></mj-loading>
                    </div>
                } @else if (loadErrorMessage) {
                    <div class="collab-error-state">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                        <h3>Error Loading Workspace</h3>
                        <p>{{ loadErrorMessage }}</p>
                        <button mjButton Variant="primary" Size="md" (click)="onRetryLoad()">Try again</button>
                    </div>
                } @else if (!hasAccess && emptyWorkspace.kind === 'setup') {
                    <section class="collab-gate" data-testid="collab-first-run" aria-labelledby="collab-first-run-title">
                        <div class="collab-setup">
                            <div class="collab-setup-mark" aria-hidden="true"><i class="fa-solid fa-people-group"></i></div>
                            <h2 id="collab-first-run-title">Set up Collaboration</h2>
                            <p class="collab-setup-lead">There are no spaces yet. When every check below is ready, create the first space here. The server seats you as its owner.</p>
                            <ul class="collab-setup-checks" data-testid="first-run-checks">
                                @for (check of emptyWorkspace.checks; track check.id) {
                                    <li [attr.data-ready]="check.ready ? 'true' : 'false'" [attr.data-testid]="'first-run-check-' + check.id">
                                        <i [class]="check.ready ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'" aria-hidden="true"></i>
                                        <span>
                                            <span class="visually-hidden">{{ check.ready ? 'Ready. ' : 'Missing. ' }}</span>
                                            <span class="collab-setup-check-label">{{ check.label }}</span>
                                            <span class="collab-setup-check-detail">{{ check.detail }}</span>
                                        </span>
                                    </li>
                                }
                            </ul>
                            @if (emptyWorkspace.canCreate) {
                                <button type="button" mjButton Variant="primary" Size="md" data-testid="first-run-create-space" (click)="openNewSpaceDialog()">Create space</button>
                            } @else {
                                <p class="collab-setup-blocked" data-testid="first-run-blocked">Creating a space stays off until every check is ready. Nothing on this screen changes what the server will accept.</p>
                            }
                        </div>
                    </section>
                } @else if (!hasAccess) {
                    <div class="collab-gate" data-testid="collab-lockout">
                        <mjc-no-access [Seats]="seats" />
                    </div>
                } @else {
                    <div class="mjc-ui" [class.lay-full]="pageWidth === 'full'" [class.is-standalone]="isStandaloneMode" data-testid="collab-surface">
                        @if (isSpaceView) {
                            @if (seatLookup === 'failed') {
                                <mj-alert
                                    class="seat-lookup-failed"
                                    Variant="warning"
                                    Role="alert"
                                    Title="We couldn't check what you can do in this space"
                                    Message="Until that's known, posting, uploading, inviting and sharing are hidden. Nothing about your seat has changed.">
                                    <button actions type="button" mjButton Variant="secondary" Size="sm" (click)="onRetrySeatLookup()">Try again</button>
                                </mj-alert>
                            }

                            <section class="space-strip" data-testid="space-strip" aria-label="Space navigation and actions">
                                <div class="space-strip-top">
                                    <div style="min-width:0">
                                        <nav class="crumb hide-narrow" aria-label="Breadcrumb">
                                            <button type="button" data-testid="crumb-home-btn" (click)="onBackToSpacesRequested()">Home</button>
                                            @for (bc of ancestorBreadcrumbs; track bc.spaceId || bc.label) {
                                                <span>/</span><button type="button" (click)="onBreadcrumbSelected(bc)">{{ bc.label }}</button>
                                            }
                                        </nav>
                                        <div class="space-title-row">
                                            <mjc-space-switcher-popover
                                                [Spaces]="switcherSpaces"
                                                [CurrentSpaceId]="activeSpaceId || null"
                                                [CurrentSpaceName]="spaceTitle || activeApplicationName"
                                                [HasHome]="true"
                                                [NeedsCount]="bellUnreadCount"
                                                [CanCreateSpace]="canCreateSpace && !isClientPreview"
                                                [IsStaff]="effectiveCanSeeTeamSide && !isClientPreview"
                                                [CurrentSpaceTypeName]="activeSpaceId ? spaceTypeName : ''"
                                                [CurrentSpaceImageUrl]="activeSpaceId ? headerImageUrl : null"
                                                (SpaceSelected)="onSpaceOpenRequested($event)"
                                                (HomeRequested)="onBackToSpacesRequested()"
                                                (NeedsRequested)="onBackToSpacesRequested()"
                                                (NewSpaceRequested)="openNewSpaceDialog()"
                                            />
                                            @if (currentUser) {
                                                <button
                                                    type="button"
                                                    class="icon-btn hide-narrow"
                                                    data-testid="space-star-toggle-btn"
                                                    aria-label="Star space"
                                                    [disabled]="isTogglingStar"
                                                    [attr.aria-pressed]="isSpaceStarred"
                                                    [style.color]="isSpaceStarred ? 'var(--mj-status-warning)' : 'var(--mj-text-muted)'"
                                                    (click)="onStarToggle()"
                                                ><mjc-icon [Name]="isSpaceStarred ? 'starFill' : 'star'" /></button>
                                            }
                                            <span class="chip hide-narrow" data-testid="space-type-chip">{{ spaceTypeName }}</span>
                                            <span class="chip hide-narrow" [class.ok]="spaceStatus === 'Active'" [class.warn]="spaceStatus === 'Paused'" data-testid="space-status-chip"><span class="status-dot"></span>{{ spaceStatus }}</span>
                                            @if (isSpaceSealed && effectiveCanSeeTeamSide) {
                                                <span class="chip team hide-narrow" data-testid="space-sealed-chip"><mjc-icon Name="eyeOff" /> Sealed</span>
                                            }
                                            @for (chip of headerContributedChips; track chip.key) {
                                                <span class="chip hide-narrow" [attr.data-chip-key]="chip.key">{{ chip.label }}</span>
                                            }
                                        </div>
                                    </div>

                                    <div class="strip-actions">
                                        <button
                                            type="button"
                                            class="ask-pill hide-narrow"
                                            data-testid="header-space-assistant-btn"
                                            [attr.aria-expanded]="isAssistantPanelOpen"
                                            [disabled]="isAssistantDisabled"
                                            [title]="isAssistantDisabled ? (assistantDisabledTooltip || 'Space Assistant is turned off in this space') : 'Private Space Assistant grounded strictly in this space'"
                                            (click)="toggleAssistantPanel()"
                                        >
                                            <mjc-icon Name="spark" /><span>{{ isAssistantDisabled ? 'Space Assistant off' : 'Space Assistant' }}</span><span class="only-you">Only you</span>
                                        </button>
                                        @if (isClientPreview) {
                                            <button type="button" class="btn primary sm hide-narrow" data-testid="topbar-view-as-client-btn" aria-pressed="true" title="Back to your own view" (click)="exitClientPreview()">
                                                <mjc-icon Name="eye" /><span>Exit client view</span>
                                            </button>
                                        } @else if (canSeeTeamSide && activeSpaceId && overviewHasSharedBand) {
                                            <button type="button" class="btn sm hide-narrow" data-testid="topbar-view-as-client-btn" [title]="'See this space with ' + (clientOrgName || 'client') + ' access'" (click)="toggleClientPreview()">
                                                <mjc-icon Name="eye" /><span>View as client</span>
                                            </button>
                                        }
                                        <button
                                            type="button"
                                            class="people-pill"
                                            [class.team-scope]="isTeamThread"
                                            data-testid="strip-people-pill"
                                            [title]="isTeamThread ? 'Only ' + (firmName || teamBandLabel) + ' staff can read this conversation' : 'People in this space'"
                                            (click)="openWhoDrawer()"
                                        >
                                            <span class="av-stack hide-narrow">
                                                @for (person of stripPillAvatars; track $index) {
                                                    <span class="av xs" [class]="avatarClass(person)" aria-hidden="true">{{ person.initials }}</span>
                                                }
                                            </span>
                                            @if (isTeamThread) {
                                                <mjc-icon Name="lock" /><span>{{ discussionAudienceCount }} · Team only</span>
                                            } @else {
                                                <span>{{ headerTotalPeople }} people</span>
                                            }
                                        </button>
                                        @for (act of headerContributedActions; track act.key) {
                                            <button type="button" class="btn sm hide-narrow" [class.primary]="act.primary" [disabled]="!!act.disabled" (click)="onHeaderActionClicked(act)">
                                                <span>{{ act.label }}</span>
                                            </button>
                                        }
                                        @if (activeTab === 'Library' && effectiveCanAddHere && !isClientPreview && !contributedTabComponent) {
                                            <button type="button" class="btn primary sm hide-narrow" data-testid="strip-primary-cta-files" (click)="onUploadClicked()"><mjc-icon Name="upload" /><span>Add file</span></button>
                                        } @else if (activeTab === 'Work' && effectiveCanContribute && effectiveCanSeeTeamSide && !isSpaceClosed && !isClientPreview && !contributedTabComponent) {
                                            <button type="button" class="btn primary sm hide-narrow" data-testid="strip-primary-cta-tasks" (click)="onDec11NewTaskRequested()"><mjc-icon Name="plus" /><span>New task</span></button>
                                        } @else if (activeTab === 'Chat' && canStartConversation && !isSpaceClosed && !isClientPreview) {
                                            <button type="button" class="btn primary sm hide-narrow" data-testid="strip-primary-cta-chat" (click)="openNewConversationDialog()"><mjc-icon Name="plus" /><span>New conversation</span></button>
                                        } @else if (isMeetingsTab && effectiveCanAddHere && effectiveCanSeeTeamSide && !isSpaceClosed && !isClientPreview) {
                                            <button type="button" class="btn primary sm hide-narrow" data-testid="strip-primary-cta-meetings" (click)="openScheduleMeetingDialogFromStrip()"><mjc-icon Name="plus" /><span>Schedule meeting</span></button>
                                        } @else if (activeTab === 'People' && (effectiveCanInviteHere || mayAdministerSpaces) && !isSpaceClosed && !isClientPreview && (!isSpaceSealed || effectiveCanSeeTeamSide)) {
                                            <button type="button" class="btn primary sm hide-narrow" data-testid="strip-primary-cta-people" (click)="onInviteClicked()"><mjc-icon Name="plus" /><span>{{ effectiveCanSeeTeamSide ? 'Add person' : 'Invite person' }}</span></button>
                                        }
                                        <button type="button" class="icon-btn show-narrow" data-testid="phone-nav-more-btn" aria-label="More sections" style="border:1px solid var(--mj-border-default)" (click)="isPhoneMoreMenuOpen = true; RefreshView()"><mjc-icon Name="more" /></button>
                                    </div>
                                </div>

                                <nav class="tabs" aria-label="Space sections" data-testid="space-strip-tabs">
                                    @for (tab of dec11StripTabs; track tab.id) {
                                        <button
                                            type="button"
                                            class="tab"
                                            [attr.aria-current]="(isDocEditorOpen ? tab.id === 'Library' : activeTab === tab.id) ? 'page' : null"
                                            [attr.data-testid]="'space-tab-' + tab.id.toLowerCase()"
                                            (click)="onDec11StripTabClicked(tab.id)"
                                        >
                                            <mjc-icon [Name]="tab.icon" /><span>{{ tab.label }}</span>
                                            @if (tab.count != null) {
                                                <span class="tab-cnt">{{ tab.count }}</span>
                                            }
                                        </button>
                                    }
                                    @if (showsPageWidthToggle) {
                                        <button
                                            type="button"
                                            class="tab-opt lay-btn"
                                            data-testid="page-width-toggle"
                                            [title]="pageWidth === 'full' ? 'Page is full width. Switch to centered' : 'Page is centered. Switch to full width'"
                                            (click)="togglePageWidth()"
                                        ><mjc-icon [Name]="pageWidth === 'full' ? 'layCenter' : 'layFull'" /><span>{{ pageWidth === 'full' ? 'Centered' : 'Full width' }}</span></button>
                                    }
                                </nav>
                            </section>
                        }

                        @if (isClientPreview) {
                            <div class="banner preview" role="status" data-testid="client-preview-banner">
                                <span class="row" style="gap:var(--mj-space-2)"><mjc-icon Name="eye" /><span><strong>Viewing as a client.</strong> This shows a client seat's access. Other {{ clientOrgName || 'client' }} seats may see less.</span></span>
                                <button type="button" class="btn sm" data-testid="exit-client-preview-btn" (click)="exitClientPreview()">Back to your view</button>
                            </div>
                        } @else if (isSpaceView && isSpaceClosed) {
                            <div class="banner" role="status" data-testid="space-status-banner">
                                <span class="row" style="gap:var(--mj-space-2)"><mjc-icon Name="info" /><span><strong>This space closed{{ closedOnLabel ? ' on ' + closedOnLabel : '' }}.</strong> Everything stays readable@if (rootSpaceCrumb; as root) {; new questions go to {{ root.label }}}.</span></span>
                                @if (rootSpaceCrumb; as root) {
                                    <button type="button" class="btn sm" (click)="onBreadcrumbSelected(root)">Open {{ root.label }}</button>
                                }
                            </div>
                        } @else if (isSpaceView && spaceStatus === 'Paused') {
                            <div class="banner" role="status" data-testid="space-status-banner">
                                <span class="row" style="gap:var(--mj-space-2)"><mjc-icon Name="info" /><span><strong>This space is paused.</strong> It is read-only until {{ firmName || 'the team' }} resumes it.</span></span>
                            </div>
                        }

                        <div class="workspace">
                            @if (isHomeView) {
                                <mjc-dec11-home
                                    [ActiveSpaceId]="activeSpaceId || null"
                                    [PageWidth]="pageWidth"
                                    [FirmName]="firmName"
                                    [GreetingName]="dec11GreetingName"
                                    [ShowStaffControls]="effectiveCanSeeTeamSide && !isClientPreview"
                                    [CanCreateSpace]="canCreateSpace && !isClientPreview"
                                    [Spaces]="dec11HomeSpaces"
                                    [NeedsItems]="dec11HomeNeedsItems"
                                    [WaitingItems]="dec11HomeWaitingItems"
                                    [ComingMeetings]="dec11HomeMeetings"
                                    [MyTasks]="dec11HomeTasks"
                                    [RecentFiles]="dec11HomeFiles"
                                    [SinceItems]="dec11HomeSinceItems"
                                    [ActiveTab]="dec11HomeActiveTab"
                                    (PageWidthToggled)="togglePageWidth()"
                                    (SpacesRequested)="openQuickJump()"
                                    (ActiveTabChanged)="onDec11HomeTabChanged($event)"
                                    (SpaceSelected)="onSpaceOpenRequested($event)"
                                    (NewSpaceRequested)="openNewSpaceDialog()"
                                    (JumpRequested)="openQuickJump()"
                                    (AssistantRequested)="toggleAssistantPanel()"
                                    (NeedsActionClicked)="onDec11HomeNeedsClicked($event)"
                                    (TaskOpened)="onDec11HomeTaskOpened($event)"
                                    (TaskToggled)="onDec11HomeTaskToggled($event)"
                                    (FileOpened)="onDec11HomeFileOpened($event)"
                                    (MeetingOpened)="onDec11HomeMeetingOpened($event)"
                                    (SinceItemClicked)="onDec11HomeSinceClicked($event)"
                                    (OpenProfileRequested)="openUserProfile()"
                                    (TasksBulkDone)="onDec11TasksBulkDone($event)"
                                />
                            } @else {
                                        @if (isLoadingSpace) {
                                            <main class="main-pane"><div class="container wide"><mj-loading Text="Loading space..."></mj-loading></div></main>
                                        } @else if (isDocEditorOpen && activeDocModel) {
                                            <mjc-mj-docs-editor
                                                data-testid="space-docs-editor"
                                                [Document]="activeDocModel"
                                                [CanEdit]="effectiveCanContribute && !isSpaceClosed"
                                                [IsClientPreview]="isClientPreview"
                                                [CanShare]="effectiveCanShareItems && !isSpaceClosed"
                                                [IsSaving]="isSavingDocVersion"
                                                [IsNew]="activeDocIsNew"
                                                [SpaceName]="spaceTitle"
                                                [TeamOrgName]="firmName"
                                                (CloseRequested)="closeDocEditor()"
                                                (DiscardRequested)="onDocDiscardRequested()"
                                                (SaveNewVersion)="onSaveDocNewVersion($event)"
                                                (ActiveAiVersionChanged)="onSetActiveAiDocVersion($event)"
                                                (RollbackRequested)="onRollbackDocVersion($event)"
                                                (ShareRequested)="onDocEditorShareRequested()"
                                                (UnshareRequested)="onDocEditorUnshareRequested()"
                                            />
                                        } @else {
                                        @if (contributedTabComponent; as tabComponent) {
                                            <ng-template #contributedTab>
                                                <ng-container
                                                    [mjcContributedTabHost]="tabComponent"
                                                    [TabInputs]="{ SpaceId: activeSpaceId, SpaceTypeCode: activeSpaceTypeCode, SpaceName: spaceTitle, CanSchedule: effectiveCanAddHere, CanSeeTeamSide: effectiveCanSeeTeamSide, CurrentUserId: currentUser?.ID || '', CurrentPersonId: currentViewerPersonId, ChildSpaces: activeSpaceChildSpaces, PreloadedMeetings: preloadedVisibleSpaceMeetings, PreloadedMeetingsSpaceId: preloadedSpaceMeetingsSpaceId, ExternalFilter: meetingRailFilter, ExternalSearchQuery: meetingRailSearch, UseExternalDrawer: true, DefaultBand: bandChoice?.start ?? typeDefaultBand ?? spaceAudienceBand, AllowedBands: bandChoice?.allowed ?? bothBands, OpenArtifact: openArtifactSlideoverBound, IsCalendarSynced: calendarPrefs.outlookConnected, IsClientPreview: isClientPreview, CanWrite: effectiveCanContribute && !isSpaceClosed, FirmName: firmName, PeopleCount: activeMemberCount, StaffCount: teamMemberCount, AudienceGroups: dec11MeetingAudienceGroups }"
                                                    (CreateMeetingRequested)="onCreateSpaceMeeting($event.draft, $event.instance)"
                                                    (OpenMeetingChatRequested)="onOpenMeetingChat($event)"
                                                    (OpenMeetingRequested)="onOpenMeetingRecord($event)"
                                                    (OpenArtifactRequested)="onOpenArtifactRequested($event)"
                                                    (OpenTaskRequested)="onOpenMeetingFollowUpTask($event)"
                                                    (MeetingsChanged)="onTabMeetingsChanged($event)"
                                                    (MeetingDrawerRequested)="onTabMeetingDrawerRequested($event)"
                                                    (AskInGeneralRequested)="onOpenChatRequested()"
                                                    (OpenIntegrationsRequested)="openUserProfile()"
                                                    (FilterChanged)="meetingRailFilter = $event"
                                                    (SearchQueryChanged)="meetingRailSearch = $event"
                                                ></ng-container>
                                            </ng-template>
                                            @if (isMeetingsTabComponent) {
                                                <ng-container [ngTemplateOutlet]="contributedTab" />
                                            } @else {
                                                <main class="main-pane">
                                                    <div class="container wide" data-testid="contributed-tab-stage">
                                                        @if (activeTab === 'Overview' && spacePins.length > 0) {
                                                            <mjc-pinned-strip [Pins]="spacePins" [Title]="pinnedLabel" (OpenRequested)="onPinOpen($event)" (UnpinRequested)="onUnpin($event)" />
                                                        }
                                                        <ng-container [ngTemplateOutlet]="contributedTab" />
                                                    </div>
                                                </main>
                                            }
                                        } @else {
                                        @switch (activeTab) {
                                            @case ('Overview') {
                                                <mjc-dec11-brief
                                                    [Summary]="spaceSubtitle"
                                                    [ProgressLabel]="dec11BriefProgress.progressLabel"
                                                    [ProgressPct]="dec11BriefProgress.progressPct"
                                                    [ProgressNext]="dec11BriefProgress.progressNext"
                                                    [SinceItems]="dec11BriefSinceItems"
                                                    [NeedsYouItems]="dec11BriefNeedsYouItems"
                                                    [Outcomes]="dec11BriefOutcomes"
                                                    [AgreedOutcomes]="dec11BriefAgreedOutcomes"
                                                    [HasOutcomes]="true"
                                                    [KeyRoles]="dec11BriefKeyRoles"
                                                    [KeyRoleSuggestions]="dec11BriefKeyRoleSuggestions"
                                                    [RecentActivity]="dec11BriefActivity"
                                                    [MainChat]="dec11BriefMainChat"
                                                    [TotalChatCount]="visibleSpaceConversations.length"
                                                    [PinnedFiles]="dec11BriefPinnedFiles"
                                                    [TotalFileCount]="visibleLibraryRows.length"
                                                    [KeyContacts]="dec11BriefKeyContacts"
                                                    [TotalPeopleCount]="headerTotalPeople"
                                                    [StaffCount]="headerStaffAvatars.length"
                                                    [ExternalCount]="isSpaceSealed ? 0 : outsideParticipantCount"
                                                    [ExternalOrgLabel]="clientOrgName || 'Client'"
                                                    [IsSealed]="isSpaceSealed && effectiveCanSeeTeamSide"
                                                    [ChildSpaces]="dec11BriefChildSpaces"
                                                    [SpaceName]="spaceTitle"
                                                    [ShowStaffControls]="effectiveCanSeeTeamSide && !isClientPreview"
                                                    [CanEditOutcomes]="effectiveCanShareItems && !isSpaceClosed && !isClientPreview"
                                                    [HasTasks]="hasTab('Work')"
                                                    [HasFiles]="hasTab('Library')"
                                                    [HasChat]="hasTab('Chat')"
                                                    [IsReadOnly]="isSpaceClosed || spaceStatus === 'Paused'"
                                                    [ViewerName]="dec11CurrentUserName"
                                                    [StaffOrgName]="firmName"
                                                    [People]="dec11BriefKeyContacts"
                                                    [SpaceTasks]="dec11OutcomeTasks"
                                                    [HasCustomCards]="visibleOverviewContributedCards.length > 0 || (hasDetails && !!detailsView)"
                                                    (SinceItemClicked)="onDec11BriefSinceClicked($event)"
                                                    (NeedsActionClicked)="onDec11BriefNeedsClicked($event)"
                                                    (ViewAllTasks)="onDec11OpenTasksView('list')"
                                                    (ViewOutcomes)="onDec11BriefViewOutcomes($event)"
                                                    (AddTaskForOutcome)="onDec11NewTaskRequested({ outcomeId: $event })"
                                                    (ActivityClicked)="onDec11BriefActivityClicked($event)"
                                                    (ViewAllChat)="onTabSelectRequested('Chat')"
                                                    (OpenChatThread)="onDec11BriefOpenChat($event)"
                                                    (ViewAllFiles)="onTabSelectRequested('Library')"
                                                    (OpenFile)="onDec11BriefOpenFile($event)"
                                                    (OpenMjDoc)="onDec11BriefOpenMjDoc($event)"
                                                    (ViewAllPeople)="onTabSelectRequested('People')"
                                                    (OpenChildSpace)="onSpaceOpenRequested($event)"
                                                    (OpenTask)="onTaskDoubleClicked($event)"
                                                    (OpenAssistant)="toggleAssistantPanel()"
                                                    (OutcomeSaved)="onDec11BriefOutcomeSaved($event)"
                                                    (OutcomeCheckinAdded)="onDec11BriefOutcomeCheckinAdded($event)"
                                                    (OutcomeRemoved)="onDec11BriefOutcomeRemoved($event)"
                                                    (OutcomeRemoveUndone)="onDec11BriefOutcomeRemoveUndone($event)"
                                                    (KeyRolesSaved)="onDec11BriefKeyRolesSaved($event)"
                                                    (ContactAction)="onContactAction($event.channel, $event.value, $event.contactId)"
                                                >
                                                    @for (card of visibleOverviewContributedCards; track card.key) {
                                                        @if (card.component) {
                                                            <ng-container *ngComponentOutlet="card.component; inputs: { SpaceId: activeSpaceId, Sequence: card.sortKey ?? 0 }" />
                                                        }
                                                    }
                                                    @if (spaceDetails; as details) {
                                                        @if (detailsView; as view) {
                                                            <section class="card pad" data-testid="brief-about-card">
                                                                <mjc-space-details-view [Record]="details.Leaf" [Presentation]="view.presentation" [Fields]="view.fields" [Component]="view.component" [FormSections]="view.formSections" [EditMode]="false" />
                                                            </section>
                                                        }
                                                    }
                                                </mjc-dec11-brief>
                                            }
                                            @case ('Library') {
                                                <mjc-dec11-files
                                                    [Files]="dec11Files"
                                                    [CustomFolders]="dec11CustomFolders"
                                                    [ShowBands]="effectiveCanSeeTeamSide && overviewHasSharedBand"
                                                    [ExternalOrgLabel]="clientOrgName || 'Client'"
                                                    [CanWrite]="effectiveCanAddHere && !isSpaceClosed && !isClientPreview"
                                                    [CanShare]="effectiveCanShareItems && !isSpaceClosed && !isClientPreview"
                                                    [IsClientPreview]="isClientPreview"
                                                    [IsStaff]="effectiveCanSeeTeamSide && !isClientPreview"
                                                    [FirmName]="firmName"
                                                    [SpaceName]="spaceTitle"
                                                    [OutsideCount]="isSpaceSealed ? 0 : outsideParticipantCount"
                                                    (OpenFile)="onDec11FilesOpenFile($event)"
                                                    (ShareFile)="onDec11FilesShare($event)"
                                                    (UnshareFile)="openUnshareDialog($event.id)"
                                                    (DeleteFile)="openDeleteDialog($event.id)"
                                                    (NewDocRequested)="onCreateNewDocClicked()"
                                                    (NewFolderRequested)="onDec11FolderCreated($event)"
                                                    (FolderRenamed)="onDec11FolderRenamed($event)"
                                                    (FolderDeleted)="onDec11FolderDeleted($event)"
                                                    (UploadFileRequested)="onUploadClicked()"
                                                    (BulkShare)="onDec11BulkShare($event)"
                                                    (BulkUnshare)="onDec11BulkUnshare($event)"
                                                    (BulkDelete)="onDec11BulkDelete($event)"
                                                    (BulkMove)="onDec11BulkMove($event)"
                                                    (OpenFileVersion)="onDec11OpenFileVersion($event)"
                                                    (UseFileVersion)="onDec11UseFileVersion($event)"
                                                />
                                            }
                                            @case ('Work') {
                                                <mjc-dec11-tasks
                                                    #dec11TasksRef
                                                    [SpaceId]="activeSpaceId"
                                                    [Tasks]="dec11Tasks"
                                                    [PrioritiesItems]="prioritiesWidgetModel.priorities"
                                                    [PrioritiesMetrics]="prioritiesWidgetModel.metrics"
                                                    [Outcomes]="dec11TasksOutcomes"
                                                    [AlwaysShowOutcomes]="effectiveCanContribute && effectiveCanSeeTeamSide && !isSpaceClosed && !isClientPreview"
                                                    [FocusOutcomeId]="dec11FocusOutcomeId"
                                                    [CanWrite]="effectiveCanContribute && !isSpaceClosed && !isClientPreview"
                                                    [ShowStaffControls]="effectiveCanSeeTeamSide && !isClientPreview"
                                                    [IsClientPreview]="isClientPreview"
                                                    [CurrentUserName]="dec11CurrentUserName"
                                                    [IsMixedSpace]="overviewHasSharedBand"
                                                    [ClientOrgName]="clientOrgName"
                                                    [FirmName]="firmName"
                                                    [InitialView]="dec11TasksViewMode"
                                                    (TaskOpened)="onTaskDoubleClicked($event)"
                                                    (TaskToggled)="onDec11TaskToggled($event)"
                                                    (TasksBulkDone)="onDec11TasksBulkDone($event)"
                                                    (NewTaskRequested)="onDec11NewTaskRequested($event)"
                                                    (AddOutcomeRequested)="onDec11AddOutcomeRequested()"
                                                    (OutcomeOpened)="onDec11TaskOutcomeOpened($event)"
                                                    (PriorityCreateRequested)="onDec11PriorityCreated($event)"
                                                    (MetricCreateRequested)="onPriorityKpiCreated($event)"
                                                    (MetricUpdated)="onPriorityKpiUpdated($event)"
                                                    (MetricEdited)="onPriorityKpiEdited($event)"
                                                    (MetricDeleted)="onPriorityKpiDeleted($event)"
                                                    (PriorityProgressUpdated)="onDec11PriorityProgressUpdated($event)"
                                                    (ViewModeChanged)="onDec11TasksViewModeChanged($event)"
                                                />
                                            }
                                            @case ('Chat') {
                                                <mjc-space-chat
                                                    [IsReadOnly]="isClientPreview || chatStateNow.kind === 'closed' || chatStateNow.kind === 'noSeat' || chatStateNow.kind === 'seatUnknown'"
                                                    [IsPending]="chatStateNow.kind === 'pending'"
                                                    [ReadOnlyNote]="isClientPreview ? 'Viewing as client — posting is disabled.' : chatReadOnlyNote"
                                                    [OutsideParticipantCount]="outsideParticipantCount"
                                                    [ConversationId]="activeConversationId"
                                                    [ConversationName]="activeConversationName"
                                                    [CurrentUser]="currentUser"
                                                    [SpaceId]="activeSpaceId"
                                                    [SpaceName]="spaceTitle"
                                                    [SpaceEntityId]="spaceEntityId"
                                                    [AudienceBand]="effectiveChatAudienceBand"
                                                    [ParticipantCount]="conversationParticipantCount"
                                                    [DefaultAgentId]="chatDefaultAgentId"
                                                    [DefaultAgentName]="chatDefaultAgentName || ''"
                                                    [LinkedWorkstreamItem]="activeConversationLinkedItem"
                                                    [AgentReplyMode]="chatAgentReplyMode"
                                                    [AllowedAgentIDs]="chatAllowedAgentIds"
                                                    [EnableDecisionRouting]="chatDecisionRoutingAvailable"
                                                    [CanStartConversation]="canStartConversation && !isSpaceClosed && !isClientPreview"
                                                    [CanStartDirectMessage]="canStartConversation && !isSpaceClosed && !isClientPreview && chatDmPeople.length > 0"
                                                    [CanBranch]="effectiveCanContribute && !isSpaceClosed && !isClientPreview"
                                                    [HasConversations]="visibleSpaceConversations.length > 0"
                                                    [Conversations]="visibleSpaceConversations"
                                                    [ActiveConversationId]="activeConversationId"
                                                    [MentionPeople]="chatMentionPeople"
                                                    [SpaceMembers]="spaceMembers"
                                                    [AgentHistoryFrom]="chatAgentHistoryFrom"
                                                    [AgentTurnHandler]="handleAgentTurn"
                                                    [RetrievalScope]="chatRetrievalScope"
                                                    [AllowEverythingScope]="isOneToOneActiveConversation"
                                                    [Citations]="chatCitations"
                                                    [SourceReceipts]="chatSourceReceipts"
                                                    (RetrievalScopeChanged)="onChatRetrievalScopeChanged($event)"
                                                    (CitationClicked)="onChatCitationClicked($event)"
                                                    (SourceReceiptOpenRequested)="onChatSourceReceiptOpen($event)"
                                                    (ArtifactOpenRequested)="onOpenArtifactRequested($event)"
                                                    (AfterAgentTurnCompleted)="onChatAfterAgentTurnCompleted()"
                                                    (BranchFromMessage)="openChatBranchDialog($event)"
                                                    [AutoNameConversation]="false"
                                                    [ComposerDraft]="composerDraft"
                                                    (ComposerDraftConsumed)="composerDraft = null"
                                                    [PendingMessage]="pendingChatMessage"
                                                    [PendingMessageConversationId]="pendingChatMessageConversationId"
                                                    (PendingMessageConsumed)="pendingChatMessage = null; pendingChatMessageConversationId = null"
                                                    (LinkedItemOpenRequested)="onOpenLinkedWorkstreamItem($event)"
                                                    (RecordLinkOpenRequested)="onOpenRecordLink($event)"
                                                    (ConversationSelectRequested)="onSpaceConversationSelected($event)"
                                                    (NewConversationRequested)="openNewConversationDialog()"
                                                    (NewDirectMessageRequested)="openNewDirectMessageDialog()"
                                                    [IsStaff]="effectiveCanSeeTeamSide && !isClientPreview"
                                                    [StaffOrgName]="firmName"
                                                    [ClientOrgName]="clientOrgName"
                                                    [ReadOnlyState]="chatReadonlyBarState"
                                                    [PosterNames]="chatPosterNames"
                                                    [ViewerName]="dec11CurrentUserName"
                                                    [SelfName]="dec11CurrentUserName"
                                                    [SpaceStatus]="spaceStatus"
                                                    [ScopedFiles]="chatScopedFiles"
                                                    [SubSpaceCount]="overviewSubSpaces.length"
                                                    [ExcludedSubSpaceNames]="assistantExcludedSubSpaceNames"
                                                    [MessageFollowUps]="chatMessageFollowUps"
                                                    [FilesInScopeOpen]="isChatFilesScopeOpen"
                                                    [CanPinConversation]="effectiveCanSeeTeamSide && !isClientPreview && !isSpaceClosed"
                                                    [IsConversationPinned]="isActiveConversationPinned"
                                                    (PinConversationRequested)="onPinConversationRequested($event)"
                                                    (MessageEditRequested)="onChatMessageEditRequested($event)"
                                                    (FilesInScopeToggled)="isChatFilesScopeOpen = !isChatFilesScopeOpen"
                                                    (ScopedFileSelected)="onScopedFileSelected($event)"
                                                />
                                            }
                                            @case ('Data') {
                                                <main class="main-pane"><div class="container wide">
                                                <mjc-space-data
                                                    [Entries]="dataEntries"
                                                    [SelectedGrantId]="selectedDataGrantId"
                                                    [SelectedLabel]="selectedDataLabel"
                                                    [Run]="dataRun"
                                                    [CanPin]="!!currentUser"
                                                    [SharedLabel]="sharedBandLabel"
                                                    [TeamLabel]="teamBandLabel"
                                                    [EmptyMessage]="dataEmptyMessage"
                                                    (EntrySelectRequested)="onDataEntrySelected($event)"
                                                    (PinToggleRequested)="onDataPinToggle($event)"
                                                    (RerunRequested)="rerunDataEntry()"
                                                >
                                                    @if (dataEmbedded; as embedded) {
                                                        <mj-react-component [Component]="embedded.spec" [ComponentProps]="embedded.props" />
                                                    }
                                                </mjc-space-data>
                                                </div></main>
                                            }
                                            @case ('Notes') {
                                                <main class="main-pane"><div class="container wide">
                                                <mjc-space-notes
                                                    #notesPanel
                                                    [Title]="notesLabel"
                                                    [Notes]="visibleSpaceNotes"
                                                    [IsLoading]="isLoadingNotes"
                                                    [ErrorMessage]="notesError"
                                                    [IsSaving]="isSavingNote"
                                                    [SaveError]="noteSaveError"
                                                    [TurningIntoDocumentNoteId]="turningIntoDocumentNoteId"
                                                    [PromotedDocsByNoteId]="promotedDocsByNoteId"
                                                    [CanWrite]="effectiveCanContribute"
                                                    [CanSeeTeam]="effectiveCanSeeTeamSide"
                                                    [IsReadOnly]="isSpaceClosed || isClientPreview"
                                                    [DefaultBand]="noteDefaultBand"
                                                    [SharedLabel]="sharedBandLabel"
                                                    [TeamLabel]="teamBandLabel"
                                                    [PromotionConsequence]="notePromotionConsequence"
                                                    (SaveRequested)="onNoteSave($event)"
                                                    (DeleteRequested)="onNoteDelete($event)"
                                                    (PromoteRequested)="onNotePromote($event)"
                                                    (TurnIntoDocumentRequested)="onNoteTurnIntoDocument($event)"
                                                    (OpenDocumentRequested)="onOpenPromotedNoteDocument($event)"
                                                    (PinToggleRequested)="onNotePinToggle($event)"
                                                />
                                                </div></main>
                                            }
                                            @case ('People') {
                                                <mjc-space-people
                                                    #spacePeopleRef
                                                    [Members]="spaceMembers"
                                                    [SpaceName]="spaceTitle"
                                                    [IsSendingInvite]="isSendingInvite"
                                                    [InviteOutcome]="inviteOutcome"
                                                    [RedemptionUrl]="inviteRedemptionUrl"
                                                    [CanInvite]="!isSpaceClosed && (effectiveCanInviteHere || (mayAdministerSpaces && !isClientPreview))"
                                                    [CanAddExisting]="!isSpaceClosed && (effectiveCanInviteHere || mayAdministerSpaces) && effectiveCanSeeTeamSide && !isClientPreview"
                                                    [ExistingUsers]="existingDirectoryUsers"
                                                    [IsAddingExisting]="isAddingExistingMember"
                                                    [AddExistingOutcome]="addExistingOutcome"
                                                    [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                    [RoleOptions]="grantableRoleOptions"
                                                    [CanManageSeats]="!isSpaceClosed && (effectiveCanInviteHere || (mayAdministerSpaces && !isClientPreview))"
                                                    [CanMessage]="canStartConversation && !isSpaceClosed && !isClientPreview && chatDmPeople.length > 0"
                                                    [IsBusy]="isChangingSeat"
                                                    [CurrentUserId]="currentUser?.ID ?? ''"
                                                    [FirmName]="firmName"
                                                    [ClientOrgName]="clientOrgName"
                                                    [IsPreview]="isClientPreview"
                                                    [IsReadOnly]="isSpaceClosed || spaceStatus === 'Paused'"
                                                    [IsSealed]="isSpaceSealed"
                                                    [ShowUserProfileLink]="true"
                                                    [ShowSubTeams]="effectiveCanSeeTeamSide && !isClientPreview"
                                                    [SubTeams]="dec11SpaceSubTeams"
                                                    [PersonDetails]="dec11PersonDetails"
                                                    (ProfileRequested)="openUserProfile()"
                                                    (MessageRequested)="onDirectMessageToMember($event)"
                                                    (SubTeamSaveRequested)="onSpaceSubTeamSaved($event)"
                                                    (SubTeamDeleteRequested)="onSpaceSubTeamDeleted($event)"
                                                    (AddExistingMemberRequested)="onAddExistingMember($event)"
                                                    (AddExistingOutcomeDismissed)="addExistingOutcome = null"
                                                    (InviteMemberRequested)="onInviteMember($event)"
                                                    (InviteOutcomeDismissed)="inviteOutcome = null; inviteRedemptionUrl = null"
                                                    (ApproveMemberRequested)="onApproveMember($event)"
                                                    (RemoveMemberRequested)="onRemoveMember($event)"
                                                    (ChangeRoleRequested)="onChangeMemberRole($event)"
                                                    (ContactActionRequested)="onContactAction($event.channel, $event.value)"
                                                />
                                            }
                                            @case ('Settings') {
                                                <mjc-space-settings
                                                    [Settings]="spaceSettings"
                                                    [isSaving]="isSavingSettings"
                                                    [saveSuccessMessage]="settingsSaveSuccess"
                                                    [saveInfoMessage]="settingsInfoMessage"
                                                    [IsRootSpace]="!activeSpaceRecord?.ParentID"
                                                    [ParentSpaceName]="activeParentSpaceName"
                                                    [IsBusy]="isChangingLifecycle"
                                                    [CanEdit]="settingsAccessNow.canEdit"
                                                    [CanChangeLifecycle]="settingsAccessNow.canChangeLifecycle"
                                                    [CanAdminister]="mayAdministerSpaces"
                                                    [ReadOnlyNote]="settingsAccessNow.readOnlyNote"
                                                    [CloseConsequence]="closeConsequenceText"
                                                    [AgentName]="chatDefaultAgentName || ''"
                                                    [SpaceId]="activeSpaceId"
                                                    [SpaceTypeCode]="activeSpaceTypeCode"
                                                    [ContributedSections]="settingsContributedSections"
                                                    [HasDetails]="hasDetails"
                                                    [DetailsTitle]="detailsTitle"
                                                    [DetailsEditable]="settingsAccessNow.canEdit"
                                                    [DetailsDirty]="!!spaceDetails?.Dirty"
                                                    [DetailsIncomplete]="detailsIncomplete"
                                                    [IsSavingDetails]="isSavingDetails"
                                                    [DetailsMessage]="detailsMessage"
                                                    [DetailsError]="detailsError"
                                                    (SaveDetailsRequested)="onSaveDetails()"
                                                    (DiscardDetailsRequested)="onDiscardDetails()"
                                                    (CloseSpaceRequested)="onChangeSpaceLifecycle(true)"
                                                    (ReopenSpaceRequested)="onChangeSpaceLifecycle(false)"
                                                    (SaveSettingsRequested)="onSaveSettings($event)"
                                                    (PauseSpaceRequested)="onPauseSpace()"
                                                    (IconTintApplied)="onSpaceIconTintApplied($event)"
                                                    [ParentIsSealed]="parentIsSealed"
                                                    [ClientLabel]="clientOrgName"
                                                    [ClientPeopleCount]="inheritedOutsideNames.length"
                                                    [ClientPeopleNames]="inheritedOutsideNames"
                                                    [StaffOrgName]="firmName"
                                                    [EmailProviderOptions]="emailProviderOptions"
                                                >
                                                    <div mjcSettingsDetails class="details-form" style="display: contents">
                                                        @if (spaceDetails; as details) {
                                                            @if (detailsView; as view) {
                                                                <mjc-space-details-view
                                                                    [Record]="details.Leaf"
                                                                    [Presentation]="view.presentation"
                                                                    [Fields]="view.fields"
                                                                    [Component]="view.component"
                                                                    [FormSections]="view.formSections"
                                                                    [EditMode]="settingsAccessNow.canEdit && !isSavingDetails"
                                                                    (Changed)="onDetailChanged()"
                                                                />
                                                            }
                                                        }
                                                    </div>
                                                </mjc-space-settings>
                                            }
                                        }
                                        }
                                        }
                            }

                            @if (isSpaceView && isDrawerOpen && selectedLibraryRow; as previewRow) {
                                <mjc-item-preview
                                    data-testid="files-preview-drawer"
                                    [Kind]="previewRow.kind"
                                    [Title]="previewRow.name"
                                    [Meta]="previewMeta"
                                    [Paragraphs]="previewParagraphs"
                                    [Band]="previewRow.band"
                                    [BandLabel]="previewBandLabel"
                                    [AudienceSubtitle]="previewAudienceSub"
                                    [StaffAvatars]="previewStaffAvatars"
                                    [CanShare]="effectiveCanShareItems && previewRow.band === 'Team' && !isSpaceClosed && !isClientPreview"
                                    [FlagCount]="previewRow.flagCount ?? 0"
                                    [FlagTitle]="previewFlagTitle"
                                    [FlagDescription]="previewFlagDescription"
                                    [RecentUses]="previewRecentUses"
                                    [FileId]="previewRow.fileId ?? previewRow.id"
                                    [IsOpeningFile]="isOpeningFile"
                                    [OpeningLabel]="openingFileLabel"
                                    [IsStaff]="effectiveCanSeeTeamSide && !isClientPreview"
                                    [SpaceName]="spaceTitle"
                                    [ClientOrgName]="clientOrgName || 'Client'"
                                    [TeamOrgName]="firmName"
                                    [TeamPeople]="filePeople('Team')"
                                    [ClientPeople]="filePeople('Shared')"
                                    [Folder]="previewRow.folder"
                                    [Size]="previewRow.sizeLabel ?? ''"
                                    [OpenedLabel]="previewOpenedLabel"
                                    [IsLoadingPreview]="isLoadingPreview"
                                    [Versions]="previewFileVersions"
                                    [VersionInUse]="previewRow.activeVersionNumber ?? null"
                                    [AssistantOff]="isAssistantDisabled"
                                    [IsPinned]="isLibraryRowPinned(previewRow)"
                                    [CanChange]="effectiveCanAddHere && !isSpaceClosed && !isClientPreview && (effectiveCanSeeTeamSide || isLibraryRowAddedByMe(previewRow))"
                                    [CanUnshare]="effectiveCanShareItems && previewRow.band === 'Shared' && !isSpaceClosed && !isClientPreview"
                                    [CanDiscuss]="hasTab('Chat') && effectiveCanContribute && !isSpaceClosed && !isClientPreview"
                                    [IsNative]="isNativeDocRow(previewRow)"
                                    (CloseRequested)="onCloseDrawerRequested()"
                                    (ShareRequested)="onShareRequested(previewRow)"
                                    (OpenFileRequested)="onOpenFileRequested($event)"
                                    (UnshareRequested)="openUnshareDialog(previewRow.id)"
                                    (MoveRequested)="onPreviewMoveRequested(previewRow.id)"
                                    (PinToggled)="onPreviewPinToggled(previewRow, $event)"
                                    (EditRequested)="onPreviewEditRequested(previewRow)"
                                    (DiscussRequested)="onPreviewDiscussRequested(previewRow)"
                                    (NewVersionRequested)="openNewVersionDialog(previewRow.id)"
                                    (VersionInUseChanged)="onPreviewVersionInUseChanged(previewRow, $event)"
                                    (DeleteRequested)="openDeleteDialog(previewRow.id)"
                                />
                            }

                            <mjc-space-assistant-panel
                                [Open]="isAssistantPanelOpen"
                                [SpaceName]="activeSpaceId ? spaceTitle : ''"
                                [SelectedSpaceId]="assistantSpaceId"
                                [OpenedFromHome]="activeView !== 'space'"
                                [SpaceOptions]="assistantSpaceOptions"
                                [SubSpaceCount]="overviewSubSpaces.length"
                                [ExcludedSubSpaceNames]="assistantExcludedSubSpaceNames"
                                [IsStaff]="effectiveCanSeeTeamSide"
                                [IsClientPreview]="isClientPreview"
                                [IsMixedSpace]="overviewHasSharedBand"
                                [ClientLabel]="clientOrgName || 'Client'"
                                [StaffOrgName]="firmName"
                                [ScopeMode]="assistantScopeMode"
                                [ClientSafeMode]="assistantClientSafeMode"
                                [PlanFirst]="assistantPlanFirst"
                                [DisabledReason]="assistantDisabledTooltip"
                                [IsSending]="isAssistantSending"
                                [Messages]="assistantMessages"
                                (CloseRequested)="isAssistantPanelOpen = false; RefreshView()"
                                (SpaceSelected)="onAssistantSpaceSelected($event)"
                                (SpaceChangeRequested)="assistantSpaceId = null; RefreshView()"
                                (ScopeModeChanged)="assistantScopeMode = $event; RefreshView()"
                                (ClientSafeModeChanged)="assistantClientSafeMode = $event; RefreshView()"
                                (PlanFirstChanged)="assistantPlanFirst = $event; RefreshView()"
                                (PlanApproved)="onAssistantPlanApproved($event)"
                                (PlanAdjusted)="onAssistantPlanAdjusted($event)"
                                (SourceClicked)="onAssistantSourceClicked($event)"
                                (MessageSent)="onAssistantMessageSent($event)"
                            />
                            </div>

                        @if (isSpaceView) {
                            <nav class="phone-nav" aria-label="Mobile sections" data-testid="phone-nav" [style.gridTemplateColumns]="'repeat(' + phoneNavItems.length + ', 1fr)'">
                                @for (item of phoneNavItems; track item.id) {
                                    @if (item.id === 'assistant') {
                                        <button type="button" style="color:var(--mjc-private)" [disabled]="isAssistantDisabled" [attr.aria-current]="isAssistantPanelOpen ? 'page' : null" (click)="toggleAssistantPanel()"><mjc-icon Name="spark" /><span>{{ isAssistantDisabled ? 'Off' : 'Assistant' }}</span></button>
                                    } @else {
                                        <button type="button" [attr.aria-current]="activeTab === item.id && !isAssistantPanelOpen ? 'page' : null" (click)="onPhoneNavSelect(item.id)"><mjc-icon [Name]="item.icon" /><span>{{ item.label }}</span></button>
                                    }
                                }
                            </nav>
                        }

                        @if (isPhoneMoreMenuOpen) {
                            <mjc-dlg Mode="modal" class="phone-more-menu" [Title]="'More in ' + (spaceTitle || 'this space')" data-testid="phone-more-menu" (Closed)="isPhoneMoreMenuOpen = false; RefreshView()">
                                <div class="col" style="gap:var(--mj-space-1)">
                                    @for (tab of phoneMoreTabs; track tab.id) {
                                        <button type="button" class="rail-item" (click)="onPhoneNavSelect(tab.id)"><span class="rail-l"><mjc-icon [Name]="tab.icon" /><span>{{ tab.label }}{{ tab.id === 'People' ? ' (' + headerTotalPeople + ')' : '' }}</span></span></button>
                                    }
                                    @if (canSeeTeamSide && !isClientPreview && overviewHasSharedBand) {
                                        <button type="button" class="rail-item" (click)="isPhoneMoreMenuOpen = false; toggleClientPreview()"><span class="rail-l"><mjc-icon Name="eye" /><span>View as client</span></span></button>
                                    }
                                    <button type="button" class="rail-item" (click)="isPhoneMoreMenuOpen = false; onBackToSpacesRequested()"><span class="rail-l"><mjc-icon Name="home" /><span>Home</span></span></button>
                                </div>
                            </mjc-dlg>
                        }

                        <mjc-toast />

                        @if (isUserProfileOpen) {
                            <mjc-user-profile
                                [Profile]="userProfileState"
                                [SpaceOptions]="profileSpaceNotifyOptions"
                                [PageWidth]="pageWidth"
                                (ProfileChanged)="onUserProfileChanged($event)"
                                (SpaceNotifyToggled)="onProfileSpaceNotifyToggled($event)"
                                (CalendarPrefsChanged)="onProfileCalendarPrefsChanged($event)"
                                (PageWidthChange)="setPageWidth($event, false)"
                                (CloseRequested)="closeUserProfile()"
                            />
                        }

                        @if (dec11DrawerTask; as drawerTask) {
                            <mjc-task-drawer
                                [Task]="drawerTask"
                                [SubTasks]="dec11DrawerSubTasks"
                                [Comments]="drawerTaskComments"
                                [People]="dec11TaskPeople"
                                [IsStaff]="effectiveCanSeeTeamSide && !isClientPreview"
                                [CanWrite]="effectiveCanContribute && !isSpaceClosed && !isClientPreview"
                                [CurrentUserName]="dec11CurrentUserName"
                                [IsMixedSpace]="overviewHasSharedBand"
                                [ClientOrgName]="clientOrgName"
                                [FirmName]="firmName"
                                (Closed)="closeTaskDrawer()"
                                (StatusChanged)="onTaskDrawerStatusChanged($event)"
                                (DescriptionSaved)="onTaskDrawerDescriptionSaved($event)"
                                (CommentPosted)="onTaskDrawerCommentPosted($event)"
                                (SubTaskAdded)="onTaskDrawerSubTaskAdded($event)"
                                (SubTaskToggled)="onTaskDrawerSubTaskToggled($event)"
                                (SignedOff)="onTaskDrawerSignedOff($event)"
                                (ChangesRequested)="onTaskDrawerChangesRequested($event)"
                                (DiscussRequested)="onTaskDrawerDiscussRequested($event)"
                            />
                        }

                        @if (isWhoDrawerOpen) {
                            <mjc-people-who-drawer
                                [Members]="spaceMembers"
                                [SpaceName]="spaceTitle"
                                [ConversationTitle]="activeTab === 'Chat' ? activeConversationName : ''"
                                [ConversationBand]="activeTab === 'Chat' ? effectiveChatAudienceBand : ''"
                                [CanSeeTeamSide]="effectiveCanSeeTeamSide && !isClientPreview"
                                [CurrentUserId]="currentUser?.ID ?? ''"
                                [FirmName]="firmName"
                                [ClientOrgName]="clientOrgName"
                                [PersonDetails]="dec11PersonDetails"
                                [ShowAssistant]="!isAssistantDisabled"
                                [CanMessage]="canStartConversation && !isSpaceClosed && !isClientPreview && chatDmPeople.length > 0"
                                (Closed)="isWhoDrawerOpen = false; RefreshView()"
                                (OpenPeopleRequested)="isWhoDrawerOpen = false; onTabSelectRequested('People')"
                                (MessageRequested)="isWhoDrawerOpen = false; onDirectMessageToMember($event)"
                            />
                        }

                        @if (unshareRow; as row) {
                            <mjc-file-unshare-dialog
                                [ItemName]="row.name"
                                [ClientOrgName]="clientOrgName"
                                [ClientCount]="outsideParticipantCount"
                                (Confirmed)="onUnshareConfirmed(row)"
                                (Cancelled)="unshareItemId = null; RefreshView()"
                            />
                        }

                        @if (deleteRow; as row) {
                            <mjc-file-delete-dialog
                                [ItemName]="row.name"
                                [SpaceName]="spaceTitle"
                                [Band]="row.band"
                                [TeamCount]="teamMemberCount"
                                [ClientCount]="outsideParticipantCount"
                                [ClientOrgName]="clientOrgName"
                                [TeamOrgName]="firmName"
                                (Confirmed)="onDeleteConfirmed(row)"
                                (Cancelled)="deleteItemId = null; RefreshView()"
                            />
                        }

                        @if (newVersionRow; as row) {
                            <mjc-file-new-version-dialog
                                [ItemName]="row.name"
                                [NextVersion]="nextVersionNumberFor(row)"
                                [Band]="row.band"
                                [SpaceName]="spaceTitle"
                                [TeamOrgName]="firmName"
                                [IsSubmitting]="isUploadingNewVersion"
                                (Submitted)="onFileNewVersionSubmitted(row, $event)"
                                (Cancelled)="newVersionItemId = null; RefreshView()"
                            />
                        }

                        @if (isNewTaskDialogOpen) {
                            <mjc-task-new-dialog
                                [People]="dec11TaskPeople"
                                [Outcomes]="dec11TaskOutcomeOptions"
                                [DefaultOutcomeId]="newTaskDefaultOutcomeId"
                                [IsMixedSpace]="overviewHasSharedBand && effectiveCanSeeTeamSide"
                                [ClientOrgName]="clientOrgName"
                                [FirmName]="firmName"
                                (Created)="onNewTaskCreated($event)"
                                (Closed)="isNewTaskDialogOpen = false; newTaskDefaultOutcomeId = null; RefreshView()"
                            />
                        }

                        @if (activeTasksOutcomeDrawer; as od) {
                            @if (!isTasksOutcomeCheckinOpen && !isNewOutcomeDialogOpen) {
                                <mjc-dlg Mode="drawer" [Title]="od.outcome.title" (Closed)="activeTasksOutcomeDrawerId = null; RefreshView()">
                                    <div class="col" style="gap:var(--mj-space-3-5)" data-testid="tasks-outcome-drawer">
                                        <dl class="facts">
                                            <dt>Status</dt>
                                            <dd>
                                                <span class="chip" [class]="od.chipClass">{{ od.outcome.status }}</span>
                                                @if (od.lastCheckin; as last) {
                                                    <span class="t-sm muted">set {{ last.whenLabel === 'Today' ? 'today' : last.whenLabel }} by {{ last.by }}</span>
                                                }
                                            </dd>
                                            @if (od.outcome.ownerName) {
                                                <dt>Owner</dt>
                                                <dd><span class="fw6">{{ od.outcome.ownerName }}</span></dd>
                                            }
                                        </dl>
                                        <div class="o-measure">
                                            <span class="t-xs fw6 muted">{{ od.outcome.kind === 'milestone' ? 'Milestone' : od.outcome.kind === 'tasks' ? 'Tasks done' : (od.outcome.metric || 'Measure') }}</span>
                                            <div class="row" style="align-items:baseline;flex-wrap:wrap">
                                                <span class="o-val">{{ od.measure }}</span>
                                                <span class="fw6" style="margin-left:auto">{{ od.pct }}%</span>
                                            </div>
                                            <span class="o-bar big" [class]="od.barClass" role="img" [attr.aria-label]="od.pct + '% complete'"><span [style.width.%]="od.pct"></span></span>
                                        </div>
                                        <section class="col" style="gap:var(--mj-space-1-5)">
                                            <h3 class="sec-title"><mjc-icon Name="history" /><span>Check-ins ({{ od.outcome.checkins?.length ?? 0 }})</span></h3>
                                            @if (od.outcome.checkins?.length) {
                                                <ul class="ver-list in-drawer">
                                                    @for (c of od.outcome.checkins ?? []; track c.id) {
                                                        <li style="align-items:flex-start">
                                                            <span class="grow t-sm">
                                                                <span class="fw6">{{ c.whenLabel }}</span><span class="muted"> · {{ c.by }}</span>
                                                                @if (c.note) {<span class="secondary" style="display:block">{{ c.note }}</span>}
                                                            </span>
                                                            <span class="chip" [class]="outcomeStatusChipClass(c.status)">{{ c.status }}</span>
                                                        </li>
                                                    }
                                                </ul>
                                            } @else {
                                                <p class="t-sm muted">No check-ins yet.</p>
                                            }
                                        </section>
                                        <section class="col" style="gap:var(--mj-space-1-5)">
                                            <h3 class="sec-title"><mjc-icon Name="tasks" /><span>{{ od.outcome.kind === 'tasks' ? 'Tasks that count' : 'Supporting tasks' }} ({{ od.tasks.length }})</span></h3>
                                            @if (od.tasks.length) {
                                                <ul class="ver-list in-drawer">
                                                    @for (x of od.tasks; track x.id) {
                                                        <li>
                                                            <button type="button" class="row grow t-sm" style="text-align:left;min-width:0" (click)="activeTasksOutcomeDrawerId = null; onTaskDoubleClicked(x.id)">
                                                                <span class="o-tick" [class.on]="x.done" aria-hidden="true">@if (x.done) {<mjc-icon Name="check" />}</span>
                                                                <span class="grow" [class.done-text]="x.done">{{ x.title }}</span>
                                                                <span class="muted">{{ x.due || '' }}</span>
                                                            </button>
                                                        </li>
                                                    }
                                                </ul>
                                            } @else {
                                                <p class="t-sm muted">No tasks linked yet.</p>
                                            }
                                        </section>
                                    </div>
                                    <ng-container ngProjectAs="[dlgFoot]">
                                        @if (effectiveCanContribute && effectiveCanSeeTeamSide && !isSpaceClosed && !isClientPreview) {
                                            <button type="button" class="btn primary sm" data-testid="tasks-outcome-drawer-checkin-btn" (click)="openTasksOutcomeCheckin(od.outcome)"><mjc-icon Name="plus" /><span>Add check-in</span></button>
                                            <button type="button" class="btn sm" data-testid="tasks-outcome-drawer-add-task-btn" (click)="activeTasksOutcomeDrawerId = null; onDec11NewTaskRequested({ outcomeId: od.outcome.id })"><mjc-icon Name="plus" /><span>Add task</span></button>
                                            <button type="button" class="btn sm" data-testid="tasks-outcome-drawer-edit-btn" (click)="openEditQuickOutcomeDialog(od.outcome)"><mjc-icon Name="edit" /><span>Edit</span></button>
                                        }
                                        <button type="button" class="btn sm" style="margin-left:auto" (click)="activeTasksOutcomeDrawerId = null; RefreshView()">Close</button>
                                    </ng-container>
                                </mjc-dlg>
                            }
                            @if (isTasksOutcomeCheckinOpen) {
                                <mjc-dlg Mode="modal" Title="Add check-in" (Closed)="isTasksOutcomeCheckinOpen = false; RefreshView()" (Submitted)="submitTasksOutcomeCheckin(od.outcome)">
                                    <div class="col" style="gap:var(--mj-space-3)" data-testid="tasks-outcome-checkin-modal">
                                        <p class="fw6 t-sm">{{ od.outcome.title }}</p>
                                        @if (od.outcome.kind === 'metric') {
                                            <div class="form-field">
                                                <label for="tck-val">Current value</label>
                                                <input #tckVal id="tck-val" type="number" step="any" class="input" data-testid="tck-value" [value]="tasksOutcomeCheckinDraft.value" (input)="tasksOutcomeCheckinDraft.value = tckVal.value" />
                                            </div>
                                        } @else if (od.outcome.kind === 'milestone') {
                                            <label class="row t-sm" style="cursor:pointer">
                                                <input #tckDone type="checkbox" [checked]="tasksOutcomeCheckinDraft.done" (change)="tasksOutcomeCheckinDraft.done = tckDone.checked" />
                                                <span>Mark milestone complete</span>
                                            </label>
                                        }
                                        <div class="form-field">
                                            <label for="tck-st">Status</label>
                                            <select #tckSt id="tck-st" class="select" data-testid="tck-status" (change)="onTasksOutcomeCheckinStatusChange(tckSt.value)">
                                                <option value="Not started" [selected]="tasksOutcomeCheckinDraft.status === 'Not started'">Not started</option>
                                                <option value="On track" [selected]="tasksOutcomeCheckinDraft.status === 'On track'">On track</option>
                                                <option value="At risk" [selected]="tasksOutcomeCheckinDraft.status === 'At risk'">At risk</option>
                                                <option value="Achieved" [selected]="tasksOutcomeCheckinDraft.status === 'Achieved'">Achieved</option>
                                            </select>
                                        </div>
                                        <div class="form-field">
                                            <label for="tck-note">Note</label>
                                            <textarea #tckNote id="tck-note" class="textarea" rows="3" data-testid="tck-note" placeholder="What changed since the last check-in?" [value]="tasksOutcomeCheckinDraft.note" (input)="tasksOutcomeCheckinDraft.note = tckNote.value"></textarea>
                                        </div>
                                    </div>
                                    <ng-container ngProjectAs="[dlgFoot]">
                                        <button type="submit" class="btn primary sm" data-testid="tck-save">Save check-in</button>
                                        <button type="button" class="btn sm" (click)="isTasksOutcomeCheckinOpen = false; RefreshView()">Cancel</button>
                                    </ng-container>
                                </mjc-dlg>
                            }
                        }

                        @if (isNewOutcomeDialogOpen) {
                            <mjc-dlg Mode="modal" [Title]="quickOutcomeDraft.id ? 'Edit outcome' : 'Add outcome'" (Closed)="isNewOutcomeDialogOpen = false; RefreshView()" (Submitted)="submitQuickOutcomeDialog()">
                                <div class="col" style="gap:var(--mj-space-3)" data-testid="tasks-outcome-form">
                                    <div class="form-field">
                                        <label for="qoc-t">Outcome</label>
                                        <input #qocTitle class="input" id="qoc-t" required maxlength="120" data-testid="qoc-title" [value]="quickOutcomeDraft.title" (input)="quickOutcomeDraft.title = qocTitle.value" placeholder="e.g., Cut inventory holding cost by 10%" autofocus />
                                        <span class="t-xs muted">One short line that both teams agreed to.</span>
                                    </div>
                                    <div class="form-field">
                                        <label for="qoc-o">Owner</label>
                                        <select #qocOwner class="select" id="qoc-o" data-testid="qoc-owner" (change)="quickOutcomeDraft.ownerId = qocOwner.value">
                                            @for (p of dec11OutcomeStaffPeople; track p.id) {
                                                <option [value]="p.id" [selected]="quickOutcomeDraft.ownerId === p.id">{{ p.name }}</option>
                                            }
                                        </select>
                                    </div>
                                    <div class="form-field">
                                        <label for="qoc-k">How will you know it is achieved?</label>
                                        <select #qocKind class="select" id="qoc-k" data-testid="qoc-kind" (change)="onQuickOutcomeKindChange(qocKind.value)">
                                            <option value="metric" [selected]="quickOutcomeDraft.kind === 'metric'">A number we can measure</option>
                                            <option value="tasks" [selected]="quickOutcomeDraft.kind === 'tasks'">Tasks in this space that must be done</option>
                                            <option value="milestone" [selected]="quickOutcomeDraft.kind === 'milestone'">A milestone that is done or not done</option>
                                        </select>
                                    </div>
                                    @if (quickOutcomeDraft.kind === 'metric') {
                                        <div class="col" style="gap:var(--mj-space-3)">
                                            <div class="form-field">
                                                <label for="qoc-m">What is measured</label>
                                                <input #qocMetric class="input" id="qoc-m" maxlength="80" data-testid="qoc-metric" [value]="quickOutcomeDraft.metric" (input)="quickOutcomeDraft.metric = qocMetric.value" required placeholder="e.g., Annual inventory holding cost" />
                                            </div>
                                            <div class="o-grid">
                                                <div class="form-field">
                                                    <label for="qoc-u">Unit</label>
                                                    <select #qocUnit class="select" id="qoc-u" data-testid="qoc-unit" (change)="onQuickOutcomeUnitChange(qocUnit.value)">
                                                        <option value="%" [selected]="quickOutcomeDraft.unit === '%'">%</option>
                                                        <option value="$" [selected]="quickOutcomeDraft.unit === '$'">$</option>
                                                        <option value="$M" [selected]="quickOutcomeDraft.unit === '$M'">$M</option>
                                                        <option value="" [selected]="quickOutcomeDraft.unit === ''">Number</option>
                                                    </select>
                                                </div>
                                                <div class="form-field">
                                                    <label for="qoc-b">Starting value</label>
                                                    <input #qocBase class="input" id="qoc-b" type="number" step="any" data-testid="qoc-base" [value]="quickOutcomeDraft.base" (input)="quickOutcomeDraft.base = qocBase.value" />
                                                </div>
                                                <div class="form-field">
                                                    <label for="qoc-g">Target</label>
                                                    <input #qocTarget class="input" id="qoc-g" type="number" step="any" data-testid="qoc-target" [value]="quickOutcomeDraft.target" (input)="quickOutcomeDraft.target = qocTarget.value" required />
                                                </div>
                                            </div>
                                        </div>
                                    }
                                    @if (quickOutcomeDraft.kind === 'milestone') {
                                        <div class="form-field">
                                            <label for="qoc-d">Due date</label>
                                            <input #qocDue class="input" id="qoc-d" data-testid="qoc-due" [value]="quickOutcomeDraft.due" (input)="quickOutcomeDraft.due = qocDue.value" placeholder="e.g., Oct 9" />
                                        </div>
                                    }
                                    @if (dec11OutcomeTasks.length) {
                                        <fieldset class="col" style="gap:var(--mj-space-1-5);border:0;padding:0;margin:0">
                                            <legend class="fw6 t-sm" style="padding:0;margin-bottom:var(--mj-space-1)">{{ quickOutcomeDraft.kind === 'tasks' ? 'Tasks that count' : 'Supporting tasks (optional)' }}</legend>
                                            <div class="col o-pick" style="gap:var(--mj-space-1-5)">
                                                @for (x of dec11OutcomeTasks; track x.id) {
                                                    <label class="row t-sm" style="cursor:pointer">
                                                        <input #qocTask type="checkbox" [checked]="isQuickOutcomeTaskChecked(x.id)" (change)="toggleQuickOutcomeTask(x.id, qocTask.checked)" />
                                                        <span>{{ x.title }} <span class="muted">· {{ x.due || 'No date' }}</span></span>
                                                    </label>
                                                }
                                            </div>
                                        </fieldset>
                                    }
                                    <p class="t-xs muted">{{ quickOutcomeDraft.id ? 'To update progress or status, add a check-in.' : 'Starts as Not started. You can add tasks under it right after saving.' }}</p>
                                </div>
                                <ng-container ngProjectAs="[dlgFoot]">
                                    <button type="submit" class="btn primary sm" data-testid="qoc-save">{{ quickOutcomeDraft.id ? 'Save changes' : 'Add outcome' }}</button>
                                    <button type="button" class="btn sm" (click)="isNewOutcomeDialogOpen = false; RefreshView()">Cancel</button>
                                    @if (quickOutcomeDraft.id) {
                                        <button type="button" class="btn ghost sm" style="margin-left:auto;color:var(--mj-status-error-text)" data-testid="qoc-remove" (click)="removeQuickOutcome()"><mjc-icon Name="trash" /><span>Remove</span></button>
                                    }
                                </ng-container>
                            </mjc-dlg>
                        }

                        @if (isShareDialogOpen) {
                            <mjc-share-check-dialog
                                [Title]="shareDialogTitle"
                                [ItemName]="shareDialogItemName"
                                [Kind]="shareDialogKind"
                                [ClientOrgName]="clientOrgName"
                                [RecipientCount]="shareRecipientCount"
                                [AudienceHeader]="shareAudienceHeader"
                                [AudienceStaffSub]="shareAudienceStaffSub"
                                [Recipients]="shareRecipients"
                                [ReviewHeader]="shareReviewHeader"
                                [ReviewSub]="shareReviewSub"
                                [Findings]="shareFindings"
                                [ReviewCompleted]="!isScanningShareCheck"
                                [NotifyRecipients]="true"
                                [AuthorName]="shareAuthorName"
                                [Timestamp]="shareTimestamp"
                                [AgentName]="chatDefaultAgentName || ''"
                                (ApplyFixRequested)="onShareApplyFixRequested($event)"
                                (ShareRequested)="onShareCompleted($event)"
                                (CancelRequested)="onShareDialogCancel()"
                            />
                        }

                        <mjc-quick-jump-dialog
                            [Visible]="isQuickJumpOpen"
                            [Items]="quickJumpResults"
                            [EnableGlobalShortcut]="false"
                            (ResultSelected)="onQuickJumpSelected($event)"
                            (CloseRequested)="closeQuickJump()"
                            (OpenRequested)="openQuickJump()"
                        />

                        @if (isChatBranchDialogOpen) {
                            <mjc-chat-branch-dialog
                                [Visible]="true"
                                [SourceMessageId]="chatBranchSourceMessageId"
                                [SourceThreadTitle]="activeConversationName || 'General'"
                                [SourceAuthorName]="chatBranchSourceAuthorName"
                                [SourceMessageText]="chatBranchSourceMessageText"
                                [SourceBand]="effectiveChatAudienceBand"
                                InitialTitle=""
                                [StaffOrgName]="firmName"
                                [HasOutsideMembers]="outsideParticipantCount > 0"
                                [IsStaff]="effectiveCanSeeTeamSide"
                                [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                [IsClientPreview]="isClientPreview"
                                [IsSubmitting]="isSubmittingChatBranch"
                                (BranchSubmitted)="onChatBranchSubmitted($event)"
                                (Cancelled)="isChatBranchDialogOpen = false; RefreshView()"
                            />
                        }

                        @if (activeMeetingDrawerItem) {
                            <mjc-space-meeting-drawer
                                [Open]="true"
                                [Meeting]="activeMeetingDrawerItem"
                                [IsStaff]="effectiveCanSeeTeamSide"
                                [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                [IsClientPreview]="isClientPreview"
                                [ReadOnly]="isSpaceClosed || !effectiveCanContribute"
                                (CloseRequested)="activeMeetingDrawerItem = null; RefreshView()"
                                (AgendaItemToggled)="onMeetingDrawerAgendaToggled($event)"
                                (DocumentClicked)="onMeetingDrawerDocumentClicked($event)"
                                (DiscussRequested)="onMeetingDrawerDiscussRequested($event)"
                            />
                        }

                        @if (isUploadDialogOpen) {
                            <mjc-upload-dialog
                                [SpaceName]="spaceTitle"
                                [SpaceId]="activeSpaceId"
                                [ClientOrgName]="clientOrgName"
                                [IsSubmitting]="isUploadingHere"
                                [AllowedBands]="bandChoice?.allowed ?? bothBands"
                                [MaxBytes]="uploadMaxBytes"
                                [FolderSuggestions]="libraryFolderNames"
                                [StartBand]="bandChoice?.start ?? null"
                                [AgentRetrieval]="spaceSettings.agentRetrieval || 'Included'"
                                [TeamOrgName]="firmName"
                                [ClientPeopleNames]="outsideParticipantNames"
                                [StartFolder]="uploadStartFolder"
                                (CancelRequested)="onUploadDialogCancel()"
                                (SubmitRequested)="onUploadDialogSubmit($event)"
                            />
                        }

                        @if (isNewConversationDialogOpen) {
                            <mjc-new-conversation-dialog
                                [SpaceName]="spaceTitle"
                                [AllowedKinds]="canStartConversationKinds"
                                [IsSubmitting]="isCreatingConversation"
                                [Tasks]="workstreamTaskOptions"
                                [Files]="workstreamFileOptions"
                                [IsStaff]="effectiveCanSeeTeamSide && !isClientPreview"
                                [HasOutsideMembers]="outsideParticipantCount > 0"
                                [ClientOrgName]="clientOrgName"
                                [StaffOrgName]="firmName"
                                [People]="chatDmPeople"
                                [InitialAudience]="newConversationInitialAudience"
                                [InitialToId]="newConversationInitialToId"
                                [About]="newConversationAbout"
                                (CancelRequested)="closeNewConversationDialog()"
                                (SubmitRequested)="onSubmitNewConversation($event)"
                                (DirectMessageSubmitted)="onSubmitDirectMessage($event)"
                            />
                        }
                    </div>
                    <mjc-artifact-slideover
                        [IsOpen]="isArtifactSlideoverOpen"
                        [Provider]="ProviderToUse"
                        [ArtifactId]="activeArtifactSlideoverId"
                        [VersionNumber]="activeArtifactSlideoverVersion"
                        [ViewMode]="activeArtifactSlideoverViewMode"
                        [StartMaximized]="activeArtifactSlideoverStartMaximized"
                        [Title]="activeArtifactSlideoverTitle"
                        [CurrentUser]="currentUser"
                        [CanEdit]="activeArtifactSlideoverCanEdit"
                        [CanShare]="activeArtifactSlideoverCanShare"
                        [SpaceBand]="activeArtifactSlideoverSpaceBand"
                        [ClientOrgName]="clientOrgName"
                        [TeamOrgName]="firmName"
                        [IsClientPreview]="isClientPreview"
                        [CanShareToSpace]="effectiveCanShareItems && !isSpaceClosed && !isClientPreview"
                        [IsNewDraft]="activeArtifactSlideoverIsNewDraft"
                        (Closed)="closeArtifactSlideover()"
                        (ArtifactSelected)="onArtifactSlideoverSelected($event)"
                        (OpenEntityRecordRequested)="onArtifactSlideoverOpenEntityRecord($event)"
                        (VersionSaved)="onArtifactSlideoverVersionSaved($event)"
                        (ShareToSpaceRequested)="onArtifactSlideoverShareToSpaceRequested()"
                        (UnshareToTeamRequested)="onArtifactSlideoverUnshareToTeamRequested()"
                        (DiscardDraftRequested)="onArtifactSlideoverDiscardDraftRequested()"
                    />
                }
                @if (isNewSpaceDialogOpen) {
                    <div class="collab-dialog-host">
                        <mjc-new-space-dialog
                            [Types]="newSpaceKinds"
                            [SelectedTypeId]="newSpaceTypeId"
                            [HasDetails]="!!newSpaceView"
                            [DetailsTitle]="newSpaceDetailsTitle"
                            [DetailsIncomplete]="newSpaceDetailsIncomplete"
                            [IsSubmitting]="isCreatingSpace"
                            [ErrorMessage]="newSpaceError"
                            [ParentName]="newSpaceParentName"
                            [ParentOptions]="newSpaceParentOptions"
                            [ParentId]="newSpaceParentId"
                            (ParentSelected)="onNewSpaceParentSelected($event)"
                            (TypeSelected)="onNewSpaceTypeSelected($event)"
                            (CancelRequested)="closeNewSpaceDialog()"
                            (SubmitRequested)="onSubmitNewSpace($event)"
                        >
                            <div mjcDetails class="new-space-details">
                                @if (newSpaceDraft; as draft) {
                                    @if (newSpaceView; as view) {
                                        <mjc-space-details-view
                                            [Record]="draft.Leaf"
                                            [Presentation]="view.presentation"
                                            [Fields]="view.fields"
                                            [Component]="view.component"
                                            [FormSections]="view.formSections"
                                            [EditMode]="!isCreatingSpace"
                                            (Changed)="onNewSpaceDetailChanged()"
                                        />
                                    }
                                }
                            </div>
                        </mjc-new-space-dialog>
                    </div>
                }
                </div>
            </mj-page-body>
        </mj-page-layout>
    `,
})
@RegisterClass(BaseResourceComponent, 'CollaborationSectionResource')
export class CollaborationSectionResource extends BaseResourceComponent implements OnInit, OnDestroy {
    public isLoading = true;
    public hasAccess = false;
    public seats: { spaceName: string; status: string }[] = [];
    /** Lockout until a load with no visible spaces finds that this person can set Collaboration up. */
    public emptyWorkspace: EmptyWorkspaceDecision = { kind: 'lockout', canCreate: false, checks: [] };

    // Query parameters state
    public activeView = 'space';
    public activeSpaceId = '';
    public activeTab = 'Overview';

    public selectedItemId: string | null = null;
    public isDrawerOpen = false;
    public isShareDialogOpen = false;
    public isUploadDialogOpen = false;
    public isArtifactSlideoverOpen = false;
    public activeArtifactSlideoverId: string | null = null;
    public activeArtifactSlideoverVersion: number | undefined = undefined;
    public activeArtifactSlideoverViewMode: SpaceArtifactViewMode | undefined = undefined;
    public activeArtifactSlideoverStartMaximized = false;
    public activeArtifactSlideoverTitle = '';
    public activeArtifactSlideoverCanEdit = false;
    public activeArtifactSlideoverCanShare = false;
    public activeArtifactSlideoverSpaceItemId: string | null = null;
    public activeArtifactSlideoverSpaceBand: SpaceBand | null = null;
    public activeArtifactSlideoverIsNewDraft = false;
    public readonly openArtifactSlideoverBound: SpaceArtifactOpenCallback = (request) => this.openArtifactSlideover(request);
    private spacePinArtifacts = new Map<string, { name: string; type: string | null }>();

    private artifactsEntityId(): string {
        return this.ProviderToUse?.EntityByName?.(ARTIFACTS_ENTITY_NAME)?.ID
            ?? Metadata.Provider?.EntityByName?.(ARTIFACTS_ENTITY_NAME)?.ID
            ?? '';
    }

    private spaceItemsEntityId(): string {
        return this.ProviderToUse?.EntityByName?.('MJ_BizApps_Collaboration: Space Items')?.ID
            ?? Metadata.Provider?.EntityByName?.('MJ_BizApps_Collaboration: Space Items')?.ID
            ?? '';
    }

    /** Opens an `MJ: Artifacts` record in Collaboration's in-place right-hand slide-over (hosting MJ's real `<mj-artifact-viewer-panel>`). */
    public openArtifactSlideover(request: string | SpaceArtifactOpenRequest): void {
        const normalized = normalizeArtifactOpenRequest(request);
        if (!normalized) return;
        const matchedRow = this.libraryRows.find((r) => UUIDsEqual(r.artifactId ?? '', normalized.artifactId));
        const resolvedBand: SpaceBand | null = normalized.spaceBand ?? matchedRow?.band ?? null;
        if ((!this.effectiveCanSeeTeamSide || this.isClientPreview) && resolvedBand === 'Team') {
            return;
        }
        const resolvedSpaceItemId = normalized.spaceItemId
            ?? (matchedRow && isValidUuid(matchedRow.id) ? matchedRow.id : null);
        const canEdit = this.isClientPreview ? false : normalized.canEdit === true;
        // Space-filed artifacts share through Collaboration's Share Check (never MJ's unguarded guest share dialog).
        const canShare = this.isClientPreview || resolvedBand !== null ? false : normalized.canShare === true;
        this.activeArtifactSlideoverId = normalized.artifactId;
        this.activeArtifactSlideoverVersion = normalized.versionNumber;
        this.activeArtifactSlideoverViewMode = canEdit ? normalized.viewMode : undefined;
        this.activeArtifactSlideoverStartMaximized = normalized.startMaximized === true;
        this.activeArtifactSlideoverTitle = normalized.title ?? matchedRow?.name ?? '';
        this.activeArtifactSlideoverCanEdit = canEdit;
        this.activeArtifactSlideoverCanShare = canShare;
        this.activeArtifactSlideoverSpaceItemId = resolvedSpaceItemId;
        this.activeArtifactSlideoverSpaceBand = resolvedBand;
        this.activeArtifactSlideoverIsNewDraft = canEdit && normalized.isNewDraft === true;
        this.isArtifactSlideoverOpen = true;
        this.RefreshView();
    }

    public onOpenArtifactRequested(request: SpaceArtifactOpenRequest): void {
        this.openArtifactSlideover(request);
    }

    public closeArtifactSlideover(): void {
        this.isArtifactSlideoverOpen = false;
        this.activeArtifactSlideoverId = null;
        this.activeArtifactSlideoverVersion = undefined;
        this.activeArtifactSlideoverViewMode = undefined;
        this.activeArtifactSlideoverStartMaximized = false;
        this.activeArtifactSlideoverTitle = '';
        this.activeArtifactSlideoverCanEdit = false;
        this.activeArtifactSlideoverCanShare = false;
        this.activeArtifactSlideoverSpaceItemId = null;
        this.activeArtifactSlideoverSpaceBand = null;
        this.activeArtifactSlideoverIsNewDraft = false;
        this.RefreshView();
    }

    /** Syncs `SpaceItem.ArtifactVersionID` and refreshes the Files list whenever MJ Docs persists a new version. */
    public async onArtifactSlideoverVersionSaved(event: SpaceArtifactVersionSavedEvent): Promise<void> {
        if (!event) return;
        const wasNew = this.activeArtifactSlideoverIsNewDraft;
        const spaceItemId = this.activeArtifactSlideoverSpaceItemId;
        const band = this.activeArtifactSlideoverSpaceBand;
        const title = this.activeArtifactSlideoverTitle || 'Document';
        this.activeArtifactSlideoverIsNewDraft = false;
        this.activeArtifactSlideoverVersion = event.VersionNumber;

        if (
            spaceItemId &&
            isValidUuid(spaceItemId) &&
            event.VersionID &&
            isValidUuid(event.VersionID) &&
            this.currentUser &&
            this.effectiveCanContribute &&
            !this.isSpaceClosed &&
            !this.isClientPreview
        ) {
            try {
                await invokeCollaborationShareCheckOperation<
                    SetActiveArtifactVersionForAIInput,
                    SetActiveArtifactVersionForAIResult
                >(
                    SET_ACTIVE_AI_VERSION_OPERATION_KEY,
                    {
                        SpaceItemID: spaceItemId,
                        ArtifactVersionID: event.VersionID,
                    },
                    this.ProviderToUse,
                    this.currentUser,
                );
            } catch (err) {
                LogError('Could not sync SpaceItem.ArtifactVersionID after MJ Docs save: ' + (err instanceof Error ? err.message : String(err)));
            }
        }

        if (wasNew) {
            this.toasts.Show(`Saved "${title}"${band === 'Team' ? ' as Team only' : ''}`);
        } else {
            this.toasts.Show(`Saved as version ${event.VersionNumber}`);
        }
        if (this.activeSpaceId) {
            await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        }
        this.RefreshView();
    }

    public onArtifactSlideoverShareToSpaceRequested(): void {
        const spaceItemId = this.activeArtifactSlideoverSpaceItemId;
        const artifactId = this.activeArtifactSlideoverId;
        const row = (spaceItemId ? this.libraryRows.find((r) => UUIDsEqual(r.id, spaceItemId)) : undefined)
            ?? (artifactId ? this.libraryRows.find((r) => UUIDsEqual(r.artifactId ?? '', artifactId)) : undefined);
        if (!row) return;
        this.closeArtifactSlideover();
        this.onShareRequested(row);
    }

    public async onArtifactSlideoverUnshareToTeamRequested(): Promise<void> {
        const spaceItemId = this.activeArtifactSlideoverSpaceItemId;
        const user = this.currentUser;
        if (!spaceItemId || !isValidUuid(spaceItemId) || !user || !this.effectiveCanShareItems || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const title = this.activeArtifactSlideoverTitle || 'Document';
        try {
            const res = await invokeCollaborationShareCheckOperation<
                UnshareSpaceItemInput,
                UnshareSpaceItemResult
            >(
                UNSHARE_SPACE_ITEM_OPERATION_KEY,
                {
                    SpaceItemID: spaceItemId,
                    Reason: 'Unshared from MJ Docs',
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success) {
                this.activeArtifactSlideoverSpaceBand = 'Team';
                this.toasts.Show(`"${title}" is Team only again`);
                if (this.activeSpaceId) {
                    await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
                }
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to unshare space doc from MJ Docs slideover: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not unshare document: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    public async onArtifactSlideoverDiscardDraftRequested(): Promise<void> {
        if (this.isClientPreview || this.isSpaceClosed || !this.effectiveCanContribute || !this.activeSpaceId || !this.currentUser) {
            this.closeArtifactSlideover();
            return;
        }
        const itemId = this.activeArtifactSlideoverIsNewDraft ? this.activeArtifactSlideoverSpaceItemId : null;
        this.closeArtifactSlideover();
        if (!itemId || !isValidUuid(itemId)) return;
        try {
            const res = await invokeCollaborationDiscardSpaceDocDraftOperation(
                { SpaceID: this.activeSpaceId, SpaceItemID: itemId },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success) {
                this.toasts.Show('Draft discarded');
                await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to discard a new MJ Docs draft: ' + msg);
            SharedService.Instance.CreateSimpleNotification('The draft could not be removed: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    public onArtifactSlideoverSelected(artifactId: string): void {
        const cleanId = (artifactId ?? '').trim();
        if (!cleanId) return;
        const matchedRow = this.visibleLibraryRows.find((r) => UUIDsEqual(r.artifactId ?? '', cleanId));
        if (this.isClientPreview && !matchedRow) {
            // Fail closed in Client Preview: do not navigate into an artifact outside visible Shared rows.
            return;
        }
        const resolvedBand = matchedRow ? (matchedRow.band === 'Team' ? 'Team' : 'Shared') : null;
        const canEdit = Boolean(
            matchedRow &&
            this.effectiveCanContribute &&
            !this.isSpaceClosed &&
            !this.isClientPreview &&
            (resolvedBand !== 'Team' || this.effectiveCanSeeTeamSide),
        );
        this.activeArtifactSlideoverId = cleanId;
        this.activeArtifactSlideoverVersion = undefined;
        this.activeArtifactSlideoverSpaceItemId = matchedRow?.id ?? null;
        this.activeArtifactSlideoverSpaceBand = resolvedBand;
        this.activeArtifactSlideoverTitle = matchedRow?.name ?? '';
        this.activeArtifactSlideoverCanEdit = canEdit;
        this.activeArtifactSlideoverCanShare = false;
        this.activeArtifactSlideoverViewMode = canEdit ? 'edit' : undefined;
        this.activeArtifactSlideoverIsNewDraft = false;
        this.RefreshView();
    }

    public onArtifactSlideoverOpenEntityRecord(event: { entityName: string; compositeKey: CompositeKey }): void {
        if (!event?.entityName) return;
        if (isArtifactEntityName(event.entityName)) {
            const directId = event.compositeKey?.GetValueByFieldName('ID');
            const fallbackId = event.compositeKey?.KeyValuePairs?.[0]?.Value;
            const artifactId = String(directId ?? fallbackId ?? '').trim();
            if (artifactId) {
                this.openArtifactSlideover({ artifactId });
                return;
            }
        }
        SharedService.Instance.OpenEntityRecord(event.entityName, event.compositeKey);
    }

    /**
     * The bands the caller's seat on this space may choose for an upload, and the one to start on, from Core's
     * uploadBandChoice. The seat is the one the caller reaches the space through, an inherited seat on an ancestor included.
     * Null until it is resolved, or when it can't be: the dialog then offers both bands, starts on none, and the server
     * applies the space type's default.
     */
    public readonly bothBands: readonly SpaceBand[] = ['Shared', 'Team'];
    /** The largest file the host takes: the default until the host rules say what this host set. */
    public uploadMaxBytes = SPACE_UPLOAD_MAX_BYTES;

    /** The space's own collections, offered as folder suggestions in the upload dialog. */
    public get libraryFolderNames(): string[] {
        return this.libraryCollections.map(c => c.name);
    }
    public bandChoice: { allowed: readonly SpaceBand[]; start: SpaceBand } | null = null;
    /** The seat the caller reaches the current space through, once resolved; null until then or when they have none. */
    private callerSeat: Awaited<ReturnType<CollaborationEngineBase['ReachedSeat']>> = null;
    private spaceContributorBySpaceId = new Map<string, boolean>();
    private spaceTeamBandBySpaceId = new Map<string, boolean>();
    private knownTeamTaskIds = new Set<string>();
    private preClientPreviewAssistantSafeMode: boolean | null = null;
    /**
     * Whether the caller's seat on the current space has been looked up, kept apart from what it is: pending until the lookup
     * returns, known when it did (with a seat or without one), failed when it threw. A failed lookup is not "no seat".
     */
    public seatLookup: SeatLookup = 'pending';
    /** The current space type's default band for new material and tasks: the Work tab's default while the seat is unresolved. */
    public typeDefaultBand: SpaceBand | null = null;
    /** The roles the caller's seat may hand out: the invite form and the role picker offer these, highest first. */
    public grantableRoleOptions: RoleOption[] = [];
    /** The sign-in link the last invite returned when the host has no email channel. */
    public inviteRedemptionUrl: string | null = null;

    private async updateBandChoice(space: RawSpaceRecord, isCurrent: () => boolean): Promise<void> {
        let choice: { allowed: readonly SpaceBand[]; start: SpaceBand } | null = null;
        let resolved: typeof this.callerSeat = null;
        let lookup: SeatLookup = 'known';
        const type = CollaborationEngineBase.Instance.SpaceTypeById(space.SpaceTypeID);
        try {
            const user = this.currentUser;
            resolved = user ? await CollaborationEngineBase.Instance.ReachedSeat(user, space.ID, this.ProviderToUse) : null;
            if (!this.destroyed) {
                const normId = NormalizeUUID(space.ID);
                if (normId) {
                    this.spaceContributorBySpaceId?.set(normId, Boolean(resolved?.role.canContribute));
                    this.spaceTeamBandBySpaceId?.set(normId, Boolean(resolved?.role.canSeeTeamBand));
                }
            }
            if (resolved) {
                choice = uploadBandChoice(type?.DefaultBand ?? null, resolved.role.canSeeTeamBand, resolved.role.canPromoteBand);
            }
        } catch (error) {
            // The page couldn't check: that is said as such, with a way to try again, and not as a person who has no seat
            lookup = 'failed';
            LogError(`Failed to resolve the caller's seat on space ${space.ID}: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (this.destroyed || !isCurrent()) return;
        const offeredBefore = this.spaceOffersData(space.ID);
        this.bandChoice = choice;
        this.callerSeat = resolved;
        this.seatLookup = lookup;
        this.typeDefaultBand = type?.DefaultBand ?? null;
        const allRoleTypes = CollaborationEngineBase.Instance.SpaceRoleTypes;
        this.grantableRoleOptions = resolved
            ? grantableRoles(allRoleTypes, resolved.role)
            : this.mayAdministerSpaces
              ? allRoleTypes
                    .slice()
                    .sort((a, b) => b.Level - a.Level)
                    .map((r) => ({ code: r.Code, label: r.Name }))
              : [];
        // The Data tab and its entries depend on the seat's band as much as on the configuration: whichever arrives second rebuilds
        const shown = !!this._loadedSpaceId && UUIDsEqual(this._loadedSpaceId, space.ID);
        if (shown) {
            this.refreshDataEntries(space.ID);
            if (offeredBefore !== this.spaceOffersData(space.ID)) this.buildSpaceUi(space);
            this.changeDetector.markForCheck();
        }
    }

    /** The spaces an upload is in flight for, one entry per upload: two uploads to one space count twice. */
    private readonly uploadingSpaceIds: string[] = [];
    /** True while an upload for the space shown is with the server: the dialog of another space is not held by it. */
    public get isUploadingHere(): boolean {
        return this.uploadingSpaceIds.some((id) => UUIDsEqual(id, this.activeSpaceId));
    }
    public isNewSpaceDialogOpen = false;
    public isCreatingSpace = false;
    public newSpaceKinds: NewSpaceKind[] = [];
    public newSpaceTypeId = '';
    public newSpaceDraft: NewSpaceDraft | null = null;
    public newSpaceError = '';
    /** The required details of the kind chosen that are still empty: Create waits for them. */
    public newSpaceDetailsIncomplete = false;
    /** How the details of the kind chosen are drawn, or null when it has none. */
    public newSpaceView: DetailsViewModel | null = null;
    public newSpaceDetailsTitle = 'Details';
    /** The kinds picked: only the latest pick's draft may reach the screen. */
    private readonly newSpacePicks = new NewSpacePicks(new LatestOnly());
    public isNewConversationDialogOpen = false;
    /** The task or file a new conversation is about ("Discuss"); null for a plain new conversation. */
    public newConversationAbout: NewConversationAbout | null = null;
    public isCreatingConversation = false;
    public composerDraft: string | null = null;
    public chatAgentReplyMode: AgentReplyMode = 'MentionOnly';
    public chatAllowedAgentIds: readonly string[] = [];
    public chatDecisionRoutingAvailable = false;
    public chatDefaultAgentId: string | null = null;
    public chatDefaultAgentName: string | null = null;
    /** Space-level default agent (stays warm across tabs and when viewing a Direct Message where per-thread assistant is off). */
    public spaceDefaultAgentId: string | null = null;
    public spaceDefaultAgentName: string | null = null;
    public chatAgentHistoryFrom: Date | null = null;
    public chatMentionPeople: readonly MentionPerson[] = [];
    public chatRetrievalScope: 'ThisSpace' | 'Subtree' | 'Everything' = 'Subtree';
    private hostRulesRequestId = 0;

    public get isOneToOneActiveConversation(): boolean {
        const active = this.spaceConversations.find((c) => UUIDsEqual(c.id, this.activeConversationId));
        return active?.kind === 'Assistant';
    }

    public onChatRetrievalScopeChanged(scope: 'ThisSpace' | 'Subtree' | 'Everything'): void {
        this.chatRetrievalScope = scope;
        this.RefreshView();
    }
    private selectSpaceRequestId = 0;

    // Header metadata
    public spaceTitle = '';
    public spaceTypeName = '';
    public spaceStatus = '';
    public spaceSubtitle = '';
    public headerTypeColor = '';
    public headerTypeIcon = 'fa-solid fa-compass';
    public headerImageUrl: string | null = null;
    public headerBackgroundImageUrl: string | null = null;
    public headerStaffAvatars: AvatarItem[] = [];
    public headerOutsideAvatars: AvatarItem[] = [];
    public headerTotalPeople = 0;
    public headerAudienceSummary = '';

    public firmName = '';
    public clientOrgName = '';

    public breadcrumbs: BreadcrumbItem[] = [];

    public canConfigureCurrentSpace = false;
    /** An owner may reopen a closed space even when its post-close access has ended and they can no longer configure it. */
    public canReopenCurrentSpace = false;
    /** Closing needs the 'Close and Reopen Spaces' authorization and an owner seat, on a space that is open: not the settings right. */
    public canCloseCurrentSpace = false;
    public loadErrorMessage = '';
    public isSubmittingAsk = false;
    public chatCitations: SpaceChatCitationModel[] = [];
    public chatSourceReceipts: SpaceChatAnswerSourceReceipt[] = [];
    private rawConversationReceipts: Awaited<ReturnType<CollaborationEngineBase['LoadSpaceAgentSourceReceiptsForConversation']>> = [];
    private streamedTurnReceipts: Array<{ detailId: string; rawJson: string }> = [];
    private librarySpaceIdLoaded: string | null = null;
    private readonly receiptReads = new LatestOnly();

    private effectiveStatusOf(space: RawSpaceRecord | undefined): mjBizAppsCollaborationSpaceTypeStatusEntity | undefined {
        return space ? CollaborationEngineBase.Instance.EffectiveStatusForSpace(space) : undefined;
    }

    private isSpaceTerminal(space: RawSpaceRecord | undefined): boolean {
        if (!space) return false;
        const status = this.effectiveStatusOf(space);
        if (!status) return !!space.ClosedAt;
        return status.IsTerminal === true;
    }

    public async updateCanConfigureCurrentSpace(): Promise<void> {
        // The grants can change while the page is open (a host edits them): what the page offers follows them on the next selection
        this.refreshMayAdminister();
        this.refreshCanCreateSpace();
        if (!this.currentUser || !this.activeSpaceId) {
            this.canConfigureCurrentSpace = false;
            this.canReopenCurrentSpace = false;
            this.canCloseCurrentSpace = false;
            return;
        }
        const spaceIdAtStart = this.activeSpaceId;
        let canConfig = false;
        let canReopen = false;
        let canClose = false;
        try {
            canConfig = await CollaborationEngineBase.Instance.UserCanConfigureSpaces(
                this.currentUser,
                spaceIdAtStart,
                this.ProviderToUse
            );
            const space = this.activeSpaceRecord;
            const status = this.effectiveStatusOf(space);
            const terminal = this.isSpaceTerminal(space);
            const readOnly = !!space?.ClosedAt || !!status?.ReadOnly;
            if (terminal) {
                // Terminal statuses (Closed, Archived) cannot be reopened from the UI
                canReopen = false;
                canClose = false;
            } else if (readOnly) {
                // Non-terminal read-only status (e.g. Paused) can resume to Active via Reopen
                canReopen = await CollaborationEngineBase.Instance.UserCanReopenSpace(this.currentUser, spaceIdAtStart, this.ProviderToUse);
            } else {
                canClose = await CollaborationEngineBase.Instance.UserCanCloseSpace(this.currentUser, spaceIdAtStart, this.ProviderToUse);
            }
        } catch (e) {
            LogError('Error checking space configuration authorization: ' + (e instanceof Error ? e.message : String(e)));
            canConfig = false;
            canReopen = false;
            canClose = false;
        }
        if (!UUIDsEqual(this.activeSpaceId, spaceIdAtStart)) {
            return;
        }
        this.canConfigureCurrentSpace = canConfig;
        this.canReopenCurrentSpace = canReopen;
        this.canCloseCurrentSpace = canClose;
        // What closing does is read once the person may close: the confirmation says it before the close
        if (canClose) void this.loadCloseConsequence(spaceIdAtStart);
        if (!this.showsSettings && this.activeTab === 'Settings') {
            this.activeTab = 'Overview';
            this.UpdateQueryParams({ tab: 'overview' });
        }
        this.RefreshView();
    }

    /** Where the server's read of what closing the space shown does stands. */
    private closeConsequenceState: CloseConsequenceState = { status: 'loading' };
    private closeConsequenceForSpace: string | null = null;

    /** What closing the space shown does, in words: read from the server, which knows the ancestors and the keeper. */
    public get closeConsequenceText(): string {
        const forThisSpace = !!this.closeConsequenceForSpace && UUIDsEqual(this.closeConsequenceForSpace, this.activeSpaceId);
        return closeConsequence(forThisSpace ? this.closeConsequenceState : { status: 'loading' }, this.currentUser?.ID);
    }

    /** Asks the server what closing the space would do, for the space shown. A later selection's answer is the one kept. */
    private async loadCloseConsequence(spaceId: string): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        this.closeConsequenceForSpace = spaceId;
        this.closeConsequenceState = { status: 'loading' };
        let next: CloseConsequenceState;
        try {
            const res = await new CollaborationClient(this.graphQLExecutor).GetCloseConsequence(spaceId);
            const read = res.Success ? readFromPayload(res) : null;
            if (!read) this.logOnce(`consequence:${spaceId}`, `Could not read what closing space ${spaceId} does: ${res.ErrorMessage ?? 'the answer was incomplete'}`);
            next = read ? { status: 'read', read } : { status: 'unavailable' };
        } catch (err) {
            this.logOnce(`consequence:${spaceId}`, `Could not read what closing space ${spaceId} does: ${err instanceof Error ? err.message : String(err)}`);
            next = { status: 'unavailable' };
        }
        if (!UUIDsEqual(this.activeSpaceId, spaceId)) return;
        this.closeConsequenceState = next;
        this.RefreshView();
    }

    /** Settings is offered to someone who may configure the space, and to one who may only close or reopen it (read-only, with that button). */
    public get showsSettings(): boolean {
        return this.settingsAccessNow.showTab;
    }

    /** What Settings offers the person on the space shown: the form, the close or reopen button, and the note over a read-only view. */
    public get settingsAccessNow(): SettingsAccess {
        const space = this.activeSpaceRecord;
        const status = this.effectiveStatusOf(space);
        const isClosed = !!space?.ClosedAt;
        const terminal = this.isSpaceTerminal(space);
        const isPaused = !isClosed && !!status?.ReadOnly && !terminal;
        return settingsAccess({
            isClosed,
            isPaused,
            isTerminal: terminal,
            canConfigure: this.canConfigureCurrentSpace,
            canClose: this.canCloseCurrentSpace,
            canReopen: this.canReopenCurrentSpace,
        });
    }

    /** The tabs of the space shown: the built-in ones its type's panels allow, plus what the type and other apps contribute. */
    public get tabs(): TabItem[] {
        const model = this.spaceTabModel ?? buildSpaceTabs({
            panels: { MessagingPanel: true, LibraryPanel: true, WorkPanel: true },
            finalize: (defaults) => defaults,
            labelFor: (_key, label) => label,
        });
        return model.tabs
            .filter(tab => tab.id !== 'Settings' || this.showsSettings)
            .map(tab => {
                if (tab.count !== undefined && tab.count !== null) return tab;
                const count = this.badgeCountForTab(tab.id);
                return count > 0 ? { ...tab, count } : tab;
            });
    }

    private badgeCountForTab(tabId: string): number {
        switch (tabId) {
            case 'Library':
                return this.libraryRows.length > 0
                    ? this.visibleLibraryRows.length
                    : this.libraryTotalCount;
            case 'Work':
                return this.spaceTasks.length > 0 ? this.openVisibleTaskCount : this.taskCount;
            case 'Chat':
                return this.visibleSpaceConversations.length;
            case 'Meetings':
                return this.meetingDrawerItems.length > 0 ? this.meetingDrawerItems.length : this.spaceMeetingsCount;
            case 'People':
                return this.headerTotalPeople;
            default:
                return 0;
        }
    }

    /** True when this space hosts a contributed Docs Studio / deliverables tab alongside Files. */
    public get hasCustomDocsTab(): boolean {
        const contributed = this.spaceTabModel?.contributed;
        if (!contributed || contributed.size === 0) return false;
        return this.tabs.some(
            (t) =>
                t.id !== 'Library' &&
                contributed.has(t.id) &&
                /\bdoc(s|uments)?\b|deliverable/i.test(`${t.id} ${t.label}`),
        );
    }

    /** The tab model of the space shown, built when it is selected. Null until then. */
    private spaceTabModel: SpaceTabModel | null = null;
    /** What the type's UI driver was last asked, so it can be asked again about the space's details. */
    private uiContext: SpaceUIContext | null = null;
    /** The details the space shown keeps of its own (its type names a subtype), or null for a plain space. */
    public spaceDetails: SpaceDetails | null = null;
    /** How those details are drawn, and worked out when they are read: null when the type's UI driver shows none. */
    public detailsView: DetailsViewModel | null = null;
    public hasDetails = false;
    public detailsTitle = 'Details';
    public aboutTitle = 'About';
    /** A required detail is empty: Save waits. Worked out when the details load and when one changes. */
    public detailsIncomplete = false;
    public isSavingDetails = false;
    public detailsMessage = '';
    public detailsError = '';

    private readonly formResolver = inject(FormResolverService);
    private readonly toasts = inject(CollabToastService);

    /** Whether MemberJunction has a form for an entity, a registered one or an interactive override. */
    private async hasFormFor(entity: BaseEntity): Promise<boolean> {
        const user = this.currentUser;
        if (!user) return false;
        const resolution = await this.formResolver.ResolveFormForEntity(entity.EntityInfo, user, this.ProviderToUse);
        return resolution.kind !== 'none';
    }

    /** The type's UI driver for the space shown. */
    private uiDriver: BaseSpaceTypeUIDriver = UIDriverRegistry.Instance.GetDefaultDriver();
    /** Live Space entity for the currently open space, passed to UI driver extension hooks. */
    private activeSpaceEntity: mjBizAppsCollaborationSpaceEntity | null = null;
    /** Cards the type and other apps add to the Overview of the space shown. */
    public overviewContributedCards: SpaceOverviewCardDescriptor[] = [];
    /** Overview cards filtered for the viewer's audience band (never leaks Team cards to clients or Client Preview). */
    public get visibleOverviewContributedCards(): SpaceOverviewCardDescriptor[] {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return this.overviewContributedCards.filter((c) => allowTeam || c.side === 'Shared');
    }
    @ViewChild('dec11TasksRef') private dec11TasksRef?: CollabDec11TasksComponent;
    @ViewChild('spacePeopleRef') private spacePeopleRef?: CollabSpacePeopleComponent;
    /** Optional outcome ID to focus when navigating from Brief → Tasks → Outcomes. */
    public dec11FocusOutcomeId: string | null = null;
    /** Optional recipient user ID preselected in the New Conversation / DM dialog. */
    public newConversationInitialToId: string | null = null;

    /** Active space participants who can contribute in Chat (populates the `@ Mention` popover). */
    public get chatPosterNames(): string[] {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return this.spaceMembers
            .filter((m) => m.status === 'Active' && m.canContribute !== false && (allowTeam || m.band === 'Shared'))
            .map((m) => m.name)
            .filter((name) => Boolean(name && name.trim().length > 0));
    }

    /** Visible parent space name for the active space (used in Settings inheritance card). */
    public get activeParentSpaceName(): string {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return this.visibleParentName(this.activeSpaceRecord?.ParentID, allowTeam) ?? '';
    }

    /** True when the library row was added by the signed-in user (enables Move/Delete on their own uploads). */
    public isLibraryRowAddedByMe(row: LibraryRowModel | null | undefined): boolean {
        if (!row?.who) return false;
        const me = this.dec11CurrentUserName.trim().toLowerCase();
        return Boolean(me && row.who.trim().toLowerCase() === me);
    }
    /** Header chips resolved from BaseSpaceHeaderChipProvider plugins and the type's UI driver. */
    public headerContributedChips: SpaceHeaderChipDescriptor[] = [];
    private providerHeaderChips: SpaceHeaderChipDescriptor[] = [];
    /** Header action buttons returned by the type's UI driver. */
    public headerContributedActions: SpaceHeaderActionDescriptor[] = [];
    /** Settings sections contributed by the type's UI driver or BaseSpaceSettingsSection plugins. */
    public settingsContributedSections: SpaceSettingsSectionDescriptor[] = [];
    private needsYouRawById = new Map<string, NeedsYouItem>();
    private needsYouRequestId = 0;
    private headerChipsRequestId = 0;
    private activeAppSub: { unsubscribe(): void } | null = null;

    /** Active application name from MJ ApplicationManager, falling back to Data.Configuration or 'Collaboration'. */
    public get activeApplicationName(): string {
        const activeAppName = this.navigationService?.AppManager?.GetActiveApp()?.Name?.trim();
        if (activeAppName) return activeAppName;
        const configObj = this.Data?.Configuration as object | null | undefined;
        if (configObj && typeof configObj === 'object' && 'ApplicationName' in configObj) {
            const rawName = Reflect.get(configObj, 'ApplicationName');
            if (typeof rawName === 'string' && rawName.trim().length > 0) {
                return rawName.trim();
            }
        }
        return 'Collaboration';
    }

    /** Runs a type's `Before…` hook. A hook that throws is logged with the space and its type, and reported as false: don't go on. */
    private runBeforeHook(hook: string, spaceId: string, run: () => void): boolean {
        const type = CollaborationEngineBase.Instance.SpaceTypeById(this.activeSpaceRecord?.SpaceTypeID);
        return runBeforeHookSafely(hook, type?.Code, spaceId, run, (message) => LogError(message));
    }

    /** Opens a tab of the space shown. A tab the space doesn't have (its type turned the panel off) opens the Overview instead. */
    private setTab(id: string): void {
        const resolved = this.spaceTabModel ? resolveTabId(this.spaceTabModel, id) : id;
        // Details changed in Settings and not saved are not carried to the Overview's About card
        if (this.activeTab === 'Settings' && resolved !== 'Settings' && this.spaceDetails?.Dirty) {
            this.spaceDetails.Discard();
            this.detailsMessage = '';
            this.detailsError = '';
        }
        this.activeTab = resolved ?? 'Overview';
        this.ensureTabDataLoaded(this.activeTab);
    }

    /** Whether the space shown has a tab (its type's panel is on, and no driver removed it). */
    public hasTab(id: string): boolean {
        return this.tabs.some(tab => tab.id === id);
    }

    /** The code of the space shown's type. */
    public get activeSpaceTypeCode(): string {
        const space = this.activeSpaceRecord;
        return (space && CollaborationEngineBase.Instance.SpaceTypeById(space.SpaceTypeID)?.Code) || '';
    }

    /** The component of the contributed tab (or built-in tab override) that is open, or null when a default built-in view is shown. */
    public get contributedTabComponent(): SpaceTabDescriptor['component'] | null {
        if (this.activeTab === 'Settings' && !this.showsSettings) return null;
        return this.spaceTabModel?.contributed.get(this.activeTab) ?? null;
    }

    /** What has been logged already, by key: the tabs and the header are built more than once per selection, and a fault reads once. */
    private readonly loggedOnceKeys = new Set<string>();
    private logOnce(key: string, message: string): void {
        if (this.loggedOnceKeys.has(key)) return;
        this.loggedOnceKeys.add(key);
        LogError(message);
    }

    /** The UI driver a type names. A driver whose constructor throws must not take the screen down: it falls back to the default driver. */
    private uiDriverFor(driverClass: string | null | undefined, typeCode: string, forWhat: string, logKey: string): BaseSpaceTypeUIDriver {
        return resolveDriverSafely(
            () => UIDriverRegistry.Instance.ResolveDriver(driverClass),
            () => UIDriverRegistry.Instance.GetDefaultDriver(),
            (err) => this.logOnce(logKey, `The UI driver of space type '${typeCode}' could not be created for ${forWhat}: ${err instanceof Error ? err.message : String(err)}`),
        );
    }

    /** The rules per space as the server resolved them (`GetSpaceConfiguration`, cut to the viewer), keyed by lower-case id. */
    private readonly serverRulesBySpace = new Map<string, EffectiveSpaceRules>();
    private readonly serverRulesPending = new Set<string>();

    /**
     * Reads the space's configuration from the server and rebuilds the tabs and cards when its rules differ from what the screen
     * shows. One read per space at a time; a failure keeps the browser's own answer and is logged once, with the browser's
     * failure beside it when there was one.
     */
    private async loadServerRules(space: RawSpaceRecord, browserWalkError: string | null): Promise<void> {
        const key = space.ID.toLowerCase();
        if (this.serverRulesPending.has(key)) return;
        this.serverRulesPending.add(key);
        const beside = browserWalkError ? `; in the browser: ${browserWalkError}` : '';
        try {
            const res = await new CollaborationClient(this.graphQLExecutor).GetSpaceConfiguration(space.ID);
            const rules = res.Success ? rulesFromServerDocument(res.ConfigurationJSON) : null;
            if (!rules) {
                this.logOnce(`rules:${space.ID}`, `Could not resolve the rules for the tabs of space ${space.ID}: ${res.ErrorMessage ?? 'the server returned no configuration'}${beside}`);
                return;
            }
            const before = this.serverRulesBySpace.get(key) ?? (browserWalkError ? null : this.uiContext?.rules);
            const offeredBefore = this.spaceOffersData(space.ID);
            this.serverRulesBySpace.set(key, rules);
            this.rememberConfiguration(key, res.ConfigurationJSON ?? null, res.Full === true);
            const shown = !!this._loadedSpaceId && UUIDsEqual(this._loadedSpaceId, space.ID);
            if (shown) this.refreshDataEntries(space.ID);
            if (shown && (!sameRules(before, rules) || offeredBefore !== this.spaceOffersData(space.ID))) {
                this.buildSpaceUi(space);
            }
            if (shown) this.changeDetector.markForCheck();
        } catch (err) {
            this.logOnce(`rules:${space.ID}`, `Could not read the configuration of space ${space.ID} from the server: ${err instanceof Error ? err.message : String(err)}${beside}`);
        } finally {
            this.serverRulesPending.delete(key);
        }
    }

    private resolveLiveSpaceForUi(space: RawSpaceRecord): mjBizAppsCollaborationSpaceEntity | null {
        if (this.activeSpaceEntity && UUIDsEqual(this.activeSpaceEntity.ID, space.ID)) {
            return this.activeSpaceEntity;
        }
        return null;
    }

    protected async loadActiveSpaceEntity(space: RawSpaceRecord, isCurrent: () => boolean, forceReload = false): Promise<void> {
        if (!forceReload && this.activeSpaceEntity && UUIDsEqual(this.activeSpaceEntity.ID, space.ID)) {
            return;
        }
        try {
            const entity = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceEntity>(
                'MJ_BizApps_Collaboration: Spaces',
                this.currentUser ?? undefined,
            );
            const loaded = await entity.Load(space.ID);
            if (!loaded) {
                this.logOnce(`space-entity:${space.ID}`, `Could not load live Space entity ${space.ID}: Load returned false.`);
                if (isCurrent()) {
                    this.activeSpaceEntity = null;
                }
                return;
            }
            if (isCurrent()) {
                this.activeSpaceEntity = entity;
                // Sync fresh entity fields back onto rawSpaces so we don't need a separate RunView for Space
                const idx = this.rawSpaces.findIndex(s => UUIDsEqual(s.ID, space.ID));
                if (idx >= 0) {
                    this.rawSpaces[idx] = {
                        ...this.rawSpaces[idx],
                        Name: entity.Name,
                        Description: entity.Description,
                        ParentID: entity.ParentID,
                        IconClass: entity.IconClass,
                        Color: entity.Color,
                        ImageURL: entity.ImageURL,
                        BackgroundImageURL: entity.BackgroundImageURL,
                        SpaceTypeID: entity.SpaceTypeID,
                        InheritsMembership: entity.InheritsMembership,
                        AgentRetrieval: entity.AgentRetrieval,
                        ClosedAt: entity.ClosedAt,
                        StatusID: entity.StatusID,
                        OwnerID: entity.OwnerID,
                        Configuration: entity.Configuration,
                    };
                }
            }
        } catch (err) {
            if (isCurrent()) {
                this.activeSpaceEntity = null;
            }
            this.logOnce(`space-entity:${space.ID}`, `Could not load live Space entity ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    /**
     * Resolves the space's type's UI driver and builds what it and other apps contribute: the tabs (each labelled from the
     * type's and the space's Labels.Tabs), the Overview cards, header chips/actions, and settings sections.
     */
    protected buildSpaceUi(space: RawSpaceRecord, refreshRules = false): void {
        const engine = CollaborationEngineBase.Instance;
        const type = engine.SpaceTypeById(space.SpaceTypeID);
        const code = type?.Code ?? '';
        this.uiDriver = this.uiDriverFor(type?.UIDriverClass, code, `space ${space.ID}`, `driver:${space.ID}`);
        // The rules come from the server's one resolver (B16) once its document is here; until then, and when it never comes, from
        // the chain the browser can see. A participant cannot read the app's settings row, so the browser's walk fails for them and
        // only the server's document carries the type's labels; that failure is reported only if the server's document fails too.
        const serverRules = this.serverRulesBySpace.get(space.ID.toLowerCase()) ?? null;
        let browserWalkError: string | null = null;
        let resolvedRules: EffectiveSpaceRules = serverRules ?? structuredClone(DEFAULT_SPACE_RULES);
        if (!serverRules) {
            try {
                resolvedRules = rulesForSpace(space, this.rawSpaces, engine);
            } catch (err) {
                browserWalkError = err instanceof Error ? err.message : String(err);
            }
        }
        if (!serverRules || refreshRules) void this.loadServerRules(space, browserWalkError);
        void SpaceMeetingsTabComponent;
        void SpaceMeetingsWidgetAgendaProvider;
        const panels = { MessagingPanel: type?.MessagingPanel ?? true, LibraryPanel: type?.LibraryPanel ?? true, WorkPanel: type?.WorkPanel ?? true };
        const liveSpace = this.resolveLiveSpaceForUi(space);
        // Do not invoke Space-dependent extension hooks until activeSpaceEntity has been loaded from the provider for this space.
        if (!liveSpace) {
            this.uiContext = null;
            this.spaceTabModel = buildSpaceTabs({
                panels,
                offersData: this.spaceOffersData(space.ID),
                finalize: (defaults) => defaults,
                labelFor: (_key, label) => label,
            });
            this.overviewContributedCards = [];
            this.headerContributedChips = normalizeHeaderChips(this.providerHeaderChips);
            this.headerContributedActions = [];
            this.settingsContributedSections = [];
            return;
        }
        const ctx: SpaceUIContext = { space: liveSpace, type: type ?? null, spaceTypeCode: code, viewer: this.currentUser, rules: resolvedRules };
        const tabFactory = (reg: { SubClass: SpaceTabDescriptor['component'] | object }, meta: { contributionKey: string; label?: string; icon?: string; sortKey?: number }): SpaceTabDescriptor => ({
            key: meta.contributionKey,
            label: meta.label ?? meta.contributionKey,
            icon: meta.icon,
            sortKey: meta.sortKey,
            component: reg.SubClass as SpaceTabDescriptor['component'],
        });
        // A driver or a contribution that throws must not take the space down: log it, and fall back to the built-in parts
        this.spaceTabModel = buildSpaceTabsSafely({
            panels,
            offersData: this.spaceOffersData(space.ID),
            finalize: (defaults) => this.uiDriver.GetTabs(ctx, assembleSpaceContributions(BaseSpaceTab, code, defaults, tabFactory)),
            labelFor: (key, label) => this.uiDriver.GetTabLabel(ctx, key, label),
            onDropped: (key) => this.logOnce(`dropped:${code}:${key}`, `A tab keyed '${key}' in space type '${code}' names no built-in tab and has no component, so it is dropped (first seen in space ${space.ID}).`),
        }, (err) => this.logOnce(`tabs:${space.ID}`, `The UI driver of space type '${code}' failed building the tabs of space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`),
        // The labels the type's own settings give, which need no driver: a driver that failed doesn't take them away
        (key, label) => new BaseSpaceTypeUIDriver().GetTabLabel(ctx, key, label));
        const cardFactory = (reg: { SubClass: SpaceOverviewCardDescriptor['component'] | object }, meta: { contributionKey: string; title?: string; sortKey?: number; side?: 'Shared' | 'Team'; placement?: SpaceOverviewCardDescriptor['placement'] }): SpaceOverviewCardDescriptor => ({
            key: meta.contributionKey,
            title: meta.title ?? meta.contributionKey,
            sortKey: meta.sortKey,
            side: meta.side,
            placement: meta.placement,
            component: reg.SubClass as SpaceOverviewCardDescriptor['component'],
        });
        const settingsSectionFactory = (reg: { SubClass: SpaceSettingsSectionDescriptor['component'] | object }, meta: { contributionKey: string; title?: string; label?: string; sortKey?: number }): SpaceSettingsSectionDescriptor => ({
            key: meta.contributionKey,
            title: meta.title ?? meta.label ?? meta.contributionKey,
            sortKey: meta.sortKey,
            component: reg.SubClass as SpaceSettingsSectionDescriptor['component'],
        });
        this.uiContext = ctx;
        this.runAfterSpaceOpened(space, ctx, code);
        try {
            this.overviewContributedCards = this.uiDriver.GetOverviewCards(ctx, assembleSpaceContributions(BaseSpaceOverviewCard, code, [], cardFactory));
        } catch (err) {
            this.logOnce(`cards:${space.ID}`, `The UI driver of space type '${code}' failed building the Overview cards of space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
            this.overviewContributedCards = [];
        }
        this.applyHeaderChipsForContext(ctx, space.ID, code);
        try {
            this.headerContributedActions = normalizeHeaderActions(this.uiDriver.GetHeaderActions(ctx, []));
        } catch (err) {
            this.logOnce(`header-actions:${space.ID}`, `The UI driver of space type '${code}' failed building the header actions of space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
            this.headerContributedActions = [];
        }
        try {
            this.settingsContributedSections = normalizeSettingsSections(
                this.uiDriver.GetSettingsSections(ctx, assembleSpaceContributions(BaseSpaceSettingsSection, code, [], settingsSectionFactory)),
            );
        } catch (err) {
            this.logOnce(`settings-sections:${space.ID}`, `The UI driver of space type '${code}' failed building the Settings sections of space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
            this.settingsContributedSections = [];
        }
    }

    /** The space whose driver has been told it was opened; cleared when another space is selected, so it is told once per opening. */
    private afterOpenedSpaceId: string | null = null;
    /** The drivers' AfterSpaceOpened hooks in flight: only the newest may rebuild the space's UI (the deep-link pattern, F-23). */
    private readonly afterOpenedRuns = new LatestOnly();

    /**
     * Tells the space type's driver, once per opening, that the space is open, and when the promise it returns settles asks it
     * again for the chips, actions and tabs it builds from what it loaded. The space never waits on the hook: a hook that throws
     * or rejects is logged and the parts already shown stay, and a hook that settles after the person left the space is ignored.
     */
    private runAfterSpaceOpened(space: RawSpaceRecord, ctx: SpaceUIContext, code: string): void {
        if (this.afterOpenedSpaceId && UUIDsEqual(this.afterOpenedSpaceId, space.ID)) return;
        this.afterOpenedSpaceId = space.ID;
        const isNewest = this.afterOpenedRuns.Begin();
        const driver = this.uiDriver;
        const stillShown = (): boolean =>
            isNewest() && driver === this.uiDriver && !!this._loadedSpaceId && UUIDsEqual(this._loadedSpaceId, space.ID)
            && !!this.afterOpenedSpaceId && UUIDsEqual(this.afterOpenedSpaceId, space.ID);
        const fail = (err: unknown): void =>
            this.logOnce(`after-opened:${space.ID}`, `The UI driver of space type '${code}' failed in AfterSpaceOpened for space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
        let pending: Promise<void> | void;
        try {
            pending = driver.AfterSpaceOpened({ spaceId: space.ID, spaceTypeCode: code, context: ctx });
        } catch (err) {
            fail(err);
            return;
        }
        // A driver that returns nothing has nothing to wait for: what it built already stands
        if (!pending) return;
        pending.then(
            () => {
                if (!stillShown()) return;
                // The driver's data is here: build its chips, actions and tabs again from the newest copy of the space's row
                this.buildSpaceUi(this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, space.ID)) ?? space);
                this.changeDetector.markForCheck();
            },
            (err: unknown) => fail(err),
        );
    }

    private applyHeaderChipsForContext(ctx: SpaceUIContext, spaceId: string, code: string): void {
        try {
            this.headerContributedChips = normalizeHeaderChips(this.uiDriver.GetHeaderChips(ctx, [...this.providerHeaderChips]));
        } catch (err) {
            this.logOnce(`header-chips:${spaceId}`, `The UI driver of space type '${code}' failed building the header chips of space ${spaceId}: ${err instanceof Error ? err.message : String(err)}`);
            this.headerContributedChips = normalizeHeaderChips(this.providerHeaderChips);
        }
    }

    protected async loadSpaceHeaderChips(space: RawSpaceRecord, isCurrent: () => boolean): Promise<void> {
        const requestId = ++this.headerChipsRequestId;
        const type = CollaborationEngineBase.Instance.SpaceTypeById(space.SpaceTypeID);
        const code = type?.Code ?? '';
        try {
            const chips = await collectSpaceHeaderChips({
                spaceId: space.ID,
                viewerId: this.currentUser?.ID ?? '',
                spaceType: code,
                provider: this.RunViewToUse,
                onError: (err) => this.logOnce(`header-chip-provider:${space.ID}`, `A header chip provider failed for space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`),
            });
            if (!isCurrent() || this.headerChipsRequestId !== requestId) return;
            this.providerHeaderChips = chips;
            if (this.uiContext && this.activeSpaceEntity && UUIDsEqual(this.activeSpaceEntity.ID, space.ID)) {
                this.applyHeaderChipsForContext(this.uiContext, space.ID, code);
            } else {
                this.headerContributedChips = normalizeHeaderChips(chips);
            }
            this.RefreshView();
        } catch (err) {
            if (!isCurrent() || this.headerChipsRequestId !== requestId) return;
            this.logOnce(`header-chip-provider:${space.ID}`, `Header chip providers failed for space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    protected async loadSpaceNeedsYou(space: RawSpaceRecord, isCurrent: () => boolean): Promise<void> {
        const requestId = ++this.needsYouRequestId;
        const type = CollaborationEngineBase.Instance.SpaceTypeById(space.SpaceTypeID);
        const code = type?.Code ?? '';
        try {
            const collected = await collectSpaceNeedsYouItems({
                spaceId: space.ID,
                viewerId: this.currentUser?.ID ?? '',
                spaceType: code,
                provider: this.RunViewToUse,
                onError: (err) => this.logOnce(`needs-you-provider:${space.ID}`, `A Needs You provider failed for space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`),
            });
            if (!isCurrent() || this.needsYouRequestId !== requestId) return;
            this.needsYouRawById = collected.rawById;
            this.overviewNeedsYou = collected.models;
            this.RefreshView();
        } catch (err) {
            if (!isCurrent() || this.needsYouRequestId !== requestId) return;
            this.logOnce(`needs-you-provider:${space.ID}`, `Needs You providers failed for space ${space.ID}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    public async onHeaderActionClicked(descriptor: SpaceHeaderActionDescriptor): Promise<void> {
        if (descriptor.disabled) return;
        try {
            await descriptor.action();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Header action '${descriptor.key}' failed: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(`Action "${descriptor.label}" failed: ${msg}`, 'error', 5000);
        }
    }

    public onNeedsYouAction(item: NeedsYouItemModel): void {
        const raw = this.needsYouRawById.get(item.id);
        const targetTab = typeof raw?.metadata?.['tab'] === 'string' ? raw.metadata['tab'] : null;
        if (targetTab) {
            const resolved = this.spaceTabModel ? resolveTabId(this.spaceTabModel, targetTab) : targetTab;
            if (resolved) {
                this.onTabSelectRequested(resolved);
                return;
            }
        }
        if (raw?.actionType === 'vote') {
            const motionsTab = this.spaceTabModel ? resolveTabId(this.spaceTabModel, 'motions') : null;
            if (motionsTab) {
                this.onTabSelectRequested(motionsTab);
                return;
            }
        }
        if (this.hasTab('Work')) {
            this.onTabSelectRequested('Work');
        }
    }

    // Navigation Rail data
    public taskCount = 0;
    public spaces: RailSpaceNode[] = [];
    public rawSpaces: RawSpaceRecord[] = [];
    private spaceTypeMap = new Map<string, { icon: string; color: string; name: string }>();

    public get activeSpacesCount(): number {
        return this.rawSpaces.filter(s => !s.ClosedAt).length;
    }

    public librarySharedCount = 0;
    public libraryTeamCount = 0;

    /**
     * Whether the person holds 'Administer Spaces': the page offers what only that authorization may do, and the server refuses the rest.
     * Worked out once when the page loads and again when a space is selected, not on every change-detection pass: a missing
     * authorization logs an error each time it is asked.
     */
    public mayAdministerSpaces = false;

    private refreshMayAdminister(): void {
        if (!this.currentUser) {
            this.mayAdministerSpaces = false;
            return;
        }
        try {
            this.mayAdministerSpaces = CollaborationEngineBase.Instance.UserMayAdministerSpaces(this.currentUser, this.ProviderToUse);
        } catch (err) {
            this.logOnce('administer', `Could not check the Administer Spaces authorization: ${err instanceof Error ? err.message : String(err)}`);
            this.mayAdministerSpaces = false;
        }
    }

    /** What Home counts across every space the person reaches, from one approved MJ query the server runs for them. */
    public homeSharedFiles = 0;
    public homeOpenTasks = 0;
    /** The viewer's own open tasks, as the My tasks page lists them: the rail's My tasks badge. */
    public myTaskCount = 0;
    /** Invitations waiting on an owner: approved on a space's People tab, not in the approval inbox. */
    public homeAwaitingApproval = 0;
    /** True when the counts could not be read: the pills say so instead of showing a zero. */
    public homeCountsFailed = false;

    /** The list Home has open under its counts, and the rows the server gave for it. */
    public homeList: HomeListKind | null = null;
    public homeInvitations: HomeInvitationGraphQL[] = [];
    public homeOpenTaskList: HomeOpenTaskGraphQL[] = [];
    public isLoadingHomeList = false;
    /** The latest Home list read; a read that was superseded (the other list, or a reload) does not clear the flag or set the rows. */
    private homeListLoadToken = 0;
    public homeListError = '';

    private homeCountOf(which: 'tasks' | 'approvals' | 'files' | 'spaces'): { count: number; singular: string; plural: string } {
        switch (which) {
            case 'tasks': return { count: this.homeOpenTasks, singular: 'open task', plural: 'open tasks' };
            case 'approvals': return { count: this.homeAwaitingApproval, singular: 'invitation waiting', plural: 'invitations waiting' };
            case 'files': return { count: this.homeSharedFiles, singular: 'shared file', plural: 'shared files' };
            default: return { count: this.activeSpacesCount, singular: 'active space', plural: 'active spaces' };
        }
    }

    /** What a pill shows: its number, or a dash while its count could not be read. Active spaces come from the page's own list, so they are always known. */
    public homeCountValue(which: 'tasks' | 'approvals' | 'files'): string {
        return countText(this.homeCountOf(which).count, this.homeCountsFailed);
    }

    /** What a pill says to a screen reader: the number with what it counts, so the label doesn't replace the number. */
    public homeCountLabel(which: 'tasks' | 'approvals' | 'files' | 'spaces'): string {
        const { count, singular, plural } = this.homeCountOf(which);
        return countLabel(count, which !== 'spaces' && this.homeCountsFailed, singular, plural);
    }

    public get homeListTitle(): string {
        if (this.homeList === 'pins') return 'Your pins, across your spaces';
        return this.homeList === 'approvals' ? 'Invitations waiting on an owner' : 'Open tasks in your spaces';
    }

    public get homeListEmpty(): string {
        if (this.homeList === 'pins') return 'Nothing pinned yet. Pin a note, a file or a report in a space to keep it here.';
        return this.homeList === 'approvals' ? 'No invitations are waiting for you to approve.' : 'No open tasks in your spaces.';
    }

    public get homeListTotal(): number {
        if (this.homeList === 'pins') return this.homePins.length;
        return this.homeList === 'approvals' ? this.homeAwaitingApproval : this.homeOpenTasks;
    }

    /** What the pins pill says to a screen reader. */
    public get homePinsLabel(): string {
        return `${this.homePins.length} ${this.homePins.length === 1 ? 'pin' : 'pins'}`;
    }

    /** The rows of the list that is open, worked out when the list is opened or read and not on every change-detection pass. */
    public homeListRows: HomeListRow[] = [];
    public homeAgendaItems: AgendaItem[] = [];

    private refreshHomeListRows(): void {
        const date = (iso: string | null | undefined): string => (iso ? formatDateLocale(iso) : '');
        const spaceByName = new Map<string, RawSpaceRecord>();
        for (const sp of this.rawSpaces) {
            if (sp.Name) spaceByName.set(sp.Name.toLowerCase(), sp);
        }
        const decorateSpaceVisual = (row: HomeListRow, space?: RawSpaceRecord): HomeListRow => {
            const resolved = space ?? spaceByName.get((row.spaceName || '').toLowerCase());
            if (!resolved) return row;
            const typeDef = this.spaceTypeMap.get(resolved.SpaceTypeID);
            return {
                ...row,
                imageUrl: resolved.ImageURL || null,
                color: resolved.Color || typeDef?.color || '',
            };
        };
        const agendaRows: HomeListRow[] = this.homeAgendaItems.map((item) => {
            const space = this.rawSpaces.find((s) => UUIDsEqual(s.ID, item.spaceId));
            const when = item.date instanceof Date ? date(item.date.toISOString()) : date(String(item.date));
            return decorateSpaceVisual({
                key: item.id,
                title: item.title,
                detail: [item.context ?? 'Meeting', when].filter(Boolean).join(' · '),
                spaceName: item.spaceName ?? space?.Name ?? 'Space',
                iconClass: item.typeIcon ?? 'fa-solid fa-calendar-check',
                actionLabel: 'Open in Meetings',
            }, space);
        });
        const rows: HomeRowModel[] = this.homeList === 'pins'
            ? pinRows(this.homePins)
            : this.homeList === 'approvals'
                ? invitationRows(this.homeInvitations, date)
                : [...taskRows(this.homeOpenTaskList, date), ...agendaRows];
        this.homeListRows = rows.map((row) => decorateSpaceVisual(row));
    }

    /** Opens (or closes, when it is already open) the list behind a count. */
    public onHomeListRequested(kind: HomeListKind): void {
        if (this.homeList === kind) {
            this.closeHomeList();
            return;
        }
        this.homeList = kind;
        this.refreshHomeListRows();
        if (kind === 'pins') void this.loadHomePins();
        else void this.loadHomeLists();
    }

    public closeHomeList(): void {
        this.homeList = null;
        this.RefreshView();
    }

    /** Reads the rows behind the counts. A failed read says so in the list, with a way to try again. */
    public async loadHomeLists(): Promise<void> {
        const token = ++this.homeListLoadToken;
        this.isLoadingHomeList = true;
        this.homeListError = '';
        this.RefreshView();
        try {
            const res = await new CollaborationClient(this.graphQLExecutor).GetHomeLists();
            if (token !== this.homeListLoadToken) return;
            if (!res.Success || !res.Invitations || !res.OpenTasks) {
                this.homeListError = `The list could not be read: ${res.ErrorMessage ?? 'the answer was incomplete'}`;
                this.logOnce('home-lists', this.homeListError);
            } else {
                this.homeInvitations = res.Invitations;
                this.homeOpenTaskList = res.OpenTasks;
                try {
                    const allowTeamGlobal = !this.isClientPreview && (this.effectiveCanSeeTeamSide || this.mayAdministerSpaces);
                    const canSeeTeamBySpaceId = new Map<string, boolean>();
                    const visibleActiveSpaces = (this.rawSpaces ?? []).filter((s) => {
                        if (this.dec11StatusLabelOf(s) === 'Closed') return false;
                        const normId = NormalizeUUID(s.ID);
                        if (!allowTeamGlobal && (this.isStaffOnlySpaceRecord(s) || this.isSealedChildSpaceRecord(s))) {
                            return false;
                        }
                        const isActiveSpace = Boolean(this.activeSpaceId) && UUIDsEqual(s.ID, this.activeSpaceId);
                        const canSeeTeamHere = !this.isClientPreview && (
                            isActiveSpace
                                ? this.effectiveCanSeeTeamSide
                                : Boolean(this.spaceTeamBandBySpaceId?.get(normId))
                        );
                        canSeeTeamBySpaceId.set(normId, canSeeTeamHere);
                        return true;
                    });
                    const activeSpaceIds = visibleActiveSpaces.map((s) => s.ID);
                    this.homeAgendaItems = activeSpaceIds.length > 0
                        ? await collectSpaceAgendaItems({
                              spaceIds: activeSpaceIds,
                              viewerId: this.currentUser?.ID ?? '',
                              provider: this.RunViewToUse,
                              canSeeTeamSide: !this.isClientPreview && this.effectiveCanSeeTeamSide,
                              canSeeTeamBySpaceId,
                          })
                        : [];
                } catch {
                    this.homeAgendaItems = [];
                }
                if (this.destroyed || token !== this.homeListLoadToken) return;
                this.refreshHomeListRows();
            }
        } catch (err) {
            if (token !== this.homeListLoadToken) return;
            this.homeListError = `The list could not be read: ${err instanceof Error ? err.message : String(err)}`;
            this.logOnce('home-lists', this.homeListError);
        } finally {
            if (token === this.homeListLoadToken) {
                this.isLoadingHomeList = false;
                this.RefreshView();
            }
        }
    }

    /** A row of a list opens its space on the tab where the thing is handled: People for an invitation, Work for a task, Meetings for a meeting. */
    public onHomeRowSelected(key: string): void {
        if (this.homeList === 'pins') {
            const pin = this.homePins.find((p) => UUIDsEqual(p.id, key));
            if (pin) this.openPin(pin);
            return;
        }
        if (this.homeList === 'approvals') {
            const invitation = this.homeInvitations.find((i) => UUIDsEqual(i.SeatID, key));
            if (invitation) this.openSpaceOnTab(invitation.SpaceID, 'People');
        } else {
            if (key.startsWith('meeting:')) {
                const agenda = this.homeAgendaItems.find((a) => a.id === key);
                if (agenda?.spaceId) {
                    this.openSpaceOnTab(agenda.spaceId, 'meetings');
                    return;
                }
            }
            const task = this.homeOpenTaskList.find((t) => UUIDsEqual(t.TaskID, key));
            if (task) this.openSpaceOnTab(task.SpaceID, 'Work');
        }
    }

    /** Opens a space on one of its tabs. A space that is not in the person's list says so, rather than doing nothing. */
    private openSpaceOnTab(spaceId: string, tab: string): void {
        if (!this.rawSpaces.some((s) => UUIDsEqual(s.ID, spaceId))) {
            SharedService.Instance.CreateSimpleNotification("That space isn't in your list, so it can't be opened here.", 'warning', 5000);
            return;
        }
        this.activeView = 'space';
        this.activeTab = tab;
        void this.selectSpaceInternal(spaceId);
        this.UpdateQueryParams({ view: 'space', space: spaceId, tab: tab.toLowerCase(), conv: null, item: null });
    }

    /** Reads Home's three counts in one round trip. A read that fails shows a dash in each pill, and says so once. */
    /**
     * The viewer's own open tasks: the ones the My tasks page lists (assigned to their Person, the Tasks app's own filter), that
     * are neither completed nor cancelled, Home's meaning of open. A failed read leaves the badge off and says so once.
     */
    private async loadMyTaskCount(): Promise<void> {
        if (!this.currentPersonId) {
            this.myTaskCount = 0;
            return;
        }
        try {
            // Two reads through the entities, not a subquery over the assignments view: an outside participant's reads are
            // row-filtered, and the server refuses SQL that reaches a filtered entity's base view directly
            const rv = new RunView(this.RunViewToUse);
            const assigned = await rv.RunView<{ TaskID: string }>({
                EntityName: 'MJ_BizApps_Tasks: Task Assignments',
                ExtraFilter: `AssigneeRecordID = '${this.currentPersonId}'`,
                Fields: ['TaskID'],
                ResultType: 'simple',
                MaxRows: 1000,
            });
            if (!assigned.Success) {
                this.logOnce('my-task-count', `The My tasks badge could not read its count: ${assigned.ErrorMessage ?? 'unknown error'}`);
                this.myTaskCount = 0;
                this.RefreshView();
                return;
            }
            const taskIds = [...new Set((assigned.Results ?? []).map((a) => a.TaskID).filter((id) => isValidUuid(id)))];
            if (taskIds.length === 0) {
                this.myTaskCount = 0;
                this.RefreshView();
                return;
            }
            const res = await rv.RunView<{ ID: string }>({
                EntityName: 'MJ_BizApps_Tasks: Tasks',
                ExtraFilter: `ID IN (${taskIds.map((id) => `'${id}'`).join(', ')}) AND Status NOT IN ('Completed', 'Cancelled')`,
                Fields: ['ID'],
                ResultType: 'simple',
                MaxRows: taskIds.length,
            });
            if (!res.Success) {
                this.logOnce('my-task-count', `The My tasks badge could not read its count: ${res.ErrorMessage ?? 'unknown error'}`);
                this.myTaskCount = 0;
            } else {
                this.myTaskCount = res.Results?.length ?? 0;
            }
        } catch (err) {
            this.logOnce('my-task-count', 'The My tasks badge could not read its count: ' + (err instanceof Error ? err.message : String(err)));
            this.myTaskCount = 0;
        }
        this.RefreshView();
    }

    private async loadHomeCounts(): Promise<void> {
        try {
            const res = await new CollaborationClient(this.graphQLExecutor).GetHomeCounts();
            if (!res.Success || res.SharedFiles === undefined || res.OpenTasks === undefined || res.AwaitingApproval === undefined) {
                this.logOnce('home-counts', `Home could not read its counts: ${res.ErrorMessage ?? 'the answer was incomplete'}`);
                this.homeCountsFailed = true;
                this.RefreshView();
                return;
            }
            this.homeSharedFiles = res.SharedFiles;
            this.homeOpenTasks = res.OpenTasks;
            this.homeAwaitingApproval = res.AwaitingApproval;
            this.homeCountsFailed = false;
        } catch (err) {
            this.logOnce('home-counts', `Home could not read its counts: ${err instanceof Error ? err.message : String(err)}`);
            this.homeCountsFailed = true;
        }
        this.RefreshView();
    }

    // Overview state data
    public overviewNeedsYou: NeedsYouItemModel[] = [];
    public overviewSharedItems: ItemCardModel[] = [];
    public overviewTeamItems: ItemRowModel[] = [];
    public overviewRoomMessages: RoomMiniMessage[] = [];
    public overviewSubSpaces: SubSpaceSummary[] = [];

    // Library state data
    public libraryTotalCount = 0;
    public libraryCollections: LibraryCollection[] = [];
    public librarySmartViews: LibrarySmartView[] = [];
    public libraryRows: LibraryRowModel[] = [];

    // Preview drawer data
    public previewMeta = '';
    public previewParagraphs: string[] = [];
    public previewOpenedLabel = '';
    public isLoadingPreview = false;
    private previewResolvedArtifactId: string | null = null;
    public previewBandLabel = '';
    public previewAudienceSub = '';
    public previewStaffAvatars: AvatarItem[] = [];
    public previewFlagTitle = '';
    public previewFlagDescription = '';
    public previewRecentUses: RecentUseModel[] = [];
    public isOpeningFile = false;
    public openingFileLabel = 'Opening...';

    // Share check dialog state
    public shareDialogTitle = '';
    public shareDialogItemName = '';
    public shareDialogKind: FileKind = 'doc';
    public shareRecipientCount = 0;
    public shareAudienceHeader = '';
    public shareAudienceStaffSub = '';
    public shareReviewHeader = '';
    public shareReviewSub = '';
    public shareAuthorName = '';
    public shareTimestamp = '';
    public shareRecipients: RecipientPersonModel[] = [];
    public shareFindings: FindingModel[] = [];

    // Work tab state
    public spaceTasks: TaskItemModel[] = [];
    public spaceWorkWidgetTasks: TaskWidgetItem[] = [];
    public spaceTaskBands: Map<string, SpaceBand> = new Map<string, SpaceBand>();
    public spaceTaskDependencies: TaskGanttDependencyInput[] = [];
    public workViewMode: WorkViewMode = 'wbs';
    public workViewOptions: ViewToggleOption[] = [
        { key: 'wbs', icon: 'fa-solid fa-diagram-project', label: 'WBS', title: 'Work Breakdown Structure' },
        { key: 'list', icon: 'fa-solid fa-list', label: 'List', title: 'List View' },
        { key: 'kanban', icon: 'fa-solid fa-table-columns', label: 'Board', title: 'Kanban Board View' },
        { key: 'gantt', icon: 'fa-solid fa-chart-gantt', label: 'Timeline', title: 'Timeline / Gantt View' },
    ];

    public get activeSpaceRecord(): RawSpaceRecord | undefined {
        return this.rawSpaces?.find(s => UUIDsEqual(s.ID, this.activeSpaceId));
    }

    public get isSpaceClosed(): boolean {
        const space = this.activeSpaceRecord;
        if (!space) return false;
        return !!space.ClosedAt || !!this.effectiveStatusOf(space)?.ReadOnly;
    }

    /** The people in this space who are on the Shared band only: outside participants. */
    public get outsideParticipantCount(): number {
        return this.spaceMembers.filter(m => m.status === 'Active' && m.band === 'Shared').length;
    }

    /** The names of the outside participants, for "who will be able to open this". */
    public get outsideParticipantNames(): string[] {
        return this.spaceMembers.filter((m) => m.status === 'Active' && m.band === 'Shared').map((m) => m.name);
    }

    /** The people on the space's Team band. */
    /** The meetings tab draws its own rail and main pane; every other contributed tab sits in the standard main pane. */
    public get isMeetingsTabComponent(): boolean {
        return this.contributedTabComponent === SpaceMeetingsTabComponent;
    }

    public get activeMemberCount(): number {
        return this.spaceMembers.filter((m) => m.status === 'Active').length;
    }

    public get teamMemberCount(): number {
        return this.spaceMembers.filter((m) => m.status === 'Active' && m.band === 'Team').length;
    }

    /** Whether the seat the caller reaches this space through may see the Team band. Unknown until the seat is resolved: not shown. */
    public get canSeeTeamSide(): boolean {
        return this.callerSeat?.role.canSeeTeamBand ?? false;
    }

    /** Invite is offered to seats whose role may invite, in a space that is open. */
    public get canInviteHere(): boolean {
        return !this.isSpaceClosed && (this.callerSeat?.role.canInvite ?? false);
    }

    /** Share is offered to seats whose role may promote an item to the Shared band, in a space that is open. */
    public get canShareItems(): boolean {
        return !this.isSpaceClosed && (this.callerSeat?.role.canPromoteBand ?? false);
    }

    /** Upload and New are offered to seats that may contribute, in a space that is open and not in Client Preview. */
    public get canAddHere(): boolean {
        return !this.isSpaceClosed && !this.isClientPreview && this.canContribute;
    }

    /**
     * Whether the caller may contribute here. The seat they reach the space through decides, an inherited one on an ancestor
     * included (Ada and Sam reach Discovery through Northwind). Until it is resolved, only a seat on the space itself counts.
     */
    public get canContribute(): boolean {
        if (!this.currentUser || this.isSpaceClosed) return false;
        if (this.callerSeat) return this.callerSeat.role.canContribute;
        const currentUserId = this.currentUser.ID;
        const member = this.spaceMembers?.find(m => UUIDsEqual(m.userId, currentUserId));
        if (!member || member.status !== 'Active') {
            return false;
        }
        if (member.canContribute !== undefined) {
            return member.canContribute;
        }
        const roleType = member.roleId
            ? CollaborationEngineBase.Instance.SpaceRoleTypeById(member.roleId)
            : CollaborationEngineBase.Instance.SpaceRoleTypeByCode(member.roleCode);
        return roleType ? roleType.CanContribute : false;
    }

    /**
     * The Chat tab's state, decided in one place (`logic/chat-state.ts`): closed, pending until the seat is known, no seat that
     * lets them post, or open. The chat's `ReadOnly`, its note and its lock all follow it.
     */
    public get chatStateNow(): ChatState {
        return chatState({ isClosed: this.isSpaceClosed, seat: this.seatLookup, canContribute: this.canContribute, overList: !this.activeConversationId });
    }

    /** Why the conversation can't be posted in, or empty while it can or while the seat is not yet known. */
    public get chatReadOnlyNote(): string {
        const state = this.chatStateNow;
        return state.kind === 'closed' || state.kind === 'noSeat' || state.kind === 'seatUnknown' ? state.note : '';
    }

    private readonly changeDetector = inject(ChangeDetectorRef);

    /** The seat lookup failed and is tried again, for the space still shown. */
    public async onRetrySeatLookup(): Promise<void> {
        const space = this.activeSpaceRecord;
        if (!space) return;
        const spaceId = space.ID;
        this.seatLookup = 'pending';
        await this.updateBandChoice(space, () => UUIDsEqual(this.activeSpaceId, spaceId));
        await this.updateCanConfigureCurrentSpace();
        // The section is OnPush: what the lookup set after its awaits is drawn now, not at the next click
        this.changeDetector.markForCheck();
    }

    public get discussionAudienceCount(): number {
        if (this.chatAudienceBand === 'Team') {
            return this.headerStaffAvatars.length;
        }
        return this.headerTotalPeople;
    }

    public onBeforeWorkStatusChange(event: BeforeStatusChangeEvent): void {
        if (this.isSpaceClosed) {
            event.Cancel = true;
            SharedService.Instance.CreateSimpleNotification('Cannot change task status in a closed space.', 'warning', 3000);
            return;
        }
        if (!this.canContribute) {
            event.Cancel = true;
            SharedService.Instance.CreateSimpleNotification('You do not have permission to update tasks in this space.', 'warning', 3000);
            return;
        }
    }

    public onBeforeKanbanStatusChange(event: BeforeKanbanStatusChangeEvent): void {
        if (this.isSpaceClosed) {
            event.Cancel = true;
            SharedService.Instance.CreateSimpleNotification('Cannot change task status in a closed space.', 'warning', 3000);
            return;
        }
        if (!this.canContribute) {
            event.Cancel = true;
            SharedService.Instance.CreateSimpleNotification('You do not have permission to update tasks in this space.', 'warning', 3000);
            return;
        }
    }

    public currentPersonId = '';

    public get rootSpaces(): { id: string; name: string; description: string; type: string; iconClass: string; color: string; imageUrl: string | null }[] {
        return this.rawSpaces
            .filter(s => !s.ParentID)
            .map(s => {
                const t = this.spaceTypeMap.get(s.SpaceTypeID);
                const typeName = s.SpaceType || t?.name;
                if (!typeName) {
                    LogError(`Missing space type for space ID: ${s.ID}`);
                }
                return {
                    id: s.ID,
                    name: s.Name,
                    description: s.Description || '',
                    type: typeName || 'Unknown Type',
                    iconClass: s.IconClass || t?.icon || 'fa-solid fa-compass',
                    color: s.Color || t?.color || '',
                    imageUrl: s.ImageURL || null,
                };
            });
    }

    // Current signed-in user and space entity ID
    public currentUser: UserInfo | null = null;
    public spaceEntityId = '';

    // Conversations state (strips Team conversations automatically while Client Preview is active)
    private _allSpaceConversations: SpaceConversationItem[] = [];
    public get spaceConversations(): SpaceConversationItem[] {
        return this.isClientPreview
            ? filterConversationsForAudience(this._allSpaceConversations, false)
            : this._allSpaceConversations;
    }
    public set spaceConversations(value: SpaceConversationItem[]) {
        this._allSpaceConversations = value;
    }
    public activeConversationId = '';
    public _pendingConvId: string | null = null;

    // Home spaces search
    public spaceSearchQuery = '';

    public get activeConversationName(): string {
        const found = this.spaceConversations.find(c => UUIDsEqual(c.id, this.activeConversationId));
        return found ? found.name : '';
    }

    public get filteredSpaces(): { id: string; name: string; description: string; type: string; iconClass: string; color: string; imageUrl: string | null; parentName?: string; isClosed: boolean }[] {
        const query = this.spaceSearchQuery.trim().toLowerCase();
        const spaceMap = new Map<string, RawSpaceRecord>();
        this.rawSpaces.forEach(s => spaceMap.set(s.ID, s));

        return this.rawSpaces
            .filter(s => {
                if (!query) return !s.ParentID;
                const matchesName = s.Name.toLowerCase().includes(query);
                const matchesDesc = (s.Description || '').toLowerCase().includes(query);
                const matchesType = (s.SpaceType || '').toLowerCase().includes(query);
                return matchesName || matchesDesc || matchesType;
            })
            .map(s => {
                const t = this.spaceTypeMap.get(s.SpaceTypeID);
                const parent = s.ParentID ? spaceMap.get(s.ParentID) : undefined;
                const typeName = s.SpaceType || t?.name;
                if (!typeName) {
                    LogError(`Missing space type for space ID: ${s.ID}`);
                }
                return {
                    id: s.ID,
                    isClosed: !!s.ClosedAt,
                    name: s.Name,
                    description: s.Description || '',
                    type: typeName || 'Unknown Type',
                    iconClass: s.IconClass || t?.icon || 'fa-solid fa-compass',
                    color: s.Color || t?.color || '',
                    imageUrl: s.ImageURL || null,
                    parentName: parent?.Name,
                };
            });
    }

    // Chat tab state
    public spaceAudienceBand: SpaceBand = 'Shared';
    public chatAudienceBand: SpaceBand = 'Shared';
    public canStartConversation = false;
    public canStartConversationKinds: CollabNewConversationDialogComponent['AllowedKinds'] = [];
    public pendingChatMessage: string | null = null;
    public pendingChatMessageConversationId: string | null = null;
    public shareDialogItemId: string | null = null;

    public get conversationParticipantCount(): number {
        return this.chatMentionPeople?.length ?? 0;
    }

    public get homeSharedRows(): LibraryRowModel[] {
        return this.libraryRows.filter(r => r.band === 'Shared');
    }


    // People tab state
    public spaceMembers: SpaceMemberModel[] = [];

    // Settings tab state
    public spaceSettings: SpaceSettingsModel = {
        id: '',
        name: '',
        description: '',
        spaceType: '',
        spaceTypeId: '',
        iconClass: 'fa-solid fa-compass',
        color: DEFAULT_TYPE_COLOR,
        imageUrl: null,
        backgroundImageUrl: '',
        inheritsMembership: true,
        agentRetrieval: 'Included',
        status: 'Active',
    };
    /** What the Settings screen shows and what a save is measured against: a save writes only what differs from it. */
    private settingsSession = new SettingsSession(this.spaceSettings);
    public isSavingSettings = false;
    public settingsSaveSuccess = '';
    public settingsInfoMessage = '';

    private get graphQLExecutor(): GraphQLExecutor {
        const p = this.ProviderToUse;
        if (CollaborationClient.isAvailable(p)) {
            return p;
        }
        throw new Error('Current provider does not implement GraphQLExecutor (missing ExecuteGQL)');
    }

    /** With no visible space, the caller's own seats say why: an invite waiting, or a seat that was removed. */
    private async loadOwnSeats(rv: RunView): Promise<void> {
        const userId = this.ProviderToUse.CurrentUser?.ID;
        if (!userId) return;
        try {
            const res = await rv.RunView<{ Space?: string | null; Status: string }>({
                EntityName: 'MJ_BizApps_Collaboration: Space Members',
                ExtraFilter: `UserID = '${userId}'`,
                ResultType: 'simple',
                MaxRows: 50,
            });
            if (!res.Success) {
                LogError(`Failed to load the caller's own seats: ${res.ErrorMessage ?? 'unknown error'}`);
                return;
            }
            this.seats = (res.Results ?? []).map(seat => ({ spaceName: seat.Space ?? '', status: seat.Status }));
        } catch (err) {
            LogError(`Error loading the caller's own seats: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    /** The load-error page's Retry: read everything again. */
    public onRetryLoad(): void {
        this.isLoading = true;
        this.loadErrorMessage = '';
        this.RefreshView();
        void this.loadRealData();
    }

    protected async loadRealData(): Promise<void> {
        try {
            const md = this.ProviderToUse;
            const rv = new RunView(this.RunViewToUse);
            const peopleEntity = md.EntityByName(PEOPLE_ENTITY);
            if (peopleEntity && md.CurrentUser?.ID) {
                try {
                    this.currentPersonId = (await ResolvePersonIDForUser(md.CurrentUser, md)) ?? '';
                } catch (err) {
                    LogError('Failed to load Person for CurrentUser: ' + (err instanceof Error ? err.message : String(err)));
                    this.currentPersonId = '';
                }
            } else {
                this.currentPersonId = '';
            }
            void this.loadMyTaskCount();

            const spEntity = md.EntityByName('MJ_BizApps_Collaboration: Spaces');
            if (!spEntity) {
                LogError('Metadata lookup failed for entity MJ_BizApps_Collaboration: Spaces');
                this.loadErrorMessage = LOAD_FAILED_MESSAGE;
                this.hasAccess = false;
                return;
            }
            this.spaceEntityId = spEntity.ID;
            this.currentUser = md.CurrentUser || null;
            this.refreshMayAdminister();
            this.refreshCanCreateSpace();

            // Load SpaceTypes from CollaborationEngineBase (punch list item 54)
            await CollaborationEngineBase.Instance.Config(false, md.CurrentUser, this.ProviderToUse);
            for (const t of CollaborationEngineBase.Instance.SpaceTypes) {
                this.spaceTypeMap.set(t.ID, {
                    icon: t.IconClass || 'fa-solid fa-compass',
                    color: t.Color || '',
                    name: t.Name,
                });
            }

            // Load Spaces: the first page by name then id, the order Home uses, so the same spaces load every time. A space past the
            // page is read by its id when a link names it (applyQueryParams).
            const spacesRes = await rv.RunView<RawSpaceRecord>({
                EntityName: 'MJ_BizApps_Collaboration: Spaces',
                ResultType: 'simple',
                OrderBy: 'Name, ID',
                MaxRows: 100, // row-cap-ok: the rail's first page; a linked space past it is read by its id
            });

            if (spacesRes?.Success) {
                if (spacesRes.Results && spacesRes.Results.length > 0) {
                    this.hasAccess = true;
                    this.loadErrorMessage = '';
                    this.rawSpaces = spacesRes.Results;
                    this.primeEngineSpacesCache();
                    void this.refreshDec11SeatMap();
                    this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
                    void this.loadHomeCounts();
                    // The pins count is the viewer's own list, read here so Home shows it before the list is opened
                    void this.loadHomePins();
                    void this.loadHomeLists();
                    void this.loadHomeRecentFiles();

                    const params = this._pendingQueryParams ?? this.GetQueryParams();
                    this._pendingQueryParams = null;
                    await this.applyQueryParams(params);

                    // Client Portal auto-home-skip: check EVERY visible space before skipping Home (if any space grants Team visibility, keep Home!)
                    if (this.activeView === 'home' && !params['view']) {
                        let isStaffUser = this.mayAdministerSpaces || this.canSeeTeamSide;
                        if (!isStaffUser && this.currentUser && this.rawSpaces.length > 0 && this.rawSpaces.length <= 3) {
                            try {
                                const seatResults = await Promise.all(
                                    this.rawSpaces.map((sp) =>
                                        CollaborationEngineBase.Instance.ReachedSeat(
                                            this.currentUser!,
                                            sp.ID,
                                            this.ProviderToUse,
                                        ).catch(() => null),
                                    ),
                                );
                                isStaffUser = seatResults.some((seat) => Boolean(seat?.role.canSeeTeamBand));
                            } catch {
                                isStaffUser = false;
                            }
                        }
                        if (
                            shouldSkipHomeForClientPortal({
                                isStaff: isStaffUser,
                                visibleSpaceCount: this.rawSpaces.length,
                            }) &&
                            this.rawSpaces[0]?.ID
                        ) {
                            this.activeView = 'space';
                            await this.selectSpaceInternal(this.rawSpaces[0].ID);
                        }
                    }

                    // Load user preferences & Bell notices AFTER auto-home-skip sets activeSpaceId
                    void this.loadDec11UserPreferencesAndNotices();
                } else {
                    this.hasAccess = false;
                    this.rawSpaces = [];
                    this.spaces = [];
                    await this.loadOwnSeats(rv);
                    this.refreshEmptyWorkspace();
                }
            } else {
                LogError(spacesRes?.ErrorMessage || 'Failed to query collaboration spaces');
                this.loadErrorMessage = LOAD_FAILED_MESSAGE;
                this.hasAccess = false;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error loading collaboration data: ' + msg);
            this.loadErrorMessage = LOAD_FAILED_MESSAGE;
            this.hasAccess = false;
        } finally {
            this.isLoading = false;
            this.NotifyLoadComplete();
            this.RefreshView();
        }
    }

    private buildSpaceRailNodes(rawSpaces: RawSpaceRecord[]): RailSpaceNode[] {
        const nodes: RailSpaceNode[] = [];
        const spaceMap = new Map<string, RawSpaceRecord>();
        rawSpaces.forEach(s => spaceMap.set(s.ID, s));

        const roots = rawSpaces.filter(s => !s.ParentID || !spaceMap.has(s.ParentID));

        const visit = (space: RawSpaceRecord, level: 0 | 1 | 2) => {
            const children = rawSpaces.filter(other => other.ParentID && UUIDsEqual(other.ParentID, space.ID));
            const typeDef = this.spaceTypeMap.get(space.SpaceTypeID);
            nodes.push({
                id: space.ID,
                name: space.Name,
                color: space.Color || typeDef?.color || '',
                iconClass: space.IconClass || typeDef?.icon || 'fa-solid fa-compass',
                imageUrl: space.ImageURL || null,
                level,
                hasChildren: children.length > 0,
                isExpanded: true,
                ...railFlags(space),
            });
            for (const child of children) {
                visit(child, Math.min(level + 1, 2) as 0 | 1 | 2);
            }
        };

        for (const root of roots) {
            visit(root, 0);
        }
        return nodes;
    }

    private _loadedSpaceId: string | null = null;

    /** True while a selection reads its space: the content area shows a loader instead of the last space's lists. */
    private readonly selectionLoading = new LoadingFlag();
    public get isLoadingSpace(): boolean {
        return this.selectionLoading.Active;
    }

    /** `quiet` re-reads the space that is already shown without swapping its content for the loader (Settings keeps its form). */
    protected async selectSpaceInternal(spaceId: string, quiet = false): Promise<void> {
        const requestId = ++this.selectSpaceRequestId;
        const endLoading = quiet ? () => undefined : this.selectionLoading.Begin();
        this.RefreshView();
        try {
            await this.selectSpaceBody(spaceId, requestId, quiet);
        } finally {
            endLoading();
            this.RefreshView();
        }
    }

    /** The header of the space shown, from a row: its name, type, icon, colour, status and breadcrumbs. Used for the cached row, then the fresh one. */
    private showHeaderFor(space: RawSpaceRecord): void {
        const typeDef = this.spaceTypeMap.get(space.SpaceTypeID);
        const resolvedType = space.SpaceType || typeDef?.name;
        if (!resolvedType) {
            this.logOnce(`type:${space.ID}`, `Missing space type for space ID: ${space.ID}`);
        }
        this.spaceTitle = space.Name;
        this.spaceSubtitle = space.Description || '';
        const effectiveStatus = this.effectiveStatusOf(space);
        this.spaceStatus = effectiveStatus?.Name || (space.ClosedAt ? 'Closed' : 'Active');
        this.spaceTypeName = resolvedType || 'Unknown Type';
        this.headerTypeIcon = space.IconClass || typeDef?.icon || 'fa-solid fa-compass';
        this.headerTypeColor = space.Color || typeDef?.color || '';
        this.headerImageUrl = space.ImageURL || null;
        this.headerBackgroundImageUrl = space.BackgroundImageURL || null;

        // Build breadcrumb lineage
        const lineage: BreadcrumbItem[] = [];
        let curr: RawSpaceRecord | undefined = space;
        while (curr) {
            lineage.unshift({ label: curr.Name, spaceId: curr.ID });
            curr = curr.ParentID ? this.rawSpaces.find(s => UUIDsEqual(s.ID, curr!.ParentID)) : undefined;
        }
        this.breadcrumbs = [{ label: 'Spaces' }, ...lineage];
    }

    private primeEngineSpacesCache(): void {
        if (!this.currentUser) return;
        CollaborationEngineBase.Instance.PrimeReachableSpacesCache(
            this.currentUser,
            this.rawSpaces.map((s) => ({
                ID: s.ID,
                ParentID: s.ParentID ?? null,
                OrganizationID: s.OrganizationID ?? null,
                SpaceTypeID: s.SpaceTypeID,
                InheritsMembership: !!s.InheritsMembership,
                OwnerID: s.OwnerID ?? '',
                AgentRetrieval: s.AgentRetrieval,
                ClosedAt: s.ClosedAt instanceof Date ? s.ClosedAt.toISOString() : (s.ClosedAt ?? null),
                StatusID: s.StatusID ?? null,
            })),
            this.ProviderToUse,
        );
    }

    /** Everything the last space left on screen goes, and the header shows the new space's own name at once, from what is already loaded. */
    // ── Stage 4 (B19, B22): the data surface, pins and the star ─────────────────────────────────────────────
    /** The server's whole configuration document per space, cut to the viewer, kept beside its rules for the data surface and Settings. */
    private readonly serverConfigurationBySpace = new Map<string, { configuration: EffectiveSpaceConfiguration; full: boolean }>();
    private rawPins: PinRow[] = [];
    public spacePins: PinModel[] = [];
    public homePins: PinModel[] = [];
    public dataEntries: DataEntryModel[] = [];
    public selectedDataGrantId: string | null = null;
    public dataRun: DataRunModel | null = null;
    public dataEmbedded: { spec: ComponentSpec; props: Record<string, string | number | boolean | object | null | undefined> } | null = null;
    private dataRunRequestId = 0;
    public isSpaceStarred = false;
    public isTogglingStar = false;
    public spaceAnchors: AnchorRow[] = [];

    // Lazy-loaded tab tracking & cached raw data to eliminate redundant RunViews
    private cachedOverviewDetails: { convId: string; rows: OverviewDetailRow[] } | null = null;
    private cachedTaskRowsForSpace: { spaceId: string; taskItemMap: Map<string, RawSpaceItemRow>; tasks: RawTaskRow[] } | null = null;
    private loadedWorkHeavyForSpace: string | null = null;
    private loadedAnchorsForSpace: string | null = null;
    private loadedChatHostRulesForKey: string | null = null;
    private loadedSourceReceiptsForKey: string | null = null;

    private resetStage4(_spaceId: string): void {
        this.rawPins = [];
        this.spacePinArtifacts = new Map();
        this.spacePins = [];
        this.dataEntries = [];
        this.selectedDataGrantId = null;
        this.dataRun = null;
        this.dataEmbedded = null;
        this.dataRunRequestId++;
        this.isSpaceStarred = false;
        this.isTogglingStar = false;
        this.spaceAnchors = [];
        this.cachedOverviewDetails = null;
        this.cachedTaskRowsForSpace = null;
        this.loadedWorkHeavyForSpace = null;
        this.loadedAnchorsForSpace = null;
        this.loadedChatHostRulesForKey = null;
        this.loadedSourceReceiptsForKey = null;
        this.loadedPrioritiesForSpace = null;
        this.prioritiesPayload = createEmptySpacePrioritiesPayload();
        this.isDocEditorOpen = false;
        this.activeDocModel = null;
        this.activeDocSpaceItemId = null;
        this.activeDocVersionIdsByNumber.clear();
        this.isArtifactSlideoverOpen = false;
        this.activeArtifactSlideoverId = null;
        this.activeArtifactSlideoverVersion = undefined;
        this.activeArtifactSlideoverViewMode = undefined;
        this.activeArtifactSlideoverSpaceItemId = null;
        this.activeArtifactSlideoverSpaceBand = null;
        this.activeArtifactSlideoverTitle = '';
        this.activeArtifactSlideoverCanEdit = false;
        this.activeArtifactSlideoverCanShare = false;
        this.activeArtifactSlideoverIsNewDraft = false;
        this.drawerTaskId = null;
        this.drawerTaskComments = [];
        this.isNewTaskDialogOpen = false;
        this.newTaskDefaultOutcomeId = null;
        this.activeTasksOutcomeDrawerId = null;
        this.isTasksOutcomeCheckinOpen = false;
        this.isNewOutcomeDialogOpen = false;
        this.isWhoDrawerOpen = false;
        this.unshareItemId = null;
        this.deleteItemId = null;
        this.pendingOutcomeForm = false;
        this.pendingOpenOutcomeId = null;
        this.lastRemovedOutcome = null;
        this.isPhoneMoreMenuOpen = false;
        this.isAddingExistingMember = false;
        this.isSendingInvite = false;
        this.isChangingSeat = false;
        this.isCreatingDoc = false;
        this.isSavingDocVersion = false;
        this.isSubmittingChatBranch = false;
        this.activeMeetingDrawerItem = null;
        this.meetingDrawerItems = [];
        this.spaceMeetingsCount = 0;
        this.allPreloadedSpaceMeetings = null;
        this.preloadedSpaceMeetingsSpaceId = null;
        this.currentViewerPersonId = null;
        this.assistantSpaceId = _spaceId || null;
        this.assistantTurnGeneration += 1;
        this.clearAssistantPollTimer();
        this.isAssistantSending = false;
        this.assistantMessages = [];
        this.deliverableStatusOverrides.clear();
        this.lastSpaceMembersSnapshot = null;
    }

    /** Triggers lazy-loaded heavy queries when the user navigates to Work, Settings, or Chat. */
    private ensureTabDataLoaded(tabId: string): void {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !isValidUuid(spaceId)) return;
        const isCurrent = this.currentSelection();

        if (tabId === 'Settings') {
            if (!UUIDsEqual(this.loadedAnchorsForSpace ?? '', spaceId)) {
                this.loadedAnchorsForSpace = spaceId;
                void this.loadSpaceAnchors(spaceId, isCurrent).then(() => {
                    if (isCurrent()) this.RefreshView();
                });
            }
            void this.loadEmailProviderOptions();
        }

        if (tabId === 'Work' && !UUIDsEqual(this.loadedWorkHeavyForSpace ?? '', spaceId)) {
            if (this.cachedTaskRowsForSpace && UUIDsEqual(this.cachedTaskRowsForSpace.spaceId, spaceId)) {
                this.loadedWorkHeavyForSpace = spaceId;
                void this.hydrateWorkHeavyDetails(spaceId, this.cachedTaskRowsForSpace.taskItemMap, this.cachedTaskRowsForSpace.tasks, isCurrent);
            }
        }

        if ((tabId === 'Work' || tabId === 'Overview') && !UUIDsEqual(this.loadedPrioritiesForSpace ?? '', spaceId)) {
            void this.loadSpacePriorities(spaceId);
        }

        if (tabId === 'Chat') {
            const convId = this.activeConversationId || '';
            const rulesKey = `${spaceId.toLowerCase()}|${convId.toLowerCase()}`;
            if (this.loadedChatHostRulesForKey !== rulesKey) {
                this.loadedChatHostRulesForKey = rulesKey;
                void this.loadSpaceChatHostRules(spaceId, convId || undefined);
            }
            if (convId && this.loadedSourceReceiptsForKey !== rulesKey) {
                this.loadedSourceReceiptsForKey = rulesKey;
                void this.loadConversationSourceReceipts(spaceId, convId, isCurrent);
            }
        }
    }

    private rememberConfiguration(key: string, json: string | null, full: boolean): void {
        if (!json) return;
        try {
            this.serverConfigurationBySpace.set(key, { configuration: JSON.parse(json) as EffectiveSpaceConfiguration, full });
            if (this.activeSpaceId && UUIDsEqual(this.activeSpaceId, key)) {
                this.refreshVisibleSourceReceipts(this.activeSpaceId);
            }
        } catch (error) {
            this.logOnce(`configuration:${key}`, `The configuration of space ${key} does not parse: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    private configurationOf(spaceId: string): EffectiveSpaceConfiguration | null {
        return this.serverConfigurationBySpace.get(spaceId.toLowerCase())?.configuration ?? null;
    }

    /** The whole document, for Settings: only a viewer the server gave it to in full (the settings authorizations) sees it there. */
    public get spaceConfigurationFull(): EffectiveSpaceConfiguration | null {
        const entry = this.serverConfigurationBySpace.get(this.activeSpaceId.toLowerCase());
        return entry?.full ? entry.configuration : null;
    }

    public get configurationGrants(): Array<{ GrantID: string; Kind: string; Label: string | null; TargetRecordID: string; Band: string; Level: string }> {
        const configuration = this.spaceConfigurationFull;
        if (!configuration) return [];
        return Object.values(configuration.Grants).flat().map((grant) => ({ GrantID: grant.GrantID, Kind: grant.Kind, Label: grant.Label, TargetRecordID: grant.TargetRecordID, Band: grant.Band, Level: grant.Level }));
    }

    public openConfigurationRecord(entityName: string, id: string): void {
        SharedService.Instance.OpenEntityRecord(entityName, CompositeKey.FromID(id));
    }

    /** Whether the space offers data to this viewer (B19): a view, query, dashboard or component grant on a band they see, or a declared reach. */
    private spaceOffersData(spaceId: string): boolean {
        const configuration = this.configurationOf(spaceId);
        if (!configuration) return false;
        const kinds = ['View', 'Query', 'Dashboard', 'Component'] as const;
        return kinds.some((kind) => GrantsForViewer(configuration, kind, this.canSeeTeamSide).length > 0) || configuration.DataReach.length > 0;
    }

    private bandLabel(band: SpaceBand): string {
        const configuration = this.configurationOf(this.activeSpaceId);
        const labels = (configuration?.Settings as { Labels?: { Bands?: Record<string, string> } } | undefined)?.Labels?.Bands;
        return labels?.[band] ?? (band === 'Team' ? 'Team' : 'Shared');
    }

    public get sharedBandLabel(): string { return this.bandLabel('Shared'); }
    public get teamBandLabel(): string { return this.bandLabel('Team'); }

    /** True when the active space has a Shared band (outside sharing); false for Team-only spaces. */
    public get overviewHasSharedBand(): boolean {
        if (!this.canSeeTeamSide) return true;
        const config = this.configurationOf(this.activeSpaceId);
        if (config?.Audience === 'StaffOnly') return false;
        const space = this.activeSpaceRecord;
        const type = space ? CollaborationEngineBase.Instance.SpaceTypeById(space.SpaceTypeID) : undefined;
        if (type?.Configuration) {
            try {
                const parsed = JSON.parse(type.Configuration) as { Seats?: { Audience?: string } };
                if (parsed?.Seats?.Audience === 'StaffOnly') return false;
            } catch {
                // malformed type configuration falls back to audience-band check below
            }
        }
        if (
            this.spaceAudienceBand === 'Team'
            && (this.typeDefaultBand === 'Team' || type?.DefaultBand === 'Team')
            && this.overviewSharedItems.length === 0
        ) {
            return false;
        }
        return true;
    }
    public get pinnedLabel(): string { return 'Pinned'; }

    /** What the type offers, for the Data tab's empty state. */
    public get dataEmptyMessage(): string {
        const configuration = this.configurationOf(this.activeSpaceId);
        if (!configuration) return 'This space offers no views, queries, dashboards or components.';
        const reach = configuration.DataReach.map((r) => `${r.Entity} (${this.bandLabel(r.Band)})`);
        return reach.length
            ? `Nothing granted here yet. This space's type reaches ${reach.join(', ')}; a view or query over them appears here once it is granted.`
            : `This space's type offers no views, queries, dashboards or components.`;
    }

    // ── pins (B22) ───────────────────────────────────────────────────────────────

    private async loadSpacePins(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId) || !this.currentUser) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const res = await rv.RunView<PinRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Member Pins',
                BypassCache: true, // a note or pin just written or removed must show at once
                ExtraFilter: `SpaceID = '${spaceId}' AND UserID = '${this.currentUser.ID}'`,
                OrderBy: 'Sequence ASC, __mj_CreatedAt ASC',
                ResultType: 'simple',
                MaxRows: 100,
            });
            if (!isCurrent()) return;
            if (!res?.Success) {
                this.logOnce(`pins:${spaceId}`, `The pins could not be read: ${res?.ErrorMessage ?? 'unknown error'}`);
                this.rawPins = [];
                this.spacePinArtifacts = new Map();
            } else {
                this.rawPins = res.Results ?? [];
                const artifactEntityId = this.artifactsEntityId();
                const artifactPinIds = artifactEntityId
                    ? [...new Set(
                        this.rawPins
                            .filter((p) => p.Kind === 'Record' && UUIDsEqual(p.TargetEntityID, artifactEntityId))
                            .map((p) => bareRecordId(p.TargetRecordID ?? ''))
                            .filter((id) => isValidUuid(id)),
                    )]
                    : [];
                const pinArtifactMap = new Map<string, { name: string; type: string | null }>();
                if (artifactPinIds.length > 0) {
                    const artRes = await rv.RunView<{ ID: string; Name: string | null; Type?: string | null }>({
                        EntityName: ARTIFACTS_ENTITY_NAME,
                        ExtraFilter: `ID IN (${artifactPinIds.map((id) => `'${id}'`).join(',')})`,
                        Fields: ['ID', 'Name', 'Type'],
                        ResultType: 'simple',
                        MaxRows: artifactPinIds.length,
                    });
                    if (!isCurrent()) return;
                    for (const art of artRes?.Results ?? []) {
                        pinArtifactMap.set(art.ID.toLowerCase(), {
                            name: (art.Name ?? '').trim() || 'Untitled artifact',
                            type: art.Type ?? null,
                        });
                    }
                }
                this.spacePinArtifacts = pinArtifactMap;
            }
            this.refreshPinModels();
        } catch (err) {
            if (!isCurrent()) return;
            this.logOnce(`pins:${spaceId}`, `The pins could not be read: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    /** A pin as the strip shows it: what it points at, found among the space's items, artifacts, notes and data entries. */
    private pinModel(pin: PinRow, spaceName: string): PinModel | null {
        const base = { id: pin.ID, spaceId: pin.SpaceID, spaceName };
        if (pin.Kind === 'Grant') {
            const entry = this.dataEntries.find((e) => UUIDsEqual(e.grantId, pin.GrantID ?? ''));
            const configuration = this.configurationOf(pin.SpaceID);
            const grant = entry ?? (configuration ? Object.values(configuration.Grants).flat().find((g) => UUIDsEqual(g.GrantID, pin.GrantID ?? '')) : undefined);
            const label = entry?.label ?? (grant && 'Label' in grant ? (grant.Label ?? grant.Kind) : 'A granted report');
            const kind = entry?.kind ?? (grant && 'Kind' in grant ? grant.Kind : 'Query');
            return { ...base, kind: 'Grant', title: label, subtitle: kind, iconClass: 'fa-solid fa-table-cells', target: `grant:${pin.GrantID}` };
        }
        const recordId = bareRecordId(pin.TargetRecordID ?? '');
        const artifactEntityId = this.artifactsEntityId();
        if (artifactEntityId && UUIDsEqual(pin.TargetEntityID, artifactEntityId)) {
            const matchedRow = this.libraryRows.find((row) => UUIDsEqual(row.artifactId ?? '', recordId));
            const resolved = this.spacePinArtifacts.get(recordId.toLowerCase());
            const title = matchedRow?.name || resolved?.name || 'Untitled artifact';
            const type = matchedRow?.artifactType || resolved?.type || null;
            return {
                ...base,
                kind: 'Record',
                title,
                subtitle: type || matchedRow?.folder || 'Artifact',
                iconClass: artifactIconClass(type, title),
                target: `artifact:${recordId}`,
            };
        }
        const item = this.libraryRows.find(
            (row) => UUIDsEqual(row.fileId ?? '', recordId) || UUIDsEqual(row.artifactId ?? '', recordId) || UUIDsEqual(row.id, recordId),
        );
        if (!item) return null;
        if (item.artifactId) {
            return {
                ...base,
                kind: 'Record',
                title: item.name,
                subtitle: item.artifactType || item.folder || 'Artifact',
                iconClass: artifactIconClass(item.artifactType, item.name),
                target: `artifact:${item.artifactId}`,
            };
        }
        return { ...base, kind: 'Record', title: item.name, subtitle: item.folder || 'File', iconClass: 'fa-solid fa-file-lines', target: `item:${item.id}` };
    }

    private refreshPinModels(): void {
        const spaceName = this.spaceTitle;
        this.spacePins = this.rawPins.map((pin) => this.pinModel(pin, spaceName)).filter((pin): pin is PinModel => pin !== null);
        this.dataEntries = this.dataEntries.map((entry) => ({ ...entry, isPinned: this.rawPins.some((pin) => pin.Kind === 'Grant' && UUIDsEqual(pin.GrantID ?? '', entry.grantId)) }));
    }

    private async addPin(target: { Kind: 'Record' | 'Grant'; TargetEntityID: string | null; TargetRecordID: string | null; GrantID: string | null }): Promise<boolean> {
        const spaceId = this.activeSpaceId;
        try {
            const md = new Metadata();
            const pin = await md.GetEntityObject<mjBizAppsCollaborationSpaceMemberPinEntity>('MJ_BizApps_Collaboration: Space Member Pins');
            pin.NewRecord();
            pin.SpaceID = spaceId;
            // The browser stamps the owner too: MJ's required-field check runs on the client before the server's stamp
            if (this.currentUser?.ID) pin.UserID = this.currentUser.ID;
            pin.Kind = target.Kind;
            pin.TargetEntityID = target.TargetEntityID;
            pin.TargetRecordID = target.TargetRecordID;
            pin.GrantID = target.GrantID;
            pin.Sequence = this.rawPins.length;
            if (!(await pin.Save())) throw new Error(pin.LatestResult?.CompleteMessage || 'The pin was not saved.');
            await this.loadSpacePins(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
            return true;
        } catch (err) {
            SharedService.Instance.CreateSimpleNotification(err instanceof Error ? err.message : String(err), 'error', 6000);
            return false;
        } finally {
            this.RefreshView();
        }
    }

    private async removePin(pinId: string): Promise<boolean> {
        const spaceId = this.activeSpaceId;
        try {
            const md = new Metadata();
            const pin = await md.GetEntityObject<mjBizAppsCollaborationSpaceMemberPinEntity>('MJ_BizApps_Collaboration: Space Member Pins');
            if (!(await pin.Load(pinId))) throw new Error('The pin could not be loaded.');
            if (!(await pin.Delete())) throw new Error(pin.LatestResult?.CompleteMessage || 'The pin was not removed.');
            this.homePins = this.homePins.filter((p) => !UUIDsEqual(p.id, pinId));
            if (UUIDsEqual(this.activeSpaceId, spaceId)) await this.loadSpacePins(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
            return true;
        } catch (err) {
            SharedService.Instance.CreateSimpleNotification(err instanceof Error ? err.message : String(err), 'error', 6000);
            return false;
        } finally {
            this.RefreshView();
        }
    }

    public onUnpin(pin: PinModel): void {
        void this.removePin(pin.id);
    }

    /** A pin opens where the thing lives: artifacts in the in-place slide-over, notes on Notes, files in the library's drawer, reports on Data. */
    public onPinOpen(pin: PinModel): void {
        this.openPin(pin);
    }

    private openPin(pin: PinModel): void {
        const { kind, id } = parsePinTarget(pin.target);
        if (kind === 'artifact' && id) {
            this.openArtifactSlideover({ artifactId: id, title: pin.title });
            return;
        }
        const here = UUIDsEqual(pin.spaceId, this.activeSpaceId) && this.activeView === 'space';
        if (!here) {
            this.pendingPinTarget = pin.target;
            this.openSpaceOnTab(pin.spaceId, kind === 'grant' ? 'Data' : 'Library');
            return;
        }
        this.showPinTarget(kind, id);
    }

    private pendingPinTarget: string | null = null;

    private showPinTarget(kind: string, id: string): void {
        if (kind === 'artifact' && id) {
            this.openArtifactSlideover({ artifactId: id });
            return;
        }
        if (kind === 'grant') {
            this.setTab('Data');
            this.UpdateQueryParams({ tab: 'data' });
            const entry = this.dataEntries.find((e) => UUIDsEqual(e.grantId, id));
            if (entry) void this.onDataEntrySelected(entry);
        } else {
            const row = this.libraryRows.find((r) => UUIDsEqual(r.id, id));
            if (row?.artifactId) {
                this.openArtifactSlideover({ artifactId: row.artifactId, title: row.name });
                return;
            }
            if (row) this.onItemSelected({ id: row.id, kind: row.kind, title: row.name, meta: '', stamp: '' });
        }
        this.RefreshView();
    }

    /** *My pins* on Home: the viewer's pins across the spaces they reach, each named by its space. */
    public async loadHomePins(): Promise<void> {
        if (!this.currentUser) return;
        const token = ++this.homeListLoadToken;
        this.isLoadingHomeList = true;
        this.homeListError = '';
        this.RefreshView();
        try {
            const rv = new RunView(this.RunViewToUse);
            const res = await rv.RunView<PinRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Member Pins',
                BypassCache: true, // a note or pin just written or removed must show at once
                ExtraFilter: `UserID = '${this.currentUser.ID}'`,
                OrderBy: '__mj_CreatedAt DESC',
                ResultType: 'simple',
                MaxRows: 200,
            });
            if (token !== this.homeListLoadToken) return;
            if (!res?.Success) throw new Error(res?.ErrorMessage ?? 'unknown error');
            const pins = res.Results ?? [];
            const artifactEntityId = this.artifactsEntityId();
            const spaceItemEntityId = this.spaceItemsEntityId();

            const directArtifactIds = artifactEntityId
                ? [...new Set(
                    pins
                        .filter((p) => p.Kind === 'Record' && UUIDsEqual(p.TargetEntityID, artifactEntityId))
                        .map((p) => bareRecordId(p.TargetRecordID ?? ''))
                        .filter((id) => isValidUuid(id)),
                )]
                : [];
            const spaceItemPinIds = spaceItemEntityId
                ? [...new Set(
                    pins
                        .filter((p) => p.Kind === 'Record' && UUIDsEqual(p.TargetEntityID, spaceItemEntityId))
                        .map((p) => bareRecordId(p.TargetRecordID ?? ''))
                        .filter((id) => isValidUuid(id)),
                )]
                : [];
            const otherRecordIds = [...new Set(
                pins
                    .filter(
                        (p) =>
                            p.Kind === 'Record' &&
                            (!artifactEntityId || !UUIDsEqual(p.TargetEntityID, artifactEntityId)) &&
                            (!spaceItemEntityId || !UUIDsEqual(p.TargetEntityID, spaceItemEntityId)),
                    )
                    .map((p) => bareRecordId(p.TargetRecordID ?? ''))
                    .filter((id) => isValidUuid(id)),
            )];

            const spaceItemById = new Map<string, { id: string; entityId: string; entity: string | null; recordId: string }>();

            if (spaceItemPinIds.length > 0) {
                const itemsRes = await rv.RunView<{ ID: string; EntityID: string; Entity?: string | null; RecordID: string }>({
                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                    ExtraFilter: `ID IN (${spaceItemPinIds.map((id) => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'EntityID', 'Entity', 'RecordID'],
                    ResultType: 'simple',
                    MaxRows: spaceItemPinIds.length,
                });
                for (const item of itemsRes?.Results ?? []) {
                    spaceItemById.set(item.ID.toLowerCase(), {
                        id: item.ID,
                        entityId: item.EntityID,
                        entity: item.Entity ?? null,
                        recordId: bareRecordId(item.RecordID ?? ''),
                    });
                }
            }
            if (token !== this.homeListLoadToken) return;

            const wrappedArtifactIds: string[] = [];
            const wrappedFileIds: string[] = [];
            for (const item of spaceItemById.values()) {
                if (!isValidUuid(item.recordId)) continue;
                if ((artifactEntityId && UUIDsEqual(item.entityId, artifactEntityId)) || isArtifactEntityName(item.entity)) {
                    wrappedArtifactIds.push(item.recordId);
                } else {
                    wrappedFileIds.push(item.recordId);
                }
            }

            const allArtifactIds = [...new Set([...directArtifactIds, ...wrappedArtifactIds])];
            const allFileIds = [...new Set([...otherRecordIds, ...wrappedFileIds])];
            const artifactMeta = new Map<string, { title: string; type: string | null }>();
            const fileNames = new Map<string, string>();
            const itemIdByFileId = new Map<string, string>();

            const pinMetaQueries: Array<{
                EntityName: string;
                ExtraFilter: string;
                Fields: string[];
                ResultType: 'simple';
                MaxRows?: number;
            }> = [];
            let pinArtIdx = -1;
            let pinItemIdx = -1;
            let pinFileIdx = -1;

            if (allArtifactIds.length > 0) {
                pinArtIdx = pinMetaQueries.length;
                pinMetaQueries.push({
                    EntityName: ARTIFACTS_ENTITY_NAME,
                    ExtraFilter: `ID IN (${allArtifactIds.map((id) => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'Name', 'Type'],
                    ResultType: 'simple',
                    MaxRows: allArtifactIds.length,
                });
            }
            if (otherRecordIds.length > 0) {
                pinItemIdx = pinMetaQueries.length;
                pinMetaQueries.push({
                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                    ExtraFilter: `RecordID IN (${otherRecordIds.flatMap((id) => [`'ID|${id}'`, `'${id}'`]).join(',')})`,
                    Fields: ['ID', 'RecordID'],
                    ResultType: 'simple',
                });
            }
            if (allFileIds.length > 0) {
                pinFileIdx = pinMetaQueries.length;
                pinMetaQueries.push({
                    EntityName: 'MJ: Files',
                    ExtraFilter: `ID IN (${allFileIds.map((id) => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'Name'],
                    ResultType: 'simple',
                });
            }

            if (pinMetaQueries.length > 0) {
                const pinMetaResults = await rv.RunViews(pinMetaQueries);
                if (pinArtIdx >= 0) {
                    const arts = pinMetaResults[pinArtIdx] as { Results?: Array<{ ID: string; Name: string | null; Type?: string | null }> } | undefined;
                    for (const art of arts?.Results ?? []) {
                        artifactMeta.set(art.ID.toLowerCase(), {
                            title: (art.Name ?? '').trim() || 'Untitled artifact',
                            type: art.Type ?? null,
                        });
                    }
                }
                if (pinItemIdx >= 0) {
                    const items = pinMetaResults[pinItemIdx] as { Results?: Array<{ ID: string; RecordID: string }> } | undefined;
                    for (const item of items?.Results ?? []) {
                        itemIdByFileId.set(bareRecordId(item.RecordID).toLowerCase(), item.ID);
                    }
                }
                if (pinFileIdx >= 0) {
                    const files = pinMetaResults[pinFileIdx] as { Results?: Array<{ ID: string; Name: string | null }> } | undefined;
                    for (const file of files?.Results ?? []) {
                        fileNames.set(file.ID.toLowerCase(), file.Name || 'A file');
                    }
                }
            }
            if (token !== this.homeListLoadToken) return;

            this.homePins = pins.map((pin): PinModel => {
                const space = this.rawSpaces.find((s) => UUIDsEqual(s.ID, pin.SpaceID));
                const base = { id: pin.ID, spaceId: pin.SpaceID, spaceName: space?.Name ?? 'A space' };
                if (pin.Kind === 'Grant') return { ...base, kind: 'Grant', title: 'A granted report', subtitle: 'Report', iconClass: 'fa-solid fa-table-cells', target: `grant:${pin.GrantID}` };
                const recordId = bareRecordId(pin.TargetRecordID ?? '');
                if (artifactEntityId && UUIDsEqual(pin.TargetEntityID, artifactEntityId)) {
                    const art = artifactMeta.get(recordId.toLowerCase());
                    const title = art?.title ?? 'Untitled artifact';
                    return {
                        ...base,
                        kind: 'Record',
                        title,
                        subtitle: art?.type || 'Artifact',
                        iconClass: artifactIconClass(art?.type, title),
                        target: `artifact:${recordId}`,
                    };
                }
                if (spaceItemEntityId && UUIDsEqual(pin.TargetEntityID, spaceItemEntityId)) {
                    const wrapped = spaceItemById.get(recordId.toLowerCase());
                    if (wrapped && ((artifactEntityId && UUIDsEqual(wrapped.entityId, artifactEntityId)) || isArtifactEntityName(wrapped.entity))) {
                        const art = artifactMeta.get(wrapped.recordId.toLowerCase());
                        const title = art?.title ?? 'Untitled artifact';
                        return {
                            ...base,
                            kind: 'Record',
                            title,
                            subtitle: art?.type || 'Artifact',
                            iconClass: artifactIconClass(art?.type, title),
                            target: `artifact:${wrapped.recordId}`,
                        };
                    }
                    const fileTitle = wrapped ? (fileNames.get(wrapped.recordId.toLowerCase()) ?? 'A file') : 'A file';
                    return { ...base, kind: 'Record', title: fileTitle, subtitle: 'File', iconClass: 'fa-solid fa-file-lines', target: `item:${recordId}` };
                }
                const fileTitle = fileNames.get(recordId.toLowerCase()) ?? 'A file';
                const resolvedItemId = itemIdByFileId.get(recordId.toLowerCase()) ?? recordId;
                return { ...base, kind: 'Record', title: fileTitle, subtitle: 'File', iconClass: 'fa-solid fa-file-lines', target: `item:${resolvedItemId}` };
            });
            this.refreshHomeListRows();
        } catch (err) {
            if (token !== this.homeListLoadToken) return;
            this.homeListError = `Your pins could not be read: ${err instanceof Error ? err.message : String(err)}`;
            this.logOnce('home-pins', this.homeListError);
        } finally {
            if (token === this.homeListLoadToken) {
                this.isLoadingHomeList = false;
                this.RefreshView();
            }
        }
    }

    // ── the star (B22): MJ's User Favorites ───────────────────────────────────────

    private async loadStar(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!this.currentUser) return;
        try {
            const starred = await Metadata.Provider.GetRecordFavoriteStatus(this.currentUser.ID, 'MJ_BizApps_Collaboration: Spaces', CompositeKey.FromID(spaceId));
            if (!isCurrent()) return;
            this.isSpaceStarred = starred;
        } catch (err) {
            this.logOnce(`star:${spaceId}`, `The star could not be read: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    public async onStarToggle(): Promise<void> {
        if (!this.currentUser || this.isTogglingStar) return;
        const spaceId = this.activeSpaceId;
        const wanted = !this.isSpaceStarred;
        this.isTogglingStar = true;
        this.RefreshView();
        try {
            await Metadata.Provider.SetRecordFavoriteStatus(this.currentUser.ID, 'MJ_BizApps_Collaboration: Spaces', CompositeKey.FromID(spaceId), wanted, this.currentUser);
            if (UUIDsEqual(this.activeSpaceId, spaceId)) this.isSpaceStarred = wanted;
            this.spaces = this.spaces.map((node) =>
                UUIDsEqual(node.id, spaceId) ? { ...node, isStarred: wanted } : node,
            );
            this.toasts.Show(wanted ? 'Starred space' : 'Removed star');
        } catch (err) {
            SharedService.Instance.CreateSimpleNotification(`The star could not be saved: ${err instanceof Error ? err.message : String(err)}`, 'error', 6000);
        } finally {
            this.isTogglingStar = false;
            this.RefreshView();
        }
    }

    // ── the data surface (B19) ────────────────────────────────────────────────────

    private refreshDataEntries(spaceId: string): void {
        const configuration = this.configurationOf(spaceId);
        if (!configuration) { this.dataEntries = []; return; }
        const kinds = ['View', 'Query', 'Dashboard', 'Component'] as const;
        const entries: DataEntryModel[] = [];
        for (const kind of kinds) {
            for (const grant of GrantsForViewer(configuration, kind, this.effectiveCanSeeTeamSide)) {
                entries.push({ grantId: grant.GrantID, kind, label: grant.Label ?? `${kind} ${grant.TargetRecordID}`, band: grant.Band, isDefault: grant.IsDefault, isPinned: this.rawPins.some((pin) => pin.Kind === 'Grant' && UUIDsEqual(pin.GrantID ?? '', grant.GrantID)) });
            }
        }
        entries.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.label.localeCompare(b.label));
        this.dataEntries = entries;
        this.refreshPinModels();
        if (this.pendingPinTarget?.startsWith('grant:')) {
            const target = this.pendingPinTarget;
            this.pendingPinTarget = null;
            this.showPinTarget('grant', target.slice('grant:'.length));
        }
    }

    public get selectedDataLabel(): string {
        return this.dataEntries.find((e) => UUIDsEqual(e.grantId, this.selectedDataGrantId ?? ''))?.label ?? '';
    }

    public rerunDataEntry(): void {
        const entry = this.dataEntries.find((e) => UUIDsEqual(e.grantId, this.selectedDataGrantId ?? ''));
        if (entry) void this.onDataEntrySelected(entry);
    }

    /** Runs the entry on the server, scoped by its bindings; the browser only shows what came back. */
    public async onDataEntrySelected(entry: DataEntryModel): Promise<void> {
        const spaceId = this.activeSpaceId;
        const requestId = ++this.dataRunRequestId;
        const current = (): boolean => requestId === this.dataRunRequestId && UUIDsEqual(this.activeSpaceId, spaceId);
        this.selectedDataGrantId = entry.grantId;
        this.dataEmbedded = null;
        this.dataRun = { grantId: entry.grantId, status: 'running', columns: [], rows: [], rowCount: 0, message: '' };
        this.RefreshView();
        const client = new CollaborationClient(this.graphQLExecutor);
        try {
            if (entry.kind === 'View' || entry.kind === 'Query') {
                const res = entry.kind === 'View'
                    ? await client.RunSpaceView({ SpaceID: spaceId, GrantID: entry.grantId })
                    : await client.RunSpaceQuery({ SpaceID: spaceId, GrantID: entry.grantId });
                if (!current()) return;
                if (!res.Success) { this.dataRun = { grantId: entry.grantId, status: 'error', columns: [], rows: [], rowCount: 0, message: res.ErrorMessage ?? 'The run was refused.' }; return; }
                const rows = (JSON.parse(res.RowsJSON ?? '[]') as DataRunModel['rows']).slice(0, 200);
                const columns = rows.length ? Object.keys(rows[0]).filter((key) => !key.startsWith('__mj_')) : [];
                this.dataRun = { grantId: entry.grantId, status: 'rows', columns, rows, rowCount: res.RowCount ?? rows.length, message: '' };
            } else if (entry.kind === 'Dashboard') {
                const res = await client.GetSpaceDashboard(spaceId, entry.grantId);
                if (!current()) return;
                // Until MJ#4789 (A15) the server returns no dashboard: the tab says so, and lights up when the server does
                this.dataRun = { grantId: entry.grantId, status: res.Success ? 'unavailable' : 'unavailable', columns: [], rows: [], rowCount: 0, message: res.Success ? 'Dashboards embed here once MemberJunction gives them properties (A15).' : (res.ErrorMessage ?? 'The dashboard is not available yet.') };
            } else {
                const res = await client.GetSpaceComponent(spaceId, entry.grantId);
                if (!current()) return;
                if (!res.Success || !res.SpecificationJSON) { this.dataRun = { grantId: entry.grantId, status: 'error', columns: [], rows: [], rowCount: 0, message: res.ErrorMessage ?? 'The component was refused.' }; return; }
                const spec = JSON.parse(res.SpecificationJSON) as ComponentSpec;
                const props = JSON.parse(res.PropsJSON ?? '{}') as Record<string, string | number | boolean | object | null | undefined>;
                this.dataEmbedded = { spec, props };
                this.dataRun = { grantId: entry.grantId, status: 'embedded', columns: [], rows: [], rowCount: 0, message: '' };
            }
        } catch (err) {
            if (!current()) return;
            this.dataRun = { grantId: entry.grantId, status: 'error', columns: [], rows: [], rowCount: 0, message: err instanceof Error ? err.message : String(err) };
        } finally {
            if (current()) this.RefreshView();
        }
    }

    public async onDataPinToggle(entry: DataEntryModel): Promise<void> {
        const existing = this.rawPins.find((p) => p.Kind === 'Grant' && UUIDsEqual(p.GrantID ?? '', entry.grantId));
        if (existing) await this.removePin(existing.ID);
        else await this.addPin({ Kind: 'Grant', TargetEntityID: null, TargetRecordID: null, GrantID: entry.grantId });
    }

    // ── anchors, for Settings ─────────────────────────────────────────────────────

    private async loadSpaceAnchors(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        try {
            const res = await new RunView(this.RunViewToUse).RunView<AnchorRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Anchors',
                ExtraFilter: `SpaceID = '${spaceId}'`,
                OrderBy: 'Sequence ASC',
                ResultType: 'simple',
                MaxRows: 50,
            });
            if (!isCurrent()) return;
            this.spaceAnchors = res?.Success ? (res.Results ?? []) : [];
        } catch (err) {
            if (!isCurrent()) return;
            this.logOnce(`anchors:${spaceId}`, `The anchors could not be read: ${err instanceof Error ? err.message : String(err)}`);
        }
    }


    private resetForSelection(spaceId: string): void {
        this.resetStage4(spaceId);
        this.activeConversationId = '';
        this.chatCitations = [];
        this.clearConversationSourceReceipts();
        this.librarySpaceIdLoaded = null;
        this.overviewRoomMessages = [];
        this.spaceConversations = [];
        this.bandChoice = null;
        this.callerSeat = null;
        this.seatLookup = 'pending';
        this.typeDefaultBand = null;
        this.inviteOutcome = null;

        // Reset host rules immediately so previous space's buttons / ask box do not linger
        this.hostRulesRequestId++;
        this.chatAgentReplyMode = 'MentionOnly';
        this.chatAllowedAgentIds = [];
        this.chatDecisionRoutingAvailable = false;
        this.chatDefaultAgentId = null;
        this.chatDefaultAgentName = null;
        this.spaceDefaultAgentId = null;
        this.spaceDefaultAgentName = null;
        this.chatAgentHistoryFrom = null;
        this.chatMentionPeople = [];
        this.canStartConversation = false;
        this.canStartConversationKinds = [];

        // Everything else the previous space left on screen goes too: its people, library, tasks and the right to configure
        this.spaceMembers = [];
        this.headerTotalPeople = 0;
        this.headerStaffAvatars = [];
        this.headerOutsideAvatars = [];
        this.headerAudienceSummary = '';
        this.libraryRows = [];
        this.libraryTotalCount = 0;
        this.librarySharedCount = 0;
        this.libraryTeamCount = 0;
        this.overviewSharedItems = [];
        this.overviewTeamItems = [];
        this.libraryCollections = [];
        this.librarySmartViews = [];
        this.spaceTasks = [];
        this.spaceWorkWidgetTasks = [];
        this.spaceTaskBands = new Map<string, SpaceBand>();
        this.spaceTaskDependencies = [];
        this.taskCount = 0;
        this.canConfigureCurrentSpace = false;
        this.canReopenCurrentSpace = false;
        this.canCloseCurrentSpace = false;
        // The next space's driver is told it was opened, even when it is the space that was open before
        this.afterOpenedSpaceId = null;
        // The last space's save message must not greet the next space's Settings, its drawer is closed, and both bands start narrow
        Object.assign(this, freshSelectionState());
        this.spaceTabModel = null;
        this.uiContext = null;
        this.activeSpaceEntity = null;
        this.overviewContributedCards = [];
        this.overviewNeedsYou = [];
        this.needsYouRawById.clear();
        this.headerContributedChips = [];
        this.providerHeaderChips = [];
        this.headerContributedActions = [];
        this.settingsContributedSections = [];
        this.uiDriver = UIDriverRegistry.Instance.GetDefaultDriver();
        this.overviewSubSpaces = [];
        this.clearDetails();
        this.detailsMessage = '';
        this.detailsError = '';
        // The header shows the space's own name at once, from what is already loaded
        const cachedSpace = this.rawSpaces.find(sp => UUIDsEqual(sp.ID, spaceId));
        if (cachedSpace) {
            // The tabs come from the cached row too, so the header and the rail don't show the default tabs until the read returns
            this.buildSpaceUi(cachedSpace);
            this.showHeaderFor(cachedSpace);
        }
        this.previewRecentUses = [];
        this.previewMeta = '';
        this.previewBandLabel = '';
        this.previewAudienceSub = '';
        this.spaceNotes = [];
        this.isLoadingNotes = false;
        this.notesError = '';
        this.isSavingNote = false;
        this.noteSaveError = '';
        this.turningIntoDocumentNoteId = null;
        this.promotedDocsByNoteId = {};
    }

    private async selectSpaceBody(spaceId: string, requestId: number, quiet: boolean): Promise<void> {
        this.activeSpaceId = spaceId;
        this._loadedSpaceId = spaceId;
        // A quiet re-read names the conversation that is open as the one to keep, so it doesn't open the newest instead
        if (quiet && this.activeConversationId) this._pendingConvId ??= this.activeConversationId;
        // A quiet re-read of the space already shown (after a close or a reopen) keeps everything on screen until the new reads
        // arrive: Settings stays in the tabs, and the counts don't fall to 0. A new selection starts from nothing.
        if (!quiet) this.resetForSelection(spaceId);

        const isCurrent = (): boolean => isSelectionCurrent(requestId, this.selectSpaceRequestId, spaceId, this.activeSpaceId);

        // Single Space entity load (eliminates triple Space reads across refresh + loadActiveSpaceEntity + SpaceDetails.Load)
        let space = this.rawSpaces.find(s => UUIDsEqual(s.ID, spaceId));
        if (!space) {
            try {
                const rv = new RunView(this.RunViewToUse);
                const freshSpaceRes = await rv.RunView<RawSpaceRecord>({
                    EntityName: 'MJ_BizApps_Collaboration: Spaces',
                    ExtraFilter: `ID = '${spaceId}'`,
                    ResultType: 'simple',
                    MaxRows: 1,
                });
                if (!isCurrent()) return;
                if (freshSpaceRes?.Success && freshSpaceRes.Results?.[0]) {
                    space = freshSpaceRes.Results[0];
                    this.rawSpaces = [...this.rawSpaces, space];
                    this.primeEngineSpacesCache();
                } else {
                    LogError(`Failed to refresh space record for ${spaceId}: ${freshSpaceRes?.ErrorMessage || 'space not found'}`);
                    return;
                }
            } catch (e) {
                LogError(`Failed to refresh space record for ${spaceId}: ${e}`);
                return;
            }
        }

        // Load live Space entity ONCE (forces reload on quiet refresh so ClosedAt/StatusID/ImageURL sync into rawSpaces)
        await this.loadActiveSpaceEntity(space, isCurrent, quiet);
        if (!isCurrent()) return;

        // Re-read the updated cached record (loadActiveSpaceEntity synced fresh columns into rawSpaces)
        space = this.rawSpaces.find(s => UUIDsEqual(s.ID, spaceId)) ?? space;
        const typeDef = this.spaceTypeMap.get(space.SpaceTypeID);
        const resolvedType = space.SpaceType || typeDef?.name;
        this.showHeaderFor(space);

        // Overview sub-spaces (derived from rawSpaces in memory)
        const children = this.rawSpaces.filter(s => UUIDsEqual(s.ParentID, spaceId));
        this.overviewSubSpaces = children.map(c => {
            const cType = this.spaceTypeMap.get(c.SpaceTypeID);
            const subType = c.SpaceType || cType?.name;
            if (!subType) {
                LogError(`Missing space type for sub-space ID: ${c.ID}`);
            }
            return {
                id: c.ID,
                name: c.Name,
                type: subType || 'Unknown Type',
                iconClass: c.IconClass || cType?.icon || 'fa-solid fa-compass',
                color: c.Color || cType?.color || '',
                imageUrl: c.ImageURL || null,
                description: c.Description || '',
            };
        });

        // Initialize space settings model
        const effectiveStatus = this.effectiveStatusOf(space);
        const terminal = this.isSpaceTerminal(space);
        const readOnly = !!space.ClosedAt || !!effectiveStatus?.ReadOnly;
        this.spaceSettings = buildSettingsModel({
            ...space,
            StatusName: effectiveStatus?.Name ?? null,
            IsTerminal: terminal,
            IsReadOnly: readOnly,
        }, {
            name: resolvedType || '',
            icon: typeDef?.icon ?? null,
            color: typeDef?.color ?? null,
        });
        this.settingsSession.Open(this.spaceSettings);
        this.spaceSettings = this.settingsSession.Shown;

        // What the type's UI driver and other apps contribute: the tabs, Overview cards, header chips/actions, and Settings sections
        this.buildSpaceUi(space, true);
        // The tabs the space has may differ from the ones the last space's URL asked for
        this.setTab(this.activeTab);

        // Stage-1: Batch [Space Items, Space Chats, Space Members, Space Member Pins] into ONE RunViews round-trip
        // in parallel with cached seat checks, SpaceDetails (reusing activeSpaceEntity), and Star lookup!
        const rv = new RunView(this.RunViewToUse);
        const chain = accessChain(spaceId, this.rawSpaces.map(sp => ({
            ID: sp.ID,
            Name: sp.Name,
            ParentID: sp.ParentID ?? null,
            InheritsMembership: !!sp.InheritsMembership,
            ClosedAt: sp.ClosedAt,
            Status: CollaborationEngineBase.Instance.StatusReachForSpace(sp),
        })));
        if (chain.length === 0) chain.push({ id: spaceId, name: '' });

        const chatFilter = this.isSpaceClosed
            ? `SpaceID = '${spaceId}' AND Status IN ('Active', 'Archived')`
            : `SpaceID = '${spaceId}' AND Status = 'Active'`;

        const stage1Queries: Array<{
            EntityName: string;
            ExtraFilter?: string;
            OrderBy?: string;
            Fields?: string[];
            ResultType: 'simple';
            MaxRows?: number;
            BypassCache?: boolean;
        }> = [
            {
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                ExtraFilter: `SpaceID = '${spaceId}'`,
                OrderBy: '__mj_UpdatedAt DESC',
                ResultType: 'simple',
                // row-cap-ok: batched space items UI display cap
                MaxRows: 200,
            },
            {
                EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                ExtraFilter: chatFilter,
                OrderBy: '__mj_UpdatedAt DESC',
                Fields: ['ID', 'SpaceID', 'ConversationID', 'Name', 'Subject', 'Kind', 'Status', 'OwnerUserID', 'ParticipantUserID', '__mj_CreatedAt', '__mj_UpdatedAt'],
                ResultType: 'simple',
                // row-cap-ok: batched space conversations UI display cap
                MaxRows: 100,
            },
            {
                EntityName: 'MJ_BizApps_Collaboration: Space Members',
                ExtraFilter: `SpaceID IN (${chain.map(c => `'${c.id}'`).join(',')})`,
                ResultType: 'simple',
                // row-cap-ok: batched space roster UI display cap
                MaxRows: 500,
            },
        ];
        const hasPinsQuery = !!this.currentUser;
        let pinsIdx = -1;
        if (hasPinsQuery && this.currentUser) {
            pinsIdx = stage1Queries.length;
            stage1Queries.push({
                EntityName: 'MJ_BizApps_Collaboration: Space Member Pins',
                BypassCache: true,
                ExtraFilter: `SpaceID = '${spaceId}' AND UserID = '${this.currentUser.ID}'`,
                OrderBy: 'Sequence ASC, __mj_CreatedAt ASC',
                ResultType: 'simple',
                // row-cap-ok: per-user space pins display cap
                MaxRows: 100,
            });
        }
        const childSpacesForMeetings = this.descendantSpacesOf(spaceId);
        const meetingTargetSpaceIds = [spaceId, ...childSpacesForMeetings.map((c) => c.ID)];
        const meetingLinkCandidates: string[] = [];
        for (const id of meetingTargetSpaceIds) {
            meetingLinkCandidates.push(`'${id}'`, `'${id.toUpperCase()}'`, `'ID|${id}'`, `'ID|${id.toUpperCase()}'`);
        }
        const spaceEntityForMeetings = this.spaceEntityId || '3648DC35-1DC4-4ED6-A1A6-5D87271A54DB';
        const meetingLinksIdx = stage1Queries.length;
        stage1Queries.push({
            EntityName: 'MJ_BizApps_Tasks: Meeting Links',
            ExtraFilter: `EntityID = '${spaceEntityForMeetings}' AND RecordID IN (${[...new Set(meetingLinkCandidates)].join(', ')})`,
            Fields: ['ID', 'MeetingID', 'SeriesID', 'RecordID'],
            ResultType: 'simple',
            // row-cap-ok: space meetings rollup link cap
            MaxRows: 200,
        });

        const [stage1Results] = await Promise.all([
            rv.RunViews(stage1Queries),
            this.updateCanConfigureCurrentSpace(),
            this.loadSpaceDetails(space, isCurrent),
            this.updateBandChoice(space, isCurrent),
            this.loadStar(spaceId, isCurrent),
        ]);
        if (!isCurrent()) return;

        const itemsRes = stage1Results[0] as { Success?: boolean; ErrorMessage?: string; Results?: RawSpaceItemRow[] } | undefined;
        const chatsRes = stage1Results[1] as { Success?: boolean; ErrorMessage?: string; Results?: RawSpaceChatRow[] } | undefined;
        const membersRes = stage1Results[2] as { Success?: boolean; ErrorMessage?: string; Results?: RawSpaceMemberRow[] } | undefined;
        const pinsRes = pinsIdx >= 0
            ? (stage1Results[pinsIdx] as { Success?: boolean; ErrorMessage?: string; Results?: PinRow[] } | undefined)
            : undefined;
        const meetingLinksRes = stage1Results[meetingLinksIdx] as { Success?: boolean; Results?: RawSpaceMeetingLinkRow[] } | undefined;
        const preloadedMeetingLinks: RawSpaceMeetingLinkRow[] = meetingLinksRes?.Success && Array.isArray(meetingLinksRes.Results)
            ? meetingLinksRes.Results
            : [];

        // Partition the SINGLE Space Items result in memory into files, artifacts, and tasks (eliminates duplicate Space Items read!)
        const allItems = itemsRes?.Success && itemsRes.Results ? itemsRes.Results : [];
        const fileEntityId = this.ProviderToUse.EntityByName('MJ: Files')?.ID ?? '29248F34-2837-EF11-86D4-6045BDEE16E6';
        const artifactEntityId = this.artifactsEntityId();
        const tasksEntityInfo = this.ProviderToUse.EntityByName('MJ_BizApps_Tasks: Tasks');

        const isFileItem = (item: { EntityID: string; Entity?: string }): boolean =>
            UUIDsEqual(item.EntityID, fileEntityId) || item.Entity === 'MJ: Files';
        const isArtifactItem = (item: { EntityID: string; Entity?: string }): boolean =>
            (!!artifactEntityId && UUIDsEqual(item.EntityID, artifactEntityId)) || isArtifactEntityName(item.Entity);
        const isTaskItem = (item: { EntityID: string; Entity?: string }): boolean =>
            (!!tasksEntityInfo && UUIDsEqual(item.EntityID, tasksEntityInfo.ID)) || item.Entity === 'MJ_BizApps_Tasks: Tasks';

        const fileIds: string[] = [];
        const artifactIds: string[] = [];
        const taskItems: RawSpaceItemRow[] = [];
        const taskIds: string[] = [];
        for (const item of allItems) {
            const targetId = bareRecordId(item.RecordID ?? '');
            if (!isValidUuid(targetId)) continue;
            if (isFileItem(item)) {
                fileIds.push(targetId);
            } else if (isArtifactItem(item)) {
                artifactIds.push(targetId);
            } else if (isTaskItem(item)) {
                taskItems.push(item);
                taskIds.push(targetId);
            }
        }

        const pinRowsList = pinsRes?.Success && pinsRes.Results ? pinsRes.Results : [];
        if (hasPinsQuery && !pinsRes?.Success) {
            this.logOnce(`pins:${spaceId}`, `The pins could not be read: ${pinsRes?.ErrorMessage ?? 'unknown error'}`);
        }
        const artifactPinIds = artifactEntityId
            ? pinRowsList
                .filter((p) => p.Kind === 'Record' && UUIDsEqual(p.TargetEntityID, artifactEntityId))
                .map((p) => bareRecordId(p.TargetRecordID ?? ''))
                .filter((id) => isValidUuid(id))
            : [];

        const uniqueFileIds = [...new Set(fileIds)];
        const uniqueArtifactIds = [...new Set([...artifactIds, ...artifactPinIds])];
        const uniqueTaskIds = [...new Set(taskIds)];

        const chatEntries = chatsRes?.Success && chatsRes.Results ? buildConversationEntries(chatsRes.Results) : [];
        if (!chatsRes?.Success) {
            LogError(`Failed to load space conversations for space ${spaceId}: ${chatsRes?.ErrorMessage ?? 'unknown error'}`);
        }
        const convIds = [...new Set(chatEntries.map(i => NormalizeUUID(i.id)))];

        const reachedMembers = membersRes?.Success && membersRes.Results ? nearestSeats(membersRes.Results, chain) : null;
        const memberUserIds = reachedMembers ? [...new Set(reachedMembers.map(r => r.row.UserID).filter(Boolean))] : [];

        // Stage-2: ONE batched RunViews for [MJ: Files, MJ: Artifacts, MJ: Conversations, Tasks, MJ: Users]
        // plus separate People photos lookup (RLS-isolated so outside participants don't fail the batch)
        const stage2Queries: Array<{
            EntityName: string;
            ExtraFilter?: string;
            OrderBy?: string;
            Fields?: string[];
            ResultType: 'simple';
            MaxRows?: number;
        }> = [];
        let filesIdx = -1;
        let artifactsIdx = -1;
        let convsIdx = -1;
        let convDetailsIdx = -1;
        let tasksIdx = -1;
        let usersIdx = -1;
        let peopleIdx = -1;
        let meetingsIdx = -1;

        if (uniqueFileIds.length > 0) {
            filesIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: 'MJ: Files',
                ExtraFilter: `ID IN ('${uniqueFileIds.join("','")}')`,
                ResultType: 'simple',
                MaxRows: uniqueFileIds.length,
            });
        }
        if (uniqueArtifactIds.length > 0) {
            artifactsIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: ARTIFACTS_ENTITY_NAME,
                ExtraFilter: `ID IN ('${uniqueArtifactIds.join("','")}')`,
                Fields: ['ID', 'Name', 'Type'],
                ResultType: 'simple',
                MaxRows: uniqueArtifactIds.length,
            });
        }
        if (convIds.length > 0) {
            convsIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: 'MJ: Conversations',
                ExtraFilter: `ID IN ('${convIds.join("','")}')`,
                Fields: ['ID', '__mj_UpdatedAt'],
                OrderBy: '__mj_UpdatedAt DESC',
                ResultType: 'simple',
                MaxRows: convIds.length,
            });
        }
        if (tasksEntityInfo && uniqueTaskIds.length > 0) {
            tasksIdx = stage2Queries.length;
            const quotedTaskIds = uniqueTaskIds.map(id => `'${id}'`).join(',');
            stage2Queries.push({
                EntityName: 'MJ_BizApps_Tasks: Tasks',
                ExtraFilter: `(ID IN (${quotedTaskIds}) OR RootParentID IN (${quotedTaskIds}))`,
                Fields: [
                    'ID', 'Name', 'Description', 'Status', 'Priority', 'PercentComplete',
                    'DueAt', 'StartedAt', 'ParentID', 'RootParentID', 'Sequence',
                    'BlockedReason', 'TypeID', 'Type', 'HoursEstimated', 'HoursActual',
                ],
                ResultType: 'simple',
                // row-cap-ok: space work hierarchy display cap
                MaxRows: 500,
            });
        }
        if (memberUserIds.length > 0) {
            const userFilter = memberUserIds.map(id => `'${id}'`).join(',');
            usersIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: 'MJ: Users',
                ExtraFilter: `ID IN (${userFilter})`,
                Fields: ['ID', 'Email', 'UserImageURL'],
                ResultType: 'simple',
                MaxRows: memberUserIds.length,
            });
            peopleIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: PEOPLE_ENTITY,
                ExtraFilter: `LinkedUserID IN (${userFilter})`,
                Fields: ['ID', 'LinkedUserID', 'PhotoURL', 'Phone'],
                ResultType: 'simple',
                MaxRows: memberUserIds.length,
            });
        }
        if (convIds.length > 0) {
            convDetailsIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: 'MJ: Conversation Details',
                ExtraFilter: `ConversationID IN ('${convIds.join("','")}')`,
                OrderBy: '__mj_CreatedAt DESC',
                Fields: ['ID', 'ConversationID', 'Message', 'Role', 'UserID', 'User', '__mj_CreatedAt'],
                ResultType: 'simple',
                // row-cap-ok: bounded chat rail + overview preview scan across active space conversations
                MaxRows: 250,
            });
        }
        const linkedMeetingIds = [...new Set(preloadedMeetingLinks.map((l) => l.MeetingID).filter((id): id is string => !!id && isValidUuid(id)))];
        const linkedSeriesIds = [...new Set(preloadedMeetingLinks.map((l) => l.SeriesID).filter((id): id is string => !!id && isValidUuid(id)))];
        const meetingClauses: string[] = [];
        if (linkedMeetingIds.length > 0) meetingClauses.push(`ID IN ('${linkedMeetingIds.join("','")}')`);
        if (linkedSeriesIds.length > 0) meetingClauses.push(`SeriesID IN ('${linkedSeriesIds.join("','")}')`);
        if (meetingClauses.length > 0) {
            meetingsIdx = stage2Queries.length;
            stage2Queries.push({
                EntityName: 'MJ_BizApps_Tasks: Meetings',
                ExtraFilter: meetingClauses.join(' OR '),
                OrderBy: 'StartsAt ASC',
                ResultType: 'simple',
                // row-cap-ok: space meetings rollup display cap
                MaxRows: 200,
            });
        }

        const stage2Results = stage2Queries.length > 0 ? await rv.RunViews(stage2Queries) : [];
        if (!isCurrent()) return;

        // 1. Hydrate Space Members FIRST so Overview messages get outside rings + photos on the single initial pass!
        const usersStage2 = usersIdx >= 0
            ? (stage2Results[usersIdx] as { Success?: boolean; Results?: Array<UserPhotoRow & { Email: string }> } | undefined)
            : undefined;
        const peopleStage2 = peopleIdx >= 0
            ? (stage2Results[peopleIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<PersonPhotoRow & { ID?: string | null; Phone?: string | null }> } | undefined)
            : undefined;
        if (peopleIdx >= 0 && peopleStage2 && !peopleStage2.Success) {
            LogError(`Member photos from People could not be read: ${peopleStage2.ErrorMessage ?? 'unknown error'}`);
        }
        const personRows: Array<PersonPhotoRow & { ID?: string | null; Phone?: string | null }> = peopleStage2?.Success ? (peopleStage2.Results ?? []) : [];
        if (this.currentUser?.ID) {
            const myPerson = personRows.find((p) => p.LinkedUserID && UUIDsEqual(p.LinkedUserID, this.currentUser!.ID));
            this.currentViewerPersonId = myPerson?.ID ?? null;
        }
        this.applySpaceMembersResult(spaceId, membersRes, chain, usersStage2?.Success ? (usersStage2.Results ?? []) : [], personRows);
        if (!quiet) {
            void this.loadSpaceNoticesForCurrentUser();
        }

        // Prime EngineBase caller membership cache from the members we already fetched for this space chain
        if (this.currentUser && membersRes?.Success && membersRes.Results) {
            const myActiveSeats = membersRes.Results
                .filter((m) => UUIDsEqual(m.UserID, this.currentUser!.ID) && m.Status === 'Active' && !!m.SpaceRoleTypeID)
                .map((m) => ({
                    SpaceID: m.SpaceID,
                    UserID: m.UserID,
                    Status: 'Active' as const,
                    Band: m.Band,
                    SpaceRoleTypeID: m.SpaceRoleTypeID!,
                }));
            if (myActiveSeats.length > 0) {
                CollaborationEngineBase.Instance.PrimeUserSpaceMembershipsCache(this.currentUser, myActiveSeats, this.ProviderToUse, false);
            }
        }

        // Hydrate Meetings badge synchronously from Stage-2 Meetings, then enrich Attendees/Agenda ONCE in Stage-3
        // so opening the Meetings tab requires ZERO redundant DB queries.
        const meetingsStage2 = meetingsIdx >= 0
            ? (stage2Results[meetingsIdx] as { Success?: boolean; Results?: RawSpaceMeetingRow[] } | undefined)
            : undefined;
        const preloadedMeetingRows: RawSpaceMeetingRow[] = meetingsStage2?.Success && Array.isArray(meetingsStage2.Results)
            ? meetingsStage2.Results
            : [];
        if (preloadedMeetingRows.length === 0) {
            this.spaceMeetingsCount = 0;
            this.allPreloadedSpaceMeetings = [];
            this.preloadedSpaceMeetingsSpaceId = spaceId;
            primeSpaceMeetingsCache(spaceId, [], {
                UserId: this.currentUser?.ID ?? null,
                CanSeeTeamSide: this.effectiveCanSeeTeamSide && !this.isClientPreview,
                IncludeSubSpaces: true,
            });
        } else {
            this.spaceMeetingsCount = this.effectiveCanSeeTeamSide
                ? preloadedMeetingRows.length
                : preloadedMeetingRows.filter((m) => m.Visibility !== 'Private').length;
            const rootSpaceChatsForMeetings = (chatsRes?.Success && chatsRes.Results ? chatsRes.Results : [])
                .filter((c) => typeof c.Subject === 'string' && c.Subject.trim().toLowerCase().startsWith('meeting:'))
                .map((c) => ({ ID: c.ID, ConversationID: c.ConversationID, Subject: c.Subject }));
            void this.hydratePreloadedSpaceMeetings(
                spaceId,
                childSpacesForMeetings,
                preloadedMeetingLinks,
                preloadedMeetingRows,
                rootSpaceChatsForMeetings,
                isCurrent,
            );
        }

        // 2. Hydrate Space Items (Files & Artifacts) + Pins in memory
        const filesMap = new Map<string, { ID: string; Name: string; ProviderID: string; ProviderKey?: string; ContentType?: string }>();
        if (filesIdx >= 0) {
            const fRes = stage2Results[filesIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<{ ID: string; Name: string; ProviderID: string; ProviderKey?: string; ContentType?: string }> } | undefined;
            if (fRes?.Success && fRes.Results) {
                fRes.Results.forEach((f) => filesMap.set(f.ID.toLowerCase(), f));
            } else if (fRes) {
                LogError(`Failed to read the files behind space ${spaceId}'s items: ${fRes.ErrorMessage ?? 'unknown error'}`);
            }
        }
        const artifactsMap = new Map<string, { ID: string; Name: string | null; Type?: string | null }>();
        if (artifactsIdx >= 0) {
            const aRes = stage2Results[artifactsIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<{ ID: string; Name: string | null; Type?: string | null }> } | undefined;
            if (aRes?.Success && aRes.Results) {
                aRes.Results.forEach((a) => artifactsMap.set(a.ID.toLowerCase(), a));
            } else if (aRes) {
                LogError(`Failed to read the artifacts behind space ${spaceId}'s items: ${aRes.ErrorMessage ?? 'unknown error'}`);
            }
        }
        this.applySpaceItemsResult(spaceId, itemsRes, filesMap, artifactsMap);

        // Apply Pins (reusing artifactsMap from Stage-2!)
        this.rawPins = pinRowsList;
        const pinArtifactMap = new Map<string, { name: string; type: string | null }>();
        for (const artId of artifactPinIds) {
            const art = artifactsMap.get(artId.toLowerCase());
            if (art) {
                pinArtifactMap.set(art.ID.toLowerCase(), {
                    name: (art.Name ?? '').trim() || 'Untitled artifact',
                    type: art.Type ?? null,
                });
            }
        }
        this.spacePinArtifacts = pinArtifactMap;
        this.refreshPinModels();
        this.refreshDataEntries(spaceId);

        // 3. Hydrate Space Conversations (using Stage-2 Conversations sort order) + SINGLE Overview messages load
        const pendingConvId = this._pendingConvId ?? undefined;
        const convStage2 = convsIdx >= 0
            ? (stage2Results[convsIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<{ ID: string; __mj_UpdatedAt: string }> } | undefined)
            : undefined;
        if (convStage2?.Success && convStage2.Results) {
            const orderMap = new Map<string, number>();
            convStage2.Results.forEach((c, idx) => orderMap.set(c.ID.toLowerCase(), idx));
            chatEntries.sort((a, b) => (orderMap.get(a.id.toLowerCase()) ?? 9999) - (orderMap.get(b.id.toLowerCase()) ?? 9999));
        }
        this.spaceConversations = chatEntries;
        this.recordSpaceChatParticipants(chatsRes?.Success && chatsRes.Results ? chatsRes.Results : []);
        this.activeConversationId = chooseActiveConversation(chatEntries.filter((c) => c.kind !== 'Direct'), pendingConvId)?.id
            ?? chooseActiveConversation(chatEntries, pendingConvId)?.id
            ?? '';
        const activeConvItem = chatEntries.find(i => UUIDsEqual(i.id, this.activeConversationId));
        this.chatAudienceBand = activeConvItem && activeConvItem.band !== 'Team' ? 'Shared' : 'Team';
        if (this._pendingConvId === (pendingConvId ?? null)) this._pendingConvId = null;

        // 4. Hydrate lightweight Tasks from Stage-2 (deferring heavy WBS assignees & dependencies unless on Work tab!)
        const tasksStage2 = tasksIdx >= 0
            ? (stage2Results[tasksIdx] as { Success?: boolean; ErrorMessage?: string; Results?: RawTaskRow[] } | undefined)
            : undefined;
        this.applyLightweightTasks(spaceId, taskItems, tasksStage2);

        // 5. Hydrate BOTH chat rail previews AND Brief Overview messages from Stage-2's SINGLE Conversation Details query!
        const convDetailsStage2 = convDetailsIdx >= 0
            ? (stage2Results[convDetailsIdx] as {
                Success?: boolean;
                Results?: Array<{
                    ID: string;
                    ConversationID: string;
                    Message: string | null;
                    Role: string | null;
                    UserID: string | null;
                    User: string | null;
                    __mj_CreatedAt: string | Date | null;
                }>;
            } | undefined)
            : undefined;
        const stage2DetailRows = convDetailsStage2?.Success && Array.isArray(convDetailsStage2.Results)
            ? convDetailsStage2.Results
            : [];
        this.applyConversationRailMetaRows(stage2DetailRows);
        if (this.activeConversationId) {
            if (convDetailsStage2?.Success) {
                const activeRows: OverviewDetailRow[] = stage2DetailRows
                    .filter((r) => r.ConversationID && UUIDsEqual(r.ConversationID, this.activeConversationId))
                    .slice(0, 25)
                    .map((r) => ({
                        ID: r.ID,
                        Role: r.Role ?? 'User',
                        Message: r.Message ?? '',
                        User: r.User ?? undefined,
                        UserID: r.UserID ?? null,
                        __mj_CreatedAt: r.__mj_CreatedAt instanceof Date
                            ? r.__mj_CreatedAt.toISOString()
                            : (r.__mj_CreatedAt ?? ''),
                    }));
                this.cachedOverviewDetails = { convId: this.activeConversationId, rows: activeRows };
                this.rebuildOverviewMessagesFromCache();
            } else {
                await this.loadOverviewMessages(this.activeConversationId, isCurrent);
                if (!isCurrent()) return;
            }
        } else {
            this.cachedOverviewDetails = null;
            this.overviewRoomMessages = [];
            this.clearConversationSourceReceipts();
        }

        // 6. Warm space-level chat host rules immediately so the Space Assistant header button is ready on every tab (not just Chat)
        const warmRulesKey = `${spaceId.toLowerCase()}|${(this.activeConversationId || '').toLowerCase()}`;
        this.loadedChatHostRulesForKey = warmRulesKey;
        void this.loadSpaceChatHostRules(spaceId, this.activeConversationId || undefined);

        // 7. Trigger lazy tab-specific heavy loaders ONLY if the user is currently on Work, Settings, Chat, or Notes
        this.ensureTabDataLoaded(this.activeTab);
        if (this.activeTab === 'Notes') {
            void this.loadSpaceNotes(spaceId, isCurrent);
        }

        void this.loadSpaceNeedsYou(space, isCurrent);
        void this.loadSpaceHeaderChips(space, isCurrent);

        this.syncStateWithAgent();
        this.RefreshView();
    }

    private clearDetails(): void {
        this.spaceDetails = null;
        this.detailsView = null;
        this.hasDetails = false;
        this.detailsIncomplete = false;
    }

    /**
     * Reads the details a space keeps in its subtype, when its type names one, and asks the type's UI driver how to show them.
     * A quiet re-read keeps the details being edited: they are read again only when nothing was changed.
     */
    private async loadSpaceDetails(space: RawSpaceRecord, isCurrent: () => boolean): Promise<void> {
        const type = CollaborationEngineBase.Instance.SpaceTypeById(space.SpaceTypeID);
        const user = this.currentUser;
        if (!type?.SpaceExtensionEntity || !user) {
            this.clearDetails();
            return;
        }
        if (this.spaceDetails?.Dirty) return;
        try {
            const reusableEntity = this.activeSpaceEntity && UUIDsEqual(this.activeSpaceEntity.ID, space.ID)
                ? this.activeSpaceEntity
                : null;
            const details = await SpaceDetails.Load(this.ProviderToUse, user, space.ID, reusableEntity);
            if (!isCurrent()) return;
            const uiContext = this.uiContext;
            // The driver's hidden columns decide which of the form's sections can be shown alone
            const descriptor = details && uiContext ? this.detailsDescriptor(this.uiDriver, uiContext, details.Leaf.EntityInfo.Name) : undefined;
            const view = details && uiContext
                ? await planDetailsView({
                    fields: details.Fields,
                    formSections: details.FormSectionsHiding(descriptor?.hiddenFieldNames),
                    descriptor,
                    hasForm: () => this.hasFormFor(details.Leaf),
                })
                : null;
            if (!isCurrent()) return;
            this.spaceDetails = view ? details : null;
            this.detailsView = view;
            this.hasDetails = !!view;
            this.detailsTitle = `${type.Name} details`;
            this.aboutTitle = `About this ${type.Name.toLowerCase()}`;
            this.detailsIncomplete = (this.spaceDetails?.MissingDetails().length ?? 0) > 0;
        } catch (err) {
            if (!isCurrent()) return;
            this.clearDetails();
            this.logOnce(`details:${space.ID}`, `The details of space ${space.ID} could not be read: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    /** What a type's UI driver makes of its subtype's details. A driver that throws leaves the default: the subtype's form, or a field for each column. */
    private detailsDescriptor(driver: BaseSpaceTypeUIDriver, ctx: SpaceUIContext, entityName: string): SpaceDetailsFormDescriptor | undefined {
        const fallback: SpaceDetailsFormDescriptor = { entityName };
        try {
            return driver.GetDetailsForm(ctx, fallback);
        } catch (err) {
            this.logOnce(`details-form:${ctx.spaceTypeCode}`, `The UI driver of space type '${ctx.spaceTypeCode}' failed building the details form: ${err instanceof Error ? err.message : String(err)}`);
            return fallback;
        }
    }

    public onDetailChanged(): void {
        this.detailsMessage = '';
        this.detailsError = '';
        this.detailsIncomplete = (this.spaceDetails?.MissingDetails().length ?? 0) > 0;
        this.RefreshView();
    }

    public onDiscardDetails(): void {
        this.spaceDetails?.Discard();
        this.detailsIncomplete = (this.spaceDetails?.MissingDetails().length ?? 0) > 0;
        this.detailsMessage = '';
        this.detailsError = '';
        this.RefreshView();
    }

    public async onSaveDetails(): Promise<void> {
        const details = this.spaceDetails;
        if (!details || this.isSavingDetails || !this.settingsAccessNow.canEdit) return;
        const stillShown = this.currentSelection();
        this.isSavingDetails = true;
        this.detailsMessage = '';
        this.detailsError = '';
        this.RefreshView();
        try {
            const outcome = await details.Save();
            if (!stillShown()) return;
            if (outcome.ok) {
                this.detailsMessage = 'Details saved.';
                SharedService.Instance.CreateSimpleNotification('Details saved.', 'info', 3000);
            } else {
                LogError(`Failed to save the details of space ${this.activeSpaceId}: ${outcome.message}`);
                this.detailsError = outcome.message;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Error saving the details of space ${this.activeSpaceId}: ${msg}`);
            if (stillShown()) this.detailsError = `Could not save the details: ${msg}`;
        } finally {
            this.isSavingDetails = false;
            this.RefreshView();
        }
    }

    /** A test that is true only while the space and the selection request in force now are still the ones in force. */
    private currentSelection(): () => boolean {
        const requestId = this.selectSpaceRequestId;
        const spaceId = this.activeSpaceId;
        return () => isSelectionCurrent(requestId, this.selectSpaceRequestId, spaceId, this.activeSpaceId);
    }

    private applySpaceItemsResult(
        spaceId: string,
        itemsRes: { Success?: boolean; ErrorMessage?: string; Results?: RawSpaceItemRow[] } | undefined,
        filesMap: Map<string, { ID: string; Name: string; ProviderID: string; ProviderKey?: string; ContentType?: string }>,
        artifactsMap: Map<string, { ID: string; Name: string | null; Type?: string | null }>,
    ): void {
        if (!itemsRes?.Success) {
            LogError(`Failed to load space items for space ${spaceId}: ${itemsRes?.ErrorMessage ?? 'unknown error'}`);
        }
        if (!itemsRes?.Success || !itemsRes.Results || itemsRes.Results.length === 0) {
            this.libraryRows = [];
            this.librarySpaceIdLoaded = itemsRes?.Success ? spaceId : null;
            this.libraryTotalCount = 0;
            this.librarySharedCount = 0;
            this.libraryTeamCount = 0;
            this.overviewSharedItems = [];
            this.overviewTeamItems = [];
            this.libraryCollections = [];
            this.librarySmartViews = [];
            if (itemsRes?.Success && UUIDsEqual(this.activeSpaceId, spaceId)) {
                this.refreshVisibleSourceReceipts(spaceId);
            }
            return;
        }

        const fileEntityId = this.ProviderToUse.EntityByName('MJ: Files')?.ID ?? '29248F34-2837-EF11-86D4-6045BDEE16E6';
        const artifactEntityId = this.artifactsEntityId();
        const isFileItem = (item: { EntityID: string; Entity?: string }): boolean =>
            UUIDsEqual(item.EntityID, fileEntityId) || item.Entity === 'MJ: Files';
        const isArtifactItem = (item: { EntityID: string; Entity?: string }): boolean =>
            (!!artifactEntityId && UUIDsEqual(item.EntityID, artifactEntityId)) || isArtifactEntityName(item.Entity);

        const rows: LibraryRowModel[] = [];
        const shared: ItemCardModel[] = [];
        const team: ItemRowModel[] = [];
        const folderCounts = new Map<string, { count: number; band: SpaceBand }>();

        for (const item of itemsRes.Results) {
            const fileMatch = isFileItem(item);
            const artifactMatch = !fileMatch && isArtifactItem(item);
            if (!fileMatch && !artifactMatch) continue;
            const targetId = bareRecordId(item.RecordID ?? '');
            let name = '[Untitled Document]';
            let kind: FileKind = 'doc';
            let fileId: string | undefined;
            let artifactId: string | undefined;
            let artifactType: string | undefined;
            const entityName = artifactMatch ? ARTIFACTS_ENTITY_NAME : 'MJ: Files';

            if (fileMatch) {
                fileId = targetId;
                const file = filesMap.get(targetId.toLowerCase());
                if (!file?.Name) {
                    LogError(`File record could not be read for item ID ${item.ID} (fileId ${targetId})`);
                }
                name = file?.Name || '[Untitled Document]';
                kind = this.detectFileKind(name, file?.ProviderKey, file?.ContentType);
            } else {
                artifactId = targetId;
                const artifact = artifactsMap.get(targetId.toLowerCase());
                if (!artifact?.Name) {
                    LogError(`Artifact record could not be read for item ID ${item.ID} (artifactId ${targetId})`);
                }
                name = (artifact?.Name ?? '').trim() || '[Untitled Artifact]';
                artifactType = artifact?.Type ?? undefined;
                kind = detectArtifactFileKind(name, artifactType);
            }

            const folder = item.Folder || 'General';
            const dateStr = this.formatDate(item.__mj_CreatedAt);
            const author = item.PromotedByUser || 'Staff team';

            rows.push({
                id: item.ID,
                ...(fileId ? { fileId } : {}),
                ...(artifactId ? { artifactId } : {}),
                ...(item.ArtifactVersionID ? { artifactVersionId: item.ArtifactVersionID } : {}),
                ...(artifactType ? { artifactType } : {}),
                entityName,
                name,
                folder,
                band: item.Band,
                who: author,
                when: dateStr,
                updatedAt: item.__mj_UpdatedAt,
                kind,
            });

            if (item.Band === 'Shared') {
                shared.push({
                    id: item.ID,
                    ...(fileId ? { fileId } : {}),
                    ...(artifactId ? { artifactId } : {}),
                    ...(artifactType ? { artifactType } : {}),
                    entityName,
                    kind,
                    title: name,
                    meta: `${folder} · Shared`,
                    stamp: dateStr,
                });
            } else {
                team.push({
                    id: item.ID,
                    ...(fileId ? { fileId } : {}),
                    ...(artifactId ? { artifactId } : {}),
                    ...(artifactType ? { artifactType } : {}),
                    entityName,
                    kind,
                    title: name,
                    author,
                    timestamp: dateStr,
                    canShare: this.canShareItems,
                });
            }

            const cur = folderCounts.get(folder) || { count: 0, band: item.Band };
            cur.count++;
            folderCounts.set(folder, cur);
        }

        this.libraryRows = rows;
        this.librarySpaceIdLoaded = spaceId;
        this.libraryTotalCount = rows.length;
        this.librarySharedCount = shared.length;
        this.libraryTeamCount = team.length;
        this.overviewSharedItems = shared;
        this.overviewTeamItems = team;
        this.refreshPinModels();
        if (UUIDsEqual(this.activeSpaceId, spaceId)) {
            this.refreshVisibleSourceReceipts(spaceId);
        }

        this.libraryCollections = Array.from(folderCounts.entries()).map(([folder, info], idx) => ({
            id: 'folder-' + idx,
            name: folder,
            band: info.band,
            count: info.count,
        }));

        this.librarySmartViews = [
            { id: 'recent', name: 'Recently updated', iconClass: 'fa-solid fa-clock-rotate-left', count: rows.length },
            { id: 'shared', name: 'Shared', iconClass: 'fa-solid fa-eye', count: shared.length },
            ...(this.canSeeTeamSide ? [{ id: 'team', name: 'Team only', iconClass: 'fa-solid fa-lock', count: team.length }] : []),
        ];
        if (this.pendingPinTarget?.startsWith('item:')) {
            const target = this.pendingPinTarget;
            this.pendingPinTarget = null;
            this.showPinTarget('item', target.slice('item:'.length));
        }
    }

    private async loadSpaceItems(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const itemsRes = await rv.RunView<RawSpaceItemRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                ExtraFilter: `SpaceID = '${spaceId}'`,
                OrderBy: '__mj_UpdatedAt DESC',
                ResultType: 'simple',
                MaxRows: 200,
            });
            if (!isCurrent()) return;
            if (!itemsRes?.Success || !itemsRes.Results || itemsRes.Results.length === 0) {
                this.applySpaceItemsResult(spaceId, itemsRes, new Map(), new Map());
                return;
            }

            const fileEntityId = this.ProviderToUse.EntityByName('MJ: Files')?.ID ?? '29248F34-2837-EF11-86D4-6045BDEE16E6';
            const artifactEntityId = this.artifactsEntityId();
            const isFileItem = (item: { EntityID: string; Entity?: string }): boolean =>
                UUIDsEqual(item.EntityID, fileEntityId) || item.Entity === 'MJ: Files';
            const isArtifactItem = (item: { EntityID: string; Entity?: string }): boolean =>
                (!!artifactEntityId && UUIDsEqual(item.EntityID, artifactEntityId)) || isArtifactEntityName(item.Entity);

            const fileIds: string[] = [];
            const artifactIds: string[] = [];
            for (const item of itemsRes.Results) {
                const targetId = bareRecordId(item.RecordID ?? '');
                if (!isValidUuid(targetId)) continue;
                if (isFileItem(item)) fileIds.push(targetId);
                else if (isArtifactItem(item)) artifactIds.push(targetId);
            }

            const uniqueFileIds = [...new Set(fileIds)];
            const uniqueArtifactIds = [...new Set(artifactIds)];
            const filesMap = new Map<string, { ID: string; Name: string; ProviderID: string; ProviderKey?: string; ContentType?: string }>();
            const artifactsMap = new Map<string, { ID: string; Name: string | null; Type?: string | null }>();

            const queries: Array<{ EntityName: string; ExtraFilter: string; Fields?: string[]; ResultType: 'simple'; MaxRows: number }> = [];
            let fIdx = -1;
            let aIdx = -1;
            if (uniqueFileIds.length > 0) {
                fIdx = queries.length;
                queries.push({
                    EntityName: 'MJ: Files',
                    ExtraFilter: `ID IN ('${uniqueFileIds.join("','")}')`,
                    ResultType: 'simple',
                    MaxRows: uniqueFileIds.length,
                });
            }
            if (uniqueArtifactIds.length > 0) {
                aIdx = queries.length;
                queries.push({
                    EntityName: ARTIFACTS_ENTITY_NAME,
                    ExtraFilter: `ID IN ('${uniqueArtifactIds.join("','")}')`,
                    Fields: ['ID', 'Name', 'Type'],
                    ResultType: 'simple',
                    MaxRows: uniqueArtifactIds.length,
                });
            }
            if (queries.length > 0) {
                const batch = await rv.RunViews(queries);
                if (!isCurrent()) return;
                if (fIdx >= 0) {
                    const filesRes = batch[fIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<{ ID: string; Name: string; ProviderID: string; ProviderKey?: string; ContentType?: string }> };
                    if (filesRes?.Success && filesRes.Results) filesRes.Results.forEach((f) => filesMap.set(f.ID.toLowerCase(), f));
                    else LogError(`Failed to read the files behind space ${spaceId}'s items: ${filesRes?.ErrorMessage ?? 'unknown error'}`);
                }
                if (aIdx >= 0) {
                    const artifactsRes = batch[aIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<{ ID: string; Name: string | null; Type?: string | null }> };
                    if (artifactsRes?.Success && artifactsRes.Results) artifactsRes.Results.forEach((a) => artifactsMap.set(a.ID.toLowerCase(), a));
                    else LogError(`Failed to read the artifacts behind space ${spaceId}'s items: ${artifactsRes?.ErrorMessage ?? 'unknown error'}`);
                }
            }
            if (!isCurrent()) return;
            this.applySpaceItemsResult(spaceId, itemsRes, filesMap, artifactsMap);
            void this.hydrateLibraryRowVersions(spaceId, isCurrent);
        } catch (err) {
            LogError('Error loading space items: ' + (err instanceof Error ? err.message : String(err)));
            if (!isCurrent()) return;
            this.libraryRows = [];
            this.librarySpaceIdLoaded = null;
            this.libraryTotalCount = 0;
            this.librarySharedCount = 0;
            this.libraryTeamCount = 0;
            this.overviewSharedItems = [];
            this.overviewTeamItems = [];
        }
    }

    private formatFileSizeBytes(bytes: number | null | undefined): string {
        if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    /** Hydrates real MJ: Artifact Versions history and file sizes for the active space's library in batched RunViews. */
    private async hydrateLibraryRowVersions(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId) || this.libraryRows.length === 0) return;
        const rv = new RunView(this.RunViewToUse);
        const directArtifactIds = new Set<string>();
        const versionIdsForLookup = new Set<string>();
        for (const r of this.libraryRows) {
            if (r.artifactId && isValidUuid(r.artifactId)) {
                directArtifactIds.add(NormalizeUUID(r.artifactId));
            } else if (r.artifactVersionId && isValidUuid(r.artifactVersionId)) {
                versionIdsForLookup.add(NormalizeUUID(r.artifactVersionId));
            }
        }
        try {
            const artifactIdByVersionId = new Map<string, string>();
            if (versionIdsForLookup.size > 0) {
                const verIds = [...versionIdsForLookup];
                const lookupRes = await rv.RunView<{ ID: string; ArtifactID: string }>({
                    EntityName: 'MJ: Artifact Versions',
                    ExtraFilter: `ID IN ('${verIds.join("','")}')`,
                    Fields: ['ID', 'ArtifactID'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded by space item count
                    MaxRows: Math.min(200, verIds.length),
                });
                if (!isCurrent() || !UUIDsEqual(this.activeSpaceId, spaceId)) return;
                if (lookupRes?.Success && Array.isArray(lookupRes.Results)) {
                    for (const row of lookupRes.Results) {
                        if (row.ID && row.ArtifactID && isValidUuid(row.ArtifactID)) {
                            const normArt = NormalizeUUID(row.ArtifactID);
                            artifactIdByVersionId.set(NormalizeUUID(row.ID), normArt);
                            directArtifactIds.add(normArt);
                        }
                    }
                }
            }
            if (directArtifactIds.size === 0) return;

            const allArtIds = [...directArtifactIds];
            const versionsRes = await rv.RunView<{
                ID: string;
                ArtifactID: string;
                VersionNumber: number;
                Description?: string | null;
                ContentSizeBytes?: number | null;
                FileID?: string | null;
                UserID?: string | null;
                User?: string | null;
                __mj_CreatedAt?: string | Date | null;
            }>({
                EntityName: 'MJ: Artifact Versions',
                ExtraFilter: `ArtifactID IN ('${allArtIds.join("','")}')`,
                OrderBy: 'VersionNumber DESC',
                Fields: ['ID', 'ArtifactID', 'VersionNumber', 'Description', 'ContentSizeBytes', 'FileID', 'UserID', 'User', '__mj_CreatedAt'],
                ResultType: 'simple',
                // row-cap-ok: bounded file version history display cap across active space library
                MaxRows: 400,
            });
            if (!isCurrent() || !UUIDsEqual(this.activeSpaceId, spaceId) || !versionsRes?.Success || !Array.isArray(versionsRes.Results)) {
                return;
            }

            const memberByUserId = new Map<string, string>();
            for (const m of this.spaceMembers) {
                if (m.userId && m.name) memberByUserId.set(NormalizeUUID(m.userId), m.name);
            }
            if (this.currentUser?.ID && this.dec11CurrentUserName) {
                memberByUserId.set(NormalizeUUID(this.currentUser.ID), this.dec11CurrentUserName);
            }

            const versionsByArtifact = new Map<string, Array<{
                id: string;
                number: number;
                by: string;
                when: string;
                sizeBytes: number;
                sizeLabel?: string;
                note?: string;
                fileId?: string | null;
            }>>();
            for (const v of versionsRes.Results) {
                if (!v.ArtifactID) continue;
                const artKey = NormalizeUUID(v.ArtifactID);
                const list = versionsByArtifact.get(artKey) ?? [];
                const byName =
                    (v.User && v.User.trim()) ||
                    (v.UserID ? memberByUserId.get(NormalizeUUID(v.UserID)) : undefined) ||
                    'Team member';
                const sizeBytes = typeof v.ContentSizeBytes === 'number' && Number.isFinite(v.ContentSizeBytes) ? v.ContentSizeBytes : 0;
                const sizeLabel = this.formatFileSizeBytes(sizeBytes);
                list.push({
                    id: v.ID,
                    number: v.VersionNumber,
                    by: byName,
                    when: v.__mj_CreatedAt
                        ? this.formatDate(v.__mj_CreatedAt instanceof Date ? v.__mj_CreatedAt.toISOString() : v.__mj_CreatedAt)
                        : '',
                    sizeBytes,
                    ...(sizeLabel ? { sizeLabel } : {}),
                    ...(v.Description?.trim() ? { note: v.Description.trim() } : {}),
                    ...(v.FileID ? { fileId: v.FileID } : {}),
                });
                versionsByArtifact.set(artKey, list);
            }

            let changed = false;
            this.libraryRows = this.libraryRows.map((row) => {
                const artKey = row.artifactId && isValidUuid(row.artifactId)
                    ? NormalizeUUID(row.artifactId)
                    : row.artifactVersionId && isValidUuid(row.artifactVersionId)
                      ? artifactIdByVersionId.get(NormalizeUUID(row.artifactVersionId))
                      : undefined;
                if (!artKey) return row;
                const list = versionsByArtifact.get(artKey);
                if (!list || list.length === 0) return row;
                const latest = list[0];
                const activeMatch = row.artifactVersionId
                    ? list.find((v) => UUIDsEqual(v.id, row.artifactVersionId!))
                    : undefined;
                const activeVersionNumber =
                    activeMatch && activeMatch.number !== latest.number ? activeMatch.number : null;
                changed = true;
                return {
                    ...row,
                    sizeBytes: activeMatch?.sizeBytes || latest.sizeBytes || row.sizeBytes,
                    sizeLabel: activeMatch?.sizeLabel || latest.sizeLabel || row.sizeLabel,
                    activeVersionNumber,
                    versions: list.map(({ sizeBytes: _sb, ...rest }) => rest),
                };
            });
            if (changed) {
                this.RefreshView();
            }
        } catch (err) {
            LogError('Failed to hydrate file version history: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    private async loadSpaceConversations(spaceId: string, isCurrent: () => boolean, preferredConvId?: string): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const filter = this.isSpaceClosed
                ? `SpaceID = '${spaceId}' AND Status IN ('Active', 'Archived')`
                : `SpaceID = '${spaceId}' AND Status = 'Active'`;

            const spaceChatsRes = await rv.RunView<RawSpaceChatRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                ExtraFilter: filter,
                OrderBy: '__mj_UpdatedAt DESC',
                Fields: ['ID', 'SpaceID', 'ConversationID', 'Name', 'Subject', 'Kind', 'Status', 'OwnerUserID', 'ParticipantUserID', '__mj_CreatedAt', '__mj_UpdatedAt'],
                ResultType: 'simple',
                MaxRows: 100,
            });

            if (!isCurrent()) return;
            let items: SpaceConversationItem[] = [];
            if (spaceChatsRes?.Success && spaceChatsRes.Results) {
                items = buildConversationEntries(spaceChatsRes.Results);
                this.recordSpaceChatParticipants(spaceChatsRes.Results);
            } else if (!spaceChatsRes?.Success) {
                LogError(`Failed to load space conversations for space ${spaceId}: ${spaceChatsRes?.ErrorMessage ?? 'unknown error'}`);
            }
            const seenConvIds = new Set(items.map(i => NormalizeUUID(i.id)));

            if (seenConvIds.size > 0) {
                try {
                    const convIds = Array.from(seenConvIds);
                    const convRes = await rv.RunView<{ ID: string; __mj_UpdatedAt: string }>({
                        EntityName: 'MJ: Conversations',
                        ExtraFilter: `ID IN ('${convIds.join("','")}')`,
                        Fields: ['ID', '__mj_UpdatedAt'],
                        OrderBy: '__mj_UpdatedAt DESC',
                        ResultType: 'simple',
                        MaxRows: convIds.length,
                    });
                    if (convRes?.Success && convRes.Results) {
                        const orderMap = new Map<string, number>();
                        convRes.Results.forEach((c, idx) => orderMap.set(c.ID.toLowerCase(), idx));
                        items.sort((a, b) => {
                            const orderA = orderMap.get(a.id.toLowerCase()) ?? 9999;
                            const orderB = orderMap.get(b.id.toLowerCase()) ?? 9999;
                            return orderA - orderB;
                        });
                    } else if (!convRes?.Success) {
                        LogError(`Failed to read conversations for sorting: ${convRes?.ErrorMessage ?? 'unknown error'}`);
                    }
                } catch (sortErr) {
                    LogError('Failed to sort conversations by __mj_UpdatedAt: ' + String(sortErr));
                }
            }

            if (!isCurrent()) return;
            this.spaceConversations = items;
            void this.loadConversationRailMeta(items.map((c) => c.id), isCurrent);

            const visibleItems = this.visibleSpaceConversations;
            const preferredMatch = preferredConvId ? visibleItems.find((c) => UUIDsEqual(c.id, preferredConvId)) : undefined;
            const nonDirectDefault = visibleItems.find((c) => !c.directWith);
            this.activeConversationId = preferredMatch?.id ?? nonDirectDefault?.id ?? chooseActiveConversation(visibleItems, preferredConvId)?.id ?? '';

            const activeItem = visibleItems.find(i => UUIDsEqual(i.id, this.activeConversationId));
            // No conversation to read a band from (or a failed read) claims no audience: Team, the narrowest
            this.chatAudienceBand = activeItem && activeItem.band !== 'Team' ? 'Shared' : 'Team';

            if (this.activeConversationId) {
                await this.loadOverviewMessages(this.activeConversationId, isCurrent);
                if (this.activeTab === 'Chat') {
                    const rulesKey = `${spaceId.toLowerCase()}|${this.activeConversationId.toLowerCase()}`;
                    this.loadedSourceReceiptsForKey = rulesKey;
                    void this.loadConversationSourceReceipts(spaceId, this.activeConversationId, isCurrent);
                }
            } else {
                this.cachedOverviewDetails = null;
                this.overviewRoomMessages = [];
                this.clearConversationSourceReceipts();
            }
        } catch (err) {
            LogError('Error loading space conversations: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    private readonly overviewReads = new LatestOnly();

    /** Re-decorates cached Overview messages in memory (outside rings & member photos) with zero network reads. */
    private rebuildOverviewMessagesFromCache(): void {
        if (!this.cachedOverviewDetails || !UUIDsEqual(this.cachedOverviewDetails.convId, this.activeConversationId)) {
            return;
        }
        const parser = new MentionParser();
        this.overviewRoomMessages = toOverviewMessages(
            this.cachedOverviewDetails.rows,
            (message) => this.formatPlainSnippet(parser.ToPlainText(message)),
            (userId) => this.isOutsideUser(userId),
            (iso) => formatDateTime(iso),
            (userId) => this.photoOfUser(userId),
        );
    }

    /**
     * Loads the Overview's latest messages for a conversation. Only the newest read of these may write, and only while the
     * space it was started for is still the one shown; a failed read is logged and clears the messages of the conversation
     * before it, which would otherwise stay under the new one.
     */
    private async loadOverviewMessages(convId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(convId)) return;
        const isLatest = this.overviewReads.Begin();
        try {
            const rv = new RunView(this.RunViewToUse);
            await guardedLoad(
                () => isLatest() && isCurrent(),
                async () => {
                    const res = await rv.RunView<OverviewDetailRow>({
                        EntityName: 'MJ: Conversation Details',
                        ExtraFilter: `ConversationID = '${convId}'`,
                        OrderBy: '__mj_CreatedAt DESC',
                        ResultType: 'simple',
                        MaxRows: 25,
                    });
                    // Logged here, in the read, so a failed read is reported even when the person has moved on
                    if (!res.Success) LogError(`Failed to load the Overview's messages for conversation ${convId}: ${res.ErrorMessage ?? 'unknown error'}`);
                    return res;
                },
                (detailRes) => {
                    if (!detailRes.Success || !detailRes.Results) {
                        this.cachedOverviewDetails = null;
                        this.overviewRoomMessages = [];
                        return;
                    }
                    this.cachedOverviewDetails = { convId, rows: detailRes.Results };
                    this.rebuildOverviewMessagesFromCache();
                },
            );
        } catch (err) {
            LogError('Error loading overview messages: ' + (err instanceof Error ? err.message : String(err)));
            if (isLatest() && isCurrent()) {
                this.cachedOverviewDetails = null;
                this.overviewRoomMessages = [];
            }
        }
    }

    private buildTaskModels(
        taskItemMap: Map<string, RawSpaceItemRow>,
        tasks: readonly RawTaskRow[],
        assignees: Map<string, string>,
        dependencies: TaskGanttDependencyInput[],
        assignedByMap?: Map<string, string>,
    ): void {
        const bandsByTaskId = new Map<string, SpaceBand>();
        const modelRows: TaskItemModel[] = [];
        const widgetRows: TaskWidgetItem[] = [];

        for (const t of tasks) {
            const directItem = taskItemMap.get(t.ID.toLowerCase());
            const rootItem = t.RootParentID ? taskItemMap.get(t.RootParentID.toLowerCase()) : undefined;
            const resolvedBand: SpaceBand = directItem?.Band ?? rootItem?.Band ?? 'Shared';
            bandsByTaskId.set(t.ID.toLowerCase(), resolvedBand);

            const assigned = assignees.get(t.ID.toLowerCase());
            const assignedBy = assignedByMap?.get(t.ID.toLowerCase()) ?? null;
            const status: TaskStatusValue = t.Status ?? 'Open';
            const priority: TaskPriorityValue = t.Priority ?? 'Medium';

            modelRows.push({
                id: t.ID,
                name: t.Name,
                description: t.Description || undefined,
                status,
                priority,
                band: resolvedBand,
                assigneeName: assigned,
                assigneeInitials: assigned ? assigned.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : undefined,
                assigneeNames: assigned ? [assigned] : undefined,
                assignedByName: assignedBy,
                dueDate: t.DueAt ? this.formatDate(t.DueAt) : undefined,
                percentComplete: t.PercentComplete ?? null,
                parentId: t.ParentID ?? null,
                blockedReason: t.BlockedReason ?? null,
                kindLabel: t.Type ?? null,
                sequence: t.Sequence ?? null,
            });

            widgetRows.push({
                ID: t.ID,
                Name: t.Name,
                Description: t.Description ?? null,
                ParentID: t.ParentID ?? null,
                Status: status,
                Priority: priority,
                PercentComplete: t.PercentComplete ?? null,
                DueAt: t.DueAt ?? null,
                StartedAt: t.StartedAt ?? null,
                Sequence: t.Sequence ?? null,
                BlockedReason: t.BlockedReason ?? null,
                TypeID: t.TypeID ?? undefined,
                TypeName: t.Type ?? null,
                TaskTypeName: t.Type ?? null,
                HoursEstimated: t.HoursEstimated ?? null,
                HoursActual: t.HoursActual ?? null,
                AssigneeNames: assigned ? [assigned] : undefined,
            });
        }

        this.spaceTasks = modelRows;
        this.spaceWorkWidgetTasks = widgetRows;
        this.spaceTaskBands = bandsByTaskId;
        for (const [taskId, band] of bandsByTaskId.entries()) {
            const normTaskId = NormalizeUUID(taskId);
            if (!normTaskId) continue;
            if (band === 'Team') {
                this.knownTeamTaskIds?.add(normTaskId);
            } else {
                this.knownTeamTaskIds?.delete(normTaskId);
            }
        }
        this.spaceTaskDependencies = dependencies;
        this.taskCount = this.spaceTasks.filter(t => t.status !== 'Completed').length;
    }

    private applyLightweightTasks(
        spaceId: string,
        taskItems: readonly RawSpaceItemRow[],
        tasksRes: { Success?: boolean; ErrorMessage?: string; Results?: RawTaskRow[] } | undefined,
    ): void {
        if (taskItems.length === 0 || !tasksRes?.Success || !tasksRes.Results) {
            if (taskItems.length > 0 && tasksRes && !tasksRes.Success) {
                LogError(`Failed to load tasks for space ${spaceId}: ${tasksRes.ErrorMessage ?? 'unknown error'}`);
            }
            this.cachedTaskRowsForSpace = null;
            this.spaceTasks = [];
            this.spaceWorkWidgetTasks = [];
            this.spaceTaskBands = new Map<string, SpaceBand>();
            this.spaceTaskDependencies = [];
            this.taskCount = 0;
            return;
        }
        const taskItemMap = new Map<string, RawSpaceItemRow>();
        for (const item of taskItems) {
            const rawId = bareRecordId(item.RecordID ?? '');
            if (rawId && isValidUuid(rawId)) {
                taskItemMap.set(rawId.toLowerCase(), item);
            }
        }
        this.cachedTaskRowsForSpace = { spaceId, taskItemMap, tasks: tasksRes.Results };
        this.buildTaskModels(taskItemMap, tasksRes.Results, new Map(), []);
    }

    private async hydrateWorkHeavyDetails(
        spaceId: string,
        taskItemMap: Map<string, RawSpaceItemRow>,
        tasks: readonly RawTaskRow[],
        isCurrent: () => boolean,
    ): Promise<void> {
        const allTaskIds = tasks.map(t => t.ID).filter(id => isValidUuid(id));
        if (allTaskIds.length === 0) return;
        const rv = new RunView(this.RunViewToUse);
        const quoted = allTaskIds.map(id => `'${id}'`).join(',');
        let assignees = new Map<string, string>();
        let assignedByMap = new Map<string, string>();
        let dependencies: TaskGanttDependencyInput[] = [];
        try {
            const [assignmentsRes, depsRes] = await rv.RunViews([
                {
                    EntityName: 'MJ_BizApps_Tasks: Task Assignments',
                    ExtraFilter: `TaskID IN (${quoted})`,
                    Fields: ['TaskID', 'AssigneeEntityID', 'AssigneeRecordID', 'AssignedByPersonID', 'AssignedByPerson', 'Status', 'AssignedAt'],
                    ResultType: 'simple',
                },
                {
                    EntityName: 'MJ_BizApps_Tasks: Task Dependencies',
                    ExtraFilter: `TaskID IN (${quoted})`,
                    Fields: ['ID', 'TaskID', 'DependsOnTaskID', 'DependencyType'],
                    ResultType: 'simple',
                    // row-cap-ok: space task dependency display cap
                    MaxRows: 500,
                },
            ]);
            if (depsRes?.Success && depsRes.Results) {
                dependencies = (depsRes.Results as Array<{
                    ID: string;
                    TaskID: string;
                    DependsOnTaskID: string;
                    DependencyType?: mjBizAppsTasksTaskDependencyEntity['DependencyType'];
                }>).map(d => ({
                    ID: d.ID,
                    TaskID: d.TaskID,
                    DependsOnTaskID: d.DependsOnTaskID,
                    DependencyType: d.DependencyType,
                }));
            }
            if (assignmentsRes?.Success) {
                const rawAssignments = (assignmentsRes.Results ?? []) as Array<
                    TaskAssignmentRow & { AssignedByPerson?: string | null }
                >;
                assignees = await this.resolveTaskAssigneeLabels(rv, rawAssignments);
                for (const row of rawAssignments) {
                    const key = row.TaskID?.toLowerCase();
                    const byName = row.AssignedByPerson?.trim();
                    if (key && byName && !assignedByMap.has(key)) {
                        assignedByMap.set(key, byName);
                    }
                }
            } else if (assignmentsRes) {
                LogError(`Failed to load task assignments: ${assignmentsRes.ErrorMessage ?? 'unknown error'}`);
            }
        } catch (err) {
            LogError('Error loading work heavy details: ' + (err instanceof Error ? err.message : String(err)));
        }
        if (!isCurrent() || !UUIDsEqual(this.activeSpaceId, spaceId)) return;
        this.buildTaskModels(taskItemMap, tasks, assignees, dependencies, assignedByMap);
        this.RefreshView();
    }

    private async loadSpaceTasks(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const md = this.ProviderToUse;
            const tasksEntityInfo = md.EntityByName('MJ_BizApps_Tasks: Tasks');
            if (!tasksEntityInfo) return;

            const itemsRes = await rv.RunView<RawSpaceItemRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                ExtraFilter: `SpaceID = '${spaceId}' AND (EntityID = '${tasksEntityInfo.ID}' OR Entity = 'MJ_BizApps_Tasks: Tasks')`,
                ResultType: 'simple',
                MaxRows: 100,
            });

            if (!isCurrent()) return;
            if (!itemsRes?.Success) {
                LogError(`Failed to load task items for space ${spaceId}: ${itemsRes?.ErrorMessage ?? 'unknown error'}`);
            }
            if (!itemsRes?.Success || !itemsRes.Results || itemsRes.Results.length === 0) {
                this.applyLightweightTasks(spaceId, [], undefined);
                return;
            }

            const taskIds: string[] = [];
            for (const item of itemsRes.Results) {
                const rawId = bareRecordId(item.RecordID ?? '');
                if (rawId && isValidUuid(rawId)) taskIds.push(rawId);
            }
            if (taskIds.length === 0) {
                this.applyLightweightTasks(spaceId, [], undefined);
                return;
            }

            const quotedIds = taskIds.map(id => `'${id}'`).join(',');
            const tasksRes = await rv.RunView<RawTaskRow>({
                EntityName: 'MJ_BizApps_Tasks: Tasks',
                ExtraFilter: `(ID IN (${quotedIds}) OR RootParentID IN (${quotedIds}))`,
                Fields: [
                    'ID', 'Name', 'Description', 'Status', 'Priority', 'PercentComplete',
                    'DueAt', 'StartedAt', 'ParentID', 'RootParentID', 'Sequence',
                    'BlockedReason', 'TypeID', 'Type', 'HoursEstimated', 'HoursActual',
                ],
                ResultType: 'simple',
                // row-cap-ok: space work hierarchy display cap
                MaxRows: 500,
            });
            if (!isCurrent()) return;
            this.applyLightweightTasks(spaceId, itemsRes.Results, tasksRes);
            if (this.cachedTaskRowsForSpace && this.activeTab === 'Work') {
                this.loadedWorkHeavyForSpace = spaceId;
                await this.hydrateWorkHeavyDetails(spaceId, this.cachedTaskRowsForSpace.taskItemMap, this.cachedTaskRowsForSpace.tasks, isCurrent);
            }
        } catch (err) {
            LogError('Error loading space tasks: ' + (err instanceof Error ? err.message : String(err)));
            if (isCurrent()) {
                this.applyLightweightTasks(spaceId, [], undefined);
            }
        }
    }

    /** The person's own Invited or Removed seat on this space, carried beside the seat they reach through, with the actions on it. */
    private ownSeatModel(
        seat: { ID: string; UserID: string; Status: string; SpaceRoleTypeID?: string | null },
        all: ReadonlyArray<{ row: { UserID: string; Status: string; SpaceRoleTypeID?: string | null }; inherited: boolean }>,
    ): NonNullable<SpaceMemberModel['ownSeat']> {
        const roleType = seat.SpaceRoleTypeID ? CollaborationEngineBase.Instance.SpaceRoleTypeById(seat.SpaceRoleTypeID) : undefined;
        const actions = this.actionsFor(seat, roleType, false, all);
        return { id: seat.ID, status: seat.Status, roleName: roleType?.Name ?? 'Member', roleCode: roleType?.Code ?? 'member', canApprove: actions.canApprove, canRemove: actions.canRemove };
    }

    /** The seat actions to offer on one of this space's own seats, by the gate's rules (see `seatActions`). */
    private actionsFor(
        seat: { ID: string; UserID: string; Status: string },
        roleType: mjBizAppsCollaborationSpaceRoleTypeEntity | null | undefined,
        inherited: boolean,
        all: ReadonlyArray<{ row: { UserID: string; Status: string; SpaceRoleTypeID?: string | null }; inherited: boolean }>,
    ): { canApprove: boolean; canRemove: boolean; canChangeRole: boolean } {
        const none = { canApprove: false, canRemove: false, canChangeRole: false };
        const adminCaller = this.mayAdministerSpaces
            ? {
                  level: Number.MAX_SAFE_INTEGER,
                  maxGrantableLevel: Number.MAX_SAFE_INTEGER,
                  canInvite: true,
                  canPromoteBand: true,
                  canSeeTeamBand: true,
                  isOwnerRole: true,
                  canContribute: true,
              }
            : null;
        const mine = adminCaller ?? this.callerSeat?.role;
        if (inherited || !mine || !roleType) return none;
        const spaceType = CollaborationEngineBase.Instance.SpaceTypeById(this.activeSpaceRecord?.SpaceTypeID);
        const activeOwners = all.filter(a => !a.inherited && a.row.Status === 'Active'
            && !!a.row.SpaceRoleTypeID && CollaborationEngineBase.Instance.SpaceRoleTypeById(a.row.SpaceRoleTypeID)?.IsOwnerRole);
        const actions = seatActions({
            caller: mine,
            typeApprovesInvites: spaceType?.InviteApproval !== 'AutoApprove',
            target: {
                status: seat.Status,
                role: {
                    level: roleType.Level, maxGrantableLevel: roleType.MaxGrantableLevel, canInvite: roleType.CanInvite, canPromoteBand: roleType.CanPromoteBand,
                    canSeeTeamBand: roleType.CanSeeTeamBand, isOwnerRole: roleType.IsOwnerRole, canContribute: roleType.CanContribute,
                },
                isOnlyActiveOwner: roleType.IsOwnerRole && activeOwners.length === 1 && UUIDsEqual(activeOwners[0].row.UserID, seat.UserID),
            },
        });
        return { canApprove: actions.approve, canRemove: actions.remove, canChangeRole: actions.changeRole };
    }

    private lastSpaceMembersSnapshot: {
        spaceId: string;
        membersRes: { Success?: boolean; ErrorMessage?: string; Results?: RawSpaceMemberRow[] } | undefined;
        chain: Array<{ id: string; name: string }>;
        userRows: Array<UserPhotoRow & { Email: string }>;
        personRows: Array<PersonPhotoRow & { Phone?: string | null }>;
    } | null = null;

    private reprojectSpaceMembers(): void {
        const snap = this.lastSpaceMembersSnapshot;
        if (snap && UUIDsEqual(snap.spaceId, this.activeSpaceId)) {
            this.applySpaceMembersResult(snap.spaceId, snap.membersRes, snap.chain, snap.userRows, snap.personRows);
        }
    }

    private applySpaceMembersResult(
        spaceId: string,
        membersRes: { Success?: boolean; ErrorMessage?: string; Results?: RawSpaceMemberRow[] } | undefined,
        chain: Array<{ id: string; name: string }>,
        userRows: Array<UserPhotoRow & { Email: string }>,
        personRows: Array<PersonPhotoRow & { Phone?: string | null }>,
    ): void {
        if (!membersRes?.Success || !membersRes.Results) {
            this.lastSpaceMembersSnapshot = null;
            LogError(`Failed to load members for space ${spaceId}: ${membersRes?.ErrorMessage ?? 'unknown error'}`);
            this.spaceMembers = [];
            this.headerTotalPeople = 0;
            this.headerStaffAvatars = [];
            this.headerOutsideAvatars = [];
            this.headerAudienceSummary = '';
            this.spaceAudienceBand = 'Team';
            return;
        }
        this.lastSpaceMembersSnapshot = { spaceId, membersRes, chain, userRows, personRows };
        const reached = nearestSeats(membersRes.Results, chain);
        const userEmailMap = new Map<string, string>();
        for (const u of userRows) userEmailMap.set(u.ID, u.Email || '');
        const userPhoneMap = new Map<string, string>();
        for (const p of personRows) {
            if (p.LinkedUserID && p.Phone) {
                userPhoneMap.set(NormalizeUUID(p.LinkedUserID), p.Phone);
            }
        }
        const photos = photosByUser(userRows, personRows);

        const activeSpace = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, spaceId)) ?? this.activeSpaceRecord;
        const spacePrivacyLevel: SpaceContactPrivacyLevel = isSpaceContactPrivacyLevel(
            activeSpace?.ContactPrivacyLevel,
        )
            ? activeSpace.ContactPrivacyLevel
            : 'Standard';
        const viewerUserId = this.currentUser?.ID ?? '';
        const viewerCanSeeTeamBand = this.effectiveCanSeeTeamSide;

        this.spaceMembers = reached.map(({ row: m, from, inherited, ownSeat }, _i, all) => {
            const isSelf = Boolean(viewerUserId && UUIDsEqual(m.UserID, viewerUserId));
            const name = (isSelf && this.profileDisplayNameOverride) ? this.profileDisplayNameOverride : (m.User || 'Member');
            const initials = name.split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
            const roleType = m.SpaceRoleTypeID
                ? CollaborationEngineBase.Instance.SpaceRoleTypeById(m.SpaceRoleTypeID)
                : null;
            const roleCode = roleType?.Code || 'member';
            const canContribute = roleType ? roleType.CanContribute : false;
            const rawEmail = userEmailMap.get(m.UserID) ?? m.UserEmail ?? '';
            const rawPhone = isSelf && this.profilePhoneOverride !== null
                ? this.profilePhoneOverride
                : (m.UserID ? (userPhoneMap.get(NormalizeUUID(m.UserID)) ?? '') : '');
            const projection = projectParticipantContactForViewer({
                targetUserId: m.UserID,
                viewerUserId,
                viewerCanSeeTeamBand,
                viewerIsMagicLink: Boolean(this.currentUser?.IsMagicLinkAnonymous),
                rawEmail,
                rawPhone,
                targetPreferences: isSelf ? this.contactPrivacyPrefs : createDefaultContactPrivacyPreferences(),
                memberHideContactEmailFromParticipants: Boolean(m.HideContactEmailFromParticipants),
                memberContactPrivacyMode: isContactPrivacyMode(m.ContactPrivacyMode)
                    ? m.ContactPrivacyMode
                    : 'Inherit',
                spaceContactPrivacyLevel: spacePrivacyLevel,
            });
            const contactHidden = projection.emailOptedOut || projection.phoneOptedOut;
            return {
                id: m.ID,
                userId: m.UserID,
                name,
                email: projection.email ?? '',
                phone: projection.phone ?? undefined,
                hideContactEmail: projection.emailOptedOut,
                hideContactPhone: projection.phoneOptedOut,
                contactPrivacyTooltip: contactHidden
                    ? 'Contact details hidden by member privacy preference'
                    : undefined,
                initials,
                avatarUrl: m.UserID ? photos.get(m.UserID.toLowerCase()) : undefined,
                roleName: roleType?.Name || m.SpaceRoleType || 'Member',
                roleCode,
                roleId: m.SpaceRoleTypeID || undefined,
                canContribute,
                band: m.Band || 'Team',
                status: m.Status || 'Active',
                joinedDate: this.formatDate(m.__mj_CreatedAt),
                inherited,
                source: inherited ? (m.Space || from.name || 'a parent space') : undefined,
                ownSeat: ownSeat ? this.ownSeatModel(ownSeat, all) : undefined,
                ...this.actionsFor(m, roleType, inherited, reached),
            };
        });

        const seats = summarizeSeats(this.spaceMembers);
        this.headerTotalPeople = seats.totalPeople;
        this.headerStaffAvatars = seats.staffAvatars;
        this.headerOutsideAvatars = seats.outsideAvatars;
        this.headerAudienceSummary = seats.audienceSummary;
        this.spaceAudienceBand = seats.audienceBand;
        // Re-decorate cached overview messages in memory with zero extra RunView!
        this.rebuildOverviewMessagesFromCache();
        if (this.activeTab === 'People') {
            void this.loadExistingDirectoryUsers();
        }
    }

    private async loadSpaceMembers(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const chain = accessChain(spaceId, this.rawSpaces.map(sp => ({
                ID: sp.ID,
                Name: sp.Name,
                ParentID: sp.ParentID ?? null,
                InheritsMembership: !!sp.InheritsMembership,
                ClosedAt: sp.ClosedAt,
                Status: CollaborationEngineBase.Instance.StatusReachForSpace(sp),
            })));
            if (chain.length === 0) chain.push({ id: spaceId, name: '' });
            const membersRes = await rv.RunView<RawSpaceMemberRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Members',
                ExtraFilter: `SpaceID IN (${chain.map(c => `'${c.id}'`).join(',')})`,
                ResultType: 'simple',
                MaxRows: 500,
            });

            if (!isCurrent()) return;
            if (!membersRes?.Success || !membersRes.Results) {
                this.applySpaceMembersResult(spaceId, membersRes, chain, [], []);
                return;
            }
            const reached = nearestSeats(membersRes.Results, chain);
            const userIds = [...new Set(reached.map(r => r.row.UserID).filter(Boolean))];
            const userRows: Array<UserPhotoRow & { Email: string }> = [];
            let personRows: Array<PersonPhotoRow & { Phone?: string | null }> = [];
            if (userIds.length > 0) {
                const userFilter = userIds.map(id => `'${id}'`).join(',');
                const [usersRes, peopleRes] = await rv.RunViews([
                    {
                        EntityName: 'MJ: Users',
                        ExtraFilter: `ID IN (${userFilter})`,
                        Fields: ['ID', 'Email', 'UserImageURL'],
                        ResultType: 'simple',
                        MaxRows: userIds.length,
                    },
                    {
                        EntityName: PEOPLE_ENTITY,
                        ExtraFilter: `LinkedUserID IN (${userFilter})`,
                        Fields: ['ID', 'LinkedUserID', 'PhotoURL', 'Phone'],
                        ResultType: 'simple',
                        MaxRows: userIds.length,
                    },
                ]);
                if (usersRes?.Success && usersRes.Results) {
                    userRows.push(...(usersRes.Results as Array<UserPhotoRow & { Email: string }>));
                } else if (usersRes && !usersRes.Success) {
                    LogError(`Error loading user emails and photos for space members: ${usersRes.ErrorMessage ?? 'unknown error'}`);
                }
                if (peopleRes?.Success && peopleRes.Results) {
                    personRows = peopleRes.Results as Array<PersonPhotoRow & { Phone?: string | null }>;
                } else if (peopleRes && !peopleRes.Success) {
                    LogError(`Member photos from People could not be read: ${peopleRes.ErrorMessage ?? 'unknown error'}`);
                }
            }
            if (!isCurrent()) return;
            this.applySpaceMembersResult(spaceId, membersRes, chain, userRows, personRows);
        } catch (err) {
            LogError('Error loading space members: ' + (err instanceof Error ? err.message : String(err)));
            if (isCurrent()) {
                this.spaceMembers = [];
                this.headerTotalPeople = 0;
                this.headerStaffAvatars = [];
                this.headerOutsideAvatars = [];
                this.headerAudienceSummary = '';
            }
        }
    }

    private detectFileKind(name: string, providerKey?: string, contentType?: string): FileKind {
        const url = (providerKey || '').toLowerCase();
        const lowerName = name.toLowerCase();
        if (url.includes('docs.google.com/document') || url.includes('word') || lowerName.endsWith('.docx') || lowerName.endsWith('.doc')) return 'doc';
        if (url.includes('docs.google.com/spreadsheets') || url.includes('excel') || lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) return 'xls';
        if (url.includes('docs.google.com/presentation') || url.includes('powerpoint') || lowerName.endsWith('.pptx') || lowerName.endsWith('.ppt')) return 'ppt';
        if (lowerName.endsWith('.pdf')) return 'pdf';
        if (lowerName.endsWith('.png') || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.svg') || (contentType && contentType.startsWith('image/'))) return 'img';
        if (lowerName.endsWith('.zip') || lowerName.endsWith('.tar') || lowerName.endsWith('.gz')) return 'zip';
        return 'doc';
    }

    /**
     * Resolves display labels for already-loaded `Task Assignments` rows in one batched `rv.RunViews([...])`
     * (skipping the query completely when no Person or User assignee IDs are present).
     */
    private async resolveTaskAssigneeLabels(rv: RunView, rows: TaskAssignmentRow[]): Promise<Map<string, string>> {
        if (rows.length === 0) return new Map();
        try {
            const md = this.ProviderToUse;
            const usersEntityId = md.EntityByName('MJ: Users')?.ID;
            const kindOf = (entityId: string): AssigneeKind => {
                if (usersEntityId && UUIDsEqual(entityId, usersEntityId)) return 'user';
                const entity = md.EntityByID(entityId);
                const people = 'MJ_BizApps_Common: People';
                return entity && (entity.Name === people || (entity.ParentChain ?? []).some(parent => parent.Name === people)) ? 'person' : null;
            };
            const idsOf = (kind: AssigneeKind) =>
                [...new Set(rows.filter(r => kindOf(r.AssigneeEntityID) === kind && isValidUuid(r.AssigneeRecordID)).map(r => r.AssigneeRecordID))];
            const personIds = idsOf('person');
            const userIds = idsOf('user');
            const lookupQueries: Array<{
                EntityName: string;
                ExtraFilter: string;
                Fields: string[];
                ResultType: 'simple';
            }> = [];
            let personIdx = -1;
            let userIdx = -1;
            if (personIds.length > 0) {
                personIdx = lookupQueries.length;
                lookupQueries.push({
                    EntityName: 'MJ_BizApps_Common: People',
                    ExtraFilter: `ID IN (${personIds.map(id => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'DisplayName', 'FirstName', 'LastName'],
                    ResultType: 'simple',
                });
            }
            if (userIds.length > 0) {
                userIdx = lookupQueries.length;
                lookupQueries.push({
                    EntityName: 'MJ: Users',
                    ExtraFilter: `ID IN (${userIds.map(id => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'FirstLast', 'Name'],
                    ResultType: 'simple',
                });
            }
            const lookupResults = lookupQueries.length > 0 ? await rv.RunViews(lookupQueries) : [];
            const person = new Map<string, string>();
            if (personIdx >= 0) {
                const peopleRes = lookupResults[personIdx];
                for (const p of (peopleRes?.Results ?? []) as { ID: string; DisplayName?: string | null; FirstName?: string | null; LastName?: string | null }[]) {
                    const name = p.DisplayName || [p.FirstName, p.LastName].filter(Boolean).join(' ');
                    if (name) person.set(p.ID.toLowerCase(), name);
                }
            }
            const user = new Map<string, string>();
            if (userIdx >= 0) {
                const usersRes = lookupResults[userIdx];
                for (const u of (usersRes?.Results ?? []) as { ID: string; FirstLast?: string | null; Name?: string | null }[]) {
                    const name = u.FirstLast || u.Name;
                    if (name) user.set(u.ID.toLowerCase(), name);
                }
            }
            return taskAssigneeLabels(rows, kindOf, { person, user });
        } catch (err) {
            LogError('Error loading task assignees: ' + (err instanceof Error ? err.message : String(err)));
            return new Map();
        }
    }

    private formatDate(isoStr: string): string {
        return formatDateLocale(isoStr);
    }

    /** Whether the user holds an Active outside (Shared band) seat on the space shown. */
    private isOutsideUser(userId: string): boolean {
        return this.spaceMembers.some((m) => m.status === 'Active' && m.band === 'Shared' && UUIDsEqual(m.userId, userId));
    }

    /** The photo of a person who holds a seat on the space shown, whatever the seat's status. */
    private photoOfUser(userId: string): string | undefined {
        return this.spaceMembers.find((m) => !!m.avatarUrl && UUIDsEqual(m.userId, userId))?.avatarUrl;
    }

    public onInviteClicked(): void {
        this.onTabSelectRequested('People');
        setTimeout(() => this.spacePeopleRef?.FocusInvite(), 0);
    }

    public onNewClicked(): void {
        if (!this.hasTab('Work')) return;
        this.onTabSelectRequested('Work');
    }

    public override ngOnInit(): void {
        super.ngOnInit();
        this.isStandaloneMode = readStandaloneModePreference(UserInfoEngine.Instance);
        this.pageWidth = UserInfoEngine.Instance.GetSetting(PAGE_WIDTH_PREFERENCE_KEY) === 'full' ? 'full' : 'center';
        queueMicrotask(() => {
            if (this.isLoading) {
                this.NotifyLoadStarted();
            }
        });
        const params = this.GetQueryParams();
        if (params['tab']) {
            this.activeTab = tabIdFromUrl(params['tab']);
        }
        this.activeAppSub?.unsubscribe();
        this.activeAppSub = this.navigationService?.AppManager?.ActiveApp?.subscribe(() => {
            this.RefreshView();
        }) ?? null;
        this.syncStateWithAgent();
        void this.loadRealData();
    }

    public override ngOnDestroy(): void {
        this.destroyed = true;
        clearSpaceMeetingsCache();
        this.assistantTurnGeneration += 1;
        this.clearAssistantPollTimer();
        this.activeAppSub?.unsubscribe();
        this.activeAppSub = null;
        super.ngOnDestroy();
    }

    public async GetResourceDisplayName(_data?: ResourceData): Promise<string> {
        return this.spaceTitle || 'Spaces';
    }

    public async GetResourceIconClass(_data?: ResourceData): Promise<string> {
        return 'fa-solid fa-people-group';
    }

    private _pendingQueryParams: Record<string, string> | null = null;

    /** The deep links being applied: a link whose space is still being read loses to a newer link. */
    private readonly deepLinkReads = new LatestOnly();

    /**
     * Reacts to query param updates from back/forward or external deep links.
     */
    protected override OnQueryParamsChanged(params: Record<string, string>, _source: 'popstate' | 'deeplink'): void {
        if (this.rawSpaces.length === 0) {
            this._pendingQueryParams = params;
            this.RefreshView();
            return;
        }

        void this.applyQueryParams(params);
    }

    private async applyQueryParams(params: Record<string, string>): Promise<void> {
        if (params['view']) {
            this.activeView = params['view'];
        }

        if (params['workView'] === 'wbs' || params['workView'] === 'list' || params['workView'] === 'kanban' || params['workView'] === 'gantt') {
            this.workViewMode = params['workView'];
            this.dec11TasksViewMode =
                params['workView'] === 'kanban'
                    ? 'board'
                    : params['workView'] === 'gantt'
                      ? 'timeline'
                      : 'list';
        } else if (params['workView'] === 'priorities') {
            this.workSubMode = 'priorities';
            this.dec11TasksViewMode = 'priorities';
        }

        if (params['tab']) {
            this.activeTab = tabIdFromUrl(params['tab']);
        }

        if (params['conv'] && isValidUuid(params['conv'])) {
            const prevConvId = this.activeConversationId;
            this._pendingConvId = params['conv'];
            const match = this.visibleSpaceConversations.find(c => UUIDsEqual(c.id, params['conv']));
            if (match) {
                // Applied: the next selection must not bring this conversation back
                this._pendingConvId = null;
                this.activeConversationId = params['conv'];
                this.chatAudienceBand = match.band === 'Team' ? 'Team' : 'Shared';
                if (this.activeSpaceId && !UUIDsEqual(prevConvId, params['conv'])) {
                    // Back and forward change the conversation in the URL: the Overview's messages follow it, so the new band
                    // is never shown over the previous conversation's messages
                    void this.loadOverviewMessages(params['conv'], this.currentSelection());
                    void this.loadSpaceChatHostRules(this.activeSpaceId, params['conv']);
                    void this.loadConversationSourceReceipts(this.activeSpaceId, params['conv'], this.currentSelection());
                }
            }
        }

        const requestedSpace = params['space'] && isValidUuid(params['space']) ? params['space'] : null;
        // The read below can be slow. If the person picks another space or follows another link meanwhile, this link opens nothing
        const linkIsNewest = this.deepLinkReads.Begin();
        const selectionAtStart = this.selectSpaceRequestId;
        // A linked space past the loaded page is read by its id (with the parents its rules are worked out along), not swapped for another
        const resolved = await resolveDeepLinkedSpace(requestedSpace, this.rawSpaces, this._loadedSpaceId, (id) => this.readSpaceById(id));
        if (!linkIsNewest() || this.selectSpaceRequestId !== selectionAtStart) return;
        if (resolved.added.length > 0) {
            const addedIds = new Set(resolved.added.map((row) => NormalizeUUID(row.ID)));
            this.rawSpaces = [...this.rawSpaces.filter((sp) => !addedIds.has(NormalizeUUID(sp.ID))), ...resolved.added];
            this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
        }
        const targetSpaceId = resolved.targetId;

        let selectedSpace = false;
        if (targetSpaceId && !UUIDsEqual(targetSpaceId, this._loadedSpaceId)) {
            selectedSpace = true;
            await this.selectSpaceInternal(targetSpaceId);
        }

        // A tab the type or another app contributed can only be resolved once the space's tabs are built
        if (this.spaceTabModel) {
            const named = params['tab'] ? resolveTabId(this.spaceTabModel, params['tab']) : null;
            if (named) this.activeTab = named;
            else if (!resolveTabId(this.spaceTabModel, this.activeTab)) this.activeTab = 'Overview';
            // A link to a tab the space doesn't have: the URL says the tab that opened
            if (params['tab'] && !named) this.UpdateQueryParams({ tab: this.activeTab.toLowerCase() });
        }

        if (!selectedSpace && this.activeTab === 'Notes' && this.activeSpaceId) {
            void this.loadSpaceNotes(this.activeSpaceId, this.currentSelection());
        }

        if (params['item'] && isValidUuid(params['item'])) {
            const alreadyShowing =
                this.isDrawerOpen && this.selectedItemId && UUIDsEqual(this.selectedItemId, params['item']);
            this.selectedItemId = params['item'];
            this.isDrawerOpen = true;
            if (!alreadyShowing) {
                void this.showPreviewFor(params['item']);
            }
        } else if (this.isDrawerOpen && this.spaceTabModel) {
            // Back to a URL with no item: the drawer closes, and shows nothing of the item it held
            this.isDrawerOpen = false;
            this.selectedItemId = null;
            this.previewRecentUses = [];
        }

        if (this.activeTab === 'Settings' && !this.showsSettings) {
            this.activeTab = 'Overview';
            this.UpdateQueryParams({ tab: 'overview' });
        }

        this.syncStateWithAgent();
        this.RefreshView();
    }

    private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

    /** The Active Spaces pill on Home: the directory of spaces is on Home itself, so it takes the person to its search box. */
    public onHomeSpacesRequested(): void {
        const search = (this.elementRef.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.home-search-input');
        search?.scrollIntoView({ block: 'center' });
        search?.focus();
    }

    public onTabSelectRequested(tabId: string): void {
        this.activeView = 'space';
        this.isDocEditorOpen = false;
        this.activeDocModel = null;
        this.activeDocSpaceItemId = null;
        if (tabId === 'Settings' && !this.showsSettings) {
            tabId = 'Overview';
            SharedService.Instance.CreateSimpleNotification('You do not have permission to configure this space.', 'warning', 3000);
        }
        this.setTab(tabId);
        if (this.activeTab === 'Notes' && this.activeSpaceId) {
            void this.loadSpaceNotes(this.activeSpaceId, this.currentSelection());
        }
        if (this.activeTab === 'People') {
            void this.loadExistingDirectoryUsers();
        }
        this.settingsSaveSuccess = '';
        this.settingsInfoMessage = '';
        // The URL names the tab that opened, which is the Overview when the type has no such tab
        this.UpdateQueryParams({ view: 'space', tab: this.activeTab.toLowerCase() });
        this.syncStateWithAgent();
        this.RefreshView();
    }

    public onWorkViewModeChanged(mode: string): void {
        if (mode === 'wbs' || mode === 'list' || mode === 'kanban' || mode === 'gantt') {
            this.workViewMode = mode;
            this.dec11TasksViewMode =
                mode === 'kanban'
                    ? 'board'
                    : mode === 'gantt'
                      ? 'timeline'
                      : 'list';
            this.UpdateQueryParams({ workView: mode });
            this.RefreshView();
        }
    }

    /** Opens a task of the space shown in the task drawer. */
    public onTaskDoubleClicked(taskId: string): void {
        if (!taskId) return;
        this.drawerTaskId = taskId;
        void this.loadDrawerTaskComments(taskId);
        this.RefreshView();
    }

    /**
     * A task clicked on My tasks opens the space it is filed in, on its Work tab, as a row of Home's Open tasks does. A task filed
     * in more than one space opens the first by name, Home's order. One not filed in a space the person reaches says so.
     */
    public async onMyTaskSelected(taskId: string): Promise<void> {
        if (!taskId || !isValidUuid(taskId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const md = this.ProviderToUse;
            const tasksEntityInfo = md.EntityByName('MJ_BizApps_Tasks: Tasks');
            if (!tasksEntityInfo) return;
            const candidates = [
                `'${taskId}'`,
                `'${taskId.toUpperCase()}'`,
                `'ID|${taskId}'`,
                `'ID|${taskId.toUpperCase()}'`,
            ].join(', ');
            const res = await rv.RunView<{ SpaceID: string; RecordID: string }>({
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                ExtraFilter: `RecordID IN (${candidates}) AND (EntityID = '${tasksEntityInfo.ID}' OR Entity = 'MJ_BizApps_Tasks: Tasks')`,
                Fields: ['SpaceID', 'RecordID'],
                ResultType: 'simple',
                MaxRows: 50,
            });
            if (!res.Success) {
                LogError(`Failed to find the space of task ${taskId}: ${res.ErrorMessage ?? 'unknown error'}`);
                SharedService.Instance.CreateSimpleNotification("That task's space couldn't be read.", 'error', 5000);
                return;
            }
            const spaceId = chooseTaskSpace(res.Results ?? [], this.rawSpaces);
            if (!spaceId) {
                SharedService.Instance.CreateSimpleNotification("That task isn't filed in a space you can open here.", 'warning', 5000);
                return;
            }
            this.openSpaceOnTab(spaceId, 'Work');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error opening the space of a task: ' + msg);
            SharedService.Instance.CreateSimpleNotification("That task's space couldn't be opened: " + msg, 'error', 5000);
        }
    }

    public onOpenMeetingRecord(meeting: SpaceMeetingCardItem): void {
        if (!meeting?.ID || !this.canSeeTeamSide) return;
        SharedService.Instance.OpenEntityRecord('MJ_BizApps_Tasks: Meetings', CompositeKey.FromID(meeting.ID));
    }

    public onOpenMeetingFollowUpTask(taskId: string): void {
        const cleanId = (taskId ?? '').trim();
        if (!cleanId) return;
        this.setTab('Work');
        this.UpdateQueryParams({ tab: 'work' });
        this.onTaskDoubleClicked(cleanId);
    }

    public async onCreateSpaceMeeting(draft: NewSpaceMeetingDraft, instance: ContributedMeetingTabInstance | null): Promise<void> {
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        if (!spaceId || !this.effectiveCanAddHere || this.isSpaceClosed || this.isClientPreview) {
            instance?.failSchedule?.('You do not have permission to schedule meetings in this space.');
            return;
        }
        const safeVisibility: NewSpaceMeetingDraft['Visibility'] =
            this.effectiveCanSeeTeamSide && !this.isClientPreview ? draft.Visibility : 'Standard';
        try {
            let resolvedJoinUrl = sanitizeMeetingJoinUrl(draft.VideoJoinURL);
            let calendarSyncedByBridge = false;
            let icsFallbackAvailable = true;
            let deferredToPostCreate = false;
            if (!resolvedJoinUrl && this.calendarPrefs.outlookConnected && this.calendarPrefs.teamsAutoLink && this.currentUser) {
                try {
                    const provisioned = await invokeCollaborationCalendarOperation<
                        ProvisionMeetingJoinLinkInput,
                        ProvisionMeetingLinkResult
                    >(
                        PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
                        {
                            SpaceID: spaceId,
                            TimeZone: draft.TimeZone,
                            MeetingTitle: draft.Name,
                            StartsAtIso: draft.StartsAt,
                            EndsAtIso: draft.EndsAt,
                        },
                        this.ProviderToUse,
                        this.currentUser,
                    );
                    if (provisioned?.joinUrl) {
                        resolvedJoinUrl = sanitizeMeetingJoinUrl(provisioned.joinUrl);
                    }
                    if (provisioned?.calendarSynced) {
                        calendarSyncedByBridge = true;
                    }
                    if (provisioned?.icsFallbackAvailable === false) {
                        icsFallbackAvailable = false;
                    }
                    if (provisioned?.deferredToPostCreate === true) {
                        deferredToPostCreate = true;
                    }
                } catch (provErr) {
                    LogError(
                        'Teams auto-link provisioning fallback to manual/.ics: ' +
                            (provErr instanceof Error ? provErr.message : String(provErr)),
                    );
                }
            }
            if (this.destroyed || !isCurrent()) return;

            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceMeeting({
                SpaceID: spaceId,
                Name: draft.Name,
                Description: draft.Description || null,
                StartsAt: draft.StartsAt,
                EndsAt: draft.EndsAt,
                TimeZone: draft.TimeZone,
                LocationType: draft.LocationType,
                Location: draft.Location || null,
                VideoJoinURL: resolvedJoinUrl,
                Visibility: safeVisibility,
            });
            if (this.destroyed || !isCurrent()) {
                invalidateSpaceMeetingsCache(spaceId);
                return;
            }
            if (!res.Success) {
                const msg = res.ErrorMessage || 'Could not schedule the meeting.';
                LogError('Failed to create space meeting: ' + msg);
                instance?.failSchedule?.(msg);
                this.RefreshView();
                return;
            }
            if (res.MeetingID && draft.AgendaItems?.length) await this.saveNewMeetingAgenda(res.MeetingID, draft.AgendaItems);
            if (this.destroyed || !isCurrent()) {
                invalidateSpaceMeetingsCache(spaceId);
                return;
            }
            if (res.MeetingID) {
                const invitedCount = await this.saveNewMeetingAttendees(res.MeetingID, { ...draft, Visibility: safeVisibility });
                if (
                    deferredToPostCreate &&
                    !resolvedJoinUrl &&
                    !calendarSyncedByBridge &&
                    this.calendarPrefs.outlookConnected &&
                    this.calendarPrefs.teamsAutoLink &&
                    this.currentUser &&
                    !this.destroyed &&
                    isCurrent()
                ) {
                    try {
                        const synced = await invokeCollaborationCalendarOperation<
                            ProvisionMeetingJoinLinkInput,
                            ProvisionMeetingLinkResult
                        >(
                            PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
                            {
                                SpaceID: spaceId,
                                MeetingID: res.MeetingID,
                                TimeZone: draft.TimeZone,
                                MeetingTitle: draft.Name,
                                StartsAtIso: draft.StartsAt,
                                EndsAtIso: draft.EndsAt,
                            },
                            this.ProviderToUse,
                            this.currentUser,
                        );
                        if (synced?.joinUrl) {
                            resolvedJoinUrl = sanitizeMeetingJoinUrl(synced.joinUrl);
                        }
                        if (synced?.calendarSynced) {
                            calendarSyncedByBridge = true;
                        }
                        if (synced?.icsFallbackAvailable === false) {
                            icsFallbackAvailable = false;
                        }
                    } catch (syncErr) {
                        LogError(
                            'Canonical meeting calendar sync fallback to manual/.ics: ' +
                                (syncErr instanceof Error ? syncErr.message : String(syncErr)),
                        );
                    }
                }
                if (draft.SendCalendarInvites !== false && !this.destroyed && isCurrent()) {
                    void this.dispatchMeetingCalendarInvite(
                        spaceId,
                        res.MeetingID,
                        { ...draft, Visibility: safeVisibility },
                        resolvedJoinUrl,
                        invitedCount,
                        { calendarSynced: calendarSyncedByBridge, icsFallbackAvailable },
                    );
                }
            }
            if (this.destroyed || !isCurrent()) {
                invalidateSpaceMeetingsCache(spaceId);
                return;
            }
            instance?.completeSchedule?.();
            this.allPreloadedSpaceMeetings = null;
            this.preloadedSpaceMeetingsSpaceId = null;
            invalidateSpaceMeetingsCache(spaceId);
            await instance?.loadForSpace?.(spaceId);
            if (this.destroyed || !isCurrent()) return;
            await this.loadSpaceItems(spaceId, isCurrent);
            if (!this.destroyed && isCurrent()) this.RefreshView();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error creating space meeting: ' + msg);
            if (!this.destroyed && isCurrent()) {
                instance?.failSchedule?.(msg);
                this.RefreshView();
            }
        }
    }

    /** Resolves invited space members from the Schedule Meeting audience picker and persists MJ_BizApps_Tasks: Meeting Attendees rows. */
    private async saveNewMeetingAttendees(meetingId: string, draft: NewSpaceMeetingDraft): Promise<number> {
        if (!isValidUuid(meetingId) || !this.currentUser) return 0;
        const activeMembers = this.spaceMembers.filter((m) => m.status === 'Active');
        let invited = activeMembers;
        if (draft.Visibility === 'Private' || draft.Audience === 'staff') {
            invited = activeMembers.filter((m) => m.band === 'Team');
        } else if (draft.Audience?.startsWith('g:')) {
            const groupId = draft.Audience.slice(2);
            const group = this.dec11SpaceSubTeams.find((g) => UUIDsEqual(g.id, groupId) || g.id === groupId);
            if (group) {
                invited = activeMembers.filter((m) => group.memberUserIds.some((uid) => UUIDsEqual(uid, m.userId)));
            }
        }
        const userIds = invited.map((m) => m.userId).filter((id) => isValidUuid(id));
        if (userIds.length === 0) return 0;

        let savedCount = 0;
        try {
            const personByUser = await ResolvePersonIDsForUsers(
                userIds,
                this.ProviderToUse,
                this.currentUser,
                { ActiveOnly: true },
            );
            for (const member of invited) {
                const personId = personByUser.get(member.userId.toLowerCase());
                if (!personId) continue;
                try {
                    const attendee = await this.ProviderToUse.GetEntityObject<mjBizAppsTasksMeetingAttendeeEntity>(
                        'MJ_BizApps_Tasks: Meeting Attendees',
                        this.currentUser,
                    );
                    attendee.NewRecord();
                    attendee.MeetingID = meetingId;
                    attendee.PersonID = personId;
                    attendee.Role = this.currentUser && UUIDsEqual(member.userId, this.currentUser.ID) ? 'Organizer' : 'Required';
                    attendee.ResponseStatus = this.currentUser && UUIDsEqual(member.userId, this.currentUser.ID) ? 'Accepted' : 'None';
                    if (await attendee.Save()) savedCount += 1;
                } catch (err) {
                    LogError('Failed to save meeting attendee: ' + (err instanceof Error ? err.message : String(err)));
                }
            }
        } catch (err) {
            LogError('Failed to resolve meeting attendee Person records: ' + (err instanceof Error ? err.message : String(err)));
        }
        return savedCount;
    }

    /** Publishes a space meeting notice and downloads an RFC 5545 .ics calendar invite when SendCalendarInvites is enabled and not already synced by the calendar bridge. */
    private async dispatchMeetingCalendarInvite(
        spaceId: string,
        meetingId: string,
        draft: NewSpaceMeetingDraft,
        joinUrl: string | null,
        invitedCount: number,
        syncState?: { calendarSynced: boolean; icsFallbackAvailable: boolean },
    ): Promise<void> {
        if (!this.currentUser) return;
        const band: SpaceBand = draft.Visibility === 'Private' || draft.Audience === 'staff' ? 'Team' : 'Shared';
        try {
            await invokeCollaborationNotificationOperation<PublishSpaceNoticeEventInput, PublishSpaceNoticeEventResult>(
                PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Band: band,
                    EventKind: 'Announcement',
                    Title: `Meeting scheduled: ${draft.Name}`,
                    Body: `${formatDateTime(draft.StartsAt)}${draft.Location ? ` · ${draft.Location}` : joinUrl ? ' · Online' : ''}`,
                    TargetRecordID: `ID|${meetingId}`,
                },
                this.ProviderToUse,
                this.currentUser,
            );
        } catch (err) {
            LogError('Failed to publish meeting invite notice: ' + (err instanceof Error ? err.message : String(err)));
        }
        const suffix = invitedCount > 0 ? ` for ${invitedCount} ${invitedCount === 1 ? 'person' : 'people'}` : '';
        if (syncState?.calendarSynced) {
            this.toasts.Show(
                syncState.icsFallbackAvailable
                    ? `Calendar event synced${suffix}`
                    : `Calendar event created${suffix}; check your calendar before sending another invite`,
            );
            return;
        }
        if (syncState?.icsFallbackAvailable === false) {
            this.toasts.Show(`Meeting scheduled${suffix}; automatic calendar invite fallback is disabled`);
            return;
        }
        try {
            if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
                const ics = buildMeetingIcsContent({
                    ID: meetingId,
                    Name: draft.Name,
                    Description: draft.Description || null,
                    StartsAt: draft.StartsAt,
                    EndsAt: draft.EndsAt,
                    Status: 'Scheduled',
                    TimeZone: draft.TimeZone,
                    LocationType: draft.LocationType,
                    Location: draft.Location || null,
                    VideoJoinURL: joinUrl,
                    Visibility: draft.Visibility,
                    SpaceID: spaceId,
                });
                const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `${draft.Name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'meeting'}.ics`;
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
        } catch (err) {
            LogError('Failed to generate calendar invite .ics: ' + (err instanceof Error ? err.message : String(err)));
        }
        this.toasts.Show(`Calendar invite (.ics) downloaded${suffix}`);
    }

    /** Saves the agenda lines typed when scheduling, in order. A line that fails is reported; the meeting stays scheduled. */
    private async saveNewMeetingAgenda(meetingId: string, lines: ReadonlyArray<string>): Promise<void> {
        let failed = 0;
        for (const [i, line] of lines.entries()) {
            try {
                const item = await this.ProviderToUse.GetEntityObject<mjBizAppsTasksMeetingAgendaItemEntity>(
                    'MJ_BizApps_Tasks: Meeting Agenda Items',
                    this.currentUser ?? undefined,
                );
                item.NewRecord();
                item.MeetingID = meetingId;
                item.Sequence = i + 1;
                item.Name = line;
                item.Status = 'Planned';
                if (!(await item.Save())) {
                    failed += 1;
                    LogError('Failed to save an agenda item: ' + (item.LatestResult?.CompleteMessage ?? 'the save was refused'));
                }
            } catch (err) {
                failed += 1;
                LogError('Failed to save an agenda item: ' + (err instanceof Error ? err.message : String(err)));
            }
        }
        if (failed > 0) {
            SharedService.Instance.CreateSimpleNotification(`The meeting was scheduled, but ${failed} agenda item${failed === 1 ? '' : 's'} could not be saved.`, 'warning', 5000);
        }
    }

    public async onOpenMeetingChat(meeting: SpaceMeetingCardItem): Promise<void> {
        if (!meeting?.ID) return;
        const targetSpaceId = (meeting.SpaceID ?? '').trim() || this.activeSpaceId;
        const isCurrent = this.currentSelection();
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.EnsureMeetingSpaceChat({
                SpaceID: targetSpaceId,
                MeetingID: meeting.ID,
                MeetingName: meeting.Name,
                Visibility: meeting.Visibility,
            });
            if (!res.Success || !res.ConversationID) {
                const msg = res.ErrorMessage || 'Could not open the meeting chat.';
                LogError('Failed to ensure meeting space chat: ' + msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
                return;
            }
            if (!isCurrent()) return;
            if (!UUIDsEqual(targetSpaceId, this.activeSpaceId)) {
                this.activeView = 'space';
                this.activeTab = 'Chat';
                this.activeConversationId = res.ConversationID;
                await this.selectSpaceInternal(targetSpaceId);
                if (UUIDsEqual(this.activeSpaceId, targetSpaceId)) {
                    this.activeConversationId = res.ConversationID;
                    this.setTab('Chat');
                    this.UpdateQueryParams({ view: 'space', space: targetSpaceId, tab: 'chat', conv: res.ConversationID });
                    await this.loadSpaceChatHostRules(targetSpaceId, res.ConversationID);
                    this.syncStateWithAgent();
                    this.RefreshView();
                }
                return;
            }
            await this.loadSpaceConversations(targetSpaceId, isCurrent, res.ConversationID);
            if (!isCurrent()) return;
            this.activeConversationId = res.ConversationID;
            this.setTab('Chat');
            this.UpdateQueryParams({ tab: 'chat', conv: res.ConversationID });
            await this.loadSpaceChatHostRules(targetSpaceId, res.ConversationID);
            if (!isCurrent()) return;
            this.syncStateWithAgent();
            this.RefreshView();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error opening meeting chat: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Failed to open meeting chat: ' + msg, 'error', 5000);
        }
    }

    public onSpaceOpenRequested(spaceId: string): void {
        this.activeView = 'space';
        this.activeTab = 'Overview';
        void this.selectSpaceInternal(spaceId);
        this.UpdateQueryParams({ view: 'space', space: spaceId, tab: 'overview', conv: null, item: null });
    }

    public onBreadcrumbSelected(crumb: BreadcrumbItem): void {
        if (crumb.spaceId) {
            this.onSpaceOpenRequested(crumb.spaceId);
        } else if (crumb.label === 'Spaces') {
            this.onBackToSpacesRequested();
        }
    }

    public onSpaceToggleRequested(node: RailSpaceNode): void {
        const found = this.spaces.find(s => UUIDsEqual(s.id, node.id));
        if (found) {
            found.isExpanded = !found.isExpanded;
            this.RefreshView();
        }
    }

    public onNavSelectRequested(view: string): void {
        this.activeView = view;
        this.UpdateQueryParams({ view, space: view === 'space' ? this.activeSpaceId : null });
        this.syncStateWithAgent();
        this.RefreshView();
    }

    public onOpenLibraryRequested(): void {
        this.onTabSelectRequested('Library');
    }

    public onOpenChatRequested(): void {
        this.setTab('Chat');
        const item = this.spaceConversations.find(c => UUIDsEqual(c.id, this.activeConversationId));
        // With no conversation open the band stays what it was: "no conversation" is not Shared
        if (item) this.chatAudienceBand = item.band === 'Team' ? 'Team' : 'Shared';
        this.UpdateQueryParams({ tab: this.activeTab.toLowerCase(), conv: this.activeConversationId || null });
        this.RefreshView();
    }

    public onSpaceConversationSelected(convId: string): void {
        this.activeView = 'space';
        this.activeConversationId = convId;
        this.chatCitations = [];
        this.clearConversationSourceReceipts();
        const item = this.spaceConversations.find(c => UUIDsEqual(c.id, convId));
        // A conversation the list doesn't hold says nothing of its band: the band stays what it was
        if (item) this.chatAudienceBand = item.band === 'Team' ? 'Team' : 'Shared';
        this.setTab('Chat');
        this.UpdateQueryParams({ view: 'space', tab: this.activeTab.toLowerCase(), conv: convId });
        void this.loadSpaceChatHostRules(this.activeSpaceId, convId);
        void this.loadConversationSourceReceipts(this.activeSpaceId, convId, this.currentSelection());
        this.syncStateWithAgent();
        this.RefreshView();
    }

    public onBackToSpacesRequested(): void {
        this.activeView = 'home';
        this.isDocEditorOpen = false;
        this.activeDocModel = null;
        this.activeDocSpaceItemId = null;
        if (this.isArtifactSlideoverOpen) {
            this.closeArtifactSlideover();
        }
        this.UpdateQueryParams({ view: 'home', conv: null });
        this.syncStateWithAgent();
        this.RefreshView();
    }

    public onItemSelected(item: ItemCardModel | ItemRowModel): void {
        const matchedRow = this.libraryRows.find((r) => UUIDsEqual(r.id, item.id));
        if (matchedRow && isMarkdownArtifactRow(matchedRow)) {
            void this.openSpaceDocEditor(matchedRow);
            void this.recordSpaceItemOpen(item.id);
            return;
        }
        const artifactId = item.artifactId || matchedRow?.artifactId;
        if (artifactId) {
            this.openArtifactSlideover({ artifactId, title: item.title || matchedRow?.name });
            void this.recordSpaceItemOpen(item.id);
            return;
        }
        // A space whose type has no Library has no drawer to open
        if (!this.hasTab('Library')) return;
        this.selectedItemId = item.id;
        this.isDrawerOpen = true;
        this.setTab('Library');
        this.UpdateQueryParams({ tab: 'library', item: item.id });
        void this.showPreviewFor(item.id);
        this.RefreshView();
    }

    public onRowSelected(row: LibraryRowModel): void {
        if (isMarkdownArtifactRow(row)) {
            void this.openSpaceDocEditor(row);
            void this.recordSpaceItemOpen(row.id);
            return;
        }
        if (row.artifactId) {
            this.openArtifactSlideover({ artifactId: row.artifactId, title: row.name });
            void this.recordSpaceItemOpen(row.id);
            return;
        }
        this.selectedItemId = row.id;
        this.isDrawerOpen = true;
        this.UpdateQueryParams({ item: row.id });
        void this.showPreviewFor(row.id);
        this.RefreshView();
    }

    private readonly previewReads = new LatestOnly();

    /** Fills the drawer for one item: what it is, who can see it, and who has used it. Whatever the last item showed is dropped first. */
    private formatPreviewExcerpt(rawText: string): string[] {
        const cleaned = rawText
            .replace(/\r\n/g, '\n')
            .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?/g, '').trim())
            .replace(/^#{1,6}\s+/gm, '')
            .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
            .trim();
        if (!cleaned) return [];
        const clipped = cleaned.length > 1200 ? `${cleaned.slice(0, 1200).trimEnd()}…` : cleaned;
        return clipped
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean)
            .slice(0, 6);
    }

    private async showPreviewFor(itemId: string): Promise<void> {
        const isLatest = this.previewReads.Begin();
        this.previewRecentUses = [];
        this.previewParagraphs = [];
        this.previewOpenedLabel = '';
        this.previewResolvedArtifactId = null;
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, itemId));
        this.previewMeta = row ? `${row.who} · ${row.when}` : '';
        this.previewBandLabel = row?.band === 'Team' ? 'Team only' : 'Shared';
        this.previewAudienceSub = row?.band === 'Team'
            ? 'Only the team can see this'
            : `${this.headerTotalPeople} ${this.headerTotalPeople === 1 ? 'person' : 'people'} can see this`;
        if (!row || !isValidUuid(itemId)) {
            this.isLoadingPreview = false;
            return;
        }
        this.previewResolvedArtifactId = row.artifactId ?? null;
        this.isLoadingPreview = true;
        this.RefreshView();
        try {
            const rv = new RunView(this.RunViewToUse);
            await guardedLoad(
                () => isLatest() && !!this.selectedItemId && UUIDsEqual(this.selectedItemId, itemId),
                async () => {
                    const queries: Array<{
                        EntityName: string;
                        ExtraFilter: string;
                        OrderBy?: string;
                        Fields?: string[];
                        ResultType: 'simple';
                        MaxRows: number;
                    }> = [
                        {
                            EntityName: 'MJ_BizApps_Collaboration: Item Uses',
                            ExtraFilter: `ItemID = '${itemId}'`,
                            OrderBy: 'UsedAt DESC',
                            ResultType: 'simple',
                            MaxRows: 10,
                        },
                    ];
                    let verIdx = -1;
                    let fileIdx = -1;
                    let artIdx = -1;
                    if (row.artifactVersionId && isValidUuid(row.artifactVersionId)) {
                        verIdx = queries.length;
                        queries.push({
                            EntityName: 'MJ: Artifact Versions',
                            ExtraFilter: `ID = '${row.artifactVersionId}'`,
                            Fields: ['ID', 'ArtifactID', 'Content', 'Description', 'FileName', 'MimeType', 'ContentMode'],
                            ResultType: 'simple',
                            MaxRows: 1,
                        });
                    } else if (row.artifactId && isValidUuid(row.artifactId)) {
                        verIdx = queries.length;
                        queries.push({
                            EntityName: 'MJ: Artifact Versions',
                            ExtraFilter: `ArtifactID = '${row.artifactId}'`,
                            OrderBy: 'VersionNumber DESC',
                            Fields: ['ID', 'ArtifactID', 'Content', 'Description', 'FileName', 'MimeType', 'ContentMode'],
                            ResultType: 'simple',
                            MaxRows: 1,
                        });
                    }
                    if (row.fileId && isValidUuid(row.fileId)) {
                        fileIdx = queries.length;
                        queries.push({
                            EntityName: 'MJ: Files',
                            ExtraFilter: `ID = '${row.fileId}'`,
                            Fields: ['ID', 'Name', 'Description', 'ContentType'],
                            ResultType: 'simple',
                            MaxRows: 1,
                        });
                    }
                    if (row.artifactId && isValidUuid(row.artifactId)) {
                        artIdx = queries.length;
                        queries.push({
                            EntityName: ARTIFACTS_ENTITY_NAME,
                            ExtraFilter: `ID = '${row.artifactId}'`,
                            Fields: ['ID', 'Name', 'Description'],
                            ResultType: 'simple',
                            MaxRows: 1,
                        });
                    }
                    const batch = await rv.RunViews(queries);
                    return { batch, verIdx, fileIdx, artIdx };
                },
                ({ batch, verIdx, fileIdx, artIdx }) => {
                    const usesRes = batch[0] as {
                        Success?: boolean;
                        ErrorMessage?: string;
                        Results?: Array<{ ID: string; UserID: string; User?: string; UsedAt: string; Kind: string }>;
                    };
                    if (usesRes?.Success) {
                        const uses = usesRes.Results ?? [];
                        this.previewRecentUses = uses.slice(0, 5).map((use) => ({
                            id: use.ID,
                            text: `${this.currentUser && UUIDsEqual(use.UserID, this.currentUser.ID) ? 'You' : (use.User || 'Someone')} opened this`,
                            timestamp: formatDateTime(use.UsedAt),
                        }));
                        const myLastUse = this.currentUser
                            ? uses.find((u) => UUIDsEqual(u.UserID, this.currentUser!.ID))
                            : undefined;
                        if (myLastUse?.UsedAt) {
                            this.previewOpenedLabel = this.formatDate(myLastUse.UsedAt);
                        }
                    } else if (usesRes) {
                        LogError(`Failed to load the recent use of item ${itemId}: ${usesRes.ErrorMessage ?? 'unknown error'}`);
                    }

                    const verRow = verIdx >= 0
                        ? (batch[verIdx] as { Success?: boolean; Results?: Array<{ ID?: string; ArtifactID?: string; Content?: string | null; Description?: string | null; MimeType?: string | null; ContentMode?: string | null }> })?.Results?.[0]
                        : undefined;
                    const fileRow = fileIdx >= 0
                        ? (batch[fileIdx] as { Success?: boolean; Results?: Array<{ Description?: string | null; ContentType?: string | null }> })?.Results?.[0]
                        : undefined;
                    const artRow = artIdx >= 0
                        ? (batch[artIdx] as { Success?: boolean; Results?: Array<{ Description?: string | null }> })?.Results?.[0]
                        : undefined;

                    if (verRow?.ArtifactID && isValidUuid(verRow.ArtifactID)) {
                        this.previewResolvedArtifactId = verRow.ArtifactID;
                    }

                    const textSource =
                        (verRow?.Content && verRow.Content.trim()) ||
                        (verRow?.Description && verRow.Description.trim()) ||
                        (artRow?.Description && artRow.Description.trim()) ||
                        (fileRow?.Description && fileRow.Description.trim()) ||
                        '';

                    if (textSource) {
                        this.previewParagraphs = this.formatPreviewExcerpt(textSource);
                    } else {
                        const typeHint = fileRow?.ContentType || verRow?.MimeType || row.artifactType || row.kind.toUpperCase();
                        this.previewParagraphs = [
                            `${row.name} (${typeHint}) stored in ${row.folder || 'General'}. Click Open to view the full file.`,
                        ];
                    }
                    this.isLoadingPreview = false;
                    this.RefreshView();
                },
            );
        } catch (err) {
            LogError(`Error loading preview for item ${itemId}: ${err instanceof Error ? err.message : String(err)}`);
            this.isLoadingPreview = false;
            this.RefreshView();
        }
    }

    public async onOpenFileRequested(fileId?: string): Promise<void> {
        if (!fileId) return;
        const targetItem = this.libraryRows.find(
            (r) => UUIDsEqual(r.id, fileId) || UUIDsEqual(r.fileId ?? '', fileId) || UUIDsEqual(r.artifactId ?? '', fileId),
        );
        if (!targetItem) {
            SharedService.Instance.CreateSimpleNotification('File not found in this space library.', 'error', 5000);
            return;
        }
        if (isMarkdownArtifactRow(targetItem)) {
            this.onCloseDrawerRequested();
            void this.openSpaceDocEditor(targetItem);
            void this.recordSpaceItemOpen(targetItem.id);
            return;
        }
        const resolvedArtifactId =
            targetItem.artifactId ||
            (UUIDsEqual(this.selectedItemId ?? '', targetItem.id) ? this.previewResolvedArtifactId : null);
        if (resolvedArtifactId) {
            this.onCloseDrawerRequested();
            this.openArtifactSlideover({ artifactId: resolvedArtifactId, title: targetItem.name });
            void this.recordSpaceItemOpen(targetItem.id);
            return;
        }

        this.isOpeningFile = true;
        this.openingFileLabel = 'Opening…';
        this.RefreshView();
        try {
            const nav = this.navigationService;
            const outcome = await openSpaceFile(
                {
                    open: nav ? (id) => { nav.OpenEntityRecord('MJ: Files', CompositeKey.FromID(id)); } : null,
                    recordOpen: (itemId) => this.recordSpaceItemOpen(itemId),
                },
                { id: targetItem.id, fileId: targetItem.fileId || fileId },
            );
            if (!outcome.ok) {
                LogError(`Opening a space file failed: ${outcome.message}`);
                SharedService.Instance.CreateSimpleNotification(outcome.message, 'error', 5000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error opening space file: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Error opening file: ' + msg, 'error', 5000);
        } finally {
            this.isOpeningFile = false;
            this.RefreshView();
        }
    }

    /** Records that the person opened the item, once, as them. A refused or failed write is logged, and the open is not shown as recorded. */
    private async recordSpaceItemOpen(itemId: string): Promise<boolean> {
        const fields = openUseFields(itemId, this.activeSpaceRecord?.ID, this.currentUser?.ID, new Date());
        if (!fields) {
            LogError(`The open of item ${itemId} was not recorded: the person or the space is not known.`);
            return false;
        }
        try {
            const use = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationItemUseEntity>('MJ_BizApps_Collaboration: Item Uses', this.currentUser ?? undefined);
            use.NewRecord();
            use.ItemID = fields.ItemID;
            use.SpaceID = fields.SpaceID;
            use.UserID = fields.UserID;
            use.UsedAt = fields.UsedAt;
            use.Kind = fields.Kind;
            if (!(await use.Save())) {
                LogError(`The open of item ${itemId} was not recorded: ${use.LatestResult?.CompleteMessage ?? 'the save was refused'}`);
                return false;
            }
            if (this.selectedItemId && UUIDsEqual(this.selectedItemId, itemId)) {
                this.previewRecentUses = [{ id: use.ID, text: 'You opened this', timestamp: formatDateTime(new Date()) }, ...this.previewRecentUses];
            }
            return true;
        } catch (err) {
            LogError(`The open of item ${itemId} was not recorded: ${err instanceof Error ? err.message : String(err)}`);
            return false;
        }
    }

    public onCloseDrawerRequested(): void {
        this.isDrawerOpen = false;
        this.selectedItemId = null;
        this.UpdateQueryParams({ item: null });
        this.RefreshView();
    }

    public onShareRequested(item?: ItemCardModel | ItemRowModel | LibraryRowModel): void {
        if (!this.effectiveCanShareItems) {
            SharedService.Instance.CreateSimpleNotification('Your role in this space can not share items.', 'warning', 3000);
            return;
        }
        if (item) {
            this.shareDialogItemId = item.id;
            this.shareDialogItemName = 'name' in item ? item.name : item.title;
            this.shareDialogKind = item.kind;
        } else if (this.selectedItemId) {
            this.shareDialogItemId = this.selectedItemId;
            const found = this.libraryRows.find(r => UUIDsEqual(r.id, this.selectedItemId));
            if (found) {
                this.shareDialogItemName = found.name;
                this.shareDialogKind = found.kind;
            }
        } else {
            SharedService.Instance.CreateSimpleNotification('No item selected to share.', 'warning', 3000);
            return;
        }
        this.shareDialogTitle = 'Share with everyone in this space';
        // Who gains access is worked out by one rule: Active outside seats only, and nobody when there are none
        const audience = shareAudience(this.spaceMembers);
        this.shareAudienceHeader = audience.header;
        this.shareAudienceStaffSub = audience.subtitle;
        this.shareRecipients = this.spaceMembers.filter(m => audience.people.some(p => p.id === m.id)).map(m => ({
            id: m.id,
            name: m.name,
            role: m.roleName || m.roleCode || '',
            avatar: {
                id: m.id,
                initials: m.initials || m.name?.slice(0, 2).toUpperCase() || '??',
                name: m.name,
                avatarUrl: m.avatarUrl,
                colorClass: m.colorClass,
            },
        }));
        this.shareRecipientCount = this.shareRecipients.length;
        this.shareAuthorName = this.currentUser?.FirstLast || this.currentUser?.Name || 'Current User';
        this.shareTimestamp = formatDateTime(new Date());
        this.shareReviewHeader = 'AI Share Check';
        this.shareReviewSub = 'Scanning document for internal notes, pricing, and confidential details…';
        this.shareFindings = [];
        this.shareScanFindingsRaw = [];
        this.shareAppliedFindingIds = new Set<string>();
        this.isScanningShareCheck = true;
        this.isShareDialogOpen = true;
        this.RefreshView();
        void this.scanItemForShareCheck(this.shareDialogItemId);
    }

    private async scanItemForShareCheck(spaceItemId: string | null): Promise<void> {
        if (!spaceItemId || !this.currentUser) {
            this.isScanningShareCheck = false;
            this.shareReviewSub = 'Ready to share';
            this.RefreshView();
            return;
        }
        const matchedRow = this.libraryRows.find((r) => UUIDsEqual(r.id, spaceItemId));
        if (!matchedRow?.artifactId) {
            this.isScanningShareCheck = false;
            this.shareScanFindingsRaw = [];
            this.shareFindings = [];
            this.shareReviewHeader = 'Share Check';
            this.shareReviewSub =
                'Policy review complete — non-document files share without automated text redaction. Review recipients before sharing.';
            this.RefreshView();
            return;
        }
        try {
            const scanResult = await invokeCollaborationShareCheckOperation<
                ScanSpaceItemForShareCheckInput,
                ShareCheckScanResult
            >(
                SCAN_SHARE_CHECK_OPERATION_KEY,
                {
                    SpaceItemID: spaceItemId,
                    SpaceID: this.activeSpaceId || null,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (!this.isShareDialogOpen || !UUIDsEqual(this.shareDialogItemId ?? '', spaceItemId)) {
                return;
            }
            this.shareScanFindingsRaw = scanResult.findings ?? [];
            this.shareFindings = mapShareCheckFindingsToDialogModels(this.shareScanFindingsRaw);
            this.shareReviewHeader =
                scanResult.scannerMode === 'ai-assisted' ? 'AI Share Check' : 'Share Check';
            this.shareReviewSub =
                this.shareFindings.length > 0
                    ? `${this.shareFindings.length} ${this.shareFindings.length === 1 ? 'item flagged' : 'items flagged'} before sharing (${scanResult.recipientSummary.label})`
                    : `No sensitive internal content detected (${scanResult.recipientSummary.label})`;
        } catch (err) {
            LogError(
                'Share Check scan failed: ' + (err instanceof Error ? err.message : String(err)),
            );
            if (this.isShareDialogOpen && UUIDsEqual(this.shareDialogItemId ?? '', spaceItemId)) {
                this.shareReviewSub = 'Could not scan automatically — review before sharing.';
            }
        } finally {
            if (UUIDsEqual(this.shareDialogItemId ?? '', spaceItemId)) {
                this.isScanningShareCheck = false;
                this.RefreshView();
            }
        }
    }

    public onShareApplyFixRequested(finding: FindingModel): void {
        if (!finding?.id) return;
        this.shareAppliedFindingIds.add(finding.id);
        this.shareFindings = this.shareFindings.map((f) =>
            f.id === finding.id ? { ...f, status: 'Applied' } : f,
        );
        this.RefreshView();
    }

    public onShareDialogCancel(): void {
        this.isShareDialogOpen = false;
        this.isScanningShareCheck = false;
        this.RefreshView();
    }

    /** Who a shared item now reaches, for the share message. */
    private get shareAudienceLabel(): string {
        return this.clientOrgName || 'everyone in this space';
    }

    public async onShareCompleted(result: { applyFixes: boolean; notify: boolean }): Promise<void> {
        this.isShareDialogOpen = false;
        const targetItemId = this.shareDialogItemId;
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        if (!targetItemId || !spaceId || !this.effectiveCanShareItems || this.isSpaceClosed || this.isClientPreview) {
            this.RefreshView();
            return;
        }
        const matchedRow = this.libraryRows.find((r) => UUIDsEqual(r.id, targetItemId));
        const isArtifactDoc = Boolean(matchedRow?.artifactId);
        try {
            if (isArtifactDoc && this.currentUser) {
                const instructions = buildShareCheckRedactionInstructions(
                    this.shareScanFindingsRaw,
                    result.applyFixes,
                    this.shareAppliedFindingIds,
                );
                const applied = await invokeCollaborationShareCheckOperation<
                    ApplyShareCheckAndPromoteInput,
                    ApplyShareCheckAndPromoteResult
                >(
                    APPLY_SHARE_CHECK_OPERATION_KEY,
                    {
                        SpaceItemID: targetItemId,
                        Findings: instructions,
                        ChangeNote:
                            result.applyFixes && instructions.some((i) => i.apply)
                                ? 'Applied Share Check redactions and shared with space'
                                : 'Shared with space via Share Check',
                    },
                    this.ProviderToUse,
                    this.currentUser,
                );
                if (this.destroyed || !isCurrent()) return;
                if (!applied?.Success) {
                    const err = 'Failed to apply Share Check and promote document.';
                    LogError(err);
                    SharedService.Instance.CreateSimpleNotification(err, 'error', 5000);
                    return;
                }
                const flagged = instructions.length;
                this.toasts.Show(
                    `Shared "${matchedRow?.name ?? 'item'}" with ${this.shareAudienceLabel}` +
                        (applied.RedactionsApplied > 0 ? ` (${applied.RedactionsApplied} of ${flagged} redactions applied)` : ''),
                );
            } else {
                const md = this.ProviderToUse;
                const spaceItem = await md.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>('MJ_BizApps_Collaboration: Space Items', this.currentUser || undefined);
                if (this.destroyed || !isCurrent()) return;
                if (await spaceItem.Load(targetItemId)) {
                    if (this.destroyed || !isCurrent()) return;
                    spaceItem.Band = 'Shared';
                    spaceItem.PromotedAt = new Date();
                    spaceItem.PromotedByUserID = md.CurrentUser?.ID || null;
                    const saved = await spaceItem.Save();
                    if (this.destroyed || !isCurrent()) return;
                    if (!saved) {
                        const err = spaceItem.LatestResult?.CompleteMessage || 'Failed to promote item to shared';
                        LogError('Failed to promote space item: ' + err);
                        SharedService.Instance.CreateSimpleNotification(err, 'error', 5000);
                        return;
                    }
                    this.toasts.Show(`Shared "${matchedRow?.name ?? 'item'}" with ${this.shareAudienceLabel}`);
                } else {
                    const err = 'Failed to load space item to promote to shared';
                    LogError(err);
                    SharedService.Instance.CreateSimpleNotification(err, 'error', 5000);
                    return;
                }
            }
            if (result.notify && spaceId && this.currentUser) {
                void invokeCollaborationRemoteOperation<PublishSpaceNoticeEventInput, PublishSpaceNoticeEventResult>(
                    PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
                    {
                        SpaceID: spaceId,
                        EventKind: 'Share',
                        Band: 'Shared',
                        Title: `Shared "${matchedRow?.name || 'item'}"`,
                        Body: 'Available in Shared band',
                        TargetEntityID: this.spaceItemsEntityId() || null,
                        TargetRecordID: targetItemId,
                    },
                    this.ProviderToUse,
                    this.currentUser,
                ).catch((noticeErr: unknown) => {
                    LogError('Failed to publish share notice: ' + (noticeErr instanceof Error ? noticeErr.message : String(noticeErr)));
                });
            }
        } catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            LogError('Error promoting space item: ' + errMsg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Failed to share item: ' + errMsg, 'error', 5000);
            }
            return;
        }

        if (this.destroyed || !isCurrent()) return;
        const item = this.libraryRows.find((r) => UUIDsEqual(r.id, targetItemId));
        if (item) {
            item.band = 'Shared';
            item.flagCount = undefined;
        }
        await this.loadSpaceItems(spaceId, isCurrent);
        if (this.destroyed || !isCurrent()) return;
        if (this.isDocEditorOpen && this.activeDocSpaceItemId && UUIDsEqual(this.activeDocSpaceItemId, targetItemId)) {
            const updatedRow = this.libraryRows.find((r) => UUIDsEqual(r.id, targetItemId));
            if (updatedRow) {
                await this.openSpaceDocEditor(updatedRow);
            }
        }
        if (!this.destroyed && isCurrent()) {
            this.RefreshView();
        }
    }

    @ViewChild('notesPanel') public notesPanelComponent?: CollabSpaceNotesComponent;
    public spaceNotes: NoteModel[] = [];
    public isLoadingNotes = false;
    public notesError = '';
    public isSavingNote = false;
    public noteSaveError = '';
    public turningIntoDocumentNoteId: string | null = null;
    public promotedDocsByNoteId: Readonly<Record<string, PromotedNoteDocLink>> = {};

    public get visibleSpaceNotes(): NoteModel[] {
        if (this.effectiveCanSeeTeamSide) {
            return this.spaceNotes;
        }
        return this.spaceNotes.filter((note) => note.band !== 'Team' && note.visibility !== 'Private');
    }

    public get notesLabel(): string {
        return this.tabs.find((t) => t.id === 'Notes')?.label || 'Notes';
    }

    public get noteDefaultBand(): SpaceBand {
        return this.bandChoice?.start ?? this.typeDefaultBand ?? (this.effectiveCanSeeTeamSide ? 'Team' : 'Shared');
    }

    public readonly notePromotionConsequence = (note: NoteModel): string =>
        promotionConsequence({ Title: (note.title ?? '').trim() || 'Untitled Note' }, this.sharedBandLabel);

    private notesEntityId(): string {
        return this.ProviderToUse?.EntityByName?.('MJ_BizApps_Collaboration: Space Notes')?.ID
            ?? Metadata.Provider?.EntityByName?.('MJ_BizApps_Collaboration: Space Notes')?.ID
            ?? '';
    }

    public async loadSpaceNotes(spaceId: string, isCurrent: () => boolean): Promise<void> {
        const cleanSpaceId = typeof spaceId === 'string' ? spaceId.trim() : '';
        if (!isValidUuid(cleanSpaceId) || !this.currentUser) return;
        this.isLoadingNotes = true;
        this.notesError = '';
        this.RefreshView();
        try {
            const rv = new RunView(this.RunViewToUse);
            const res = await rv.RunView<NoteRow>({
                EntityName: 'MJ_BizApps_Collaboration: Space Notes',
                BypassCache: true,
                ExtraFilter: `SpaceID = '${cleanSpaceId}'`,
                Fields: ['ID', 'SpaceID', 'Title', 'Body', 'Band', 'Visibility', 'AuthorUserID', 'AuthorUser', '__mj_UpdatedAt'],
                OrderBy: '__mj_UpdatedAt DESC',
                ResultType: 'simple',
                MaxRows: 200,
            });
            if (!isCurrent()) return;
            if (!res?.Success) {
                this.notesError = res?.ErrorMessage || 'The space notes could not be loaded.';
                this.spaceNotes = [];
            } else {
                const visible = notesVisibleTo(res.Results ?? [], this.currentUser.ID);
                const notesEntId = this.notesEntityId();
                const pinnedNoteIds = new Set(
                    this.rawPins
                        .filter((p) => p.Kind === 'Record' && !!notesEntId && UUIDsEqual(p.TargetEntityID, notesEntId))
                        .map((p) => NormalizeUUID(bareRecordId(p.TargetRecordID ?? ''))),
                );
                const isSpaceOwner = !!this.activeSpaceRecord?.OwnerID && UUIDsEqual(this.activeSpaceRecord.OwnerID, this.currentUser.ID);
                this.spaceNotes = visible.map((row) => {
                    const verdict = notePromotionVerdict(
                        {
                            userId: this.currentUser!.ID,
                            isSpaceOwner,
                            role: this.callerSeat?.role ?? null,
                            administers: this.mayAdministerSpaces,
                        },
                        {
                            Band: row.Band,
                            Visibility: row.Visibility,
                            AuthorUserID: row.AuthorUserID,
                        },
                    );
                    return {
                        id: row.ID,
                        title: row.Title ?? '',
                        body: row.Body ?? '',
                        band: row.Band,
                        visibility: row.Visibility,
                        authorUserId: row.AuthorUserID,
                        authorName: row.AuthorUser || 'Space member',
                        updatedLabel: this.formatDate(row.__mj_UpdatedAt),
                        isMine: UUIDsEqual(row.AuthorUserID, this.currentUser!.ID),
                        canPromote: verdict.ok,
                        isPinned: pinnedNoteIds.has(NormalizeUUID(row.ID)),
                    };
                });
            }
        } catch (err) {
            if (!isCurrent()) return;
            this.notesError = err instanceof Error ? err.message : String(err);
            LogError(`Error loading space notes for ${cleanSpaceId}: ${this.notesError}`);
        } finally {
            if (isCurrent()) {
                this.isLoadingNotes = false;
                this.RefreshView();
            }
        }
    }

    public async onNoteSave(draft: NoteDraft): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser) return;
        this.isSavingNote = true;
        this.noteSaveError = '';
        this.RefreshView();
        try {
            const md = this.ProviderToUse;
            const entity = await md.GetEntityObject<mjBizAppsCollaborationSpaceNoteEntity>('MJ_BizApps_Collaboration: Space Notes', this.currentUser);
            if (draft.id) {
                if (!(await entity.Load(draft.id))) throw new Error('The note could not be loaded.');
            } else {
                entity.NewRecord();
                entity.SpaceID = spaceId;
                entity.AuthorUserID = this.currentUser.ID;
            }
            entity.Title = draft.title.trim();
            entity.Body = draft.body;
            entity.Band = draft.band;
            entity.Visibility = draft.visibility;
            if (!(await entity.Save())) throw new Error(entity.LatestResult?.CompleteMessage || 'The note was not saved.');
            this.notesPanelComponent?.closeComposer();
            await this.loadSpaceNotes(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
        } catch (err) {
            this.noteSaveError = err instanceof Error ? err.message : String(err);
            LogError(`Note save failed: ${this.noteSaveError}`);
        } finally {
            this.isSavingNote = false;
            this.RefreshView();
        }
    }

    public async onNoteDelete(note: NoteModel): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser) return;
        this.isSavingNote = true;
        this.noteSaveError = '';
        this.RefreshView();
        try {
            const md = this.ProviderToUse;
            const entity = await md.GetEntityObject<mjBizAppsCollaborationSpaceNoteEntity>('MJ_BizApps_Collaboration: Space Notes', this.currentUser);
            if (!(await entity.Load(note.id))) throw new Error('The note could not be loaded.');
            if (!(await entity.Delete())) throw new Error(entity.LatestResult?.CompleteMessage || 'The note was not deleted.');
            await this.loadSpaceNotes(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
        } catch (err) {
            this.noteSaveError = err instanceof Error ? err.message : String(err);
            LogError(`Note delete failed: ${this.noteSaveError}`);
        } finally {
            this.isSavingNote = false;
            this.RefreshView();
        }
    }

    /** Call 15: the note moves to Shared, the same record, the server judging and logging it. */
    public async onNotePromote(note: NoteModel): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser) return;
        this.isSavingNote = true;
        this.noteSaveError = '';
        this.RefreshView();
        try {
            const md = this.ProviderToUse;
            const entity = await md.GetEntityObject<mjBizAppsCollaborationSpaceNoteEntity>('MJ_BizApps_Collaboration: Space Notes', this.currentUser);
            if (!(await entity.Load(note.id))) throw new Error('The note could not be loaded.');
            entity.Band = 'Shared';
            if (!(await entity.Save())) throw new Error(entity.LatestResult?.CompleteMessage || 'The note was not shared.');
            SharedService.Instance.CreateSimpleNotification(`"${(note.title ?? '').trim() || 'Untitled Note'}" is now shared with ${this.sharedBandLabel}.`, 'success', 4000);
            await this.loadSpaceNotes(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
        } catch (err) {
            this.noteSaveError = err instanceof Error ? err.message : String(err);
            LogError(`Note promote failed: ${this.noteSaveError}`);
        } finally {
            this.isSavingNote = false;
            this.RefreshView();
        }
    }

    /**
     * *Turn into document*: promotes a SpaceNote into a native, editable `MJ: Artifacts`
     * (`Markdown Document`) + initial v1 `MJ: Artifact Versions` + `SpaceItem` with
     * `DelegateEntityID` / `DelegateRecordID` permission delegation via `PromoteSpaceNoteToDoc`
     * (never `UploadSpaceFile`), refreshes local SpaceItem/document state without full-page reload,
     * and navigates cleanly to the created document via `NavigationService`.
     */
    public async onNoteTurnIntoDocument(note: NoteModel): Promise<PromotedNoteDocumentResult | null> {
        if (!note || this.turningIntoDocumentNoteId !== null || this.isSavingNote) {
            return null;
        }
        const spaceId = this.activeSpaceId;
        const built = buildPromoteSpaceNoteInput(spaceId, note);
        if (!built.ok) {
            this.noteSaveError = built.message;
            SharedService.Instance.CreateSimpleNotification(built.message, 'error', 5000);
            this.RefreshView();
            return null;
        }

        if (this.currentUser) {
            const isSpaceOwner = !!this.activeSpaceRecord?.OwnerID && UUIDsEqual(this.activeSpaceRecord.OwnerID, this.currentUser.ID);
            const verdict = evaluateNoteTurnIntoDocument(
                {
                    userId: this.currentUser.ID,
                    isSpaceOwner,
                    role: this.callerSeat?.role ?? (this.canContribute ? { canSeeTeamBand: this.canSeeTeamSide, canContribute: this.canContribute } : null),
                    administers: this.mayAdministerSpaces,
                    spaceReadOnly: this.isSpaceClosed,
                },
                note,
            );
            if (!verdict.ok) {
                this.noteSaveError = verdict.message;
                SharedService.Instance.CreateSimpleNotification(verdict.message, 'error', 5000);
                this.RefreshView();
                return null;
            }
        }

        this.turningIntoDocumentNoteId = note.id;
        this.isSavingNote = true;
        this.noteSaveError = '';
        this.RefreshView();

        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const payload = await client.PromoteSpaceNoteToDoc(built.input);
            const parsed = parsePromoteSpaceNotePayload(
                payload,
                built.normalizedTitle,
                built.effectiveBand,
                note.visibility,
                note.id || null,
            );
            if (!parsed.ok) {
                throw new Error(parsed.message);
            }

            const createdDoc = parsed.data;
            this.promotedDocsByNoteId = {
                ...this.promotedDocsByNoteId,
                [note.id]: {
                    artifactId: createdDoc.artifactId,
                    spaceItemId: createdDoc.spaceItemId,
                    title: createdDoc.title,
                    versionNumber: createdDoc.versionNumber,
                },
            };

            const stillHere = UUIDsEqual(this.activeSpaceId, spaceId);
            if (stillHere) {
                const nowIso = new Date().toISOString();
                const optimisticRow = buildPromotedDocumentLibraryRow(
                    createdDoc,
                    this.currentUser?.Name || note.authorName || 'Staff team',
                    'Just now',
                    nowIso,
                );
                this.libraryRows = upsertPromotedDocumentRow(this.libraryRows, optimisticRow);
                this.libraryTotalCount = this.libraryRows.length;
                this.librarySharedCount = this.libraryRows.filter((r) => r.band === 'Shared').length;
                this.libraryTeamCount = this.libraryRows.filter((r) => r.band === 'Team').length;
                this.RefreshView();
                await this.loadSpaceItems(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
            }

            SharedService.Instance.CreateSimpleNotification(
                `"${createdDoc.title}" is now an editable document.`,
                'success',
                4000,
            );

            navigateToPromotedArtifactDocument(
                {
                    artifactId: createdDoc.artifactId,
                    title: createdDoc.title,
                    versionNumber: createdDoc.versionNumber,
                },
                {
                    navigationService: this.navigationService,
                    openSlideover: (request) => this.openArtifactSlideover(request),
                    canEdit: this.canContribute && !this.isSpaceClosed,
                    canShare: this.canShareItems,
                },
            );

            return createdDoc;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.noteSaveError = msg;
            LogError(`Turn into document failed: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
            return null;
        } finally {
            this.turningIntoDocumentNoteId = null;
            this.isSavingNote = false;
            this.RefreshView();
        }
    }

    /** Re-opens a previously promoted native `MJ: Artifacts` Markdown Document via `NavigationService`. */
    public onOpenPromotedNoteDocument(doc: PromotedNoteDocLink): void {
        if (!doc?.artifactId) return;
        navigateToPromotedArtifactDocument(
            {
                artifactId: doc.artifactId,
                title: doc.title,
                versionNumber: doc.versionNumber,
            },
            {
                navigationService: this.navigationService,
                openSlideover: (request) => this.openArtifactSlideover(request),
                canEdit: this.canContribute && !this.isSpaceClosed,
                canShare: this.canShareItems,
            },
        );
    }

    public async onNotePinToggle(note: NoteModel): Promise<void> {
        const spaceId = this.activeSpaceId;
        const notesEntId = this.notesEntityId();
        if (!isValidUuid(spaceId) || !notesEntId) return;
        const existing = this.rawPins.find(
            (p) => p.Kind === 'Record' && UUIDsEqual(p.TargetEntityID, notesEntId) && UUIDsEqual(bareRecordId(p.TargetRecordID ?? ''), note.id),
        );
        if (existing) await this.removePin(existing.ID);
        else await this.addPin({ Kind: 'Record', TargetEntityID: notesEntId, TargetRecordID: `ID|${note.id}`, GrantID: null });
        if (UUIDsEqual(this.activeSpaceId, spaceId)) {
            await this.loadSpaceNotes(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
        }
    }

    /** The folder an upload starts in: the one the person is looking at in Files. */
    public uploadStartFolder = '';

    public onUploadClicked(): void {
        const folder = this.dec11FilesRef?.ActiveFolder ?? '';
        this.uploadStartFolder = this.dec11FilesRef?.AllFolders.includes(folder) ? folder : '';
        this.isUploadDialogOpen = true;
        this.RefreshView();
    }

    public onUploadDialogCancel(): void {
        this.isUploadDialogOpen = false;
        this.RefreshView();
    }

    public async onUploadDialogSubmit(payload: CollabUploadSubmitPayload): Promise<void> {
        // The space and the selection this upload is for, taken before the first await: the person can move to another space while
        // the file is read, and the file, in the band they chose, belongs to the space they chose it for
        const spaceId = this.activeSpaceId;
        const spaceName = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, spaceId))?.Name ?? 'the space it was for';
        this.uploadingSpaceIds.push(spaceId);
        this.RefreshView();
        try {
            if (payload.mode === 'upload' && payload.file) {
                const reader = new FileReader();
                const base64Data = await new Promise<string>((resolve, reject) => {
                    reader.onload = () => {
                        const result = reader.result as string;
                        const base64 = result.includes(',') ? result.split(',')[1] : result;
                        resolve(base64);
                    };
                    reader.onerror = reject;
                    reader.readAsDataURL(payload.file!);
                });

                const client = new CollaborationClient(this.graphQLExecutor);
                const uploadRes = await client.UploadSpaceFile({
                    SpaceID: spaceId,
                    FileName: payload.fileName || payload.title,
                    MimeType: payload.fileType || 'application/octet-stream',
                    Base64Data: base64Data,
                    Folder: payload.folder || 'Deliverables',
                    Band: payload.band ?? undefined,
                });
                if (!uploadRes.Success) {
                    throw new Error(uploadRes.ErrorMessage || 'Failed to upload space file');
                }
                // Judged by the space shown, not the selection: coming back to the same space still shows its library
                const stillHere = UUIDsEqual(this.activeSpaceId, spaceId);
                const name = payload.title || payload.fileName;
                if (stillHere) {
                    this.isUploadDialogOpen = false;
                    await this.loadSpaceItems(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
                    this.toasts.Show(
                        payload.band === 'Team'
                            ? `Uploaded "${name}" as Team only`
                            : payload.band === 'Shared' && this.clientOrgName
                              ? `Uploaded "${name}" and shared with ${this.clientOrgName}`
                              : `Uploaded "${name}"`,
                    );
                } else {
                    // The person has moved on: the file went where they chose it, and the message says where. Their dialog is theirs.
                    this.toasts.Show(`Uploaded "${name}" to ${spaceName}`);
                }
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error submitting upload: ' + msg);
            SharedService.Instance.CreateSimpleNotification(`Failed to upload file to ${spaceName}: ${msg}`, 'error', 5000);
        } finally {
            // Only this upload's entry goes: another upload still in flight keeps its dialog showing as sending
            const own = this.uploadingSpaceIds.findIndex((id) => UUIDsEqual(id, spaceId));
            if (own >= 0) this.uploadingSpaceIds.splice(own, 1);
            this.RefreshView();
        }
    }

    /** Whether the rail offers New space: who may create a top-level space (Administer Spaces) and may create Space rows at all. Worked out with `mayAdministerSpaces`. */
    public canCreateSpace = false;

    private refreshCanCreateSpace(): void {
        this.canCreateSpace = this.mayAdministerSpaces && this.readCanCreate('MJ_BizApps_Collaboration: Spaces');
    }

    /** Create on one Collaboration entity. A missing permission is a refusal, and a lookup that throws is logged once. */
    private readCanCreate(entityName: string): boolean {
        try {
            const user = this.currentUser;
            if (!user) return false;
            const permissions = this.ProviderToUse.EntityByName(entityName)?.GetUserPermisions(user);
            return !!permissions?.CanCreate;
        } catch (err) {
            this.logOnce(`can-create-${entityName}`, `Could not check Create on ${entityName}: ${err instanceof Error ? err.message : String(err)}`);
            return false;
        }
    }

    /**
     * Decides the empty workspace after the caller's own seats are known. The server still judges the save:
     * this only chooses the setup screen or the lockout message.
     */
    private refreshEmptyWorkspace(): void {
        let loadedSpaceTypeCount = 0;
        let activeSpaceTypeCount = 0;
        let ownerRole: OwnerRoleReadiness = 'missing';
        try {
            const types = CollaborationEngineBase.Instance.SpaceTypes;
            loadedSpaceTypeCount = types.length;
            activeSpaceTypeCount = types.filter((type) => type.IsActive).length;
            const owner = CollaborationEngineBase.Instance.SpaceRoleTypeByCode('owner');
            ownerRole = !owner ? 'missing' : owner.IsOwnerRole ? 'ready' : 'not-owner';
        } catch (err) {
            this.logOnce('empty-workspace', `Could not read Collaboration setup: ${err instanceof Error ? err.message : String(err)}`);
        }
        this.emptyWorkspace = decideEmptyWorkspace({
            signedIn: !!this.currentUser,
            mayAdministerSpaces: this.mayAdministerSpaces,
            canCreateSpaces: this.readCanCreate('MJ_BizApps_Collaboration: Spaces'),
            canCreateSpaceMembers: this.readCanCreate('MJ_BizApps_Collaboration: Space Members'),
            canCreateSpaceTypes: this.readCanCreate('MJ_BizApps_Collaboration: Space Types'),
            canCreateSpaceRoleTypes: this.readCanCreate('MJ_BizApps_Collaboration: Space Role Types'),
            loadedSpaceTypeCount,
            activeSpaceTypeCount,
            ownerRole,
            seats: this.seats,
        });
    }

    /** The parent of the space the dialog is making, and its name; null and empty for a top-level space. */
    public newSpaceParentId: string | null = null;
    public newSpaceParentName = '';

    /**
     * Opens the dialog for a top-level space, or, with a parent, for a sub-space of it: the kinds offered are those the parent's
     * type allows under it (Children.AllowedTypeCodes), and the creator chooses whether the sub-space inherits the parent's members (D22).
     */
    public openNewSpaceDialog(parentId: string | null = null): void {
        if (!this.canCreateSpace) {
            SharedService.Instance.CreateSimpleNotification('You do not have permission to create a space.', 'warning', 3000);
            return;
        }
        if (!this.setNewSpaceParent(parentId)) return;
        this.isNewSpaceDialogOpen = true;
        this.RefreshView();
    }

    /** Sets where the new space goes and the kinds allowed there, and starts the choice over. False when the parent cannot be read. */
    private setNewSpaceParent(parentId: string | null): boolean {
        const kinds = newSpaceKinds(CollaborationEngineBase.Instance.SpaceTypes);
        const parent = parentId ? this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, parentId)) : undefined;
        if (parentId && !parent) {
            SharedService.Instance.CreateSimpleNotification('The parent space could not be read.', 'warning', 3000);
            return false;
        }
        const parentType = parent ? CollaborationEngineBase.Instance.SpaceTypeById(parent.SpaceTypeID) : undefined;
        this.newSpaceParentId = parent ? parent.ID : null;
        this.newSpaceParentName = parent ? parent.Name : '';
        this.newSpaceKinds = parent ? subSpaceKinds(kinds, parentType?.Configuration ?? null) : kinds;
        this.resetNewSpace();
        return true;
    }

    /** The "Inside" choice in New space: the open spaces the person reaches. The server decides whether they may add one there. */
    public get newSpaceParentOptions(): NewSpaceParentOption[] {
        const allowTeam = (this.canSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return this.rawSpaces
            .filter((sp) => !sp.ClosedAt && (allowTeam || !this.isStaffOnlySpaceRecord(sp)))
            .map((sp) => ({ id: sp.ID, name: sp.Name }));
    }

    public onNewSpaceParentSelected(parentId: string | null): void {
        this.setNewSpaceParent(parentId);
        this.RefreshView();
    }

    /** Starts the dialog from nothing. A draft still being made from an earlier opening is dropped when it finishes. */
    private resetNewSpace(): void {
        this.newSpacePicks.Reset();
        this.newSpaceTypeId = '';
        this.newSpaceDraft = null;
        this.newSpaceView = null;
        this.newSpaceError = '';
        this.newSpaceDetailsIncomplete = false;
    }

    public closeNewSpaceDialog(): void {
        this.isNewSpaceDialogOpen = false;
        this.newSpaceParentId = null;
        this.newSpaceParentName = '';
        this.resetNewSpace();
        this.RefreshView();
    }

    /**
     * A kind was chosen: the draft is made now, so its subtype's details can be drawn and filled in before Create. Each pick is
     * numbered, and a draft that finishes after a later pick (or after the dialog was closed and opened again) is dropped.
     */
    public async onNewSpaceTypeSelected(typeId: string): Promise<void> {
        const type = CollaborationEngineBase.Instance.SpaceTypeById(typeId);
        const user = this.currentUser;
        if (!type || !user) return;
        this.newSpaceError = '';
        const outcome = await this.newSpacePicks.Pick(async () => {
            const draft = await NewSpaceDraft.Start(this.ProviderToUse, user, type);
            const driver = this.uiDriverFor(type.UIDriverClass, type.Code, `a new ${type.Name} space`, `driver:new:${type.ID}`);
            const ctx: SpaceUIContext = { space: null, type, spaceTypeCode: type.Code, viewer: user, rules: structuredClone(DEFAULT_SPACE_RULES) };
            const descriptor = draft.HasDetails ? this.detailsDescriptor(driver, ctx, draft.Leaf.EntityInfo.Name) : undefined;
            const view = await planDetailsView({
                fields: draft.DetailFields,
                // The driver's hidden columns decide which of the form's sections can be shown alone
                formSections: draft.FormSectionsHiding(descriptor?.hiddenFieldNames),
                descriptor,
                hasForm: () => this.hasFormFor(draft.Leaf),
            });
            return { draft, view };
        });
        if (outcome.status === 'stale') return;
        if (outcome.status === 'failed') {
            const msg = outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
            LogError(`Could not start a ${type.Name} space: ${msg}`);
            this.newSpaceError = `Could not start a ${type.Name} space: ${msg}`;
        } else {
            this.newSpaceDraft = outcome.value.draft;
            this.newSpaceView = outcome.value.view;
            this.newSpaceTypeId = type.ID;
            this.newSpaceDetailsTitle = `${type.Name} details`;
            this.newSpaceDetailsIncomplete = outcome.value.draft.MissingDetails().length > 0;
        }
        this.RefreshView();
    }

    public onNewSpaceDetailChanged(): void {
        this.newSpaceDetailsIncomplete = (this.newSpaceDraft?.MissingDetails().length ?? 0) > 0;
        this.RefreshView();
    }

    public async onSubmitNewSpace(payload: NewSpaceSubmitPayload): Promise<void> {
        const draft = this.newSpaceDraft;
        if (!draft || this.isCreatingSpace) return;
        this.isCreatingSpace = true;
        this.newSpaceError = '';
        this.RefreshView();
        try {
            // The server writes the space, its subtype and the owner's seat in one transaction: a refusal leaves nothing behind
            const outcome = await draft.Create(new CollaborationClient(this.graphQLExecutor), {
                name: payload.name,
                description: payload.description,
                parentId: payload.parentId !== undefined ? payload.parentId : this.newSpaceParentId,
                inheritsMembership: payload.inheritsMembership,
                iconClass: payload.iconClass,
                color: payload.color,
                imageUrl: payload.imageUrl,
            });
            if (outcome.status === 'refused') {
                LogError(`Could not create the space: ${outcome.message}`);
                this.newSpaceError = outcome.message;
                return;
            }
            const spaceId = outcome.spaceId;
            this.closeNewSpaceDialog();
            try {
                await this.addNewSpaceToRail(spaceId);
            } catch (readErr) {
                // The space is written: the person is told, and a reload of the page shows it
                const why = readErr instanceof Error ? readErr.message : String(readErr);
                LogError(`Could not show the new space: ${why}`);
                SharedService.Instance.CreateSimpleNotification(`${payload.name} was created, but it could not be opened here: ${why}. Reload the page to see it.`, 'warning', 8000);
                return;
            }
            this.toasts.Show(`Created "${payload.name}"`);
            this.onSpaceOpenRequested(spaceId);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Error creating a space: ${msg}`);
            this.newSpaceError = `Could not create the space: ${msg}`;
        } finally {
            this.isCreatingSpace = false;
            this.RefreshView();
        }
    }

    /** One space by its id, read as the person: null when their row filter hides it, or the read fails (logged). */
    private async readSpaceById(spaceId: string): Promise<RawSpaceRecord | null> {
        if (!isValidUuid(spaceId)) return null;
        try {
            const res = await new RunView(this.RunViewToUse).RunView<RawSpaceRecord>({
                EntityName: 'MJ_BizApps_Collaboration: Spaces',
                ExtraFilter: `ID = '${spaceId}'`,
                ResultType: 'simple',
                MaxRows: 1,
            });
            if (!res.Success) {
                LogError(`Could not read the linked space ${spaceId}: ${res.ErrorMessage || 'unknown error'}`);
                return null;
            }
            return res.Results?.[0] ?? null;
        } catch (err) {
            LogError(`Could not read the linked space ${spaceId}: ${err instanceof Error ? err.message : String(err)}`);
            return null;
        }
    }

    /** Reads the space that was just made and puts it in the rail, so it can be opened before the next full load. */
    private async addNewSpaceToRail(spaceId: string): Promise<void> {
        const rv = new RunView(this.RunViewToUse);
        const res = await rv.RunView<RawSpaceRecord>({
            EntityName: 'MJ_BizApps_Collaboration: Spaces',
            ExtraFilter: `ID = '${spaceId}'`,
            ResultType: 'simple',
            BypassCache: true,
        });
        if (!res.Success) throw new Error(res.ErrorMessage || 'The new space could not be read back.');
        const [row] = res.Results ?? [];
        if (!row) throw new Error('The new space was created but cannot be read by you yet.');
        this.rawSpaces = [...this.rawSpaces.filter((sp) => !UUIDsEqual(sp.ID, row.ID)), row];
        // The create already wrote the owner seat. Seeing the space is what opens the shell.
        this.hasAccess = true;
        CollaborationEngineBase.Instance.InvalidateSpaceCache();
        this.primeEngineSpacesCache();
        this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
    }

    public newConversationInitialAudience: 'Shared' | 'Team' | 'DM' = 'Shared';

    public openNewConversationDialog(): void {
        if (!this.hasTab('Chat')) return;
        if (!this.canStartConversation) {
            SharedService.Instance.CreateSimpleNotification('You do not have permission to start conversations in this space.', 'warning', 3000);
            return;
        }
        this.newConversationAbout = null;
        this.newConversationInitialAudience = 'Shared';
        this.newConversationInitialToId = null;
        this.isNewConversationDialogOpen = true;
        this.RefreshView();
    }

    public openNewDirectMessageDialog(initialToId?: string | null): void {
        if (!this.hasTab('Chat')) return;
        if (!this.canStartConversation || this.isClientPreview || this.isSpaceClosed) {
            SharedService.Instance.CreateSimpleNotification('You cannot start a direct message in this space right now.', 'warning', 3000);
            return;
        }
        if (this.chatDmPeople.length === 0) {
            SharedService.Instance.CreateSimpleNotification('No other people are seated in this space yet.', 'info', 3000);
            return;
        }
        this.newConversationAbout = null;
        this.newConversationInitialAudience = 'DM';
        this.newConversationInitialToId = initialToId ?? null;
        this.isNewConversationDialogOpen = true;
        this.RefreshView();
    }

    public closeNewConversationDialog(): void {
        this.isNewConversationDialogOpen = false;
        this.newConversationAbout = null;
        this.newConversationInitialAudience = 'Shared';
        this.newConversationInitialToId = null;
        this.RefreshView();
    }

    /** Opens an existing 1:1 Direct Message with the selected member, or opens the DM dialog pre-addressed to them. */
    public onDirectMessageToMember(member: SpaceMemberModel): void {
        if (!member?.userId || !this.hasTab('Chat')) return;
        if (this.isClientPreview || this.isSpaceClosed) return;
        const selfId = this.currentUser?.ID ?? '';
        const targetId = member.userId;
        if (selfId && UUIDsEqual(selfId, targetId)) return;

        for (const conv of this.visibleSpaceConversations) {
            if (conv.kind !== 'Direct') continue;
            const meta = this.spaceChatParticipants.get(NormalizeUUID(conv.id));
            if (!meta || meta.kind !== 'Direct') continue;
            const isMatch =
                (meta.ownerUserId && UUIDsEqual(meta.ownerUserId, targetId)) ||
                (meta.participantUserId && UUIDsEqual(meta.participantUserId, targetId));
            if (isMatch) {
                this.onSpaceConversationSelected(conv.id);
                return;
            }
        }
        this.openNewDirectMessageDialog(targetId);
    }

    /** People in the active space the signed-in user can direct-message (excludes self). */
    public get chatDmPeople(): NewConversationPerson[] {
        const selfId = this.currentUser?.ID ?? '';
        const dmPeerIds = new Set<string>();
        for (const meta of this.spaceChatParticipants.values()) {
            if (meta.kind !== 'Direct') continue;
            if (selfId && meta.ownerUserId && UUIDsEqual(meta.ownerUserId, selfId) && meta.participantUserId) {
                dmPeerIds.add(NormalizeUUID(meta.participantUserId));
            } else if (selfId && meta.participantUserId && UUIDsEqual(meta.participantUserId, selfId) && meta.ownerUserId) {
                dmPeerIds.add(NormalizeUUID(meta.ownerUserId));
            }
        }
        const seen = new Set<string>();
        const people: NewConversationPerson[] = [];
        for (const m of this.spaceMembers) {
            if (m.status !== 'Active' || !m.userId || !isValidUuid(m.userId)) continue;
            if (m.canContribute === false) continue;
            if (selfId && UUIDsEqual(m.userId, selfId)) continue;
            const key = NormalizeUUID(m.userId);
            if (seen.has(key)) continue;
            seen.add(key);
            const isOutside = m.band !== 'Team';
            people.push({
                id: m.userId,
                name: m.name || 'Space member',
                orgName: isOutside ? (this.clientOrgName || undefined) : (this.firmName || undefined),
                isOutside,
                hasDirectMessage: dmPeerIds.has(key),
            });
        }
        return people.sort((a, b) => a.name.localeCompare(b.name));
    }

    public async onSubmitDirectMessage(payload: NewDirectMessageSubmitPayload): Promise<void> {
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        const recipientUserId = (payload.toId ?? '').trim();
        const text = (payload.message ?? '').trim();
        if (!spaceId || !recipientUserId || !isValidUuid(recipientUserId) || !text) {
            return;
        }
        const selfName = this.dec11CurrentUserName || this.currentUser?.Name || 'You';
        const recipientName = (payload.toName ?? '').trim() || 'Member';
        this.isCreatingConversation = true;
        this.RefreshView();
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceConversation({
                SpaceID: spaceId,
                Name: `${selfName} and ${recipientName}`,
                Kind: 'Direct',
                ParticipantUserID: recipientUserId,
            });
            if (!res.Success || !res.ConversationID) {
                const msg = res.ErrorMessage || 'Could not start direct message.';
                LogError('Failed to start direct message: ' + msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
                return;
            }
            const posted = await client.PostSpaceMessage({
                SpaceID: spaceId,
                ConversationID: res.ConversationID,
                Text: text,
            });
            if (!posted.Success) {
                LogError('Direct message created, but first message could not be posted: ' + (posted.ErrorMessage ?? 'unknown error'));
                SharedService.Instance.CreateSimpleNotification('The direct message opened, but your message could not be sent.', 'warning', 5000);
            }
            this.toasts.Show(`Message sent to ${recipientName}`);
            this.isNewConversationDialogOpen = false;
            this.newConversationAbout = null;
            this.newConversationInitialAudience = 'Shared';
            if (!isCurrent()) return;
            await this.loadSpaceConversations(spaceId, isCurrent, res.ConversationID);
            await this.loadSpaceChatHostRules(spaceId, res.ConversationID);
            if (!isCurrent()) return;
            this.setTab('Chat');
            this.UpdateQueryParams({ tab: 'chat', conv: res.ConversationID });
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('onSubmitDirectMessage failed: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not send direct message: ' + msg, 'error', 5000);
        } finally {
            this.isCreatingConversation = false;
            this.RefreshView();
        }
    }

    public workstreamLinks = new Map<string, WorkstreamLinkedItem>();

    public get workstreamTaskOptions(): WorkstreamLinkTaskOption[] {
        return this.spaceTasks.map((t) => ({
            id: t.id,
            name: t.name,
            status: t.status,
            priority: t.priority,
        }));
    }

    public get workstreamFileOptions(): WorkstreamLinkFileOption[] {
        return this.libraryRows.map((r) => ({
            id: r.id,
            title: r.name,
            kind: r.kind,
        }));
    }

    public get activeConversationLinkedItem(): WorkstreamLinkedItem | null {
        const convId = (this.activeConversationId ?? '').trim().toLowerCase();
        if (!convId) return null;
        const stored = this.workstreamLinks.get(convId);
        if (stored) {
            if (stored.kind === 'task') {
                const liveTask = this.spaceTasks.find((t) => UUIDsEqual(t.id, stored.id));
                if (liveTask) {
                    return { ...stored, title: liveTask.name, status: liveTask.status };
                }
            }
            return stored;
        }
        const convName = (this.activeConversationName ?? '').trim().toLowerCase();
        if (convName) {
            const matchedTask = this.spaceTasks.find((t) => t.name.trim().toLowerCase() === convName);
            if (matchedTask) {
                return { kind: 'task', id: matchedTask.id, title: matchedTask.name, status: matchedTask.status };
            }
        }
        return null;
    }

    public onOpenLinkedWorkstreamItem(item: WorkstreamLinkedItem): void {
        if (item.kind === 'task') {
            this.onTabSelectRequested('Work');
            this.onTaskDoubleClicked(item.id);
        } else if (item.kind === 'file') {
            this.onTabSelectRequested('Library');
            const row = this.libraryRows.find((r) => UUIDsEqual(r.id, item.id));
            if (row) {
                this.onRowSelected(row);
            }
        }
    }

    /** Opens the record a thread reply or chat message links to; `MJ: Artifacts` opens in-place in Collaboration's slide-over. */
    public onOpenRecordLink(link: ChatRecordLink): void {
        const artifactId = extractArtifactIdFromRecordLink(link);
        if (artifactId) {
            this.openArtifactSlideover({ artifactId });
            return;
        }
        const pairs = recordLinkKeyPairs(link.keys, this.ProviderToUse.EntityByName(link.entityName)?.PrimaryKeys.map((pk) => pk.Name) ?? []);
        if (!pairs) {
            LogError(`Record link: ${link.entityName} is not an entity here, or the link lacks part of its primary key`);
            return;
        }
        SharedService.Instance.OpenEntityRecord(link.entityName, new CompositeKey(pairs));
    }

    public async onSubmitNewConversation(payload: NewConversationSubmitPayload): Promise<void> {
        // The space and the selection this conversation is for, taken before the first await: the person may move on while it is created
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        const beforeStart: BeforeStartChatEvent = { cancel: false, spaceId, name: payload.name, kind: payload.kind };
        if (!this.runBeforeHook('BeforeStartChat', spaceId, () => this.uiDriver.BeforeStartChat(beforeStart))) {
            SharedService.Instance.CreateSimpleNotification("This space's type couldn't check this conversation.", 'error', 5000);
            return;
        }
        if (beforeStart.cancel) {
            SharedService.Instance.CreateSimpleNotification(beforeStart.cancelReason ?? 'This space does not allow a new conversation.', 'warning', 5000);
            return;
        }
        this.isCreatingConversation = true;
        this.RefreshView();
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceConversation({
                SpaceID: spaceId,
                Name: payload.name,
                Kind: payload.kind,
            });
            if (!res.Success) {
                const msg = res.ErrorMessage || 'Failed to create conversation';
                LogError('Failed to create space conversation: ' + msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
                return;
            }

            if (res.ConversationID && payload.firstMessage?.trim()) {
                const posted = await client.PostSpaceMessage({ SpaceID: spaceId, ConversationID: res.ConversationID, Text: payload.firstMessage.trim() });
                if (!posted.Success) {
                    LogError('Could not post the opening message: ' + (posted.ErrorMessage ?? 'unknown error'));
                    SharedService.Instance.CreateSimpleNotification('The conversation was started, but its first message could not be posted.', 'warning', 5000);
                }
            }

            // "Discuss" links the task or file; a Team discussion arrives as a Private conversation
            if (res.ConversationID && (payload.kind === 'Topic' || payload.kind === 'Private') && payload.linkedAction) {
                const convKey = res.ConversationID.trim().toLowerCase();
                const link = payload.linkedAction;
                if (link.mode === 'task' && link.targetId) {
                    const matched = this.spaceTasks.find((t) => UUIDsEqual(t.id, link.targetId!));
                    this.workstreamLinks.set(convKey, {
                        kind: 'task',
                        id: link.targetId,
                        title: matched?.name ?? link.targetTitle ?? payload.name,
                        status: matched?.status ?? 'Open',
                    });
                } else if (link.mode === 'file' && link.targetId) {
                    const matched = this.libraryRows.find((r) => UUIDsEqual(r.id, link.targetId!));
                    this.workstreamLinks.set(convKey, {
                        kind: 'file',
                        id: link.targetId,
                        title: matched?.name ?? link.targetTitle ?? payload.name,
                    });
                } else if (link.mode === 'new-task') {
                    const taskTitle = link.newTaskTitle?.trim() || payload.name;
                    try {
                        const taskRes = await client.CreateSpaceTask({
                            SpaceID: spaceId,
                            Name: taskTitle,
                            Band: this.bandChoice?.start ?? this.typeDefaultBand ?? this.spaceAudienceBand,
                        });
                        if (taskRes.Success && taskRes.TaskID) {
                            this.workstreamLinks.set(convKey, {
                                kind: 'task',
                                id: taskRes.TaskID,
                                title: taskTitle,
                                status: 'Open',
                            });
                            await this.loadSpaceTasks(spaceId, isCurrent);
                        }
                    } catch (taskErr) {
                        LogError('Could not create linked task for workstream: ' + (taskErr instanceof Error ? taskErr.message : String(taskErr)));
                    }
                }
            }

            this.toasts.Show('Conversation started');
            this.isNewConversationDialogOpen = false; // closed either way: it must not stay open over the next space
            this.newConversationAbout = null;
            if (!isCurrent()) return; // it belongs to a space no longer shown: nothing else on screen changes

            await this.loadSpaceConversations(spaceId, isCurrent, res.ConversationID ?? undefined);
            if (!isCurrent()) return;
            if (res.ConversationID) {
                this.activeConversationId = res.ConversationID;
                this.chatCitations = [];
                this.clearConversationSourceReceipts();
                this.setTab('Chat');
                this.UpdateQueryParams({ tab: 'chat', conv: res.ConversationID });
                await this.loadSpaceChatHostRules(spaceId, res.ConversationID);
                void this.loadConversationSourceReceipts(spaceId, res.ConversationID, isCurrent);
                if (!isCurrent()) return;
            }
            this.syncStateWithAgent();
            this.RefreshView();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error creating conversation: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Failed to create conversation: ' + msg, 'error', 5000);
        } finally {
            this.isCreatingConversation = false;
            this.RefreshView();
        }
    }

    private hostRulesSpaceId = '';

    private async loadSpaceChatHostRules(spaceId: string, conversationId?: string): Promise<void> {
        // Rules for a space the person has left must not replace the rules of the one shown now
        if (!UUIDsEqual(spaceId, this.activeSpaceId)) return;
        const requestId = ++this.hostRulesRequestId;
        const sameSpace = Boolean(this.hostRulesSpaceId && UUIDsEqual(this.hostRulesSpaceId, spaceId));
        // Only reset to safe defaults when switching spaces; switching conversations inside the
        // same space keeps the composer & agent rules warm so chat doesn't stall or flicker.
        if (!sameSpace) {
            this.hostRulesSpaceId = spaceId;
            this.chatAgentReplyMode = 'MentionOnly';
            this.chatAllowedAgentIds = [];
            this.chatDecisionRoutingAvailable = false;
            this.chatDefaultAgentId = null;
            this.chatDefaultAgentName = null;
            this.spaceDefaultAgentId = null;
            this.spaceDefaultAgentName = null;
            this.chatAgentHistoryFrom = null;
            this.chatMentionPeople = [];
            this.canStartConversation = false;
            this.canStartConversationKinds = [];
        }

        if (!isValidUuid(spaceId)) return;
        // A reader with no seat that reaches the space has no rules to read: the defaults above stand, and the chat shows its no-seat note
        if (!HostRulesWanted(this.seatLookup, this.callerSeat !== null)) {
            this.RefreshView();
            return;
        }
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.GetSpaceChatHostRules(spaceId, conversationId);
            if (this.hostRulesRequestId !== requestId) return;
            if (res?.Success) {
                this.chatAgentReplyMode = res.AgentReplyMode ?? 'MentionOnly';
                this.chatAllowedAgentIds = res.AllowedAgentIDs ?? [];
                this.chatDecisionRoutingAvailable = res.DecisionRoutingAvailable === true;
                this.chatDefaultAgentId = res.DefaultAgentID ?? null;
                this.chatDefaultAgentName = res.DefaultAgentName ?? null;
                if (res.DefaultAgentID) {
                    this.spaceDefaultAgentId = res.DefaultAgentID;
                    this.spaceDefaultAgentName = res.DefaultAgentName ?? this.spaceDefaultAgentName;
                } else if (!conversationId) {
                    this.spaceDefaultAgentId = null;
                    this.spaceDefaultAgentName = null;
                }
                this.chatAgentHistoryFrom = res.AgentHistoryFrom ? new Date(res.AgentHistoryFrom) : null;
                this.chatMentionPeople = (res.MentionPeople ?? []).map(p => ({
                    ID: p.ID,
                    Name: p.Name,
                    Email: p.Email ?? null,
                }));
                this.canStartConversation = res.CanStartConversation ?? false;
                if (res.UploadMaxBytes && res.UploadMaxBytes > 0) this.uploadMaxBytes = res.UploadMaxBytes;
                this.canStartConversationKinds = (res.AllowedConversationKinds ?? []).filter(
                    (k): k is 'General' | 'Topic' | 'Private' | 'Assistant' =>
                        k === 'General' || k === 'Topic' || k === 'Private' || k === 'Assistant'
                );
                if (!this.isOneToOneActiveConversation && this.chatRetrievalScope === 'Everything') {
                    this.chatRetrievalScope = 'Subtree';
                }
            } else {
                this.chatAllowedAgentIds = [];
                this.chatDefaultAgentId = null;
                this.chatDefaultAgentName = null;
                this.canStartConversation = false;
                this.canStartConversationKinds = [];
                const refusalMsg = res?.ErrorMessage || 'Space chat host rules refused by server';
                LogError(`loadSpaceChatHostRules: server refused host rules for space ${spaceId}: ${refusalMsg}`);
            }
        } catch (err) {
            if (this.hostRulesRequestId !== requestId) return;
            this.chatAllowedAgentIds = [];
            this.chatDefaultAgentId = null;
            this.chatDefaultAgentName = null;
            this.canStartConversation = false;
            this.canStartConversationKinds = [];
            LogError('Error loading space chat host rules: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            if (this.hostRulesRequestId === requestId && UUIDsEqual(spaceId, this.activeSpaceId)) {
                this.RefreshView();
            }
        }
    }

    private receiptReachContext(spaceId: string) {
        return buildClientReceiptReachContext({
            chatAudience: this.chatAudienceBand,
            activeSpaceId: spaceId,
            canSeeTeamOnActiveSpace: this.canSeeTeamSide,
            reachableSpaces: this.rawSpaces.map((s) => ({
                id: s.ID,
                canSeeTeam: UUIDsEqual(s.ID, spaceId) ? this.canSeeTeamSide : this.chatAudienceBand === 'Team',
            })),
        });
    }

    private liveReceiptSourcesContext(spaceId: string): LiveReceiptSourcesContext {
        const spaceItems = this.librarySpaceIdLoaded && UUIDsEqual(this.librarySpaceIdLoaded, spaceId)
            ? this.libraryRows.map((row) => ({
                id: row.id,
                spaceId,
                band: (row.band === 'Team' ? 'Team' : 'Shared') as 'Shared' | 'Team',
            }))
            : undefined;
        const knowledgeSourceBandsBySpace: Record<string, Record<string, 'Shared' | 'Team'>> = {};
        for (const [sid, entry] of this.serverConfigurationBySpace.entries()) {
            knowledgeSourceBandsBySpace[sid.toLowerCase()] = buildActiveKnowledgeSourceBands(entry.configuration);
        }
        return {
            ...(spaceItems ? { spaceItems, scopedSpaceId: spaceId } : {}),
            knowledgeSourceBandsBySpace,
        };
    }

    private clearConversationSourceReceipts(): void {
        this.rawConversationReceipts = [];
        this.streamedTurnReceipts = [];
        this.chatSourceReceipts = [];
    }

    private refreshVisibleSourceReceipts(spaceId: string): void {
        if (!isValidUuid(spaceId)) {
            this.chatSourceReceipts = [];
            return;
        }
        const reach = this.receiptReachContext(spaceId);
        const liveSources = this.liveReceiptSourcesContext(spaceId);
        let mapped = filterAndMapSourceReceipts(this.rawConversationReceipts, reach, liveSources);
        for (const streamed of this.streamedTurnReceipts) {
            const parsed = parseTurnSourceReceiptsPayload(streamed.rawJson, streamed.detailId, reach, liveSources);
            mapped = mergeAnswerSourceReceipts(mapped, parsed);
        }
        this.chatSourceReceipts = mapped;
    }

    private async loadConversationSourceReceipts(spaceId: string, convId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId) || !isValidUuid(convId) || !this.currentUser) {
            this.clearConversationSourceReceipts();
            return;
        }
        const isLatest = this.receiptReads.Begin();
        const cfg = this.configurationOf(spaceId);
        const activeKnowledgeSourceBandsBySpace = cfg
            ? { [spaceId.toLowerCase()]: buildActiveKnowledgeSourceBands(cfg) }
            : undefined;
        try {
            await guardedLoad(
                () => isLatest() && isCurrent() && UUIDsEqual(this.activeConversationId, convId),
                () => CollaborationEngineBase.Instance.LoadSpaceAgentSourceReceiptsForConversation(
                    convId,
                    this.currentUser!,
                    this.ProviderToUse,
                    activeKnowledgeSourceBandsBySpace ? { activeKnowledgeSourceBandsBySpace } : undefined,
                ),
                (loadedRows) => {
                    this.rawConversationReceipts = loadedRows;
                    this.refreshVisibleSourceReceipts(spaceId);
                    this.RefreshView();
                },
            );
        } catch (err) {
            LogError('Failed to load conversation source receipts: ' + (err instanceof Error ? err.message : String(err)));
            if (isLatest() && isCurrent() && UUIDsEqual(this.activeConversationId, convId)) {
                this.clearConversationSourceReceipts();
                this.RefreshView();
            }
        }
    }

    public onChatAfterAgentTurnCompleted(): void {
        if (this.activeSpaceId && this.activeConversationId) {
            void this.loadConversationSourceReceipts(this.activeSpaceId, this.activeConversationId, this.currentSelection());
        }
    }

    public handleAgentTurn = async (
        request: AgentTurnRequest,
        options?: { spaceIdOverride?: string; clientSafe?: boolean; planMode?: boolean },
    ): Promise<SpaceTurnResult> => {
        try {
            const targetSpaceId = options?.spaceIdOverride || this.activeSpaceId;
            const client = new CollaborationClient(this.graphQLExecutor);
            const input = spaceTurnInput(targetSpaceId, request, this.chatRetrievalScope, {
                clientSafe: options?.clientSafe,
                planMode: options?.planMode,
            });
            const result = spaceTurnResult(await client.ExecuteSpaceChatTurn(input));
            if (this.destroyed) {
                return result;
            }
            if (
                UUIDsEqual(targetSpaceId, this.activeSpaceId) &&
                UUIDsEqual(request.ConversationId, this.activeConversationId) &&
                !this.isClientPreview
            ) {
                this.chatCitations = result.Citations ?? [];
                if (result.SourceReceiptsJSON && result.ReplyDetailIds?.[0]) {
                    this.streamedTurnReceipts.push({
                        detailId: result.ReplyDetailIds[0],
                        rawJson: result.SourceReceiptsJSON,
                    });
                    this.refreshVisibleSourceReceipts(targetSpaceId);
                }
            }
            this.RefreshView();
            return result;
        } catch (error) {
            LogError(`Failed to execute space chat turn: ${error instanceof Error ? error.message : String(error)}`);
            return spaceTurnFailure(error);
        }
    };

    public onChatCitationClicked(citation: SpaceChatCitationModel): void {
        if (!citation?.SpaceItemID) return;
        const artifactEntityId = typeof this.artifactsEntityId === 'function' ? this.artifactsEntityId() : '';
        const matchedRow = this.libraryRows.find((r) => UUIDsEqual(r.id, citation.SpaceItemID));
        if (matchedRow?.artifactId) {
            this.openArtifactSlideover({ artifactId: matchedRow.artifactId, title: matchedRow.name || citation.Name });
            return;
        }
        if (artifactEntityId && citation.EntityID && UUIDsEqual(citation.EntityID, artifactEntityId)) {
            const artifactId = bareRecordId(citation.RecordID ?? '');
            if (artifactId) {
                this.openArtifactSlideover({ artifactId, title: citation.Name });
                return;
            }
        }
        if (!this.hasTab('Library')) return;
        this.selectedItemId = citation.SpaceItemID;
        this.isDrawerOpen = true;
        this.setTab('Library');
        this.UpdateQueryParams({ tab: 'library', item: citation.SpaceItemID });
        void this.showPreviewFor(citation.SpaceItemID);
        this.RefreshView();
    }

    public onChatSourceReceiptOpen(receipt: SpaceChatAnswerSourceReceipt): void {
        const artifactEntityId = typeof this.artifactsEntityId === 'function' ? this.artifactsEntityId() : '';
        const target = resolveSourceReceiptOpenTarget(
            receipt,
            this.activeSpaceId,
            this.libraryRows,
            this.hasTab('Library'),
            artifactEntityId,
        );
        switch (target.kind) {
            case 'artifact-slideover':
                this.openArtifactSlideover({ artifactId: target.artifactId, title: target.title });
                break;
            case 'library-preview':
                this.selectedItemId = target.spaceItemId;
                this.isDrawerOpen = true;
                this.setTab('Library');
                this.UpdateQueryParams({ tab: 'library', item: target.spaceItemId });
                void this.showPreviewFor(target.spaceItemId);
                this.RefreshView();
                break;
            case 'space-item':
                this.pendingPinTarget = `item:${target.spaceItemId}`;
                this.openSpaceOnTab(target.spaceId, 'Library');
                break;
            case 'entity-record':
                SharedService.Instance.OpenEntityRecord(target.entityName, CompositeKey.FromID(target.recordId));
                break;
            case 'unavailable':
                SharedService.Instance.CreateSimpleNotification(target.message, 'warning', 4000);
                break;
        }
    }

    public onTaskSelected(task: TaskItemModel): void {
        if (!task?.id) return;
        SharedService.Instance.OpenEntityRecord('MJ_BizApps_Tasks: Tasks', CompositeKey.FromID(task.id));
    }

    public async onTaskToggled(task: TaskItemModel): Promise<void> {
        if (this.isSpaceClosed || !this.effectiveCanContribute) {
            SharedService.Instance.CreateSimpleNotification(
                this.isSpaceClosed ? 'Cannot change task status in a closed space.' : 'You do not have permission to update tasks in this space.',
                'warning', 3000);
            return;
        }
        const isCompleted = task.status === 'Completed';
        const newEntityStatus: TaskEntity['Status'] = isCompleted ? 'InProgress' : 'Completed';
        const previousStatus = task.status;
        task.status = newEntityStatus;
        this.RefreshView();
        try {
            const md = this.ProviderToUse;
            const taskEntity = await md.GetEntityObject<TaskEntity>('MJ_BizApps_Tasks: Tasks');
            if (await taskEntity.Load(task.id)) {
                taskEntity.Status = newEntityStatus;
                if (newEntityStatus === 'Completed') {
                    taskEntity.PercentComplete = 100;
                }
                const saved = await taskEntity.Save();
                if (!saved) {
                    task.status = previousStatus;
                    this.RefreshView();
                    SharedService.Instance.CreateSimpleNotification('Failed to update task: ' + (taskEntity.LatestResult?.CompleteMessage ?? ''), 'error', 5000);
                }
            } else {
                task.status = previousStatus;
                this.RefreshView();
                SharedService.Instance.CreateSimpleNotification('Failed to load task for status update.', 'error', 5000);
            }
        } catch (err) {
            task.status = previousStatus;
            this.RefreshView();
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error toggling task: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Error updating task: ' + msg, 'error', 5000);
        }
    }

    public async onCreateTask(payload: { name: string; band: SpaceBand; priority: string }): Promise<string | null> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return null;
        }
        const isCurrent = this.currentSelection();
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? payload.band : 'Shared';
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceTask({
                SpaceID: spaceId,
                Name: payload.name,
                Band: safeBand,
            });
            if (!res.Success) {
                const msg = res.ErrorMessage || 'Failed to create task';
                LogError('Failed to create space task: ' + msg);
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
                }
                return null;
            }

            if (res.TaskID && payload.priority) {
                const priorityMap: Record<string, TaskEntity['Priority']> = {
                    Low: 'Low',
                    Medium: 'Medium',
                    High: 'High',
                    Urgent: 'Critical',
                    Critical: 'Critical',
                };
                const mappedPriority = priorityMap[payload.priority];
                if (mappedPriority) {
                    const md = this.ProviderToUse;
                    const taskEntity = await md.GetEntityObject<TaskEntity>('MJ_BizApps_Tasks: Tasks');
                    if (await taskEntity.Load(res.TaskID)) {
                        taskEntity.Priority = mappedPriority;
                        const saved = await taskEntity.Save();
                        if (!saved) {
                            LogError('Failed to save task priority: ' + (taskEntity.LatestResult?.CompleteMessage || ''));
                        }
                    }
                }
            }

            if (this.destroyed || !isCurrent()) {
                return res.TaskID ?? null;
            }
            await this.loadSpaceTasks(spaceId, isCurrent);
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
            return res.TaskID ?? null;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error creating task: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Error creating task: ' + msg, 'error', 5000);
            }
            return null;
        }
    }

    public async onOverviewAskRequested(query: string): Promise<void> {
        const text = query?.trim() ?? '';
        if (!text || this.isSubmittingAsk) return;
        if (!this.canStartConversation || this.isSpaceClosed) {
            SharedService.Instance.CreateSimpleNotification('You do not have permission to start conversations in this space.', 'warning', 3000);
            return;
        }

        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        // The assistant to ask is this space's, so it is read before the await; the person can have moved to another space by then
        const askedMessage = this.askMessage(text);
        const name = text.length > 50 ? `${text.slice(0, 47)}...` : text;
        const beforeAsk: BeforeStartChatEvent = { cancel: false, spaceId, name, kind: 'General' };
        if (!this.runBeforeHook('BeforeStartChat', spaceId, () => this.uiDriver.BeforeStartChat(beforeAsk))) {
            SharedService.Instance.CreateSimpleNotification("This space's type couldn't check this conversation.", 'error', 5000);
            return;
        }
        if (beforeAsk.cancel) {
            SharedService.Instance.CreateSimpleNotification(beforeAsk.cancelReason ?? 'This space does not allow a new conversation.', 'warning', 5000);
            return;
        }
        const beforePost: BeforePostMessageEvent = { cancel: false, spaceId, chatId: '', messageText: askedMessage };
        if (!this.runBeforeHook('BeforePostMessage', spaceId, () => this.uiDriver.BeforePostMessage(beforePost))) {
            SharedService.Instance.CreateSimpleNotification("This space's type couldn't check this message.", 'error', 5000);
            return;
        }
        if (beforePost.cancel) {
            SharedService.Instance.CreateSimpleNotification(beforePost.cancelReason ?? 'This space does not allow posting that message.', 'warning', 5000);
            return;
        }
        this.isSubmittingAsk = true;
        this.RefreshView();
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceConversation({
                SpaceID: spaceId,
                Name: name,
                Kind: 'General',
            });

            if (res.Success && res.ConversationID && !isCurrent()) {
                // Started in a space the person has left: the conversation exists there, with the question waiting in it
                this.pendingChatMessage = askedMessage;
                this.pendingChatMessageConversationId = res.ConversationID;
                SharedService.Instance.CreateSimpleNotification('Conversation started in the space you left. Your question is waiting there.', 'info', 4000);
            } else if (res.Success && res.ConversationID) {
                this.pendingChatMessage = askedMessage;
                this.pendingChatMessageConversationId = res.ConversationID;
                this.activeConversationId = res.ConversationID;
                await this.loadSpaceConversations(spaceId, isCurrent, res.ConversationID);
                await this.loadSpaceChatHostRules(spaceId, res.ConversationID);
                if (!isCurrent()) return;
                this.setTab('Chat');
                this.UpdateQueryParams({ tab: 'chat', conv: res.ConversationID });
                this.RefreshView();
            } else {
                const msg = res.ErrorMessage || 'Failed to start conversation';
                LogError('onOverviewAskRequested error: ' + msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('onOverviewAskRequested error: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Failed to start conversation: ' + msg, 'error', 5000);
        } finally {
            this.isSubmittingAsk = false;
            this.RefreshView();
        }
    }

    /** The ask box's question as the chat sends it: tagged with the space's default assistant, when it has one. */
    private askMessage(text: string): string {
        const defaultAgentId = this.chatDefaultAgentId;
        if (!defaultAgentId) return text;
        const mention = `@${JSON.stringify({ type: 'agent', id: defaultAgentId, name: this.chatDefaultAgentName ?? 'Assistant' })}`;
        return `${mention} ${text}`;
    }

    /** True while an invite is with the server: the People form stays as it is. */
    public isSendingInvite = false;
    /** What the server said about the last invite: the form clears and closes only when it succeeded. */
    public isAddingExistingMember = false;
    public addExistingOutcome: { ok: boolean; message: string } | null = null;
    public existingDirectoryUsers: CollabDirectoryUser[] = [];
    private existingDirectoryLoaded = false;
    private existingDirectoryLoading = false;

    /** Loads active MJ users once per session for internal staff to seat existing users without magic links. */
    private async loadExistingDirectoryUsers(): Promise<void> {
        if (this.existingDirectoryLoaded || this.existingDirectoryLoading) return;
        if (!this.effectiveCanSeeTeamSide || this.isClientPreview) return;
        if (!this.effectiveCanInviteHere && !this.mayAdministerSpaces) return;
        this.existingDirectoryLoading = true;
        try {
            const rv = new RunView(this.RunViewToUse);
            const [usersRes, peopleRes] = await rv.RunViews([
                {
                    EntityName: 'MJ: Users',
                    ExtraFilter: 'IsActive = 1',
                    OrderBy: 'Name ASC',
                    Fields: ['ID', 'Name', 'FirstName', 'LastName', 'Email', 'Type', 'UserImageURL'],
                    ResultType: 'simple',
                    // row-cap-ok: MJ user directory picker cap for space seating
                    MaxRows: 500,
                },
                {
                    EntityName: PEOPLE_ENTITY,
                    ExtraFilter: 'LinkedUserID IS NOT NULL',
                    Fields: ['ID', 'LinkedUserID', 'DisplayName', 'PhotoURL'],
                    ResultType: 'simple',
                    // row-cap-ok: linked person lookup for directory picker
                    MaxRows: 500,
                },
            ]);
            if (this.destroyed || this.isClientPreview || !this.effectiveCanSeeTeamSide) {
                return;
            }
            const peopleByUserId = new Map<string, { id: string; displayName?: string | null; photoUrl?: string | null }>();
            if (peopleRes?.Success && Array.isArray(peopleRes.Results)) {
                for (const p of peopleRes.Results as Array<{ ID: string; LinkedUserID?: string | null; DisplayName?: string | null; PhotoURL?: string | null }>) {
                    if (p.LinkedUserID) {
                        peopleByUserId.set(NormalizeUUID(p.LinkedUserID), {
                            id: p.ID,
                            displayName: p.DisplayName,
                            photoUrl: p.PhotoURL,
                        });
                    }
                }
            }
            if (usersRes?.Success && Array.isArray(usersRes.Results)) {
                const list: CollabDirectoryUser[] = [];
                for (const u of usersRes.Results as Array<{ ID: string; Name?: string | null; FirstName?: string | null; LastName?: string | null; Email?: string | null; Type?: string | null; UserImageURL?: string | null }>) {
                    if (!u.ID) continue;
                    const email = (u.Email || '').trim();
                    const lowerEmail = email.toLowerCase();
                    if (lowerEmail.endsWith('@magic-link.local') || lowerEmail === 'system@memberjunction.org') continue;
                    if ((u.Name || '').trim().toLowerCase() === 'anonymous' || (u.Name || '').trim().toLowerCase() === 'system') continue;
                    const linked = peopleByUserId.get(NormalizeUUID(u.ID));
                    const fullFromParts = [u.FirstName, u.LastName].filter((s) => !!s && s.trim() && s.trim() !== 'Guest').join(' ').trim();
                    const displayName = (linked?.displayName || fullFromParts || u.Name || email || '').trim();
                    if (!displayName) continue;
                    list.push({
                        id: u.ID,
                        name: displayName,
                        email,
                        avatarUrl: linked?.photoUrl || u.UserImageURL || undefined,
                        personId: linked?.id,
                    });
                }
                list.sort((a, b) => a.name.localeCompare(b.name));
                this.existingDirectoryUsers = list;
                this.existingDirectoryLoaded = true;
            }
        } catch (err) {
            LogError('Failed to load existing MJ users for directory picker: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            this.existingDirectoryLoading = false;
            if (!this.destroyed) {
                this.RefreshView();
            }
        }
    }

    /** Seats an existing MJ user directly on this space (no magic link minted or emailed). */
    public async onAddExistingMember(payload: { userId: string; name: string; email: string; personId?: string; role: string }): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !isValidUuid(spaceId) || !isValidUuid(payload.userId) || this.isSpaceClosed || this.isClientPreview) return;
        const isCurrent = this.currentSelection();
        const failed = (message: string): void => {
            LogError(`Add member refused: ${message}`);
            if (!this.destroyed && isCurrent()) {
                this.addExistingOutcome = { ok: false, message };
                SharedService.Instance.CreateSimpleNotification(message, 'error', 5000);
            }
        };
        const before: BeforeInviteEvent = { cancel: false, spaceId, email: payload.email || payload.name, role: payload.role };
        if (!this.runBeforeHook('BeforeInvite', spaceId, () => this.uiDriver.BeforeInvite(before))) {
            failed("This space's type couldn't check this addition.");
            this.RefreshView();
            return;
        }
        if (before.cancel) {
            failed(before.cancelReason ?? 'This space does not allow adding that person.');
            this.RefreshView();
            return;
        }
        this.isAddingExistingMember = true;
        this.addExistingOutcome = null;
        this.RefreshView();
        try {
            const roleType = CollaborationEngineBase.Instance.SpaceRoleTypeByCode(payload.role);
            if (!roleType) {
                failed(`There is no role called ${payload.role}.`);
                return;
            }
            const rv = new RunView(this.RunViewToUse);
            const existingRes = await rv.RunView<{ ID: string; Status: string }>({
                EntityName: 'MJ_BizApps_Collaboration: Space Members',
                ExtraFilter: `SpaceID = '${spaceId}' AND UserID = '${payload.userId}'`,
                Fields: ['ID', 'Status'],
                MaxRows: 1,
                ResultType: 'simple',
                BypassCache: true,
            });
            if (this.destroyed || !isCurrent()) return;
            const existingRow = existingRes?.Success ? existingRes.Results?.[0] : undefined;
            if (existingRow && existingRow.Status !== 'Removed') {
                failed(existingRow.Status === 'Invited' ? `${payload.name} is already invited to this space.` : `${payload.name} is already in this space.`);
                return;
            }

            const seat = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>(
                'MJ_BizApps_Collaboration: Space Members',
                this.currentUser ?? undefined,
            );
            if (this.destroyed || !isCurrent()) return;
            if (existingRow?.ID) {
                if (!(await seat.Load(existingRow.ID))) {
                    failed(`Could not load the previous seat for ${payload.name}.`);
                    return;
                }
            } else {
                seat.NewRecord();
                seat.SpaceID = spaceId;
                seat.UserID = payload.userId;
            }
            if (this.destroyed || !isCurrent()) return;
            seat.SpaceRoleTypeID = roleType.ID;
            seat.Status = 'Active';
            seat.Band = roleType.CanSeeTeamBand ? 'Team' : 'Shared';
            if (payload.personId && !seat.PersonID) {
                seat.PersonID = payload.personId;
            }
            if (!(await seat.Save())) {
                const msg = seat.LatestResult?.CompleteMessage || `Could not add ${payload.name}.`;
                failed(msg);
                return;
            }
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            if (this.destroyed || !isCurrent()) return;
            const savedStatus = (seat.Status ?? 'Active').trim();
            const message = savedStatus === 'Invited'
                ? `${payload.name} was added and is waiting for owner approval.`
                : `Added ${payload.name} as ${roleType.Name}`;
            this.addExistingOutcome = { ok: true, message };
            this.toasts.Show(message);
            await this.loadSpaceMembers(spaceId, isCurrent);
        } catch (error) {
            failed(error instanceof Error ? error.message : String(error));
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isAddingExistingMember = false;
                this.RefreshView();
            }
        }
    }

    public inviteOutcome: { ok: boolean; message: string } | null = null;

    /**
     * Invites a person through MintSpaceLink, which saves the seat through the member gate and emails a sign-in link.
     * The person needs no account yet, and a client admin (whose role may invite) can do it: the browser reads no other user.
     */
    public async onInviteMember(payload: { email: string; role: string }): Promise<void> {
        // The space and selection are taken before the first await: an invite that finishes after a switch must not
        // show its banner in the next space
        const spaceId = this.activeSpaceId;
        if (!spaceId || this.isSpaceClosed || this.isClientPreview) return;
        const isCurrent = this.currentSelection();
        const failed = (message: string): void => {
            LogError(`Invite refused: ${message}`);
            if (!this.destroyed && isCurrent()) {
                this.inviteOutcome = { ok: false, message };
                SharedService.Instance.CreateSimpleNotification(message, 'error', 5000);
            }
        };
        // The type's UI driver may cancel the invite before it is sent; the server's driver still enforces its own rules
        const before: BeforeInviteEvent = { cancel: false, spaceId, email: payload.email, role: payload.role };
        if (!this.runBeforeHook('BeforeInvite', spaceId, () => this.uiDriver.BeforeInvite(before))) {
            failed("This space's type couldn't check this invite.");
            this.RefreshView();
            return;
        }
        if (before.cancel) {
            failed(before.cancelReason ?? 'This space does not allow that invite.');
            this.RefreshView();
            return;
        }
        this.isSendingInvite = true;
        this.inviteOutcome = null;
        this.inviteRedemptionUrl = null;
        this.RefreshView();
        try {
            const roleId = CollaborationEngineBase.Instance.SpaceRoleTypeByCode(payload.role)?.ID;
            if (!roleId) {
                failed(`Invite refused: there is no role called ${payload.role}.`);
                return;
            }
            const client = new CollaborationClient(this.graphQLExecutor);
            const result = await client.MintSpaceLink({ SpaceID: spaceId, Email: payload.email, RoleID: roleId });
            if (this.destroyed || !isCurrent()) {
                if (result.Success) CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
                return;
            }
            if (!result.Success) {
                failed(result.ErrorMessage || 'Invite refused.');
                return;
            }
            // On success the server's message says what happened: seated, Invited awaiting approval, already seated, and whether a link was sent
            const message = result.Message || 'They are seated.';
            this.inviteOutcome = { ok: true, message };
            this.inviteRedemptionUrl = result.RedemptionUrl ?? null;
            this.toasts.Show(`Invite sent to ${payload.email}`);
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            await this.loadSpaceMembers(spaceId, isCurrent);
        } catch (error) {
            failed(error instanceof Error ? error.message : String(error));
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isSendingInvite = false;
                this.RefreshView();
            }
        }
    }

    /** True while a seat change is with the server. */
    public isChangingSeat = false;

    /** Changes one of this space's own seats, then reads the people again. A refusal is shown as the server worded it. */

    private async changeSeat(member: SpaceMemberModel, change: (seat: mjBizAppsCollaborationSpaceMemberEntity) => void, doing: string, done: string): Promise<void> {
        if (this.isChangingSeat || this.isSpaceClosed || this.isClientPreview) return;
        const spaceId = this.activeSpaceId;
        if (!spaceId) return;
        this.isChangingSeat = true;
        const isCurrent = this.currentSelection();
        try {
            const seat = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>('MJ_BizApps_Collaboration: Space Members', this.currentUser ?? undefined);
            if (this.destroyed || !isCurrent()) return;
            if (!(await seat.Load(member.id))) {
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification(`Could not ${doing}: the seat was not found.`, 'error', 5000);
                }
                return;
            }
            if (this.destroyed || !isCurrent()) return;
            change(seat);
            if (!(await seat.Save())) {
                const msg = seat.LatestResult?.CompleteMessage || `Could not ${doing}.`;
                LogError(`Could not ${doing} for ${member.name}: ${msg}`);
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification(msg, 'error', 6000);
                }
                return;
            }
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            if (this.destroyed || !isCurrent()) return;
            this.toasts.Show(done);
            // A change to the caller's own seat changes what they may do here: resolve the seat (and the right to configure) again
            if (this.currentUser && UUIDsEqual(member.userId, this.currentUser.ID)) {
                const space = this.activeSpaceRecord;
                if (space) await this.updateBandChoice(space, isCurrent);
                if (this.destroyed || !isCurrent()) return;
                await this.updateCanConfigureCurrentSpace();
            }
            if (this.destroyed || !isCurrent()) return;
            await this.loadSpaceMembers(spaceId, isCurrent);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Could not ${doing}: ${msg}`);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification(`Could not ${doing}: ${msg}`, 'error', 6000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isChangingSeat = false;
                this.RefreshView();
            }
        }
    }

    public onApproveMember(member: SpaceMemberModel): Promise<void> {
        return this.changeSeat(member, (seat) => { seat.Status = 'Active'; }, 'approve the seat', `Approved ${member.name}${member.band === 'Shared' ? ' (Shared access only)' : ''}`);
    }

    public onRemoveMember(member: SpaceMemberModel): Promise<void> {
        return this.changeSeat(member, (seat) => { seat.Status = 'Removed'; }, 'remove the seat', `Removed ${member.name}`);
    }

    public onChangeMemberRole(change: { member: SpaceMemberModel; roleCode: string }): Promise<void> {
        const roleId = CollaborationEngineBase.Instance.SpaceRoleTypeByCode(change.roleCode)?.ID;
        if (!roleId) {
            SharedService.Instance.CreateSimpleNotification(`There is no role called ${change.roleCode}.`, 'error', 5000);
            return Promise.resolve();
        }
        return this.changeSeat(change.member, (seat) => { seat.SpaceRoleTypeID = roleId; }, 'change the role', 'Role updated');
    }

    /** True while a close or reopen is with the server. */
    public isChangingLifecycle = false;

    /** Closes or reopens the space shown. A reopen carries no other change, so it is saved on its own. */
    public async onChangeSpaceLifecycle(closing: boolean): Promise<void> {
        if (this.isChangingLifecycle) return;
        const verb = closing ? 'close' : 'reopen';
        // The right is checked before the lock is taken, so a refusal can't leave Close and Reopen disabled
        if (!(closing ? this.canCloseCurrentSpace : this.canReopenCurrentSpace)) {
            SharedService.Instance.CreateSimpleNotification(`You do not have permission to ${verb} this space.`, 'warning', 4000);
            return;
        }
        if (!closing && this.isSpaceTerminal(this.activeSpaceRecord)) {
            SharedService.Instance.CreateSimpleNotification('Closed spaces cannot be reopened.', 'warning', 4000);
            return;
        }
        this.isChangingLifecycle = true;
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        try {
            const spaceEntity = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceEntity>('MJ_BizApps_Collaboration: Spaces');
            if (!isValidUuid(spaceId) || !(await spaceEntity.Load(spaceId))) {
                SharedService.Instance.CreateSimpleNotification(`Could not ${verb} the space: it was not found.`, 'error', 5000);
                return;
            }
            const engine = CollaborationEngineBase.Instance;
            if (closing) {
                const terminalStatus = engine.FirstTerminalStatusForType(spaceEntity.SpaceTypeID);
                if (terminalStatus) {
                    spaceEntity.StatusID = terminalStatus.ID;
                }
                spaceEntity.ClosedAt = new Date();
            } else {
                const currentStatus = engine.EffectiveStatusForSpace({
                    StatusID: spaceEntity.StatusID,
                    SpaceTypeID: spaceEntity.SpaceTypeID,
                    ClosedAt: spaceEntity.ClosedAt,
                });
                if (currentStatus?.IsTerminal) {
                    SharedService.Instance.CreateSimpleNotification('Closed spaces cannot be reopened.', 'warning', 4000);
                    return;
                }
                const defaultStatus = engine.DefaultStatusForType(spaceEntity.SpaceTypeID);
                if (defaultStatus) {
                    spaceEntity.StatusID = defaultStatus.ID;
                }
                spaceEntity.ClosedAt = null;
            }
            if (!(await spaceEntity.Save())) {
                const msg = spaceEntity.LatestResult?.CompleteMessage || `Could not ${verb} the space.`;
                LogError(`Could not ${verb} space ${spaceId}: ${msg}`);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 6000);
                return;
            }
            const raw = this.rawSpaces.find(sp => UUIDsEqual(sp.ID, spaceId));
            if (raw) {
                raw.StatusID = spaceEntity.StatusID;
                raw.ClosedAt = spaceEntity.ClosedAt;
                this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
            }
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            this.primeEngineSpacesCache();
            if (isCurrent()) {
                this.activeSpaceEntity = spaceEntity;
                // Read the space again as it now is: the header, the caller's seat and bands, the host rules and the conversations
                // (a close archives them) all followed its old state. The re-read is a new selection, counted when it starts, so the
                // check for "still here" is taken right after starting it and before waiting for it.
                const reread = this.selectSpaceInternal(spaceId, true);
                const stillHere = this.currentSelection();
                await reread;
                if (stillHere()) {
                    this.settingsSaveSuccess = closing ? 'The space is closed.' : 'The space is open again.';
                    this.settingsInfoMessage = '';
                }
            }
            this.toasts.Show(closing ? `${spaceEntity.Name} closed` : 'Settings saved');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Error trying to ${verb} space ${spaceId}: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(`Could not ${verb} the space: ${msg}`, 'error', 6000);
        } finally {
            this.isChangingLifecycle = false;
            this.RefreshView();
        }
    }

    /** Active sending MJ Communication Providers for per-space invite email delivery overrides. */
    public emailProviderOptions: string[] = [];
    private emailProvidersLoadPromise: Promise<void> | null = null;

    private async loadEmailProviderOptions(): Promise<void> {
        if (this.emailProvidersLoadPromise) return this.emailProvidersLoadPromise;
        this.emailProvidersLoadPromise = (async () => {
            try {
                const rv = new RunView(this.RunViewToUse);
                const res = await rv.RunView<{ Name?: string | null }>({
                    EntityName: 'MJ: Communication Providers',
                    ExtraFilter: "Status = 'Active' AND SupportsSending = 1",
                    Fields: ['Name'],
                    OrderBy: 'Name ASC',
                    ResultType: 'simple',
                    MaxRows: 50,
                });
                if (res?.Success && Array.isArray(res.Results)) {
                    const names = [...new Set(
                        res.Results
                            .map((r) => (r.Name ?? '').trim())
                            .filter((n) => n.length > 0),
                    )];
                    this.emailProviderOptions = names;
                    this.RefreshView();
                }
            } catch {
                // Users without read access on MJ: Communication Providers still see any saved override or host default
            }
        })();
        return this.emailProvidersLoadPromise;
    }

    /** The design's message for a settings save: an icon-only change, a seal or unseal, or a plain save. */
    private settingsSavedMessage(changes: object, saved: SpaceSettingsModel): string {
        const changed = Object.keys(changes);
        if (changed.length === 1 && changed[0] === 'IconClass') return 'Updated space icon';
        if (changed.length === 1 && changed[0] === 'EmailDelivery') return 'Updated email delivery settings';
        if (changed.includes('InheritsMembership')) {
            if (!saved.inheritsMembership) return `${saved.name} sealed`;
            const parent = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, this.activeSpaceRecord?.ParentID ?? ''));
            return parent ? `${saved.name} inherits ${parent.Name} seats` : 'Settings saved';
        }
        return 'Settings saved';
    }

    public get parentIsSealed(): boolean {
        const parent = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, this.activeSpaceRecord?.ParentID ?? ''));
        return parent ? parent.InheritsMembership === false : false;
    }

    /** Outside people who reach this space through its parent: they lose access if it is sealed. */
    public get inheritedOutsideNames(): string[] {
        return this.spaceMembers.filter((m) => m.status === 'Active' && m.band === 'Shared' && m.inherited).map((m) => m.name);
    }

    /** Pause, from Save settings: the space moves to its type's paused status. */
    public async onPauseSpace(): Promise<void> {
        if (this.isChangingLifecycle) return;
        if (!this.canCloseCurrentSpace) {
            SharedService.Instance.CreateSimpleNotification('You do not have permission to pause this space.', 'warning', 4000);
            return;
        }
        this.isChangingLifecycle = true;
        const spaceId = this.activeSpaceId;
        try {
            const space = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceEntity>('MJ_BizApps_Collaboration: Spaces', this.currentUser ?? undefined);
            if (!isValidUuid(spaceId) || !(await space.Load(spaceId))) {
                SharedService.Instance.CreateSimpleNotification('Could not pause the space: it was not found.', 'error', 5000);
                return;
            }
            const statuses = CollaborationEngineBase.Instance.StatusesForType(space.SpaceTypeID);
            const paused = statuses.find((st) => st.Name === 'Paused') ?? statuses.find((st) => st.ReadOnly && !st.IsTerminal);
            if (!paused) {
                SharedService.Instance.CreateSimpleNotification('This kind of space has no paused status.', 'warning', 5000);
                return;
            }
            space.StatusID = paused.ID;
            if (!(await space.Save())) {
                const msg = space.LatestResult?.CompleteMessage || 'Could not pause the space.';
                LogError(`Could not pause space ${spaceId}: ${msg}`);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 6000);
                return;
            }
            const raw = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, spaceId));
            if (raw) {
                raw.StatusID = space.StatusID;
                this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
            }
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            this.primeEngineSpacesCache();
            if (UUIDsEqual(this.activeSpaceId, spaceId)) await this.selectSpaceInternal(spaceId, true);
            this.toasts.Show('Settings saved');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Error pausing space ${spaceId}: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(`Could not pause the space: ${msg}`, 'error', 6000);
        } finally {
            this.isChangingLifecycle = false;
            this.RefreshView();
        }
    }

    public async onSaveSettings(settings: SpaceSettingsModel): Promise<void> {
        if (!this.canConfigureCurrentSpace) {
            const msg = 'Cannot save space settings: user lacks Configure Spaces authorization';
            LogError(msg);
            SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
            return;
        }
        // Everything this save needs from the screen is taken before the first await: the copy that counts as saved (an edit made
        // during the save must not), what changed, and which space and selection it belongs to
        const savedCopy: SpaceSettingsModel = { ...settings };
        const changes = this.settingsSession.Changes(savedCopy);
        const stillShown = this.currentSelection();
        this.isSavingSettings = true;
        this.settingsSaveSuccess = '';
        this.settingsInfoMessage = '';
        this.RefreshView();
        try {
            const targetId = savedCopy.id || this.activeSpaceId;
            if (!targetId || !isValidUuid(targetId)) {
                const msg = 'Cannot save space settings: invalid or missing space ID';
                LogError(msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
                this.isSavingSettings = false;
                return;
            }
            if (Object.keys(changes).length === 0) {
                this.isSavingSettings = false;
                this.settingsInfoMessage = 'No changes to save.';
                this.toasts.Show('No changes to save.');
                this.RefreshView();
                return;
            }
            const md = this.ProviderToUse;
            const spaceEntity = await md.GetEntityObject<mjBizAppsCollaborationSpaceEntity>('MJ_BizApps_Collaboration: Spaces');
            if (await spaceEntity.Load(targetId)) {
                // Write only what the person changed from what the screen showed them, so a rename can't turn
                // a type-default retention into a chosen one
                applySettingsChanges(spaceEntity, changes);
                const saveOk = await spaceEntity.Save();
                if (!saveOk) {
                    const errMsg = spaceEntity.LatestResult?.CompleteMessage || 'Failed to save space settings.';
                    LogError('Failed to save space settings: ' + errMsg);
                    SharedService.Instance.CreateSimpleNotification('Failed to save space settings: ' + errMsg, 'error', 5000);
                    this.isSavingSettings = false;
                    this.RefreshView();
                    return;
                }

                // The space's own row is what was saved, whichever space is on screen now
                const raw = this.rawSpaces.find(s => UUIDsEqual(s.ID, targetId));
                if (raw) {
                    raw.Name = savedCopy.name;
                    raw.Description = savedCopy.description;
                    raw.IconClass = savedCopy.iconClass;
                    raw.Color = savedCopy.color;
                    raw.ImageURL = savedCopy.imageUrl || null;
                    raw.BackgroundImageURL = savedCopy.backgroundImageUrl || null;
                    raw.InheritsMembership = savedCopy.inheritsMembership;
                    raw.AgentRetrieval = savedCopy.agentRetrieval as mjBizAppsCollaborationSpaceEntity['AgentRetrieval'];
                    raw.Configuration = spaceEntity.Configuration ?? null;
                    this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
                }
                CollaborationEngineBase.Instance.InvalidateSpaceCache(targetId);
                this.primeEngineSpacesCache();

                // The screen, its baseline and the header change only if this space is still the one shown; otherwise they belong to another
                if (stillShown()) {
                    this.settingsSession.Saved(savedCopy);
                    this.spaceSettings = this.settingsSession.Shown;
                    this.spaceTitle = savedCopy.name;
                    this.spaceSubtitle = savedCopy.description;
                    this.headerTypeIcon = savedCopy.iconClass;
                    this.headerTypeColor = savedCopy.color;
                    this.headerImageUrl = savedCopy.imageUrl || null;
                    this.headerBackgroundImageUrl = savedCopy.backgroundImageUrl || null;
                    this.settingsSaveSuccess = 'Space settings saved successfully.';
                }
                this.toasts.Show(this.settingsSavedMessage(changes, savedCopy));
            } else {
                const msg = 'Failed to load space to save settings.';
                LogError(msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error saving settings: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Error saving settings: ' + msg, 'error', 5000);
        } finally {
            this.isSavingSettings = false;
            this.RefreshView();
        }
    }

    // ── Dec 11 Consolidated Shell UX State & Backend RPC Wiring ────────────────────────────

    public isStandaloneMode = false;
    public isClientPreview = false;
    public isQuickJumpOpen = false;
    public isAssistantPanelOpen = false;
    public isPhoneMoreMenuOpen = false;
    public isDocEditorOpen = false;
    public isSavingDocVersion = false;
    public isCreatingDoc = false;
    public activeDocModel: CollabMjDocModel | null = null;
    public activeDocSpaceItemId: string | null = null;
    private readonly activeDocVersionIdsByNumber = new Map<number, string>();

    /** The "Your settings" drawer is open. */
    public isUserProfileOpen = false;
    private profileEmailOverride: string | null = null;
    private profileDisplayNameOverride: string | null = null;
    private profilePhoneOverride: string | null = null;
    public contactPrivacyPrefs: ContactPrivacyPreferences = createDefaultContactPrivacyPreferences();
    public contactPrivacyMode: ContactPrivacyMode | null = null;
    public notificationPrefs: CollaborationUserNotificationPreferences = createDefaultCollaborationNotificationPreferences();
    public calendarPrefs: CalendarConnectionPreferences = createDefaultCalendarConnectionPreferences();
    public spaceNotices: SpaceNoticeEventDTO[] = [];
    public bellAllMarkedRead = false;
    private acknowledgedBellKeys = new Set<string>();
    private readonly cachedOptedInTasksById = new UUIDMap<{
        taskTitle: string;
        spaceId: string;
        spaceName: string;
        dueLabel?: string;
    }>();
    private readonly deliverableStatusOverrides = new Map<string, 'SignedOff' | 'ChangesRequested'>();
    private readonly activeAssistantConversationIdBySpace = new UUIDMap<string>();

    public isScanningShareCheck = false;
    private shareScanFindingsRaw: ShareCheckFinding[] = [];
    private shareAppliedFindingIds = new Set<string>();

    public workSubMode: 'tasks' | 'priorities' = 'tasks';
    public prioritiesPayload: SpacePrioritiesPayload = createEmptySpacePrioritiesPayload();
    private loadedPrioritiesForSpace: string | null = null;

    public isChatFilesScopeOpen = false;
    /** Follow-ups started from a message in this visit, shown under that message. They are not stored, so a reload drops them. */
    public chatMessageFollowUps: SpaceChatMessageFollowUp[] = [];
    public isChatBranchDialogOpen = false;
    public chatBranchSourceMessageId = '';
    public chatBranchSourceAuthorName = '';
    public chatBranchSourceMessageText = '';
    public isSubmittingChatBranch = false;

    public meetingRailFilter: CollabMeetingFilter = 'all';
    public meetingRailSearch = '';
    public meetingDrawerItems: CollabMeetingDrawerItem[] = [];
    public activeMeetingDrawerItem: CollabMeetingDrawerItem | null = null;

    public assistantSpaceId: string | null = null;
    public assistantScopeMode: CollabAssistantScopeMode = 'this-space';
    public assistantClientSafeMode = false;
    public assistantPlanFirst = false;
    public isAssistantSending = false;
    public assistantMessages: CollabAssistantMessage[] = [];
    private destroyed = false;
    private assistantTurnGeneration = 0;
    private assistantPollTimer: ReturnType<typeof setTimeout> | null = null;
    private assistantPollResolve: (() => void) | null = null;

    private clearAssistantPollTimer(): void {
        if (this.assistantPollTimer !== null) {
            clearTimeout(this.assistantPollTimer);
            this.assistantPollTimer = null;
        }
        const resolve = this.assistantPollResolve;
        this.assistantPollResolve = null;
        resolve?.();
    }

    public get effectiveAudience(): EffectiveAudienceState {
        return resolveEffectiveAudienceForPreview({
            canSeeTeamSide: this.canSeeTeamSide,
            canAddHere: this.canAddHere,
            canContribute: this.canContribute,
            canInviteHere: this.canInviteHere,
            canShareItems: this.canShareItems,
            isClientPreview: this.isClientPreview,
        });
    }

    public get effectiveCanSeeTeamSide(): boolean {
        return this.effectiveAudience.canSeeTeamSide;
    }

    public get effectiveCanAddHere(): boolean {
        return this.effectiveAudience.canAddHere;
    }

    public get effectiveCanContribute(): boolean {
        return this.effectiveAudience.canContribute;
    }

    public get effectiveCanInviteHere(): boolean {
        return this.effectiveAudience.canInviteHere;
    }

    public get effectiveCanShareItems(): boolean {
        return this.effectiveAudience.canShareItems;
    }

    public get visibleTabs(): TabItem[] {
        return filterTabsForClientPreview(this.tabs, this.isClientPreview);
    }

    public get visibleLibraryRows(): LibraryRowModel[] {
        return filterLibraryRowsForAudience(this.libraryRows, this.effectiveCanSeeTeamSide);
    }

    private spaceChatParticipants = new Map<string, { ownerUserId: string | null; participantUserId: string | null; kind: string }>();
    private spaceChatRailMeta = new Map<string, { lastAuthorName?: string; lastMessageSnippet?: string; lastMessageTime?: string; participantNames?: string[] }>();

    private recordSpaceChatParticipants(rows: readonly RawSpaceChatRow[]): void {
        if (!this.spaceChatParticipants) {
            this.spaceChatParticipants = new Map();
        }
        this.spaceChatParticipants.clear();
        for (const r of rows) {
            if (!r.ConversationID) continue;
            this.spaceChatParticipants.set(NormalizeUUID(r.ConversationID), {
                ownerUserId: r.OwnerUserID ?? null,
                participantUserId: r.ParticipantUserID ?? null,
                kind: r.Kind || 'General',
            });
        }
    }

    /** Loads the latest message preview, time, and participant names for every conversation in the active space in one query. */
    private async loadConversationRailMeta(convIds: readonly string[], isCurrent: () => boolean): Promise<void> {
        if (!this.spaceChatRailMeta) {
            this.spaceChatRailMeta = new Map();
        }
        const cleanIds = [...new Set(convIds.filter((id) => isValidUuid(id)).map((id) => NormalizeUUID(id)))];
        if (cleanIds.length === 0) {
            this.spaceChatRailMeta.clear();
            return;
        }
        try {
            const rv = new RunView(this.RunViewToUse);
            const res = await rv.RunView<{
                ID: string;
                ConversationID: string;
                Message: string | null;
                Role: string | null;
                UserID: string | null;
                User: string | null;
                __mj_CreatedAt: string | Date | null;
            }>({
                EntityName: 'MJ: Conversation Details',
                ExtraFilter: `ConversationID IN ('${cleanIds.join("','")}')`,
                OrderBy: '__mj_CreatedAt DESC',
                Fields: ['ID', 'ConversationID', 'Message', 'Role', 'UserID', 'User', '__mj_CreatedAt'],
                ResultType: 'simple',
                // row-cap-ok: bounded chat rail preview scan across active space conversations
                MaxRows: 250,
            });
            if (!isCurrent() || !res?.Success || !Array.isArray(res.Results)) return;
            this.applyConversationRailMetaRows(res.Results);
            this.RefreshView();
        } catch (err) {
            LogError('Failed to load conversation rail previews: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    private applyConversationRailMetaRows(
        rows: ReadonlyArray<{
            ID: string;
            ConversationID: string;
            Message: string | null;
            Role: string | null;
            UserID: string | null;
            User: string | null;
            __mj_CreatedAt: string | Date | null;
        }>,
    ): void {
        if (!this.spaceChatRailMeta) {
            this.spaceChatRailMeta = new Map();
        }
        const memberNameByUserId = new Map<string, string>();
        for (const m of this.spaceMembers ?? []) {
            if (m.userId && m.name) {
                memberNameByUserId.set(NormalizeUUID(m.userId), m.name);
            }
        }
        if (this.currentUser?.ID) {
            memberNameByUserId.set(NormalizeUUID(this.currentUser.ID), this.dec11CurrentUserName || this.currentUser.Name || 'You');
        }

        const nextMap = new Map<string, { lastAuthorName?: string; lastMessageSnippet?: string; lastMessageTime?: string; participantNames: Set<string> }>();
        for (const row of rows) {
            if (!row.ConversationID) continue;
            const key = NormalizeUUID(row.ConversationID);
            let entry = nextMap.get(key);
            if (!entry) {
                entry = { participantNames: new Set<string>() };
                nextMap.set(key, entry);
            }
            const isAi = (row.Role ?? '').toLowerCase() === 'ai';
            const speakerName = isAi
                ? 'Assistant'
                : (row.UserID && memberNameByUserId.get(NormalizeUUID(row.UserID))) || (row.User ?? '').trim() || 'Member';
            if (!isAi && speakerName) {
                entry.participantNames.add(speakerName);
            }
            if (entry.lastMessageSnippet === undefined) {
                const cleanBody = this.formatPlainSnippet(row.Message ?? '');
                entry.lastAuthorName = speakerName;
                entry.lastMessageSnippet = cleanBody.length > 110 ? cleanBody.slice(0, 109).trimEnd() + '…' : cleanBody;
                if (row.__mj_CreatedAt) {
                    const d = row.__mj_CreatedAt instanceof Date ? row.__mj_CreatedAt : new Date(row.__mj_CreatedAt);
                    if (!Number.isNaN(d.getTime())) {
                        const now = new Date();
                        const sameDay = d.toDateString() === now.toDateString();
                        const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
                        const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
                        entry.lastMessageTime = sameDay
                            ? `Today · ${time}`
                            : d.toDateString() === y.toDateString()
                              ? `Yesterday · ${time}`
                              : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${time}`;
                    }
                }
            }
        }

        this.spaceChatRailMeta.clear();
        for (const [k, v] of nextMap.entries()) {
            this.spaceChatRailMeta.set(k, {
                lastAuthorName: v.lastAuthorName,
                lastMessageSnippet: v.lastMessageSnippet,
                lastMessageTime: v.lastMessageTime,
                participantNames: [...v.participantNames],
            });
        }
    }

    /** Linear, ReDoS-safe plain-text snippet formatter for rail/brief previews (replaces MJ `@{...}` mention tokens and strips markdown markers). */
    private formatPlainSnippet(raw: string): string {
        let out = '';
        let i = 0;
        while (i < raw.length) {
            if (raw.charCodeAt(i) === 64 /* @ */ && raw.charCodeAt(i + 1) === 123 /* { */) {
                const closeIdx = raw.indexOf('}', i + 2);
                if (closeIdx > i + 2) {
                    try {
                        const parsed = JSON.parse(raw.slice(i + 1, closeIdx + 1)) as { name?: unknown };
                        if (typeof parsed?.name === 'string' && parsed.name.trim()) {
                            out += `@${parsed.name.trim()}`;
                            i = closeIdx + 1;
                            continue;
                        }
                    } catch {
                        // Not a valid JSON mention token; fall through to raw char.
                    }
                }
            }
            out += raw[i];
            i += 1;
        }
        return out
            .replaceAll('**', '')
            .replaceAll('__', '')
            .replaceAll('`', '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    private resolveDirectPeerForConversation(convId: string): SpaceChatDirectPerson | null {
        const meta = this.spaceChatParticipants.get(NormalizeUUID(convId));
        if (!meta || meta.kind !== 'Direct') return null;
        const selfId = this.currentUser?.ID ?? '';
        const peerId = selfId && meta.ownerUserId && UUIDsEqual(meta.ownerUserId, selfId)
            ? meta.participantUserId
            : meta.ownerUserId;
        if (!peerId) return null;
        const member = this.spaceMembers.find((m) => m.userId && UUIDsEqual(m.userId, peerId));
        const name = member?.name || 'Member';
        const isOutside = member ? member.band !== 'Team' : false;
        return {
            name,
            initials: InitialsOf(name),
            isOutside,
            orgName: isOutside ? (this.clientOrgName || undefined) : (this.firmName || undefined),
        };
    }

    private isConversationPinnedInSpace(conv: SpaceConversationItem, isDirect: boolean): boolean {
        if (isDirect) return false;
        const explicit = this.prioritiesPayload.pinnedConversationIds;
        if (explicit !== undefined) {
            return explicit.some((id) => UUIDsEqual(id, conv.id));
        }
        // Default mockup behavior before staff customizes pins: General and Team room start pinned.
        const lower = (conv.name ?? '').trim().toLowerCase();
        return conv.kind === 'General' || lower === 'general' || lower === 'team room';
    }

    public get isActiveConversationPinned(): boolean {
        if (!this.activeConversationId) return false;
        const match = this.visibleSpaceConversations.find((c) => UUIDsEqual(c.id, this.activeConversationId));
        return Boolean(match?.isPinned);
    }

    public async onPinConversationRequested(event: { conversationId: string; pinned: boolean }): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanSeeTeamSide || this.isClientPreview || this.isSpaceClosed) {
            return;
        }
        const currentPinned =
            this.prioritiesPayload.pinnedConversationIds !== undefined
                ? [...this.prioritiesPayload.pinnedConversationIds]
                : this.visibleSpaceConversations.filter((c) => c.isPinned).map((c) => c.id);
        const without = currentPinned.filter((id) => !UUIDsEqual(id, event.conversationId));
        const nextPinned = event.pinned ? [...without, event.conversationId] : without;
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: this.activeSpaceId,
                    Action: 'save-pinned-conversations',
                    PinnedConversationIds: nextPinned,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
                this.toasts.Show(event.pinned ? 'Pinned for everyone' : 'Unpinned');
            } else {
                SharedService.Instance.CreateSimpleNotification('Could not update conversation pin.', 'error', 4000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to update pinned conversations: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not update conversation pin: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onChatMessageEditRequested(event: { messageId: string; text: string }): Promise<void> {
        if (!this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const cleanText = event.text.trim();
        if (!cleanText || !isValidUuid(event.messageId)) return;
        try {
            const detail = await this.ProviderToUse.GetEntityObject<MJConversationDetailEntity>(
                'MJ: Conversation Details',
                this.currentUser,
            );
            if (!(await detail.Load(event.messageId))) {
                SharedService.Instance.CreateSimpleNotification('Could not load message for editing.', 'error', 4000);
                return;
            }
            if (detail.UserID && !UUIDsEqual(detail.UserID, this.currentUser.ID)) {
                SharedService.Instance.CreateSimpleNotification('You can only edit your own messages.', 'warning', 4000);
                return;
            }
            detail.Message = cleanText;
            if (!(await detail.Save())) {
                const msg = detail.LatestResult?.CompleteMessage || 'Save refused.';
                LogError('Failed to save edited chat message: ' + msg);
                SharedService.Instance.CreateSimpleNotification('Could not edit message: ' + msg, 'error', 4000);
                return;
            }
            this.toasts.Show('Message updated');
            if (this.activeConversationId) {
                void this.loadOverviewMessages(this.activeConversationId, this.currentSelection());
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error editing chat message: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not edit message: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public get visibleSpaceConversations(): SpaceChatConversationItem[] {
        const base = filterConversationsForAudience(this.spaceConversations, this.effectiveCanSeeTeamSide);
        const selfId = this.currentUser?.ID ?? '';
        const participantsMap = this.spaceChatParticipants ?? new Map();
        const railMetaMap = this.spaceChatRailMeta ?? new Map();
        const out: SpaceChatConversationItem[] = [];
        for (const c of base) {
            const key = NormalizeUUID(c.id);
            const part = participantsMap.get(key);
            const isDirect = c.kind === 'Direct' || part?.kind === 'Direct';
            if (isDirect) {
                if (this.isClientPreview) continue;
                if (part && selfId) {
                    const isParticipant =
                        (part.ownerUserId && UUIDsEqual(part.ownerUserId, selfId)) ||
                        (part.participantUserId && UUIDsEqual(part.participantUserId, selfId));
                    if (!isParticipant) continue;
                }
            }
            const railMeta = railMetaMap.get(key);
            const directWith = isDirect ? this.resolveDirectPeerForConversation(c.id) : null;
            out.push({
                ...c,
                isPinned: this.isConversationPinnedInSpace(c, isDirect),
                ...(railMeta?.lastAuthorName ? { lastAuthorName: railMeta.lastAuthorName } : {}),
                ...(railMeta?.lastMessageSnippet ? { lastMessageSnippet: railMeta.lastMessageSnippet } : {}),
                ...(railMeta?.lastMessageTime ? { lastMessageTime: railMeta.lastMessageTime } : {}),
                ...(railMeta?.participantNames?.length ? { participantNames: railMeta.participantNames } : {}),
                ...(directWith ? { directWith } : {}),
            });
        }
        return out;
    }

    public get visibleRailSpaces(): RailSpaceNode[] {
        const allowTeamSpaces = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        if (allowTeamSpaces) {
            return this.spaces;
        }
        return this.spaces.filter((node) => {
            const raw = this.rawSpaces.find((s) => UUIDsEqual(s.ID, node.id));
            return !this.isStaffOnlySpaceRecord(raw);
        });
    }

    public get effectiveChatAudienceBand(): SpaceBand {
        if (!this.effectiveCanSeeTeamSide) {
            return 'Shared';
        }
        return this.chatAudienceBand;
    }

    private isStaffOnlySpaceRecord(raw: RawSpaceRecord | undefined): boolean {
        if (!raw) {
            return false;
        }
        const config = this.configurationOf(raw.ID);
        if (config?.Audience === 'StaffOnly') {
            return true;
        }
        const type = CollaborationEngineBase.Instance.SpaceTypeById(raw.SpaceTypeID);
        if (type?.Configuration) {
            try {
                const parsed = JSON.parse(type.Configuration) as { Seats?: { Audience?: string } };
                if (parsed?.Seats?.Audience === 'StaffOnly') {
                    return true;
                }
            } catch {
                // ignore malformed type Configuration
            }
        }
        return false;
    }

    /** A parent space's name, only when the person may see that parent. */
    private visibleParentName(parentId: string | null | undefined, allowTeamSpaces: boolean): string | undefined {
        if (!parentId) return undefined;
        const parent = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, parentId));
        return parent && (allowTeamSpaces || !this.isStaffOnlySpaceRecord(parent)) ? parent.Name : undefined;
    }

    private isSealedChildSpaceRecord(
        s: { ParentID?: string | null; InheritsMembership?: boolean | null } | undefined,
    ): boolean {
        return Boolean(s?.ParentID) && s?.InheritsMembership === false;
    }

    public get switcherSpaces(): CollabSpaceSwitcherItem[] {
        const allowTeamSpaces = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const visibleNotices = allowTeamSpaces
            ? this.spaceNotices
            : this.spaceNotices.filter((n) => n.Band !== 'Team');
        const unreadBySpace = new Map<string, number>();
        for (const notice of visibleNotices) {
            if (notice.IsUnread) {
                const key = NormalizeUUID(notice.SpaceID);
                unreadBySpace.set(key, (unreadBySpace.get(key) ?? 0) + 1);
            }
        }
        return this.spaces
            .filter((node) => {
                if (allowTeamSpaces) {
                    return true;
                }
                const raw = this.rawSpaces.find((s) => UUIDsEqual(s.ID, node.id));
                if (this.isStaffOnlySpaceRecord(raw)) return false;
                if (this.isClientPreview && this.isSealedChildSpaceRecord(raw)) return false;
                return true;
            })
            .map((node) => {
                const raw = this.rawSpaces.find((s) => UUIDsEqual(s.ID, node.id));
                const status = raw ? this.effectiveStatusOf(raw)?.Name : undefined;
                const typeDef = raw ? this.spaceTypeMap.get(raw.SpaceTypeID) : undefined;
                const unreadCount = unreadBySpace.get(NormalizeUUID(node.id)) ?? 0;
                return {
                    id: node.id,
                    name: node.name,
                    parentId: raw?.ParentID ?? null,
                    level: node.level ?? 0,
                    iconClass: node.iconClass,
                    color: node.color,
                    imageUrl: node.imageUrl ?? null,
                    isStarred: node.isStarred,
                    hasActivity: node.unread || unreadCount > 0,
                    unreadCount,
                    isSealed: this.isSealedChildSpaceRecord(raw),
                    status: status ?? (raw?.ClosedAt ? 'Closed' : 'Active'),
                    spaceType: raw?.SpaceType ?? typeDef?.name,
                };
            });
    }

    public get quickJumpResults(): CollabQuickJumpResult[] {
        const allowTeamSpaces = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return buildQuickJumpResults({
            spaces: this.rawSpaces
                .filter((s) => allowTeamSpaces || (!this.isStaffOnlySpaceRecord(s) && !(this.isClientPreview && this.isSealedChildSpaceRecord(s))))
                .map((s) => {
                    const typeDef = this.spaceTypeMap.get(s.SpaceTypeID);
                    return {
                        id: s.ID,
                        name: s.Name,
                        description: s.Description ?? undefined,
                        spaceType: s.SpaceType ?? typeDef?.name,
                        iconClass: s.IconClass || typeDef?.icon || 'fa-solid fa-compass',
                        isSealed: this.isSealedChildSpaceRecord(s),
                        isClosed: Boolean(s.ClosedAt),
                        isStaffOnly: this.isStaffOnlySpaceRecord(s),
                        parentName: this.visibleParentName(s.ParentID, allowTeamSpaces),
                    };
                }),
            libraryRows: this.libraryRows,
            conversations: this.spaceConversations,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
            activeSpaceId: this.activeSpaceId,
            activeSpaceName: this.spaceTitle,
        });
    }

    public get bellNotificationItems(): CollabBellNotificationItem[] {
        const spacesById = new Map<string, string>();
        const staffOnlySpaceIds = new Set<string>();
        for (const s of this.rawSpaces) {
            spacesById.set(s.ID, s.Name);
            spacesById.set(NormalizeUUID(s.ID), s.Name);
            if (this.isStaffOnlySpaceRecord(s)) {
                staffOnlySpaceIds.add(NormalizeUUID(s.ID));
            }
        }
        const teamTaskIds = new Set<string>();
        for (const t of this.spaceTasks) {
            if (t.band === 'Team') {
                teamTaskIds.add(NormalizeUUID(t.id));
            }
        }
        return buildBellNotifications({
            overviewNeedsYou: this.overviewNeedsYou,
            homeTasks: this.homeOpenTaskList,
            homeInvitations: this.homeInvitations,
            spaceNotices: this.spaceNotices,
            spaceTitle: this.spaceTitle,
            activeSpaceId: this.activeSpaceId,
            spacesById,
            includeTeam: this.effectiveCanSeeTeamSide && !this.isClientPreview,
            staffOnlySpaceIds,
            teamTaskIds,
            acknowledgedKeys: this.acknowledgedBellKeys,
        });
    }

    public get bellUnreadCount(): number {
        if (this.bellAllMarkedRead) {
            return 0;
        }
        return this.bellNotificationItems.filter((item) => item.isUnread).length;
    }

    public get userProfileState(): CollabUserProfileState {
        const selfMember = this.currentUser
            ? this.spaceMembers.find((m) => UUIDsEqual(m.userId, this.currentUser!.ID))
            : undefined;
        const resolvedName =
            this.profileDisplayNameOverride ||
            this.currentUser?.FirstLast ||
            this.currentUser?.Name ||
            'Your Profile';
        const resolvedPhone =
            this.profilePhoneOverride !== null
                ? this.profilePhoneOverride
                : (selfMember?.phone ?? '');
        return buildUserProfileState({
            displayName: resolvedName,
            email: this.profileEmailOverride ?? this.currentUser?.Email ?? '',
            phone: resolvedPhone,
            roleLabel: this.callerSeat?.role.isOwnerRole
                ? 'Space Owner'
                : this.canSeeTeamSide
                  ? 'Internal Team Member'
                  : 'Collaboration Participant',
            privacy: this.contactPrivacyPrefs,
            contactPrivacyMode: this.contactPrivacyMode,
            notifications: this.notificationPrefs,
            calendar: this.calendarPrefs,
        });
    }

    public get profileSpaceNotifyOptions(): CollabSpaceNotifyOption[] {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const mutedSet = new Set(this.notificationPrefs.MutedSpaceIDs.map((id) => NormalizeUUID(id)));
        return this.rawSpaces
            .filter((s) => allowTeam || (!this.isStaffOnlySpaceRecord(s) && !this.isSealedChildSpaceRecord(s)))
            .map((s) => {
                const typeDef = this.spaceTypeMap.get(s.SpaceTypeID);
                return {
                    spaceId: s.ID,
                    spaceName: s.Name,
                    spaceType: s.SpaceType ?? typeDef?.name,
                    iconClass: s.IconClass || typeDef?.icon || 'fa-solid fa-compass',
                    optedIn: !mutedSet.has(NormalizeUUID(s.ID)),
                };
            });
    }

    public get profileOptedInTasks(): CollabTaskNotifyOption[] {
        const optedIds = [...new Set((this.notificationPrefs.optedInTaskIds ?? []).map((id) => NormalizeUUID(id)).filter(Boolean))];
        if (optedIds.length === 0) {
            return [];
        }
        const rows: CollabTaskNotifyOption[] = [];
        const resolved = new Set<string>();

        for (const t of this.homeOpenTaskList) {
            const norm = NormalizeUUID(t.TaskID);
            if (optedIds.includes(norm) && !resolved.has(norm)) {
                resolved.add(norm);
                rows.push({
                    taskId: t.TaskID,
                    taskTitle: t.Name,
                    spaceId: t.SpaceID,
                    spaceName: t.SpaceName,
                    dueLabel: t.DueAt ? formatDateLocale(t.DueAt) : undefined,
                });
            }
        }
        for (const t of this.spaceTasks) {
            const norm = NormalizeUUID(t.id);
            if (optedIds.includes(norm) && !resolved.has(norm)) {
                resolved.add(norm);
                rows.push({
                    taskId: t.id,
                    taskTitle: t.name,
                    spaceId: this.activeSpaceId,
                    spaceName: this.spaceTitle || 'Space',
                    dueLabel: t.dueDate,
                });
            }
        }
        for (const taskId of optedIds) {
            if (resolved.has(taskId)) {
                continue;
            }
            const cached = this.cachedOptedInTasksById.Get(taskId);
            if (cached) {
                resolved.add(taskId);
                rows.push({
                    taskId,
                    taskTitle: cached.taskTitle,
                    spaceId: cached.spaceId,
                    spaceName: cached.spaceName,
                    dueLabel: cached.dueLabel,
                });
            }
        }
        return rows;
    }

    public get prioritiesWidgetModel(): MappedPrioritiesViewModel {
        const optedIds = new Set((this.notificationPrefs.optedInTaskIds ?? []).map((id) => NormalizeUUID(id)));
        return mapSpacePrioritiesToWidgetModels(
            this.prioritiesPayload,
            this.spaceTasks,
            this.effectiveCanSeeTeamSide,
            this.currentUser?.FirstLast || this.currentUser?.Name || null,
            optedIds,
        );
    }

    public get chatScopedFiles(): CollabScopedFileItem[] {
        return mapLibraryRowsToScopedFiles(
            this.libraryRows,
            this.spaceTitle,
            this.effectiveCanSeeTeamSide,
        );
    }

    public get chatReadonlyBarState(): CollabChatReadonlyState | null {
        if (this.isClientPreview) {
            return 'preview';
        }
        if (this.isSpaceClosed) {
            const status = this.effectiveStatusOf(this.activeSpaceRecord);
            return !this.activeSpaceRecord?.ClosedAt && status?.ReadOnly && !status?.IsTerminal
                ? 'paused'
                : 'closed';
        }
        if (this.chatStateNow.kind === 'noSeat' || this.chatStateNow.kind === 'seatUnknown') {
            return 'viewer';
        }
        return null;
    }

    public get isAssistantDisabled(): boolean {
        if (this.activeView !== 'space') {
            return this.assistantSpaceOptions.length === 0;
        }
        return (
            this.spaceSettings.agentRetrieval === 'Off' ||
            this.spaceSettings.agentRetrieval === 'ExcludedEntirely' ||
            !(this.spaceDefaultAgentId || this.chatDefaultAgentId)
        );
    }

    public get assistantDisabledTooltip(): string | null {
        if (this.activeView !== 'space') {
            return this.assistantSpaceOptions.length === 0 ? 'No active spaces available for the assistant.' : null;
        }
        if (
            this.spaceSettings.agentRetrieval === 'Off' ||
            this.spaceSettings.agentRetrieval === 'ExcludedEntirely'
        ) {
            return 'Space Assistant is turned off for this space in Settings.';
        }
        if (!(this.spaceDefaultAgentId || this.chatDefaultAgentId)) {
            return 'No AI assistant is configured for this space.';
        }
        return null;
    }

    public get assistantSpaceOptions(): CollabAssistantSpaceOption[] {
        const allowTeamSpaces = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return this.rawSpaces
            .filter(
                (s) =>
                    !s.ClosedAt &&
                    (allowTeamSpaces || (!this.isStaffOnlySpaceRecord(s) && !(this.isClientPreview && this.isSealedChildSpaceRecord(s)))),
            )
            .map((s) => {
                const subSpaces = this.rawSpaces.filter((c) => c.ParentID && UUIDsEqual(c.ParentID, s.ID));
                const excludedNames = subSpaces
                    .filter((c) => c.AgentRetrieval === 'ExcludedFromParentScope' || c.AgentRetrieval === 'ExcludedEntirely')
                    .map((c) => c.Name);
                const typeName = s.SpaceType || this.spaceTypeMap.get(s.SpaceTypeID)?.name || undefined;
                return {
                    Id: s.ID,
                    Name: s.Name,
                    Subtitle: typeName,
                    TypeName: typeName,
                    SubSpaceCount: subSpaces.length,
                    ClientLabel: this.clientOrgName || 'Client',
                    IsMixedSpace: this.overviewHasSharedBand,
                    ExcludedSubSpaceNames: excludedNames,
                };
            });
    }

    public get assistantExcludedSubSpaceNames(): string[] {
        if (!this.activeSpaceId) {
            return [];
        }
        return this.rawSpaces
            .filter(
                (s) =>
                    s.ParentID &&
                    UUIDsEqual(s.ParentID, this.activeSpaceId) &&
                    (s.AgentRetrieval === 'ExcludedFromParentScope' || s.AgentRetrieval === 'ExcludedEntirely'),
            )
            .map((s) => s.Name);
    }

    @HostListener('document:keydown', ['$event'])
    public onGlobalKeydown(event: KeyboardEvent): void {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            this.openQuickJump();
            return;
        }
        if (event.key === 'Escape') {
            let changed = false;
            if (this.isPhoneMoreMenuOpen) {
                this.isPhoneMoreMenuOpen = false;
                changed = true;
            }
            if (this.activeMeetingDrawerItem) {
                this.activeMeetingDrawerItem = null;
                changed = true;
            }
            if (changed) {
                this.RefreshView();
            }
        }
    }

    public openQuickJump(): void {
        this.isQuickJumpOpen = true;
        this.RefreshView();
    }

    public closeQuickJump(): void {
        this.isQuickJumpOpen = false;
        this.RefreshView();
    }

    public onQuickJumpSelected(result: CollabQuickJumpResult): void {
        this.isQuickJumpOpen = false;
        if (result.category === 'space') {
            this.onSpaceOpenRequested(result.spaceId);
            return;
        }
        if (result.category === 'file') {
            const rawItemId = result.id.startsWith('file:') ? result.id.slice(5) : result.id;
            const row = this.visibleLibraryRows.find((r) => UUIDsEqual(r.id, rawItemId));
            if (row) {
                this.onRowSelected(row);
            } else if (result.spaceId) {
                this.onSpaceOpenRequested(result.spaceId);
                this.onTabSelectRequested('Library');
            }
            return;
        }
        if (result.category === 'conversation') {
            const rawConvId = result.id.startsWith('conv:') ? result.id.slice(5) : result.id;
            if (result.spaceId && !UUIDsEqual(result.spaceId, this.activeSpaceId)) {
                this._pendingConvId = rawConvId;
                this.onSpaceOpenRequested(result.spaceId);
                this.onTabSelectRequested('Chat');
                return;
            }
            this.onSpaceConversationSelected(rawConvId);
        }
    }

    public toggleStandaloneMode(): void {
        this.isStandaloneMode = !this.isStandaloneMode;
        writeStandaloneModePreference(this.isStandaloneMode, UserInfoEngine.Instance);
        this.RefreshView();
    }

    private applyClientPreviewTransition(): void {
        clearSpaceMeetingsCache();
        this.allPreloadedSpaceMeetings = null;
        this.preloadedSpaceMeetingsSpaceId = null;
        this.assistantTurnGeneration += 1;
        this.clearAssistantPollTimer();
        this.isAssistantSending = false;
        this.assistantMessages = [];
        this.chatCitations = [];
        this.clearConversationSourceReceipts();
        this.reprojectSpaceMembers();
        if (this.activeSpaceId) {
            this.refreshDataEntries(this.activeSpaceId);
            if (
                this.selectedDataGrantId &&
                !this.dataEntries.some((entry) => UUIDsEqual(entry.grantId, this.selectedDataGrantId!))
            ) {
                this.selectedDataGrantId = null;
                this.dataRun = null;
                this.dataEmbedded = null;
                this.dataRunRequestId += 1;
            }
        }

        if (this.isClientPreview) {
            this.notesPanelComponent?.closeComposer();
            if (this.activeTab === 'Settings') {
                this.activeTab = 'Overview';
                this.UpdateQueryParams({ tab: 'overview' });
            }
            if (this.activeDocModel?.band === 'Team') {
                this.closeDocEditor();
            }
            if (this.isDrawerOpen && this.selectedItemId) {
                const openRow = this.libraryRows.find((r) => UUIDsEqual(r.id, this.selectedItemId!));
                if (!openRow || openRow.band === 'Team') {
                    this.isDrawerOpen = false;
                    this.selectedItemId = null;
                }
            }
            if (this.isArtifactSlideoverOpen && this.activeArtifactSlideoverId) {
                const matchingRows = this.libraryRows.filter((r) =>
                    UUIDsEqual(r.artifactId ?? '', this.activeArtifactSlideoverId!),
                );
                const hasVisibleSharedRow = matchingRows.some((r) => r.band !== 'Team');
                if (this.activeArtifactSlideoverSpaceBand === 'Team' || !hasVisibleSharedRow) {
                    this.closeArtifactSlideover();
                } else {
                    this.activeArtifactSlideoverCanEdit = false;
                    this.activeArtifactSlideoverCanShare = false;
                    this.activeArtifactSlideoverViewMode = undefined;
                    this.activeArtifactSlideoverIsNewDraft = false;
                }
            }
            if (this.activeMeetingDrawerItem?.Band === 'Team') {
                this.activeMeetingDrawerItem = null;
            }
            if (this.drawerTaskId) {
                const openTask = this.spaceTasks.find((t) => UUIDsEqual(t.id, this.drawerTaskId!));
                if (!openTask || openTask.band === 'Team') {
                    this.drawerTaskId = null;
                    this.drawerTaskComments = [];
                }
            }
            this.isNewTaskDialogOpen = false;
            this.newTaskDefaultOutcomeId = null;
            this.isTasksOutcomeCheckinOpen = false;
            this.isNewOutcomeDialogOpen = false;
            this.isUploadDialogOpen = false;
            this.isNewConversationDialogOpen = false;
            this.isShareDialogOpen = false;
            this.isChatBranchDialogOpen = false;
            this.unshareItemId = null;
            this.deleteItemId = null;
            const visibleConvs = this.visibleSpaceConversations;
            const currentVisible = this.activeConversationId
                ? visibleConvs.some((c) => UUIDsEqual(c.id, this.activeConversationId))
                : false;
            if (!currentVisible) {
                this.activeConversationId = visibleConvs[0]?.id ?? '';
                this.chatAudienceBand = 'Shared';
            }
            this.overviewRoomMessages = [];
            this.cachedOverviewDetails = null;
            if (this.preClientPreviewAssistantSafeMode === null) {
                this.preClientPreviewAssistantSafeMode = this.assistantClientSafeMode;
            }
            this.assistantClientSafeMode = true;
            if (this.activeConversationId && this.activeSpaceId) {
                void this.loadOverviewMessages(this.activeConversationId, this.currentSelection());
                void this.loadSpaceChatHostRules(this.activeSpaceId, this.activeConversationId);
                void this.loadConversationSourceReceipts(this.activeSpaceId, this.activeConversationId, this.currentSelection());
            }
        } else {
            if (this.preClientPreviewAssistantSafeMode !== null) {
                this.assistantClientSafeMode = this.canSeeTeamSide ? this.preClientPreviewAssistantSafeMode : true;
                this.preClientPreviewAssistantSafeMode = null;
            }
            if (this.activeConversationId && this.activeSpaceId) {
                void this.loadOverviewMessages(this.activeConversationId, this.currentSelection());
                void this.loadSpaceChatHostRules(this.activeSpaceId, this.activeConversationId);
                void this.loadConversationSourceReceipts(this.activeSpaceId, this.activeConversationId, this.currentSelection());
            }
        }
        if (this.activeSpaceId) {
            this.meetingDrawerItems = [];
            void this.loadSpaceMeetingsCount(this.activeSpaceId, this.currentSelection());
        }
    }

    public toggleClientPreview(): void {
        if (!this.canSeeTeamSide) {
            this.isClientPreview = false;
            this.RefreshView();
            return;
        }
        this.isClientPreview = !this.isClientPreview;
        this.applyClientPreviewTransition();
        this.RefreshView();
    }

    public exitClientPreview(): void {
        if (!this.isClientPreview) {
            return;
        }
        this.isClientPreview = false;
        this.applyClientPreviewTransition();
        this.RefreshView();
    }

    /** Opens the "Your settings" drawer over the current screen. */
    public openUserProfile(): void {
        this.isUserProfileOpen = true;
        void this.loadDec11UserPreferencesAndNotices();
        this.RefreshView();
    }

    public closeUserProfile(): void {
        this.isUserProfileOpen = false;
        this.RefreshView();
    }

    private async loadSpaceNoticesForCurrentUser(): Promise<void> {
        const user = this.currentUser;
        if (!user) {
            return;
        }
        try {
            const res = await invokeCollaborationRemoteOperation<GetSpaceNoticesInput, GetSpaceNoticesResult>(
                GET_SPACE_NOTICES_OPERATION_KEY,
                { Limit: 25 },
                this.ProviderToUse,
                user,
            );
            if (res?.Success && Array.isArray(res.Notices)) {
                this.spaceNotices = res.Notices;
                if (this.bellNotificationItems.some((item) => item.isUnread)) {
                    this.bellAllMarkedRead = false;
                }
                this.RefreshView();
            }
        } catch (err) {
            LogError('Failed to load space notices: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    private async loadMissingOptedInTaskMetadata(): Promise<void> {
        const optedIds = [...new Set((this.notificationPrefs.optedInTaskIds ?? []).map((id) => NormalizeUUID(id)).filter(Boolean))];
        if (optedIds.length === 0) {
            return;
        }
        const alreadyKnown = new Set<string>();
        for (const t of this.homeOpenTaskList) alreadyKnown.add(NormalizeUUID(t.TaskID));
        for (const t of this.spaceTasks) alreadyKnown.add(NormalizeUUID(t.id));
        for (const key of this.cachedOptedInTasksById.Keys()) alreadyKnown.add(key);

        const missing = optedIds.filter((id) => isValidUuid(id) && !alreadyKnown.has(id));
        if (missing.length === 0) {
            return;
        }

        const spaceNameById = new UUIDMap<string>();
        for (const s of this.rawSpaces) {
            spaceNameById.Set(s.ID, s.Name);
        }
        const quotedIds = missing.map((id) => `'${id}'`).join(',');
        const spaceItemRecordCandidates = [
            ...new Set(
                missing.flatMap((id) => [
                    `'ID|${id}'`,
                    `'ID|${id.toUpperCase()}'`,
                    `'${id}'`,
                    `'${id.toUpperCase()}'`,
                ]),
            ),
        ].join(',');
        try {
            const rv = new RunView(this.RunViewToUse);
            const [tasksRes, itemsRes] = await rv.RunViews([
                {
                    EntityName: 'MJ_BizApps_Tasks: Tasks',
                    ExtraFilter: `ID IN (${quotedIds})`,
                    Fields: ['ID', 'Name', 'DueAt'],
                    ResultType: 'simple',
                    MaxRows: missing.length,
                },
                {
                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                    ExtraFilter: `RecordID IN (${spaceItemRecordCandidates})`,
                    Fields: ['SpaceID', 'RecordID'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded by distinct opted-in task IDs
                    MaxRows: missing.length * 4,
                },
            ]);
            const taskRows = (tasksRes?.Success && Array.isArray(tasksRes.Results)
                ? (tasksRes.Results as Array<{ ID: string; Name: string; DueAt?: string | null }>)
                : []);
            const spaceByTask = new UUIDMap<string>();
            if (itemsRes?.Success && Array.isArray(itemsRes.Results)) {
                for (const row of itemsRes.Results as Array<{ SpaceID: string; RecordID: string }>) {
                    const cleanRecordId = bareRecordId(row.RecordID);
                    if (isValidUuid(cleanRecordId) && isValidUuid(row.SpaceID) && !spaceByTask.Has(cleanRecordId)) {
                        spaceByTask.Set(cleanRecordId, row.SpaceID);
                    }
                }
            }
            for (const t of taskRows) {
                const sid = spaceByTask.Get(t.ID) ?? this.activeSpaceId ?? '';
                const sName = (sid && spaceNameById.Get(sid)) || this.spaceTitle || 'Space';
                this.cachedOptedInTasksById.Set(t.ID, {
                    taskTitle: t.Name,
                    spaceId: sid,
                    spaceName: sName,
                    dueLabel: t.DueAt ? formatDateLocale(t.DueAt) : undefined,
                });
            }
            if (taskRows.length > 0) {
                this.RefreshView();
            }
        } catch (err) {
            LogError('Failed to load cross-space opted-in task titles: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    private async loadDec11UserPreferencesAndNotices(): Promise<void> {
        const user = this.currentUser;
        if (!user) {
            return;
        }
        this.acknowledgedBellKeys = new Set(readBellAckKeys(UserInfoEngine.Instance));
        const provider = this.ProviderToUse;
        const spaceId = this.activeSpaceId || null;

        await Promise.all([
            invokeCollaborationContactPrivacyOperation<GetContactPrivacyInput, GetContactPrivacyResult>(
                GET_CONTACT_PRIVACY_OPERATION_KEY,
                { SpaceID: spaceId },
                provider,
                user,
            )
                .then((res) => {
                    if (res?.Success && res.Preferences) {
                        this.contactPrivacyPrefs = res.Preferences;
                        this.contactPrivacyMode = res.SpaceMemberContactPrivacyMode ?? null;
                        this.reprojectSpaceMembers();
                    }
                })
                .catch((err: unknown) => {
                    LogError('Failed to load contact privacy preferences: ' + (err instanceof Error ? err.message : String(err)));
                }),
            invokeCollaborationNotificationOperation<
                GetUserNotificationPreferencesInput,
                GetUserNotificationPreferencesResult
            >(
                GET_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
                {},
                provider,
                user,
            )
                .then((res) => {
                    if (res?.Success && res.Preferences) {
                        this.notificationPrefs = res.Preferences;
                        void this.loadMissingOptedInTaskMetadata();
                    }
                })
                .catch((err: unknown) => {
                    LogError('Failed to load notification preferences: ' + (err instanceof Error ? err.message : String(err)));
                }),
            invokeCollaborationCalendarOperation<GetCalendarConnectionInput, GetCalendarConnectionResult>(
                GET_CALENDAR_CONNECTION_OPERATION_KEY,
                { SpaceID: spaceId },
                provider,
                user,
            )
                .then((res) => {
                    if (res?.Success && res.Preferences) {
                        this.calendarPrefs = res.Preferences;
                    }
                })
                .catch((err: unknown) => {
                    LogError('Failed to load calendar connection preferences: ' + (err instanceof Error ? err.message : String(err)));
                }),
            this.loadSpaceNoticesForCurrentUser(),
        ]);

        this.RefreshView();
    }

    public async onUserProfileChanged(next: CollabUserProfileState): Promise<void> {
        const user = this.currentUser;
        if (!user) {
            return;
        }
        const provider = this.ProviderToUse;
        try {
            const trimmedEmail = (next.email ?? '').trim();
            const currentEmail = (this.profileEmailOverride ?? user.Email ?? '').trim();
            const emailChanged = Boolean(trimmedEmail && trimmedEmail !== currentEmail);
            const trimmedDisplayName = (next.displayName ?? '').trim();
            const currentDisplayName = (this.profileDisplayNameOverride || user.FirstLast || user.Name || '').trim();
            const displayNameChanged = Boolean(trimmedDisplayName && trimmedDisplayName !== currentDisplayName);
            const trimmedPhone = (next.phone ?? '').trim();
            const selfPhone =
                this.profilePhoneOverride !== null
                    ? this.profilePhoneOverride
                    : (this.spaceMembers.find((m) => UUIDsEqual(m.userId, user.ID))?.phone ?? '');
            const phoneChanged = trimmedPhone !== selfPhone.trim();
            const prevPrivacyMode: ContactPrivacyMode =
                this.contactPrivacyMode ?? (this.contactPrivacyPrefs.shareEmail ? 'Inherit' : 'Private');
            const nextPrivacyMode: ContactPrivacyMode = next.contactPrivacyMode ?? prevPrivacyMode;
            const prevHideMagicLink = this.contactPrivacyPrefs.hideContactOnMagicLink ?? true;
            const nextHideMagicLink = next.hideContactOnMagicLink ?? true;
            const contactPrivacyChanged =
                next.showEmail !== this.contactPrivacyPrefs.shareEmail ||
                next.showPhone !== this.contactPrivacyPrefs.sharePhone ||
                nextHideMagicLink !== prevHideMagicLink ||
                nextPrivacyMode !== prevPrivacyMode ||
                emailChanged ||
                displayNameChanged ||
                phoneChanged;

            if (contactPrivacyChanged) {
                const privacyRes = await invokeCollaborationContactPrivacyOperation<
                    UpdateContactPrivacyInput,
                    UpdateContactPrivacyResult
                >(
                    UPDATE_CONTACT_PRIVACY_OPERATION_KEY,
                    {
                        Patch: {
                            shareEmail: next.showEmail,
                            sharePhone: next.showPhone,
                            hideContactOnMagicLink: nextHideMagicLink,
                        },
                        SpaceID: this.activeSpaceId || null,
                        HideContactEmailFromParticipants: !next.showEmail,
                        ...(next.contactPrivacyMode ? { ContactPrivacyMode: next.contactPrivacyMode } : {}),
                        ApplyToAllSpaces: true,
                        ...(displayNameChanged ? { DisplayName: trimmedDisplayName } : {}),
                        ...(phoneChanged ? { Phone: trimmedPhone } : {}),
                    },
                    provider,
                    user,
                );
                if (privacyRes?.Success && privacyRes.Preferences) {
                    this.contactPrivacyPrefs = privacyRes.Preferences;
                    this.contactPrivacyMode = privacyRes.SpaceMemberContactPrivacyMode ?? null;
                    if (privacyRes.UpdatedDisplayName) {
                        this.profileDisplayNameOverride = privacyRes.UpdatedDisplayName;
                        const parts = privacyRes.UpdatedDisplayName.split(/\s+/);
                        user.Name = privacyRes.UpdatedDisplayName;
                        user.FirstName = parts[0] || privacyRes.UpdatedDisplayName;
                        user.LastName = parts.slice(1).join(' ');
                    }
                    if (privacyRes.UpdatedPhone !== undefined) {
                        this.profilePhoneOverride = privacyRes.UpdatedPhone ?? '';
                    }
                    this.reprojectSpaceMembers();
                }
            }

            if (emailChanged) {
                const userEntity = await provider.GetEntityObject<MJUserEntity>('MJ: Users', user);
                if (await userEntity.Load(user.ID)) {
                    userEntity.Email = trimmedEmail;
                    if (await userEntity.Save()) {
                        this.profileEmailOverride = trimmedEmail;
                        if (this.lastSpaceMembersSnapshot) {
                            const updatedUsers = this.lastSpaceMembersSnapshot.userRows.map((u) =>
                                UUIDsEqual(u.ID, user.ID) ? { ...u, Email: trimmedEmail } : u,
                            );
                            this.lastSpaceMembersSnapshot = {
                                ...this.lastSpaceMembersSnapshot,
                                userRows: updatedUsers,
                            };
                            this.reprojectSpaceMembers();
                        }
                    } else {
                        LogError('Failed to save profile email: ' + (userEntity.LatestResult?.CompleteMessage ?? ''));
                    }
                }
            }

            const digestPatch =
                !next.emailEnabled || next.emailCadence === 'off' || next.emailCadence === 'instant'
                    ? { Enabled: false }
                    : next.emailCadence === 'weekly'
                      ? { Enabled: true, Cadence: 'Weekly' as const }
                      : { Enabled: true, Cadence: 'Daily' as const };

            const notifRes = await invokeCollaborationNotificationOperation<
                UpdateUserNotificationPreferencesInput,
                UpdateUserNotificationPreferencesResult
            >(
                UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
                {
                    Patch: {
                        Enabled: next.globalNotify,
                        Channels: {
                            Email: next.emailEnabled && next.emailCadence !== 'off',
                        },
                        Digest: digestPatch,
                        emailCadence: next.emailCadence,
                        pushNotify: next.mobilePushEnabled,
                        notifyScope: next.notificationScope === 'all' ? 'all' : 'opted',
                    },
                },
                provider,
                user,
            );
            if (notifRes?.Success && notifRes.Preferences) {
                this.notificationPrefs = notifRes.Preferences;
            }
        } catch (err) {
            LogError('Failed to save profile preferences: ' + (err instanceof Error ? err.message : String(err)));
            SharedService.Instance.CreateSimpleNotification('Could not save profile settings.', 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onProfileSpaceNotifyToggled(event: CollabSpaceNotifyToggleEvent): Promise<void> {
        const user = this.currentUser;
        if (!user || !event.spaceId) {
            return;
        }
        try {
            const res = await invokeCollaborationNotificationOperation<
                UpdateUserNotificationPreferencesInput,
                UpdateUserNotificationPreferencesResult
            >(
                UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
                {
                    Patch: event.optedIn
                        ? { MuteSpaceIDsToRemove: [event.spaceId] }
                        : { MuteSpaceIDsToAdd: [event.spaceId] },
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success && res.Preferences) {
                this.notificationPrefs = res.Preferences;
            }
        } catch (err) {
            LogError('Failed to update per-space notification opt-in: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            this.RefreshView();
        }
    }

    public async onProfileCalendarPrefsChanged(event: CollabCalendarPrefsChangeEvent): Promise<void> {
        const user = this.currentUser;
        if (!user) {
            return;
        }
        try {
            const res = await invokeCollaborationCalendarOperation<
                UpdateCalendarConnectionInput,
                UpdateCalendarConnectionResult
            >(
                UPDATE_CALENDAR_CONNECTION_OPERATION_KEY,
                {
                    Patch: {
                        outlookConnected: event.outlookSyncEnabled,
                        teamsAutoLink: event.autoCreateTeamsLinks,
                        provider: event.outlookSyncEnabled ? 'Outlook' : 'None',
                        accountEmail: user.Email || null,
                    },
                    SpaceID: this.activeSpaceId || null,
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success && res.Preferences) {
                // Your settings has already said "Your settings are saved"
                this.calendarPrefs = res.Preferences;
            }
        } catch (err) {
            LogError('Failed to update calendar connection: ' + (err instanceof Error ? err.message : String(err)));
            SharedService.Instance.CreateSimpleNotification('Could not update calendar settings.', 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onBellMarkAllRead(): Promise<void> {
        if (this.isClientPreview) return;
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const spaceIds = new Set<string>();
        for (const notice of this.spaceNotices) {
            if (notice.IsUnread === true && (allowTeam || notice.Band !== 'Team') && isValidUuid(notice.SpaceID)) {
                spaceIds.add(NormalizeUUID(notice.SpaceID));
            }
        }
        const bellItems = this.bellNotificationItems;
        for (const item of bellItems) {
            if (item.isUnread && item.spaceId && isValidUuid(item.spaceId)) {
                spaceIds.add(NormalizeUUID(item.spaceId));
            }
        }

        const ackAdditions = bellItems
            .filter((item) => item.id.startsWith('need:') || item.id.startsWith('invite:'))
            .map((item) => item.id);
        if (ackAdditions.length > 0) {
            this.acknowledgedBellKeys = mergeBellAckKeySet(this.acknowledgedBellKeys, ackAdditions);
            writeBellAckKeys(this.acknowledgedBellKeys, UserInfoEngine.Instance);
        }

        this.bellAllMarkedRead = true;
        this.spaceNotices = this.spaceNotices.map((n) => ({ ...n, IsUnread: false }));
        this.RefreshView();

        const user = this.currentUser;
        if (!user || spaceIds.size === 0) {
            return;
        }
        await Promise.all(
            [...spaceIds].map((sid) =>
                invokeCollaborationRemoteOperation<
                    AdvanceSpaceNoticeWatermarkInput,
                    AdvanceSpaceNoticeWatermarkResult
                >(
                    ADVANCE_SPACE_NOTICE_WATERMARK_OPERATION_KEY,
                    { SpaceID: sid },
                    this.ProviderToUse,
                    user,
                ).catch((err: unknown) => {
                    LogError(
                        `Failed to advance notice watermark for space ${sid}: ${err instanceof Error ? err.message : String(err)}`,
                    );
                }),
            ),
        );
        this.RefreshView();
    }

    // ── Full-Page MJ Docs Editor & Version Control ─────────────────────────────────────────

    public async onCreateNewDocClicked(): Promise<void> {
        if (!this.effectiveCanAddHere || this.isSpaceClosed || this.isClientPreview || !this.activeSpaceId || !this.currentUser || this.isCreatingDoc) {
            return;
        }
        this.isCreatingDoc = true;
        this.RefreshView();
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        const defaultBand: SpaceBand =
            this.bandChoice?.start ?? this.typeDefaultBand ?? (this.effectiveCanSeeTeamSide ? 'Team' : 'Shared');
        try {
            const created = await invokeCollaborationShareCheckOperation<
                CreateSpaceDocInput,
                CreateSpaceDocResult
            >(
                CREATE_SPACE_DOC_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Title: 'Untitled Document',
                    Content: '# Untitled Document\n\nStart writing here…\n',
                    Folder: 'Documents',
                    Band: defaultBand,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (!created?.Success) {
                throw new Error('Could not create document.');
            }
            await this.loadSpaceItems(spaceId, isCurrent);
            if (this.destroyed || !isCurrent()) return;
            const canEdit = this.effectiveCanContribute && !this.isSpaceClosed && !this.isClientPreview;
            this.openArtifactSlideover({
                artifactId: created.ArtifactID,
                versionNumber: created.VersionNumber,
                title: created.Title,
                canEdit,
                canShare: false,
                viewMode: canEdit ? 'edit' : undefined,
                spaceItemId: created.SpaceItemID,
                spaceBand: created.Band,
                isNewDraft: true,
            });
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to create space doc: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not create document: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isCreatingDoc = false;
                this.RefreshView();
            }
        }
    }

    /** Opens a space document in MemberJunction's real MJ Docs UI (`<mj-artifact-viewer-panel>` via `<mjc-artifact-slideover>`). */
    public async openSpaceDocEditor(row: LibraryRowModel): Promise<void> {
        if (!row.artifactId || !isValidUuid(row.artifactId)) {
            return;
        }
        if ((!this.effectiveCanSeeTeamSide || this.isClientPreview) && row.band === 'Team') {
            return;
        }
        const canEdit = this.effectiveCanContribute && !this.isSpaceClosed && !this.isClientPreview;
        this.openArtifactSlideover({
            artifactId: row.artifactId,
            title: row.name,
            canEdit,
            canShare: false,
            viewMode: canEdit ? 'edit' : undefined,
            spaceItemId: isValidUuid(row.id) ? row.id : undefined,
            spaceBand: row.band,
            isNewDraft: false,
        });
    }

    /** Whether the open document was just created here and has not been saved since: Discard then removes it. */
    public activeDocIsNew = false;

    public closeDocEditor(): void {
        this.isDocEditorOpen = false;
        this.activeDocIsNew = false;
        this.activeDocModel = null;
        this.activeDocSpaceItemId = null;
        this.activeDocVersionIdsByNumber.clear();
        if (this.isArtifactSlideoverOpen) {
            this.closeArtifactSlideover();
            return;
        }
        this.RefreshView();
    }

    /** Discard: a document created here and never saved is removed; an existing one just closes. */
    public async onDocDiscardRequested(): Promise<void> {
        const itemId = this.activeDocIsNew ? this.activeDocSpaceItemId : null;
        this.closeDocEditor();
        if (!itemId || !isValidUuid(itemId)) return;
        try {
            if (await this.deleteSpaceItem(itemId)) this.toasts.Show('Draft discarded');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to discard a new document: ' + msg);
            SharedService.Instance.CreateSimpleNotification('The draft could not be removed: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    public async onSaveDocNewVersion(event: CollabMjDocSaveEvent): Promise<void> {
        const doc = this.activeDocModel;
        const spaceItemId = this.activeDocSpaceItemId;
        const user = this.currentUser;
        const spaceId = this.activeSpaceId;
        if (!doc?.artifactId || !spaceItemId || !user || !spaceId || this.isSavingDocVersion || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const isCurrent = this.currentSelection();
        this.isSavingDocVersion = true;
        this.RefreshView();
        try {
            const updated: UpdateSpaceDocResult = await invokeCollaborationUpdateSpaceDocOperation(
                {
                    SpaceID: spaceId,
                    SpaceItemID: spaceItemId,
                    Content: event.content,
                    Title: event.title || doc.title,
                    ChangeNote: event.changeNote,
                },
                this.ProviderToUse,
                user,
            );
            if (this.destroyed || !isCurrent()) return;
            if (!updated?.Success || !updated.ArtifactVersionID) {
                throw new Error('Server refused or failed to save document version.');
            }

            const savedVersionNumber = updated.VersionNumber;
            const savedTitle = updated.Title || event.title || doc.title;
            const nowLabel = formatDateTime(new Date());
            const authorName = user.FirstLast || user.Name || 'You';
            this.activeDocVersionIdsByNumber.set(savedVersionNumber, updated.ArtifactVersionID);
            const updatedVersions: CollabMjDocVersion[] = [
                {
                    versionNumber: savedVersionNumber,
                    authorName,
                    timestamp: nowLabel,
                    changeNote: event.changeNote || `Saved v${savedVersionNumber}`,
                    content: event.content,
                    isLatest: true,
                },
                ...doc.versions.map((v) => ({ ...v, isLatest: false })),
            ];
            this.activeDocModel = {
                ...doc,
                title: savedTitle,
                content: event.content,
                lastSavedBy: authorName,
                lastSavedWhen: nowLabel,
                activeAiVersionNumber: savedVersionNumber,
                versions: updatedVersions,
            };
            const savedDoc = this.activeDocModel;
            if (this.activeDocIsNew && savedDoc) {
                this.toasts.Show(`Saved "${savedDoc.title}"${savedDoc.band === 'Team' ? ' as Team only' : ''}`);
            } else {
                this.toasts.Show(`Saved as version ${savedVersionNumber}`);
            }
            this.activeDocIsNew = false;
            await this.loadSpaceItems(spaceId, isCurrent);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save MJ Docs version: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not save version: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isSavingDocVersion = false;
                this.RefreshView();
            }
        }
    }

    public async onSetActiveAiDocVersion(versionNumber: number): Promise<void> {
        if (this.isSpaceClosed || !this.effectiveCanContribute) {
            return;
        }
        const doc = this.activeDocModel;
        const spaceItemId = this.activeDocSpaceItemId;
        const user = this.currentUser;
        const versionId = this.activeDocVersionIdsByNumber.get(versionNumber);
        if (!doc || !spaceItemId || !user || !versionId) {
            return;
        }
        try {
            const res = await invokeCollaborationShareCheckOperation<
                SetActiveArtifactVersionForAIInput,
                SetActiveArtifactVersionForAIResult
            >(
                SET_ACTIVE_AI_VERSION_OPERATION_KEY,
                {
                    SpaceItemID: spaceItemId,
                    ArtifactVersionID: versionId,
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success) {
                this.activeDocModel = {
                    ...doc,
                    activeAiVersionNumber: res.VersionNumber,
                };
                const latest = doc.versions[0]?.versionNumber;
                this.toasts.Show(res.VersionNumber === latest ? `Back to the latest, version ${res.VersionNumber}` : `Everyone now opens version ${res.VersionNumber}`);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to set active AI version: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not update AI version: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onRollbackDocVersion(versionNumber: number): Promise<void> {
        const doc = this.activeDocModel;
        const spaceItemId = this.activeDocSpaceItemId;
        const user = this.currentUser;
        const targetVersionId = this.activeDocVersionIdsByNumber.get(versionNumber);
        if (!doc || !spaceItemId || !user || !targetVersionId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const isCurrent = this.currentSelection();
        this.isSavingDocVersion = true;
        this.RefreshView();
        try {
            const res = await invokeCollaborationShareCheckOperation<
                RollbackSpaceDocVersionInput,
                RollbackSpaceDocVersionResult
            >(
                ROLLBACK_SPACE_DOC_VERSION_OPERATION_KEY,
                {
                    SpaceItemID: spaceItemId,
                    TargetVersionID: targetVersionId,
                },
                this.ProviderToUse,
                user,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success) {
                SharedService.Instance.CreateSimpleNotification(
                    `Rolled back to v${res.RolledBackFromVersionNumber} as new v${res.NewVersionNumber}.`,
                    'success',
                    4000,
                );
                const row = this.libraryRows.find((r) => UUIDsEqual(r.id, spaceItemId));
                if (row) {
                    await this.openSpaceDocEditor(row);
                }
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to roll back MJ Docs version: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not roll back version: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isSavingDocVersion = false;
                this.RefreshView();
            }
        }
    }

    public onDocEditorShareRequested(): void {
        if (!this.activeDocSpaceItemId) {
            return;
        }
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, this.activeDocSpaceItemId ?? ''));
        if (row) {
            this.onShareRequested(row);
        }
    }

    public async onDocEditorUnshareRequested(): Promise<void> {
        const doc = this.activeDocModel;
        const spaceItemId = this.activeDocSpaceItemId;
        const user = this.currentUser;
        if (!doc || !spaceItemId || !user || !this.effectiveCanShareItems) {
            return;
        }
        try {
            const res = await invokeCollaborationShareCheckOperation<
                UnshareSpaceItemInput,
                UnshareSpaceItemResult
            >(
                UNSHARE_SPACE_ITEM_OPERATION_KEY,
                {
                    SpaceItemID: spaceItemId,
                    Reason: 'Unshared from MJ Docs editor',
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success) {
                this.activeDocModel = { ...doc, band: 'Team' };
                this.toasts.Show(`"${doc.title}" is Team only again`);
                await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to unshare space doc: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not unshare document: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    // ── Work Tab — Priorities & OKRs + KPI Scorecard ───────────────────────────────────────

    public setWorkSubMode(mode: 'tasks' | 'priorities'): void {
        this.workSubMode = mode;
        if (mode === 'priorities' && this.activeSpaceId && !UUIDsEqual(this.loadedPrioritiesForSpace ?? '', this.activeSpaceId)) {
            void this.loadSpacePriorities(this.activeSpaceId);
        }
        this.RefreshView();
    }

    private async loadSpacePriorities(spaceId: string): Promise<void> {
        if (!isValidUuid(spaceId) || !this.currentUser) {
            return;
        }
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                GetSpacePrioritiesAndKpisInput,
                GetSpacePrioritiesAndKpisResult
            >(
                GET_SPACE_PRIORITIES_OPERATION_KEY,
                { SpaceID: spaceId },
                this.ProviderToUse,
                this.currentUser,
            );
            if (!this.destroyed && res?.Success && UUIDsEqual(this.activeSpaceId, spaceId)) {
                this.loadedPrioritiesForSpace = spaceId;
                this.prioritiesPayload = res.Payload ?? createEmptySpacePrioritiesPayload();
                if (this.prioritiesPayload.customFolders && this.prioritiesPayload.customFolders.length > 0) {
                    this.customFoldersBySpace.Set(spaceId, [...this.prioritiesPayload.customFolders]);
                }
                this.RefreshView();
            }
        } catch (err) {
            LogError('Failed to load space priorities & KPIs: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    public get spaceDeliverablesForOkrs(): CollabDeliverableSignOffItem[] {
        const allowTeam = this.effectiveCanSeeTeamSide;
        const priorityByTaskId = new UUIDMap<string>();
        for (const pri of this.prioritiesPayload.priorities) {
            for (const tid of pri.linkedTaskIds) {
                priorityByTaskId.Set(tid, pri.id);
            }
        }
        const deliverableTasks = this.spaceTasks.filter((t) => {
            if (!allowTeam && t.band === 'Team') {
                return false;
            }
            const kind = (t.kindLabel ?? '').toLowerCase();
            return (
                kind.includes('approval') ||
                kind.includes('deliverable') ||
                kind.includes('sign-off') ||
                kind.includes('signoff') ||
                kind.includes('review')
            );
        });
        const items: CollabDeliverableSignOffItem[] = deliverableTasks.map((t) => {
            const override = this.deliverableStatusOverrides.get(t.id);
            const derivedStatus: CollabDeliverableSignOffItem['Status'] = override
                ? override
                : t.status === 'Completed'
                  ? 'SignedOff'
                  : t.status === 'Blocked'
                    ? 'ChangesRequested'
                    : 'Pending';
            return {
                Id: t.id,
                Title: t.name,
                Description: t.description,
                PriorityId: priorityByTaskId.Get(t.id) ?? null,
                Band: t.band,
                Status: derivedStatus,
                OwnerName: t.assigneeName,
                DueDate: t.dueDate ?? null,
            };
        });
        for (const row of this.visibleLibraryRows) {
            const folderLower = (row.folder ?? '').toLowerCase();
            if (!folderLower.includes('deliverable') && !folderLower.includes('sign-off')) {
                continue;
            }
            if (items.some((d) => UUIDsEqual(d.Id, row.id))) {
                continue;
            }
            items.push({
                Id: row.id,
                Title: row.name,
                Band: row.band,
                Status: this.deliverableStatusOverrides.get(row.id) ?? 'Pending',
                OwnerName: row.who || undefined,
                DueDate: null,
            });
        }
        return items;
    }

    public async onDeliverableSignOffAction(event: CollabDeliverableSignOffEvent): Promise<void> {
        if (this.isSpaceClosed || !this.effectiveCanContribute || !this.activeSpaceId) {
            SharedService.Instance.CreateSimpleNotification(
                this.isSpaceClosed
                    ? 'Cannot update deliverables in a closed space.'
                    : 'You do not have permission to sign off deliverables here.',
                'warning',
                3000,
            );
            return;
        }
        const nextStatus: CollabDeliverableSignOffItem['Status'] =
            event.Action === 'sign-off' ? 'SignedOff' : 'ChangesRequested';
        const prevOverride = this.deliverableStatusOverrides.get(event.DeliverableId);
        this.deliverableStatusOverrides.set(event.DeliverableId, nextStatus);
        this.RefreshView();

        try {
            const matchedTask = this.spaceTasks.find((t) => UUIDsEqual(t.id, event.DeliverableId));
            if (matchedTask) {
                const taskEntity = await this.ProviderToUse.GetEntityObject<TaskEntity>(
                    'MJ_BizApps_Tasks: Tasks',
                    this.currentUser || undefined,
                );
                if (!(await taskEntity.Load(matchedTask.id))) {
                    throw new Error('Could not load deliverable task record.');
                }
                taskEntity.Status = event.Action === 'sign-off' ? 'Completed' : 'Blocked';
                if (event.Action === 'sign-off') {
                    taskEntity.PercentComplete = 100;
                }
                if (!(await taskEntity.Save())) {
                    throw new Error(taskEntity.LatestResult?.CompleteMessage || 'Failed to save deliverable decision.');
                }
                await this.loadSpaceTasks(this.activeSpaceId, this.currentSelection());
            }
            if (this.currentUser) {
                void invokeCollaborationRemoteOperation<PublishSpaceNoticeEventInput, PublishSpaceNoticeEventResult>(
                    PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
                    {
                        SpaceID: this.activeSpaceId,
                        EventKind: 'Approval',
                        Band: event.Deliverable.Band === 'Team' && this.effectiveCanSeeTeamSide ? 'Team' : 'Shared',
                        Title:
                            event.Action === 'sign-off'
                                ? `Signed off: ${event.Deliverable.Title}`
                                : `Changes requested: ${event.Deliverable.Title}`,
                        Body: event.Action === 'sign-off' ? 'Deliverable approved' : 'Updates requested',
                        TargetRecordID: event.DeliverableId,
                    },
                    this.ProviderToUse,
                    this.currentUser,
                ).catch((noticeErr: unknown) => {
                    LogError('Failed to publish deliverable sign-off notice: ' + (noticeErr instanceof Error ? noticeErr.message : String(noticeErr)));
                });
            }
            this.toasts.Show(event.Action === 'sign-off' ? 'Deliverable signed off' : 'Sent back for changes');
        } catch (err) {
            if (prevOverride) {
                this.deliverableStatusOverrides.set(event.DeliverableId, prevOverride);
            } else {
                this.deliverableStatusOverrides.delete(event.DeliverableId);
            }
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to persist deliverable sign-off: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not update deliverable: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    public onPrioritiesViewModeChanged(mode: CollabWorkViewMode): void {
        if (mode === 'list') {
            this.onWorkViewModeChanged('list');
            this.setWorkSubMode('tasks');
        } else if (mode === 'board') {
            this.onWorkViewModeChanged('kanban');
            this.setWorkSubMode('tasks');
        } else if (mode === 'timeline') {
            this.onWorkViewModeChanged('gantt');
            this.setWorkSubMode('tasks');
        } else {
            this.setWorkSubMode('priorities');
        }
    }

    public async onPriorityKpiCreated(event: CollabKpiCreateEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const isCurrent = this.currentSelection();
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        const metricId =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `kpi-${Date.now()}`;
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'upsert-metric',
                    Metric: {
                        id: metricId,
                        title: event.Title,
                        description: event.Description || undefined,
                        group: event.Group,
                        current: event.Current,
                        target: event.Target,
                        prefix: event.Prefix,
                        metricPrefix: event.Prefix || undefined,
                        suffix: event.Suffix,
                        band: safeBand,
                        ownerName: event.OwnerName || undefined,
                        dueDate: event.DueDate ?? undefined,
                        updatedAtIso: new Date().toISOString(),
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            } else {
                LogError('Failed to save key metric: server rejected the request.');
                SharedService.Instance.CreateSimpleNotification('Could not save key metric.', 'error', 4000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save key metric: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not save key metric: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onPriorityKpiUpdated(event: CollabKpiUpdateEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const existing = this.prioritiesPayload.metrics.find((m) => UUIDsEqual(m.id, event.Id));
        if (!existing) return;
        if (existing.band === 'Team' && !this.effectiveCanSeeTeamSide) return;
        const isCurrent = this.currentSelection();
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'upsert-metric',
                    Metric: {
                        ...existing,
                        current: event.Current,
                        updatedAtIso: new Date().toISOString(),
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
                this.toasts.Show(`Updated ${existing.title}`);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to update key metric: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not update key metric: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onPriorityKpiEdited(event: CollabKpiEditEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const existing = this.prioritiesPayload.metrics.find((m) => UUIDsEqual(m.id, event.Id));
        if (!existing) return;
        if (existing.band === 'Team' && !this.effectiveCanSeeTeamSide) return;
        const isCurrent = this.currentSelection();
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'upsert-metric',
                    Metric: {
                        ...existing,
                        title: event.Title,
                        description: event.Description || existing.description,
                        group: event.Group,
                        current: event.Current,
                        target: event.Target,
                        prefix: event.Prefix,
                        metricPrefix: event.Prefix || undefined,
                        suffix: event.Suffix,
                        band: safeBand,
                        ownerName: event.OwnerName || undefined,
                        dueDate: event.DueDate ?? undefined,
                        updatedAtIso: new Date().toISOString(),
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            } else {
                LogError('Failed to update key metric: server rejected the request.');
                SharedService.Instance.CreateSimpleNotification('Could not update key metric.', 'error', 4000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to update key metric: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not update key metric: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onPriorityKpiDeleted(metricId: string): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const existing = this.prioritiesPayload.metrics.find((m) => UUIDsEqual(m.id, metricId));
        if (!existing) return;
        if (existing.band === 'Team' && !this.effectiveCanSeeTeamSide) return;
        const isCurrent = this.currentSelection();
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'delete-metric',
                    MetricID: existing.id,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            } else {
                LogError('Failed to delete key metric: server rejected the request.');
                SharedService.Instance.CreateSimpleNotification('Could not delete key metric.', 'error', 4000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to delete key metric: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not delete key metric: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onAddTaskForPriority(event: {
        PriorityId: string;
        PriorityTitle: string;
        Band: SpaceBand;
    }): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const isCurrent = this.currentSelection();
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        const createdTaskId = await this.onCreateTask({
            name: `Action for ${event.PriorityTitle}`,
            band: safeBand,
            priority: 'Medium',
        });
        if (this.destroyed || !isCurrent() || !createdTaskId || !this.currentUser) {
            return;
        }
        const priority = this.prioritiesPayload.priorities.find((p) => UUIDsEqual(p.id, event.PriorityId));
        if (!priority) {
            return;
        }
        const linkedSet = new Set(priority.linkedTaskIds.map((id) => NormalizeUUID(id)));
        const normTaskId = NormalizeUUID(createdTaskId);
        const updatedLinkedIds = linkedSet.has(normTaskId)
            ? priority.linkedTaskIds
            : [...priority.linkedTaskIds, createdTaskId];
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'upsert-priority',
                    Priority: {
                        ...priority,
                        linkedTaskIds: updatedLinkedIds,
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            LogError('Failed to link created task to priority: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onPriorityTaskToggled(task: CollabPriorityTaskItem): Promise<void> {
        const matched = this.spaceTasks.find((t) => UUIDsEqual(t.id, task.Id));
        if (matched) {
            await this.onTaskToggled(matched);
        }
    }

    public onPriorityTaskSelected(task: CollabPriorityTaskItem): void {
        if (!task?.Id) {
            return;
        }
        this.onTaskDoubleClicked(task.Id);
    }

    // ── Chat Tab Enhancements (Branching + Files in Scope) ─────────────────────────────────

    public openChatBranchDialog(req?: SpaceChatBranchRequest): void {
        const sourceConvId = req?.conversationId || this.activeConversationId;
        if (!sourceConvId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const latestMsg = this.overviewRoomMessages[this.overviewRoomMessages.length - 1];
        const excerpt = (req?.excerpt ?? latestMsg?.text ?? '').trim();
        this.chatBranchSourceMessageId = req?.messageId || latestMsg?.id || sourceConvId;
        this.chatBranchSourceAuthorName = req?.authorName ?? latestMsg?.senderName ?? '';
        this.chatBranchSourceMessageText = excerpt || `Continuing from ${this.activeConversationName || 'General'}`;
        this.isChatBranchDialogOpen = true;
        this.RefreshView();
    }

    public async onChatBranchSubmitted(event: CollabChatBranchSubmitEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview || this.isSubmittingChatBranch) {
            return;
        }
        const enforcedBand = resolveEffectiveBranchBand(
            event.SourceBand,
            event.TargetBand,
            this.effectiveCanSeeTeamSide,
        );
        const kind: 'Private' | 'Topic' = enforcedBand === 'Team' ? 'Private' : 'Topic';
        const isCurrent = this.currentSelection();
        this.isSubmittingChatBranch = true;
        this.RefreshView();
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceConversation({
                SpaceID: spaceId,
                Name: event.Title,
                Kind: kind,
            });
            if (this.destroyed || !isCurrent()) return;
            if (!res.Success || !res.ConversationID) {
                const msg = res.ErrorMessage || 'Could not start follow-up conversation.';
                LogError('Failed to branch conversation: ' + msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
                return;
            }

            // Persist branch Subject on Space Chats row & post quoted source excerpt into the new thread
            try {
                if (isValidUuid(res.ConversationID)) {
                    const rv = new RunView(this.RunViewToUse);
                    const chatLookup = await rv.RunView<{ ID: string }>({
                        EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                        ExtraFilter: `ConversationID = '${res.ConversationID}'`,
                        Fields: ['ID'],
                        ResultType: 'simple',
                        MaxRows: 1,
                    });
                    if (this.destroyed || !isCurrent()) return;
                    const spaceChatId = chatLookup?.Success ? chatLookup.Results?.[0]?.ID : undefined;
                    if (spaceChatId) {
                        const spaceChatEntity = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceChatEntity>(
                            'MJ_BizApps_Collaboration: Space Chats',
                            this.currentUser || undefined,
                        );
                        if (await spaceChatEntity.Load(spaceChatId)) {
                            const sourceLabel = event.SourceThreadTitle || this.activeConversationName || 'Conversation';
                            const quoteSnippet = this.chatBranchSourceMessageText
                                ? ` — "${this.chatBranchSourceMessageText.slice(0, 140)}"`
                                : '';
                            spaceChatEntity.Subject = `Branched from ${sourceLabel}${quoteSnippet}`.slice(0, 250);
                            await spaceChatEntity.Save();
                        }
                    }
                }
                if (this.destroyed || !isCurrent()) return;
                // The person's opening message starts the follow-up; without one, the quoted message does
                const opening = event.OpeningMessage?.trim();
                if (opening || this.chatBranchSourceMessageText.trim()) {
                    const authorPrefix = this.chatBranchSourceAuthorName
                        ? `**${this.chatBranchSourceAuthorName}:** `
                        : '';
                    const posted = await client.PostSpaceMessage({
                        SpaceID: spaceId,
                        ConversationID: res.ConversationID,
                        Text: opening || `> ${authorPrefix}${this.chatBranchSourceMessageText.trim()}`,
                    });
                    if (!posted.Success) LogError('Could not post the follow-up\'s first message: ' + (posted.ErrorMessage ?? 'unknown error'));
                }
            } catch (branchContextErr) {
                LogError('Could not attach source context to branched thread: ' + (branchContextErr instanceof Error ? branchContextErr.message : String(branchContextErr)));
            }

            if (this.destroyed || !isCurrent()) {
                return;
            }
            this.isChatBranchDialogOpen = false;
            await this.loadSpaceConversations(spaceId, isCurrent, res.ConversationID);
            if (this.destroyed || !isCurrent()) {
                return;
            }
            this.chatMessageFollowUps = [
                ...this.chatMessageFollowUps,
                { messageId: this.chatBranchSourceMessageId, conversationId: res.ConversationID, title: event.Title },
            ];
            this.onSpaceConversationSelected(res.ConversationID);
            this.toasts.Show('Started follow-up conversation');
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error branching conversation: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Failed to branch conversation: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.isSubmittingChatBranch = false;
                this.RefreshView();
            }
        }
    }

    public onScopedFileSelected(file: CollabScopedFileItem): void {
        const row = this.visibleLibraryRows.find((r) => UUIDsEqual(r.id, file.Id));
        if (row) {
            this.onRowSelected(row);
        }
    }

    // ── Meetings Drawer Handlers ───────────────────────────────────────────────────────────

    private spaceMeetingsCount = 0;
    private allPreloadedSpaceMeetings: SpaceMeetingCardItem[] | null = null;
    public preloadedSpaceMeetingsSpaceId: string | null = null;
    public currentViewerPersonId: string | null = null;

    /** Descendant spaces under `spaceId` resolved synchronously from already-loaded `rawSpaces` (zero DB round-trips). */
    private descendantSpacesOf(spaceId: string): SpaceChildSummary[] {
        if (!spaceId) return [];
        const seen = new Set<string>([NormalizeUUID(spaceId)]);
        const out: SpaceChildSummary[] = [];
        let frontier: string[] = [spaceId];
        for (let depth = 0; depth < 6 && frontier.length > 0; depth += 1) {
            const next: string[] = [];
            for (const sp of this.rawSpaces ?? []) {
                const key = NormalizeUUID(sp.ID);
                if (sp.ParentID && frontier.some((pid) => UUIDsEqual(sp.ParentID, pid)) && !seen.has(key)) {
                    seen.add(key);
                    out.push({ ID: sp.ID, Name: sp.Name, ParentID: sp.ParentID });
                    next.push(sp.ID);
                }
            }
            frontier = next;
        }
        return out;
    }

    public get activeSpaceChildSpaces(): SpaceChildSummary[] {
        return this.descendantSpacesOf(this.activeSpaceId);
    }

    public get preloadedVisibleSpaceMeetings(): SpaceMeetingCardItem[] | null {
        if (this.allPreloadedSpaceMeetings === null) return null;
        if (this.effectiveCanSeeTeamSide) return this.allPreloadedSpaceMeetings;
        return this.allPreloadedSpaceMeetings.filter((m) => m.Visibility !== 'Private');
    }

    private async hydratePreloadedSpaceMeetings(
        spaceId: string,
        childSpaces: readonly SpaceChildSummary[],
        preloadedMeetingLinks: readonly RawSpaceMeetingLinkRow[],
        preloadedMeetings: readonly RawSpaceMeetingRow[],
        rootSpaceChats: ReadonlyArray<{ ID: string; ConversationID: string; Subject?: string | null }>,
        isCurrent: () => boolean,
    ): Promise<void> {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const userId = this.currentUser?.ID ?? null;
        try {
            const loadPromise = loadSpaceMeetingsWithRollup(spaceId, this.RunViewToUse, {
                IncludeSubSpaces: true,
                CurrentUserId: userId,
                CurrentPersonId: this.currentViewerPersonId,
                CanSeeTeamSide: allowTeam,
                RootSpaceName: this.spaceTitle,
                ChildSpaces: childSpaces,
                PreloadedMeetingLinks: preloadedMeetingLinks,
                PreloadedMeetings: preloadedMeetings,
                PreloadedSpaceChats: rootSpaceChats,
            });
            primeSpaceMeetingsCache(
                spaceId,
                loadPromise.then((r) => r.Meetings),
                { UserId: userId, CanSeeTeamSide: allowTeam, IncludeSubSpaces: true },
            );
            const loaded = await loadPromise;
            if (this.destroyed || !isCurrent()) return;
            if (allowTeam !== (this.effectiveCanSeeTeamSide && !this.isClientPreview)) return;
            this.allPreloadedSpaceMeetings = loaded.Meetings;
            this.preloadedSpaceMeetingsSpaceId = spaceId;
            this.spaceMeetingsCount = this.preloadedVisibleSpaceMeetings?.length ?? 0;
            this.RefreshView();
        } catch (err) {
            LogError('Error hydrating space meetings: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    private async loadSpaceMeetingsCount(spaceId: string, isCurrent: () => boolean): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const userId = this.currentUser?.ID ?? null;
        try {
            const loaded = await loadSpaceMeetingsWithRollup(spaceId, this.RunViewToUse, {
                IncludeSubSpaces: true,
                CurrentUserId: userId,
                CurrentPersonId: this.currentViewerPersonId,
                CanSeeTeamSide: allowTeam,
                RootSpaceName: this.spaceTitle,
                ChildSpaces: this.descendantSpacesOf(spaceId),
            });
            if (this.destroyed || !isCurrent()) return;
            if (allowTeam !== (this.effectiveCanSeeTeamSide && !this.isClientPreview)) return;
            primeSpaceMeetingsCache(spaceId, loaded.Meetings, {
                UserId: userId,
                CanSeeTeamSide: allowTeam,
                IncludeSubSpaces: true,
            });
            this.allPreloadedSpaceMeetings = loaded.Meetings;
            this.preloadedSpaceMeetingsSpaceId = spaceId;
            this.spaceMeetingsCount = this.preloadedVisibleSpaceMeetings?.length ?? 0;
            this.RefreshView();
        } catch (err) {
            LogError('Error loading space meetings count: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    public onTabMeetingsChanged(items: CollabMeetingDrawerItem[]): void {
        this.meetingDrawerItems = items;
        this.spaceMeetingsCount = items.length;
        if (this.activeMeetingDrawerItem) {
            const refreshed = items.find((m) => UUIDsEqual(m.Id, this.activeMeetingDrawerItem!.Id));
            this.activeMeetingDrawerItem = refreshed ?? null;
        }
        this.RefreshView();
    }

    public onTabMeetingDrawerRequested(item: CollabMeetingDrawerItem): void {
        this.activeMeetingDrawerItem = item;
        this.RefreshView();
    }

    public async onMeetingDrawerAgendaToggled(event: CollabMeetingAgendaToggleEvent): Promise<void> {
        if (!this.activeMeetingDrawerItem || !UUIDsEqual(this.activeMeetingDrawerItem.Id, event.MeetingId)) {
            return;
        }
        if (this.isSpaceClosed || !this.effectiveCanContribute) {
            SharedService.Instance.CreateSimpleNotification(
                'You do not have permission to update meeting agenda items here.',
                'warning',
                3000,
            );
            return;
        }
        const existingItem = this.activeMeetingDrawerItem.Agenda.find((a) => UUIDsEqual(a.Id, event.AgendaItemId));
        const previousCompleted = existingItem ? existingItem.Completed : !event.Completed;

        const applyCompletedState = (completed: boolean): void => {
            if (this.activeMeetingDrawerItem && UUIDsEqual(this.activeMeetingDrawerItem.Id, event.MeetingId)) {
                this.activeMeetingDrawerItem = {
                    ...this.activeMeetingDrawerItem,
                    Agenda: this.activeMeetingDrawerItem.Agenda.map((item) =>
                        UUIDsEqual(item.Id, event.AgendaItemId) ? { ...item, Completed: completed } : item,
                    ),
                };
            }
            this.meetingDrawerItems = this.meetingDrawerItems.map((m) =>
                UUIDsEqual(m.Id, event.MeetingId)
                    ? {
                          ...m,
                          Agenda: m.Agenda.map((item) =>
                              UUIDsEqual(item.Id, event.AgendaItemId) ? { ...item, Completed: completed } : item,
                          ),
                      }
                    : m,
            );
        };

        applyCompletedState(event.Completed);
        this.RefreshView();

        try {
            const agendaEntity = await this.ProviderToUse.GetEntityObject<mjBizAppsTasksMeetingAgendaItemEntity>(
                'MJ_BizApps_Tasks: Meeting Agenda Items',
                this.currentUser || undefined,
            );
            if (!(await agendaEntity.Load(event.AgendaItemId))) {
                throw new Error('Could not load agenda item.');
            }
            agendaEntity.Status = event.Completed ? 'Done' : 'Planned';
            agendaEntity.EndedAt = event.Completed ? new Date() : null;
            if (!(await agendaEntity.Save())) {
                throw new Error(agendaEntity.LatestResult?.CompleteMessage || 'Failed to save agenda item status.');
            }
        } catch (err) {
            applyCompletedState(previousCompleted);
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to persist meeting agenda item state: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not update agenda item: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    public onMeetingDrawerDocumentClicked(doc: CollabMeetingLinkedDocument): void {
        const row = this.visibleLibraryRows.find(
            (r) => UUIDsEqual(r.id, doc.Id) || (doc.FileId ? UUIDsEqual(r.artifactId ?? '', doc.FileId) : false),
        );
        if (row) {
            this.onRowSelected(row);
        }
    }

    public onMeetingDrawerDiscussRequested(_meeting: CollabMeetingDrawerItem): void {
        this.activeMeetingDrawerItem = null;
        const general =
            this.visibleSpaceConversations.find((c) => c.kind === 'General') ??
            this.visibleSpaceConversations.find((c) => c.kind !== 'Direct');
        if (general) {
            this.onSpaceConversationSelected(general.id);
            return;
        }
        this.onOpenChatRequested();
    }

    // ── Private 1:1 Space Assistant Push Panel ─────────────────────────────────────────────

    public toggleAssistantPanel(): void {
        if (this.isAssistantDisabled) {
            return;
        }
        this.isAssistantPanelOpen = !this.isAssistantPanelOpen;
        if (this.isAssistantPanelOpen) {
            this.assistantSpaceId = this.activeView === 'space' && this.activeSpaceId ? this.activeSpaceId : this.assistantSpaceId;
            if (!this.effectiveCanSeeTeamSide) {
                this.assistantClientSafeMode = true;
            }
        }
        this.RefreshView();
    }

    public onAssistantSpaceSelected(option: CollabAssistantSpaceOption): void {
        this.assistantTurnGeneration += 1;
        this.clearAssistantPollTimer();
        this.isAssistantSending = false;
        this.assistantSpaceId = option.Id;
        this.assistantScopeMode = 'this-space';
        this.assistantClientSafeMode = !this.effectiveCanSeeTeamSide;
        this.assistantMessages = [];
        this.RefreshView();
    }

    public onAssistantPlanApproved(messageId: string): void {
        const approvedMsg = this.assistantMessages.find((m) => m.Id === messageId);
        this.assistantMessages = this.assistantMessages.map((m) =>
            m.Id === messageId ? { ...m, PlanStatus: 'approved' } : m,
        );
        this.RefreshView();
        const planSummary = approvedMsg?.PlanSteps?.map((s) => s.Title).join('; ') ?? '';
        void this.onAssistantMessageSent({
            Text: planSummary
                ? `Approved plan — please execute these steps: ${planSummary}`
                : 'Approved plan — please execute the approved steps now.',
            SpaceId: this.assistantSpaceId || this.activeSpaceId,
            ScopeMode: this.assistantScopeMode,
            ClientSafeMode: this.assistantClientSafeMode,
            PlanFirst: false,
        });
    }

    public onAssistantPlanAdjusted(messageId: string): void {
        this.assistantMessages = this.assistantMessages.map((m) =>
            m.Id === messageId ? { ...m, PlanStatus: 'adjusted' } : m,
        );
        this.RefreshView();
    }

    public onAssistantSourceClicked(receipt: CollabAssistantSourceReceipt): void {
        if (receipt.Band === 'Team' && (!this.effectiveCanSeeTeamSide || this.assistantClientSafeMode)) {
            return;
        }
        const matchedRow = this.visibleLibraryRows.find(
            (r) => UUIDsEqual(r.id, receipt.Id) || (receipt.FileId ? UUIDsEqual(r.artifactId ?? '', receipt.FileId) : false),
        );
        if (matchedRow) {
            this.onRowSelected(matchedRow);
            return;
        }
        if (receipt.FileId) {
            this.openArtifactSlideover({ artifactId: receipt.FileId, title: receipt.Title });
        }
    }

    private extractPlanStepsFromReply(replyText: string): CollabAssistantPlanStep[] {
        const steps: CollabAssistantPlanStep[] = [];
        for (const rawLine of replyText.split('\n')) {
            const match = rawLine.match(/^\s*(?:\d+[.)]|[-*])\s+(.+)$/);
            if (match && match[1]) {
                const title = match[1].trim();
                if (title) {
                    steps.push({
                        Id: `plan-step-${steps.length + 1}`,
                        Title: title,
                    });
                }
            }
        }
        return steps;
    }

    private async loadAssistantReplyDetail(
        conversationId: string,
        replyDetailId: string | undefined,
        gen: number,
    ): Promise<{ ID: string; Message?: string | null; Status?: string | null } | null> {
        const hasReplyId = Boolean(replyDetailId && isValidUuid(replyDetailId));
        const hasConvId = isValidUuid(conversationId);
        if (!hasReplyId && !hasConvId) {
            return null;
        }
        const rv = new RunView(this.RunViewToUse);
        const filter = hasReplyId
            ? `ID = '${replyDetailId!.trim()}'`
            : `ConversationID = '${conversationId.trim()}' AND Role <> 'User'`;
        const maxPolls = 25;
        const pollIntervalMs = 1000;
        for (let attempt = 0; attempt < maxPolls; attempt++) {
            if (this.destroyed || gen !== this.assistantTurnGeneration) {
                return null;
            }
            const res = await rv.RunView<{ ID: string; Message?: string | null; Status?: string | null }>({
                EntityName: 'MJ: Conversation Details',
                ExtraFilter: filter,
                OrderBy: '__mj_CreatedAt DESC',
                Fields: ['ID', 'Message', 'Status'],
                ResultType: 'simple',
                MaxRows: 1,
            });
            if (this.destroyed || gen !== this.assistantTurnGeneration) {
                return null;
            }
            const row = res?.Success && Array.isArray(res.Results) ? res.Results[0] : undefined;
            if (row) {
                const msg = (row.Message ?? '').trim();
                const stillInProgress = row.Status === 'In-Progress' && (!msg || msg.startsWith('⏳'));
                if (!stillInProgress || attempt === maxPolls - 1) {
                    return row;
                }
            } else if (attempt === maxPolls - 1) {
                return null;
            }
            await new Promise<void>((resolve) => {
                this.assistantPollResolve = resolve;
                this.assistantPollTimer = setTimeout(() => {
                    this.assistantPollTimer = null;
                    this.assistantPollResolve = null;
                    resolve();
                }, pollIntervalMs);
            });
            if (this.destroyed || gen !== this.assistantTurnGeneration) {
                return null;
            }
        }
        return null;
    }

    public async onAssistantMessageSent(event: CollabAssistantSendEvent): Promise<void> {
        const targetSpaceId = event.SpaceId || this.activeSpaceId;
        if (!targetSpaceId || !isValidUuid(targetSpaceId) || !this.currentUser || this.isAssistantSending) {
            return;
        }
        const gen = ++this.assistantTurnGeneration;
        this.clearAssistantPollTimer();
        const isStale = (): boolean => this.destroyed || gen !== this.assistantTurnGeneration;
        const effectiveClientSafe = !this.effectiveCanSeeTeamSide || event.ClientSafeMode;
        const effectivePlanFirst = this.effectiveCanSeeTeamSide && event.PlanFirst;
        const nowLabel = formatDateTime(new Date());
        this.isAssistantSending = true;
        this.RefreshView();
        try {
            const client = new CollaborationClient(this.graphQLExecutor);

            // 1. Ensure a real Assistant conversation exists in targetSpaceId
            let convId = this.activeAssistantConversationIdBySpace.Get(targetSpaceId);
            if (!convId && UUIDsEqual(targetSpaceId, this.activeSpaceId)) {
                convId = this.spaceConversations.find((c) => c.kind === 'Assistant')?.id;
            }
            if (!convId) {
                const rv = new RunView(this.RunViewToUse);
                const chatRes = await rv.RunView<{ ConversationID: string }>({
                    EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                    ExtraFilter: `SpaceID = '${targetSpaceId}' AND Kind = 'Assistant' AND Status = 'Active'`,
                    OrderBy: '__mj_UpdatedAt DESC',
                    Fields: ['ConversationID'],
                    ResultType: 'simple',
                    MaxRows: 1,
                });
                if (isStale()) return;
                if (chatRes?.Success && chatRes.Results?.[0]?.ConversationID) {
                    convId = chatRes.Results[0].ConversationID;
                }
            }
            let createdAssistantConv = false;
            if (!convId) {
                const created = await client.CreateSpaceConversation({
                    SpaceID: targetSpaceId,
                    Name: 'Space Assistant',
                    Kind: 'Assistant',
                });
                if (isStale()) return;
                if (!created.Success || !created.ConversationID) {
                    throw new Error(created.ErrorMessage || 'Could not create Space Assistant conversation.');
                }
                convId = created.ConversationID;
                createdAssistantConv = true;
            }
            this.activeAssistantConversationIdBySpace.Set(targetSpaceId, convId);
            if (createdAssistantConv && UUIDsEqual(targetSpaceId, this.activeSpaceId)) {
                await this.loadSpaceConversations(targetSpaceId, this.currentSelection(), this.activeConversationId || undefined);
                if (isStale()) return;
            }

            // 2. Resolve AgentID for targetSpaceId
            let agentId = UUIDsEqual(targetSpaceId, this.activeSpaceId) ? (this.spaceDefaultAgentId || this.chatDefaultAgentId) : null;
            if (!agentId) {
                const rulesRes = await client.GetSpaceChatHostRules(targetSpaceId, convId);
                if (isStale()) return;
                agentId = rulesRes?.DefaultAgentID ?? this.spaceDefaultAgentId ?? this.chatDefaultAgentId;
            }
            if (!agentId) {
                throw new Error('No AI assistant is configured for this space.');
            }

            // 3. Persist real user MJ: Conversation Details row to obtain a real server UUID
            const userDetail = await this.ProviderToUse.GetEntityObject<MJConversationDetailEntity>(
                'MJ: Conversation Details',
                this.currentUser,
            );
            if (isStale()) return;
            userDetail.NewRecord();
            userDetail.ConversationID = convId;
            userDetail.Role = 'User';
            userDetail.Message = event.Text;
            userDetail.UserID = this.currentUser.ID;
            const savedUserDetail = await userDetail.Save();
            if (isStale()) return;
            if (!savedUserDetail || !userDetail.ID) {
                throw new Error(
                    userDetail.LatestResult?.CompleteMessage || 'Failed to persist assistant user message.',
                );
            }
            const userMsgId = userDetail.ID;
            this.assistantMessages = [
                ...this.assistantMessages,
                {
                    Id: userMsgId,
                    Role: 'user',
                    Text: event.Text,
                    Timestamp: nowLabel,
                },
            ];
            this.RefreshView();

            // 4. Execute turn against targetSpaceId with ClientSafe & PlanMode enforced
            const previousScope = this.chatRetrievalScope;
            this.chatRetrievalScope = event.ScopeMode === 'sub-spaces' ? 'Subtree' : 'ThisSpace';
            let turnResult: SpaceTurnResult;
            try {
                turnResult = await this.handleAgentTurn(
                    {
                        ConversationId: convId,
                        BranchID: null,
                        UserMessageId: userMsgId,
                        MessageText: event.Text,
                        AgentId: agentId,
                        AgentName: this.chatDefaultAgentName,
                        Route: 'HostDefault',
                        ApplicationId: null,
                        AppContext: null,
                        AgentHistoryFrom: this.chatAgentHistoryFrom,
                        ConfigurationPresetId: null,
                        RequestedSkillIDs: [],
                        PlanMode: effectivePlanFirst,
                        TargetArtifactVersionId: null,
                    },
                    {
                        spaceIdOverride: targetSpaceId,
                        clientSafe: effectiveClientSafe,
                        planMode: effectivePlanFirst,
                    },
                );
            } finally {
                this.chatRetrievalScope = previousScope;
            }
            if (isStale()) return;

            const allowTeamSources = this.effectiveCanSeeTeamSide && !effectiveClientSafe;
            const turnCitations = turnResult.Citations ?? (UUIDsEqual(targetSpaceId, this.activeSpaceId) ? this.chatCitations : []);
            const receipts: CollabAssistantSourceReceipt[] = (turnCitations ?? [])
                .filter((c) => allowTeamSources || c.Band !== 'Team')
                .map((c) => ({
                    Id: c.SpaceItemID,
                    Title: c.Name,
                    Band: c.Band,
                    SpaceName:
                        this.rawSpaces.find((s) => UUIDsEqual(s.ID, targetSpaceId))?.Name ||
                        this.spaceTitle ||
                        undefined,
                    FileId: c.RecordID || null,
                }));

            if (!turnResult.Success) {
                this.assistantMessages = [
                    ...this.assistantMessages,
                    {
                        Id: `asst-refused-${Date.now()}`,
                        Role: 'assistant',
                        Text: turnResult.ErrorMessage || 'Space Assistant could not complete that turn.',
                        Timestamp: formatDateTime(new Date()),
                        Sources: receipts,
                    },
                ];
                return;
            }

            // 5. Load real assistant response row from MJ: Conversation Details
            const replyDetail = await this.loadAssistantReplyDetail(convId, turnResult.ReplyDetailIds?.[0], gen);
            if (isStale()) return;
            const rawReplyMsg = (replyDetail?.Message ?? '').trim();
            let replyText: string;
            if (replyDetail?.Status === 'Error') {
                replyText = rawReplyMsg || 'Space Assistant encountered an error while generating a response.';
            } else if (rawReplyMsg && !rawReplyMsg.startsWith('⏳')) {
                replyText = rawReplyMsg;
            } else if (replyDetail?.Status === 'In-Progress') {
                replyText = 'Space Assistant is still running this request in the background.';
            } else {
                replyText = turnResult.ErrorMessage || 'No assistant response returned.';
            }

            const parsedPlanSteps =
                effectivePlanFirst && replyDetail?.Status !== 'Error'
                    ? this.extractPlanStepsFromReply(replyText)
                    : [];

            this.assistantMessages = [
                ...this.assistantMessages,
                {
                    Id: replyDetail?.ID || turnResult.ReplyDetailIds?.[0] || `asst-a-${Date.now()}`,
                    Role: 'assistant',
                    Text: replyText,
                    Timestamp: formatDateTime(new Date()),
                    Sources: receipts,
                    ...(parsedPlanSteps.length > 0
                        ? {
                              PlanSteps: parsedPlanSteps,
                              PlanStatus: 'pending' as const,
                          }
                        : {}),
                },
            ];
        } catch (err) {
            if (isStale()) return;
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Space Assistant panel turn failed: ' + msg);
            this.assistantMessages = [
                ...this.assistantMessages,
                {
                    Id: `asst-err-${Date.now()}`,
                    Role: 'assistant',
                    Text: 'Space Assistant encountered an error: ' + msg,
                    Timestamp: formatDateTime(new Date()),
                },
            ];
        } finally {
            if (!this.destroyed && gen === this.assistantTurnGeneration) {
                this.isAssistantSending = false;
                this.RefreshView();
            }
        }
    }

    // ── Dec 11 Consolidated Shell Getters, Mappers & Handlers ───────────────────────────────

    @ViewChild(CollabContributedTabHostDirective)
    private dec11ContributedTabHost?: CollabContributedTabHostDirective;

    public dec11HomeTab: CollabDec11HomeTab = 'brief';
    public dec11TasksViewMode: CollabDec11TasksViewMode = 'list';
    private homeCrossSpaceFiles: Dec11HomeCrossSpaceFile[] = [];
    private customFoldersBySpace = new UUIDMap<string[]>();

    public get isSpaceSealed(): boolean {
        return this.isSealedChildSpaceRecord(this.activeSpaceRecord);
    }

    public get openVisibleTaskCount(): number {
        const allowTeam = this.effectiveCanSeeTeamSide;
        return this.spaceTasks.filter((t) => (allowTeam || t.band !== 'Team') && t.status !== 'Completed').length;
    }

    public get ancestorBreadcrumbs(): BreadcrumbItem[] {
        return this.breadcrumbs.filter((b) => !!b.spaceId && !UUIDsEqual(b.spaceId, this.activeSpaceId));
    }

    public get stripAudienceAvatars(): AvatarItem[] {
        return [...this.headerStaffAvatars, ...this.headerOutsideAvatars];
    }

    public get isActiveSpaceNotifyOptedIn(): boolean {
        if (!this.activeSpaceId) return false;
        const muted = this.notificationPrefs.MutedSpaceIDs ?? [];
        return !muted.some((id) => UUIDsEqual(id, this.activeSpaceId));
    }

    public async onSpaceNotifyBellToggle(): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser) return;
        await this.onProfileSpaceNotifyToggled({
            spaceId: this.activeSpaceId,
            optedIn: !this.isActiveSpaceNotifyOptedIn,
        });
    }

    /** The space's sections in the design's order: Brief, Chat, Tasks, Files, Meetings, the type's own tabs, People, Settings. */
    public get dec11StripTabs(): Array<{ id: string; label: string; icon: CollabIconName; count: number | null }> {
        const builtIn: Record<string, { label: string; icon: CollabIconName; rank: number; counted: boolean }> = {
            Overview: { label: 'Brief', icon: 'brief', rank: 0, counted: false },
            Chat: { label: 'Chat', icon: 'chat', rank: 1, counted: true },
            Work: { label: 'Tasks', icon: 'tasks', rank: 2, counted: true },
            Library: { label: 'Files', icon: 'folder', rank: 3, counted: true },
            Meetings: { label: 'Meetings', icon: 'cal', rank: 4, counted: true },
            People: { label: 'People', icon: 'users', rank: 6, counted: true },
            Settings: { label: 'Settings', icon: 'gear', rank: 7, counted: false },
        };
        /** A type's own tab sits between Meetings and People. */
        const customRank = 5;
        return this.visibleTabs
            .filter((tab) => (tab.id !== 'Notes' && tab.id !== 'Data') || this.activeTab === tab.id)
            .map((tab, index) => {
                // A space type's own Meetings tab carries a lower-case id.
                const builtInId = Object.keys(builtIn).find((key) => key.toLowerCase() === tab.id.toLowerCase());
                const known = builtInId ? builtIn[builtInId] : undefined;
                const count = this.badgeCountForTab(builtInId ?? tab.id) || tab.count || 0;
                return {
                    id: tab.id,
                    label: known && (tab.label === tab.id || tab.label === known.label) ? known.label : tab.label,
                    icon: known?.icon ?? ('list' satisfies CollabIconName),
                    count: known?.counted ? count : count > 0 ? count : null,
                    rank: known?.rank ?? customRank,
                    index,
                };
            })
            .sort((x, y) => x.rank - y.rank || x.index - y.index)
            .map(({ id, label, icon, count }) => ({ id, label, icon, count }));
    }

    /** The active people on one side of the space, as the file drawer lists them. */
    public filePeople(band: 'Team' | 'Shared'): { Name: string; Role?: string }[] {
        return this.spaceMembers
            .filter((m) => m.status === 'Active' && m.band === band)
            .map((m) => ({ Name: m.name, Role: m.roleName ?? undefined }));
    }

    public get isMeetingsTab(): boolean {
        return this.activeTab.toLowerCase() === 'meetings';
    }

    /** Home and its sibling views have no space strip. */
    public get isSpaceView(): boolean {
        return !this.isHomeView;
    }

    /** A staff-only conversation is open: the people pill narrows to the team. */
    public get isTeamThread(): boolean {
        return this.activeTab === 'Chat' && this.effectiveChatAudienceBand === 'Team' && this.effectiveCanSeeTeamSide && this.overviewHasSharedBand;
    }

    /** The faces on the people pill: the team on a staff-only conversation, otherwise two from each side. */
    public get stripPillAvatars(): AvatarItem[] {
        return this.isTeamThread
            ? this.headerStaffAvatars.slice(0, 3)
            : [...this.headerStaffAvatars.slice(0, 2), ...this.headerOutsideAvatars.slice(0, 2)];
    }

    /** The design's avatar classes for a person: a stable tint, and the outside mark staff see on a client. */
    public avatarClass(person: AvatarItem): string {
        const tint = /^c[1-8]$/.test(person.colorClass ?? '') ? person.colorClass : AvatarTintOf(person.id ?? person.name ?? person.initials);
        return `${tint}${person.isOutside && this.effectiveCanSeeTeamSide ? ' ext' : ''}`;
    }

    /** The day a closed space closed, for its banner. */
    public get closedOnLabel(): string {
        const closedAt = this.activeSpaceRecord?.ClosedAt;
        if (!closedAt) return '';
        const when = new Date(closedAt);
        return Number.isNaN(when.getTime()) ? '' : when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }

    /** The top space of this space's chain, where a closed space sends new questions. */
    public get rootSpaceCrumb(): BreadcrumbItem | null {
        return this.ancestorBreadcrumbs[0] ?? null;
    }

    /** Page width, the person's own choice: capped and centred, or the full window. */
    public pageWidth: CollabPageWidth = 'center';

    /** The width toggle shows on the pages that are capped when centred. */
    public get showsPageWidthToggle(): boolean {
        return (['Overview', 'People', 'Settings'].includes(this.activeTab) || this.isMeetingsTab) && !this.isDocEditorOpen;
    }

    public togglePageWidth(): void {
        this.setPageWidth(this.pageWidth === 'full' ? 'center' : 'full');
    }

    /** Saves the page width. `announce` is false when the caller (the settings drawer) shows its own message. */
    public setPageWidth(width: CollabPageWidth, announce = true): void {
        this.pageWidth = width;
        UserInfoEngine.Instance.SetSettingDebounced(PAGE_WIDTH_PREFERENCE_KEY, width);
        if (announce) this.toasts.Show(width === 'full' ? 'Pages now use the full width' : 'Pages are centered');
        this.RefreshView();
    }

    /** The bottom bar on a phone: the four sections used most, and the Assistant. */
    public get phoneNavItems(): Array<{ id: string; label: string; icon: CollabIconName }> {
        const order = ['Overview', 'Library', 'Work', 'Chat'];
        const tabs = this.dec11StripTabs.filter((tab) => order.includes(tab.id)).sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
        return [...tabs.map(({ id, label, icon }) => ({ id, label, icon })), { id: 'assistant', label: 'Assistant', icon: 'spark' }];
    }

    /** Every other section, reached from More on a phone. */
    public get phoneMoreTabs(): Array<{ id: string; label: string; icon: CollabIconName }> {
        const inBar = new Set(this.phoneNavItems.map((item) => item.id));
        return this.dec11StripTabs.filter((tab) => !inBar.has(tab.id)).map(({ id, label, icon }) => ({ id, label, icon }));
    }

    /** Opens the people drawer from the strip's people pill. */
    public openWhoDrawer(): void {
        this.isWhoDrawerOpen = true;
        this.RefreshView();
    }

    public isWhoDrawerOpen = false;

    public onDec11StripTabClicked(tabId: string): void {
        if (this.isDocEditorOpen) {
            this.closeDocEditor();
        }
        this.onTabSelectRequested(tabId);
    }

    public openScheduleMeetingDialogFromStrip(): void {
        const inst = this.dec11ContributedTabHost?.Instance as { openScheduleDialog?: () => void } | null;
        if (inst && typeof inst.openScheduleDialog === 'function') {
            inst.openScheduleDialog();
        }
    }

    private dec11StaffOnlySpaceIdSet(): Set<string> {
        const set = new Set<string>();
        for (const s of this.rawSpaces ?? []) {
            if (this.isStaffOnlySpaceRecord(s)) {
                set.add(NormalizeUUID(s.ID));
            }
        }
        return set;
    }

    private dec11SealedChildSpaceIdSet(): Set<string> {
        const set = new Set<string>();
        for (const s of this.rawSpaces ?? []) {
            if (this.isSealedChildSpaceRecord(s)) {
                set.add(NormalizeUUID(s.ID));
            }
        }
        return set;
    }

    private dec11TeamTaskIdSet(): Set<string> {
        const set = new Set<string>(this.knownTeamTaskIds ?? []);
        for (const t of this.spaceTasks ?? []) {
            if (t.band === 'Team') {
                set.add(NormalizeUUID(t.id));
            }
        }
        if (this.spaceTaskBands) {
            for (const [taskId, band] of this.spaceTaskBands.entries()) {
                if (band === 'Team') {
                    set.add(NormalizeUUID(taskId));
                }
            }
        }
        return set;
    }

    private writableHomeSpaceIds(): Set<string> {
        const writable = new Set<string>();
        if (this.isClientPreview) {
            return writable;
        }
        for (const s of this.rawSpaces ?? []) {
            if (this.dec11StatusLabelOf(s) !== 'Active') {
                continue;
            }
            const normId = NormalizeUUID(s.ID);
            const isActiveSpace = Boolean(this.activeSpaceId) && UUIDsEqual(s.ID, this.activeSpaceId);
            const canWriteHere = isActiveSpace
                ? this.canContribute
                : Boolean(this.spaceContributorBySpaceId?.get(normId));
            if (canWriteHere) {
                writable.add(normId);
            }
        }
        return writable;
    }

    private async refreshDec11SeatMap(): Promise<void> {
        const user = this.currentUser;
        const spaces = this.rawSpaces ?? [];
        if (!user || spaces.length === 0) return;
        try {
            await CollaborationEngineBase.Instance.GetUserSpaceMemberships(user, this.ProviderToUse).catch(() => []);
            const seats = await Promise.all(
                spaces.map(async (sp) => {
                    const seat = await CollaborationEngineBase.Instance.ReachedSeat(
                        user,
                        sp.ID,
                        this.ProviderToUse,
                    ).catch(() => null);
                    return { id: NormalizeUUID(sp.ID), seat };
                }),
            );
            if (this.destroyed) return;
            const contrib = new Map<string, boolean>();
            const teamBand = new Map<string, boolean>();
            for (const { id, seat } of seats) {
                if (!id) continue;
                contrib.set(id, Boolean(seat?.role.canContribute));
                teamBand.set(id, Boolean(seat?.role.canSeeTeamBand));
            }
            this.spaceContributorBySpaceId = contrib;
            this.spaceTeamBandBySpaceId = teamBand;
            this.RefreshView();
        } catch {
            // Fail closed on seat lookup error
        }
    }

    private dec11RawSpaceMap(): Map<string, RawSpaceRecord> {
        const map = new Map<string, RawSpaceRecord>();
        for (const s of this.rawSpaces) {
            map.set(NormalizeUUID(s.ID), s);
        }
        return map;
    }

    private dec11StatusLabelOf(raw: { ClosedAt?: string | Date | null; ID: string }): 'Active' | 'Paused' | 'Closed' {
        const matched = this.rawSpaces.find((s) => UUIDsEqual(s.ID, raw.ID));
        if (matched?.ClosedAt || raw.ClosedAt) return 'Closed';
        const status = matched ? this.effectiveStatusOf(matched) : undefined;
        if (status?.Name === 'Closed' || status?.IsTerminal) return 'Closed';
        if (status?.Name === 'Paused' || status?.ReadOnly) return 'Paused';
        return 'Active';
    }

    public get dec11GreetingName(): string {
        const full = (this.profileDisplayNameOverride || this.currentUser?.FirstLast || this.currentUser?.Name || 'there').trim();
        return full.split(/\s+/)[0] || full;
    }

    public get dec11CurrentUserName(): string {
        return (this.profileDisplayNameOverride || this.currentUser?.FirstLast || this.currentUser?.Name || '').trim();
    }

    /** Home and its three sections share one screen; the view names which part is showing. */
    public get isHomeView(): boolean {
        return ['home', 'inbox', 'tasks', 'files'].includes(this.activeView);
    }

    public get dec11HomeActiveTab(): CollabDec11HomeTab {
        switch (this.activeView) {
            case 'inbox':
                return 'brief';
            case 'tasks':
                return 'tasks';
            case 'files':
                return 'files';
            default:
                return this.dec11HomeTab;
        }
    }

    public get dec11HomeSpaces(): CollabDec11HomeSpace[] {
        const allowTeam = (this.canSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return mapHomeSpacesForDec11({
            rawSpaces: this.isClientPreview
                ? this.rawSpaces.filter((s) => !this.isSealedChildSpaceRecord(s))
                : this.rawSpaces,
            railSpaces: this.spaces,
            typeNamesById: this.spaceTypeMap,
            statusResolver: (raw) => this.dec11StatusLabelOf(raw),
            notices: this.spaceNotices,
            homeTasks: this.homeOpenTaskList,
            homeInvitations: this.homeInvitations,
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            allowTeamContent: allowTeam,
            clientOrgName: this.clientOrgName || null,
        });
    }

    public get dec11HomeNeedsItems(): CollabDec11HomeNeedsItem[] {
        const allowTeam = (this.effectiveCanSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return mapHomeNeedsForDec11({
            overviewNeedsYou: this.overviewNeedsYou,
            activeSpaceId: this.activeSpaceId,
            activeSpaceName: this.spaceTitle,
            homeInvitations: this.homeInvitations,
            homeTasks: this.homeOpenTaskList,
            notices: this.spaceNotices,
            spacesById: this.dec11RawSpaceMap(),
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            ...(allowTeam
                ? {}
                : {
                      sealedChildSpaceIds: this.dec11SealedChildSpaceIdSet(),
                      teamTaskIds: this.dec11TeamTaskIdSet(),
                  }),
            allowTeamContent: allowTeam,
        });
    }

    public get dec11HomeWaitingItems(): CollabDec11HomeWaitingItem[] {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return mapHomeWaitingForDec11({
            spaceTasks: this.spaceTasks,
            activeSpaceId: this.activeSpaceId,
            activeSpaceName: this.spaceTitle,
            prioritiesPayload: this.prioritiesPayload,
            ...(allowTeam ? {} : { sealedChildSpaceIds: this.dec11SealedChildSpaceIdSet() }),
            allowTeamContent: allowTeam,
        });
    }

    public get dec11HomeMeetings(): CollabDec11HomeMeetingItem[] {
        const allowTeam = (this.effectiveCanSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return mapHomeMeetingsForDec11({
            agendaItems: this.homeAgendaItems,
            spacesById: this.dec11RawSpaceMap(),
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            ...(allowTeam ? {} : { sealedChildSpaceIds: this.dec11SealedChildSpaceIdSet() }),
            allowTeamContent: allowTeam,
        });
    }

    public get dec11HomeTasks(): CollabDec11HomeTaskItem[] {
        const allowTeam = (this.effectiveCanSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return mapHomeTasksForDec11({
            homeTasks: this.homeOpenTaskList,
            activeSpaceTasks: this.spaceTasks,
            activeSpaceId: this.activeSpaceId,
            activeSpaceName: this.spaceTitle,
            spacesById: this.dec11RawSpaceMap(),
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            ...(allowTeam
                ? {}
                : {
                      sealedChildSpaceIds: this.dec11SealedChildSpaceIdSet(),
                      teamTaskIds: this.dec11TeamTaskIdSet(),
                  }),
            allowTeamContent: allowTeam,
            canWriteSpaceIds: this.writableHomeSpaceIds(),
        });
    }

    public get dec11HomeFiles(): CollabDec11HomeFileItem[] {
        const allowTeam = (this.effectiveCanSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return mapHomeFilesForDec11({
            crossSpaceFiles: this.homeCrossSpaceFiles,
            activeSpaceRows: this.libraryRows,
            activeSpaceId: this.activeSpaceId,
            activeSpaceName: this.spaceTitle,
            pins: this.rawPins,
            currentUserName: this.dec11CurrentUserName,
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            ...(allowTeam ? {} : { sealedChildSpaceIds: this.dec11SealedChildSpaceIdSet() }),
            allowTeamContent: allowTeam,
        });
    }

    public get dec11HomeSinceItems(): CollabDec11HomeSinceItem[] {
        const allowTeam = (this.effectiveCanSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        return mapHomeSinceForDec11({
            notices: this.spaceNotices,
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            ...(allowTeam ? {} : { sealedChildSpaceIds: this.dec11SealedChildSpaceIdSet() }),
            allowTeamContent: allowTeam,
        });
    }

    public get dec11BriefProgress(): { progressLabel: string | null; progressPct: number | null; progressNext: string | null } {
        return mapBriefProgress({
            spaceTasks: this.spaceTasks,
            priorities: this.dec11BriefOutcomes,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
        });
    }

    public get dec11BriefSinceItems(): CollabDec11SinceItem[] {
        return mapBriefSinceItems({
            notices: this.spaceNotices,
            activeSpaceId: this.activeSpaceId,
            libraryRows: this.libraryRows,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
        });
    }

    public get dec11BriefNeedsYouItems(): CollabDec11NeedsYouItem[] {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const ranked: Array<{ rank: number; item: CollabDec11NeedsYouItem }> = [];
        const seenIds = new Set<string>();
        const pushUnique = (rank: number, item: CollabDec11NeedsYouItem): void => {
            if (seenIds.has(item.id)) return;
            seenIds.add(item.id);
            ranked.push({ rank, item });
        };

        // 1. Pending seats awaiting approval (staff only, never in Client Preview).
        if (allowTeam && this.effectiveCanInviteHere) {
            for (const member of this.spaceMembers) {
                if (member.status !== 'Invited') continue;
                pushUnique(0, {
                    id: `seat:${member.id}`,
                    kind: 'seat',
                    label: `${member.name} is waiting for a seat`,
                    sub: member.roleName || 'Pending seat',
                    actionLabel: 'Review seat',
                    primary: true,
                });
            }
        }

        // 1b. Structured deliverable sign-offs waiting on you (or changes requested on your tasks).
        const meLower = this.dec11CurrentUserName.trim().toLowerCase();
        const meUserId = this.currentUser?.ID ?? '';
        for (const s of this.prioritiesPayload.taskSignOffs ?? []) {
            if (!allowTeam && s.band === 'Team') continue;
            const task = this.spaceTasks.find((t) => UUIDsEqual(t.id, s.taskId));
            if (!task || task.status === 'Completed' || task.status === 'Cancelled') continue;
            if (!allowTeam && task.band === 'Team') continue;
            const isSigner =
                (s.byUserId && meUserId && UUIDsEqual(s.byUserId, meUserId)) ||
                (meLower && s.byName.trim().toLowerCase() === meLower);
            const isTaskOwner =
                Boolean(meLower && task.assigneeName && task.assigneeName.trim().toLowerCase() === meLower) ||
                Boolean(meLower && task.assigneeNames?.some((n) => n.trim().toLowerCase() === meLower));
            if (s.state === 'requested' && isSigner) {
                pushUnique(1, {
                    id: `task:${task.id}`,
                    kind: 'signoff',
                    label: `Sign off: ${task.name}`,
                    sub: [task.assigneeName ? `${task.assigneeName} requested` : 'Sign-off requested', task.dueDate ? `due ${task.dueDate}` : ''].filter(Boolean).join(' · '),
                    actionLabel: 'Review',
                    primary: true,
                });
            } else if (s.state === 'changes' && isTaskOwner) {
                pushUnique(1, {
                    id: `task:${task.id}`,
                    kind: 'signoff',
                    label: `${s.byName} asked for changes: ${task.name}`,
                    sub: task.dueDate ? `Due ${task.dueDate}` : 'Revisions requested',
                    actionLabel: 'Open',
                    primary: true,
                });
            }
        }

        // 2. Open space tasks needing attention (assigned-to-you urgent, sign-offs, overdue/blocked).
        const meName = this.dec11CurrentUserName.trim().toLowerCase();
        const isMineTask = (t: TaskItemModel): boolean => {
            if (!meName) return false;
            if (t.assigneeName && t.assigneeName.trim().toLowerCase() === meName) return true;
            return Boolean(t.assigneeNames?.some((n) => n.trim().toLowerCase() === meName));
        };
        const now = new Date();
        const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const dueOffsetOf = (dueDate: string | null | undefined): number | null => {
            if (!dueDate) return null;
            const d = dateFromIsoDay(dueDate) ?? new Date(dueDate);
            if (Number.isNaN(d.getTime())) return null;
            const tStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
            return Math.round((tStart - dayStart) / 86_400_000);
        };

        const openTasks = this.spaceTasks.filter((t) => {
            if (t.status === 'Completed' || t.status === 'Cancelled') return false;
            if (!allowTeam && t.band === 'Team') return false;
            return true;
        });

        for (const t of openTasks) {
            const mine = isMineTask(t);
            const offset = dueOffsetOf(t.dueDate);
            const isOverdue = offset != null && offset < 0;
            const isDueToday = offset === 0;
            const isBlocked = t.status === 'Blocked';
            const kindLower = (t.kindLabel ?? '').toLowerCase();
            const isSignoff =
                kindLower.includes('sign-off') ||
                kindLower.includes('signoff') ||
                kindLower.includes('approval') ||
                kindLower.includes('deliverable');
            const lateText = isOverdue ? `${Math.abs(offset!)}d overdue` : isDueToday ? 'due today' : t.dueDate ? `Due ${t.dueDate}` : '';

            if (mine && (isOverdue || isDueToday || isBlocked || !allowTeam)) {
                pushUnique(isOverdue ? 1 : 2, {
                    id: `task:${t.id}`,
                    kind: isSignoff ? 'signoff' : 'task',
                    label: isSignoff ? `Sign off: ${t.name}` : t.name,
                    sub: ['Your task', lateText, isBlocked ? 'blocked' : ''].filter(Boolean).join(' · '),
                    actionLabel: isSignoff ? 'Review' : 'Open',
                    primary: isSignoff,
                });
            } else if (isSignoff) {
                pushUnique(2, {
                    id: `task:${t.id}`,
                    kind: 'signoff',
                    label: `Sign off: ${t.name}`,
                    sub: [t.assigneeName || 'Deliverable', lateText || 'awaiting sign-off'].filter(Boolean).join(' · '),
                    actionLabel: 'Review',
                    primary: true,
                });
            } else if (allowTeam && (isOverdue || isBlocked)) {
                pushUnique(3, {
                    id: `task:${t.id}`,
                    kind: 'task',
                    label: t.name,
                    sub: [t.assigneeName || 'Unassigned', isBlocked ? 'Blocked' : '', lateText].filter(Boolean).join(' · '),
                    actionLabel: 'Open',
                });
            }
        }

        // 3. Unread actionable notices in this space (mentions, replies, approvals).
        for (const notice of this.spaceNotices) {
            if (!notice.IsUnread || !UUIDsEqual(notice.SpaceID, this.activeSpaceId)) continue;
            if (!allowTeam && notice.Band === 'Team') continue;
            const kindLower = notice.EventKind.toLowerCase();
            if (!kindLower.includes('mention') && !kindLower.includes('chat') && !kindLower.includes('approv') && !kindLower.includes('sign')) {
                continue;
            }
            const isReply = kindLower.includes('mention') || kindLower.includes('chat');
            pushUnique(2, {
                id: `notice:${notice.ID}`,
                kind: isReply ? 'reply' : 'signoff',
                label: notice.Title,
                sub: notice.Body || (isReply ? 'Waiting for a reply' : 'Needs your review'),
                actionLabel: isReply ? 'Reply' : 'Review',
                primary: !isReply,
            });
        }

        // 4. Team drafts / MJ Docs ready for Share Check (staff with Share permission only).
        if (allowTeam && this.effectiveCanShareItems && this.overviewHasSharedBand) {
            let draftCount = 0;
            for (const row of this.visibleLibraryRows) {
                if (draftCount >= 2) break;
                if (row.band !== 'Team' || !isMarkdownArtifactRow(row)) continue;
                draftCount++;
                pushUnique(4, {
                    id: `draft:${row.id}`,
                    kind: 'draft',
                    label: `${row.name} is a Team draft`,
                    sub: 'Share check · ready to review before sharing',
                    actionLabel: 'Review',
                });
            }
        }

        // 5. Space-type extension-contributed items (e.g. committee motions).
        for (const ext of mapBriefNeedsYouItems(this.overviewNeedsYou, allowTeam)) {
            pushUnique(2, ext);
        }

        return ranked
            .sort((a, b) => a.rank - b.rank)
            .slice(0, 6)
            .map((entry) => entry.item);
    }

    public get dec11BriefOutcomes(): CollabDec11OutcomeItem[] {
        return mapBriefOutcomes(
            this.prioritiesPayload.priorities,
            this.spaceTasks,
            this.effectiveCanSeeTeamSide,
        );
    }

    public get dec11BriefActivity(): CollabDec11ActivityItem[] {
        return mapBriefActivity({
            notices: this.spaceNotices,
            activeSpaceId: this.activeSpaceId,
            libraryRows: this.libraryRows,
            roomMessages: this.overviewRoomMessages,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
        });
    }

    public get dec11BriefMainChat(): CollabDec11MainChat | null {
        return mapBriefMainChat({
            conversations: this.visibleSpaceConversations,
            roomMessages: this.overviewRoomMessages,
            activeConversationId: this.activeConversationId,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
        });
    }

    public get dec11BriefPinnedFiles(): CollabDec11PinnedFile[] {
        return mapBriefPinnedFiles({
            libraryRows: this.libraryRows,
            pins: this.rawPins,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
        });
    }

    public get dec11BriefKeyContacts(): CollabDec11KeyContact[] {
        return mapBriefKeyContacts(this.spaceMembers, this.clientOrgName);
    }

    public get dec11BriefChildSpaces(): CollabDec11ChildSpace[] {
        return mapBriefChildSpaces({
            subSpaces: this.overviewSubSpaces,
            rawSpaces: this.rawSpaces,
            statusResolver: (raw) => this.dec11StatusLabelOf(raw),
            typeNamesById: this.spaceTypeMap,
            staffOnlySpaceIds: this.dec11StaffOnlySpaceIdSet(),
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
        });
    }

    public get dec11Files(): CollabDec11FileItem[] {
        return mapLibraryRowsToDec11Files({
            rows: this.visibleLibraryRows,
            pins: this.rawPins,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
            currentUserName: this.dec11CurrentUserName,
        });
    }

    public get dec11CustomFolders(): string[] {
        const extra = this.activeSpaceId ? (this.customFoldersBySpace.Get(this.activeSpaceId) ?? []) : [];
        return collectCustomFolders(this.visibleLibraryRows, extra);
    }

    public get selectedLibraryRow(): LibraryRowModel | null {
        if (!this.selectedItemId) return null;
        return this.visibleLibraryRows.find((r) => UUIDsEqual(r.id, this.selectedItemId ?? '')) ?? null;
    }

    public get dec11Tasks(): CollabDec11TaskItem[] {
        const optedIds = new Set((this.notificationPrefs.optedInTaskIds ?? []).map((id) => NormalizeUUID(id)));
        const externalMemberNames = new Set(
            this.spaceMembers
                .filter((m) => m.status === 'Active' && m.band === 'Shared' && m.name)
                .map((m) => m.name.trim().toLowerCase()),
        );
        return mapTasksToDec11Tasks({
            widgetTasks: this.spaceWorkWidgetTasks,
            spaceTasks: this.spaceTasks,
            prioritiesPayload: this.prioritiesPayload,
            optedInTaskIds: optedIds,
            effectiveCanSeeTeamSide: this.effectiveCanSeeTeamSide,
            canWrite: this.effectiveCanContribute && !this.isSpaceClosed && !this.isClientPreview,
            externalMemberNames,
        });
    }

    private async loadHomeRecentFiles(): Promise<void> {
        if (!this.currentUser || this.rawSpaces.length === 0) return;
        const allowTeam = (this.canSeeTeamSide || this.mayAdministerSpaces) && !this.isClientPreview;
        const staffOnlyIds = this.dec11StaffOnlySpaceIdSet();
        const reachableSpaces = this.rawSpaces.filter(
            (s) => !s.ClosedAt && (allowTeam || !staffOnlyIds.has(NormalizeUUID(s.ID))),
        );
        if (reachableSpaces.length === 0) return;

        const fileEntId =
            this.ProviderToUse?.EntityByName?.('MJ: Files')?.ID ??
            Metadata.Provider?.EntityByName?.('MJ: Files')?.ID;
        const artifactEntId =
            this.ProviderToUse?.EntityByName?.(ARTIFACTS_ENTITY_NAME)?.ID ??
            Metadata.Provider?.EntityByName?.(ARTIFACTS_ENTITY_NAME)?.ID;
        const entityIds = [fileEntId, artifactEntId].filter((id): id is string => Boolean(id));
        if (entityIds.length === 0) return;

        const spaceFilter = reachableSpaces.map((s) => `'${s.ID}'`).join(',');
        const entityFilter = entityIds.map((id) => `'${id}'`).join(',');
        const bandFilter = allowTeam ? '' : ` AND Band = 'Shared'`;
        const extraFilter = `SpaceID IN (${spaceFilter}) AND EntityID IN (${entityFilter})${bandFilter}`;

        try {
            const rv = new RunView(this.RunViewToUse);
            const itemsRes = await rv.RunView<RawSpaceItemRow & { PromotedByUserID?: string | null }>({
                EntityName: 'MJ_BizApps_Collaboration: Space Items',
                ExtraFilter: extraFilter,
                OrderBy: '__mj_UpdatedAt DESC',
                Fields: ['ID', 'SpaceID', 'EntityID', 'RecordID', 'Band', 'Folder', 'PromotedAt', 'PromotedByUser', 'PromotedByUserID', '__mj_CreatedAt', '__mj_UpdatedAt'],
                ResultType: 'simple',
                // row-cap-ok: bounded recent files cross-space display on Home
                MaxRows: 60,
            });
            if (!itemsRes?.Success || !Array.isArray(itemsRes.Results) || itemsRes.Results.length === 0) {
                this.homeCrossSpaceFiles = [];
                this.RefreshView();
                return;
            }

            const fileIds: string[] = [];
            const artifactIds: string[] = [];
            for (const row of itemsRes.Results) {
                const rid = bareRecordId(row.RecordID);
                if (!isValidUuid(rid)) continue;
                if (fileEntId && UUIDsEqual(row.EntityID, fileEntId)) {
                    fileIds.push(rid);
                } else if (artifactEntId && UUIDsEqual(row.EntityID, artifactEntId)) {
                    artifactIds.push(rid);
                }
            }

            const metaQueries: Array<{
                EntityName: string;
                ExtraFilter: string;
                Fields: string[];
                ResultType: 'simple';
                MaxRows: number;
            }> = [];
            let filesQueryIdx = -1;
            let artifactsQueryIdx = -1;
            const uniqueFileIds = [...new Set(fileIds.map((id) => NormalizeUUID(id)))];
            const uniqueArtifactIds = [...new Set(artifactIds.map((id) => NormalizeUUID(id)))];

            if (uniqueFileIds.length > 0) {
                filesQueryIdx = metaQueries.length;
                metaQueries.push({
                    EntityName: 'MJ: Files',
                    ExtraFilter: `ID IN (${uniqueFileIds.map((id) => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'Name', 'ProviderKey', 'ContentType'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded by recent Home files slice
                    MaxRows: 60,
                });
            }
            if (uniqueArtifactIds.length > 0) {
                artifactsQueryIdx = metaQueries.length;
                metaQueries.push({
                    EntityName: ARTIFACTS_ENTITY_NAME,
                    ExtraFilter: `ID IN (${uniqueArtifactIds.map((id) => `'${id}'`).join(',')})`,
                    Fields: ['ID', 'Name', 'Type'],
                    ResultType: 'simple',
                    // row-cap-ok: bounded by recent Home artifacts slice
                    MaxRows: 60,
                });
            }

            const filesMap = new UUIDMap<{ ID: string; Name: string; ProviderKey?: string; ContentType?: string }>();
            const artifactsMap = new UUIDMap<{ ID: string; Name: string | null; Type?: string | null }>();
            if (metaQueries.length > 0) {
                const metaRes = await rv.RunViews(metaQueries);
                if (filesQueryIdx >= 0) {
                    const fr = metaRes[filesQueryIdx] as { Results?: Array<{ ID: string; Name: string; ProviderKey?: string; ContentType?: string }> } | undefined;
                    for (const f of fr?.Results ?? []) filesMap.Set(f.ID, f);
                }
                if (artifactsQueryIdx >= 0) {
                    const ar = metaRes[artifactsQueryIdx] as { Results?: Array<{ ID: string; Name: string | null; Type?: string | null }> } | undefined;
                    for (const a of ar?.Results ?? []) artifactsMap.Set(a.ID, a);
                }
            }

            const spaceNameById = new UUIDMap<string>();
            for (const sp of this.rawSpaces) spaceNameById.Set(sp.ID, sp.Name);
            const pinIds = new UUIDSet();
            for (const p of this.homePins) {
                const parts = p.target.split(':');
                const tid = parts.length > 1 ? parts.slice(1).join(':') : p.target;
                if (isValidUuid(tid)) pinIds.Add(tid);
            }

            const mapped: Dec11HomeCrossSpaceFile[] = [];
            for (const item of itemsRes.Results) {
                const targetId = bareRecordId(item.RecordID);
                const isFile = Boolean(fileEntId && UUIDsEqual(item.EntityID, fileEntId));
                const isArtifact = Boolean(artifactEntId && UUIDsEqual(item.EntityID, artifactEntId));
                if (!isFile && !isArtifact) continue;
                let name = '';
                let kind: FileKind = 'doc';
                let artifactType: string | undefined;
                if (isFile) {
                    const f = filesMap.Get(targetId);
                    name = f?.Name || 'Untitled file';
                    kind = this.detectFileKind(name, f?.ProviderKey, f?.ContentType);
                } else {
                    const a = artifactsMap.Get(targetId);
                    name = (a?.Name ?? '').trim() || 'Untitled document';
                    artifactType = a?.Type ?? undefined;
                    kind = detectArtifactFileKind(name, artifactType);
                }
                const row: LibraryRowModel = {
                    id: item.ID,
                    ...(isFile ? { fileId: targetId } : {}),
                    ...(isArtifact ? { artifactId: targetId } : {}),
                    ...(artifactType ? { artifactType } : {}),
                    entityName: isArtifact ? ARTIFACTS_ENTITY_NAME : 'MJ: Files',
                    name,
                    folder: item.Folder || 'General',
                    band: item.Band,
                    who: item.PromotedByUser || 'Team member',
                    when: this.formatDate(item.__mj_CreatedAt),
                    updatedAt: item.__mj_UpdatedAt,
                    kind,
                };
                const isMine = Boolean(item.PromotedByUserID && this.currentUser?.ID && UUIDsEqual(item.PromotedByUserID, this.currentUser.ID));
                const isPinned = pinIds.Has(targetId) || pinIds.Has(item.ID);
                mapped.push({
                    row,
                    spaceId: item.SpaceID,
                    spaceName: spaceNameById.Get(item.SpaceID) || 'Space',
                    isMine,
                    isPinned,
                });
            }
            this.homeCrossSpaceFiles = mapped;
            this.RefreshView();
        } catch (err) {
            LogError('Failed to load recent Home files: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    public onDec11HomeTabChanged(tab: CollabDec11HomeTab): void {
        this.dec11HomeTab = tab;
        this.RefreshView();
    }

    public onDec11HomeNeedsClicked(item: CollabDec11HomeNeedsItem): void {
        if (item.id.startsWith('need:')) {
            const rawId = item.id.slice('need:'.length);
            const orig = this.overviewNeedsYou.find((n) => n.id === rawId);
            if (orig) {
                this.onNeedsYouAction(orig);
                return;
            }
        }
        if (item.kind === 'seat') {
            this.openSpaceOnTab(item.spaceId, 'People');
            return;
        }
        if (item.kind === 'reply') {
            this.openSpaceOnTab(item.spaceId, 'Chat');
            return;
        }
        if (item.kind === 'draft') {
            this.openSpaceOnTab(item.spaceId, 'Library');
            return;
        }
        this.openSpaceOnTab(item.spaceId, 'Work');
    }

    public async onDec11HomeTaskOpened(item: CollabDec11HomeTaskItem): Promise<void> {
        const targetSpaceId = item.spaceId;
        if (targetSpaceId && !UUIDsEqual(targetSpaceId, this.activeSpaceId)) {
            this.activeView = 'space';
            this.activeTab = 'Work';
            await this.selectSpaceInternal(targetSpaceId);
            if (this.destroyed || !UUIDsEqual(this.activeSpaceId, targetSpaceId) || this.activeView !== 'space') {
                return;
            }
        } else {
            this.onTabSelectRequested('Work');
        }
        this.onTaskDoubleClicked(item.id);
    }

    public async onDec11HomeTaskToggled(taskId: string): Promise<void> {
        if (this.isClientPreview || !isValidUuid(taskId)) {
            return;
        }
        const writableSpaceIds = this.writableHomeSpaceIds();
        const matched = this.spaceTasks.find((t) => UUIDsEqual(t.id, taskId));
        if (matched) {
            const activeSpaceId = this.activeSpaceId;
            if (!activeSpaceId || !writableSpaceIds.has(NormalizeUUID(activeSpaceId))) {
                return;
            }
            await this.onTaskToggled(matched);
            if (!this.destroyed) {
                void this.loadHomeLists();
            }
            return;
        }
        const homeTask = this.homeOpenTaskList.find((t) => UUIDsEqual(t.TaskID, taskId));
        if (!homeTask) return;
        const spaceRecord = (this.rawSpaces ?? []).find((s) => UUIDsEqual(s.ID, homeTask.SpaceID));
        if (!spaceRecord || this.dec11StatusLabelOf(spaceRecord) !== 'Active') return;
        if (!writableSpaceIds.has(NormalizeUUID(homeTask.SpaceID))) return;
        try {
            const taskEntity = await this.ProviderToUse.GetEntityObject<TaskEntity>('MJ_BizApps_Tasks: Tasks', this.currentUser || undefined);
            if (this.destroyed) return;
            if (await taskEntity.Load(taskId)) {
                if (this.destroyed) return;
                const nextStatus: TaskEntity['Status'] = taskEntity.Status === 'Completed' ? 'InProgress' : 'Completed';
                taskEntity.Status = nextStatus;
                if (nextStatus === 'Completed') taskEntity.PercentComplete = 100;
                await taskEntity.Save();
                if (!this.destroyed) {
                    await this.loadHomeLists();
                }
            }
        } catch (err) {
            LogError('Failed to toggle Home task: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            if (!this.destroyed) {
                this.RefreshView();
            }
        }
    }

    public async onDec11HomeFileOpened(file: CollabDec11HomeFileItem): Promise<void> {
        const match = resolveDec11FileRowMatch(file.id, this.libraryRows, this.homeCrossSpaceFiles);
        const targetSpaceId = file.spaceId || match?.spaceId || this.activeSpaceId;
        if (targetSpaceId && (!UUIDsEqual(targetSpaceId, this.activeSpaceId) || this.activeView !== 'space')) {
            this.activeView = 'space';
            this.activeTab = 'Library';
            await this.selectSpaceInternal(targetSpaceId);
            if (this.destroyed || !UUIDsEqual(this.activeSpaceId, targetSpaceId) || this.activeView !== 'space') {
                return;
            }
            this.UpdateQueryParams({ view: 'space', space: targetSpaceId, tab: 'library', conv: null, item: null });
        } else {
            this.onTabSelectRequested('Library');
        }
        const loadedMatch = resolveDec11FileRowMatch(file.id, this.libraryRows, this.homeCrossSpaceFiles);
        const rowToOpen = loadedMatch?.row ?? match?.row;
        if (rowToOpen) {
            if (file.isMjDoc || isMarkdownArtifactRow(rowToOpen)) {
                await this.openSpaceDocEditor(rowToOpen);
                if (!this.destroyed && (!targetSpaceId || UUIDsEqual(this.activeSpaceId, targetSpaceId))) {
                    void this.recordSpaceItemOpen(rowToOpen.id);
                }
                return;
            }
            if (rowToOpen.artifactId) {
                this.openArtifactSlideover({ artifactId: rowToOpen.artifactId, title: rowToOpen.name });
                void this.recordSpaceItemOpen(rowToOpen.id);
                return;
            }
            this.onRowSelected(rowToOpen);
        }
    }

    public onDec11HomeMeetingOpened(meeting: CollabDec11HomeMeetingItem): void {
        if (meeting.spaceId) {
            this.openSpaceOnTab(meeting.spaceId, 'Meetings');
        }
    }

    public async onDec11HomeSinceClicked(item: CollabDec11HomeSinceItem): Promise<void> {
        const notice = this.spaceNotices.find((n) => n.ID === item.id);
        if (item.spaceId && (!UUIDsEqual(item.spaceId, this.activeSpaceId) || this.activeView !== 'space')) {
            this.activeView = 'space';
            this.activeTab = item.kind === 'chat' ? 'Chat' : 'Library';
            await this.selectSpaceInternal(item.spaceId);
        } else {
            this.onTabSelectRequested(item.kind === 'chat' ? 'Chat' : 'Library');
        }
        if (notice?.TargetRecordID) {
            const targetId = bareRecordId(notice.TargetRecordID);
            const row = this.libraryRows.find(
                (r) => UUIDsEqual(r.id, targetId) || UUIDsEqual(r.artifactId ?? '', targetId) || UUIDsEqual(r.fileId ?? '', targetId),
            );
            if (row && isMarkdownArtifactRow(row)) {
                await this.openSpaceDocEditor(row);
                void this.recordSpaceItemOpen(row.id);
            }
        }
    }

    public async onDec11BriefSinceClicked(item: CollabDec11SinceItem): Promise<void> {
        const notice = this.spaceNotices.find((n) => n.ID === item.id);
        if (notice?.TargetRecordID) {
            const targetId = bareRecordId(notice.TargetRecordID);
            const row = this.libraryRows.find(
                (r) => UUIDsEqual(r.id, targetId) || UUIDsEqual(r.artifactId ?? '', targetId) || UUIDsEqual(r.fileId ?? '', targetId),
            );
            if (row && (item.kind === 'mjdoc' || isMarkdownArtifactRow(row))) {
                await this.openSpaceDocEditor(row);
                void this.recordSpaceItemOpen(row.id);
                return;
            }
        }
        this.onTabSelectRequested(item.kind === 'chat' ? 'Chat' : item.kind === 'seat' ? 'People' : 'Library');
    }

    /** The Brief's outcome picker lists the space's tasks. */
    public get dec11OutcomeTasks(): CollabDec11OutcomeTask[] {
        return this.dec11Tasks.map((t) => ({ id: t.id, title: t.title, due: t.dueLabel, done: t.status === 'Done', band: t.band }));
    }

    private toDec11OutcomeUnit(metricPrefix?: string, unit?: string): '' | '%' | '$' | '$M' {
        if (unit === '%') return '%';
        if (metricPrefix === '$' && (unit === 'M' || unit === '$M')) return '$M';
        if (metricPrefix === '$' || unit === '$') return '$';
        return '';
    }

    /** Full Agreed Outcomes for the Leadership Feedback Brief tab (with status, check-ins, linked tasks, and evidence files). */
    public get dec11BriefAgreedOutcomes(): CollabDec11AgreedOutcome[] {
        const allowTeam = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        const visibleTasks = this.dec11OutcomeTasks.filter((t) => allowTeam || t.band !== 'Team');
        const taskById = new Map<string, CollabDec11OutcomeTask>();
        for (const t of visibleTasks) {
            taskById.set(NormalizeUUID(t.id), t);
        }
        const fileById = new Map<string, CollabDec11PinnedFile>();
        for (const row of this.visibleLibraryRows) {
            const fileKind: CollabDec11PinnedFile['kind'] =
                row.kind === 'pdf' || row.kind === 'doc' || row.kind === 'xls' || row.kind === 'ppt' || row.kind === 'img'
                    ? row.kind
                    : 'other';
            const pinned: CollabDec11PinnedFile = {
                id: row.id,
                title: row.name,
                kind: fileKind,
                isMjDoc: isMarkdownArtifactRow(row),
                folder: row.folder || 'General',
                meta: [row.who, row.when].filter(Boolean).join(' · '),
                band: row.band,
            };
            fileById.set(NormalizeUUID(row.id), pinned);
            if (row.artifactId) {
                fileById.set(NormalizeUUID(row.artifactId), pinned);
            }
            if (row.fileId) {
                fileById.set(NormalizeUUID(row.fileId), pinned);
            }
        }

        const out: CollabDec11AgreedOutcome[] = [];
        for (const p of this.prioritiesPayload.priorities) {
            if (!allowTeam && p.band === 'Team') continue;
            const kind: SpaceOutcomeKind = p.outcomeKind ?? (p.rollupMode === 'tasks' ? 'tasks' : 'metric');
            const status: SpaceOutcomeStatus = p.status ?? 'On track';
            const linkedTasks: CollabDec11OutcomeTask[] = [];
            for (const tid of p.linkedTaskIds ?? []) {
                const match = taskById.get(NormalizeUUID(tid));
                if (match) linkedTasks.push(match);
            }
            const evidence: CollabDec11PinnedFile[] = [];
            for (const fid of p.evidenceFileIds ?? []) {
                const match = fileById.get(NormalizeUUID(fid));
                if (match) evidence.push(match);
            }
            out.push({
                id: p.id,
                title: p.title,
                status,
                kind,
                ownerId: p.ownerId ?? null,
                ownerName: p.ownerName ?? null,
                metric: p.description ?? p.group ?? undefined,
                unit: this.toDec11OutcomeUnit(p.metricPrefix, p.unit),
                base: p.base ?? 0,
                target: p.target,
                current: p.current,
                due: p.dueDate ?? null,
                done: p.done ?? (status === 'Achieved'),
                checkins: (p.checkins ?? []).map((c) => ({
                    id: c.id,
                    whenLabel: c.whenLabel,
                    by: c.by,
                    value: c.value,
                    status: c.status,
                    note: c.note,
                })),
                tasks: linkedTasks,
                evidence,
            });
        }
        return out;
    }

    /** Agreed Outcomes formatted for the Tasks → Outcomes view. */
    public get dec11TasksOutcomes(): CollabDec11TaskOutcomeItem[] {
        const rawById = new Map(this.prioritiesPayload.priorities.map((p) => [NormalizeUUID(p.id), p]));
        return this.dec11BriefAgreedOutcomes.map((o): CollabDec11TaskOutcomeItem => {
            const raw = rawById.get(NormalizeUUID(o.id));
            return {
                Id: o.id,
                Title: o.title,
                Kind: o.kind,
                Status: o.status,
                OwnerName: o.ownerName ?? null,
                Band: raw?.band ?? 'Shared',
                Base: o.base ?? 0,
                Target: o.target ?? null,
                Current: o.current ?? null,
                Prefix: o.unit === '$' ? '$' : (raw?.metricPrefix ?? ''),
                Suffix: o.unit === '%' ? '%' : (raw?.unit ?? ''),
                DueLabel: o.due ?? null,
                Done: o.done,
            };
        });
    }

    /** Optional default key-contact role templates configured on the active Space Type's Configuration JSON. */
    private get activeSpaceTypeKeyRoleTemplates(): Array<{ id: string; label: string; isClientRole: boolean }> {
        const spaceType = this.activeSpaceRecord?.SpaceTypeID
            ? CollaborationEngineBase.Instance.SpaceTypeById(this.activeSpaceRecord.SpaceTypeID)
            : undefined;
        const rawConfig = (spaceType as { Configuration?: string | null } | undefined)?.Configuration;
        if (!rawConfig || typeof rawConfig !== 'string') return [];
        try {
            const parsed = JSON.parse(rawConfig) as Record<string, unknown>;
            const rawRoles = parsed?.['keyContactRoles'];
            if (!Array.isArray(rawRoles)) return [];
            const out: Array<{ id: string; label: string; isClientRole: boolean }> = [];
            for (let i = 0; i < rawRoles.length; i += 1) {
                const entry = rawRoles[i];
                if (typeof entry === 'string' && entry.trim()) {
                    const label = entry.trim();
                    out.push({ id: `type-role-${i + 1}`, label, isClientRole: false });
                } else if (entry && typeof entry === 'object') {
                    const obj = entry as Record<string, unknown>;
                    const label = typeof obj['label'] === 'string' ? obj['label'].trim() : '';
                    if (!label) continue;
                    const id = typeof obj['id'] === 'string' && obj['id'].trim() ? obj['id'].trim().toLowerCase() : `type-role-${i + 1}`;
                    out.push({ id, label, isClientRole: obj['isClientRole'] === true });
                }
            }
            return out;
        } catch {
            return [];
        }
    }

    /** Optional role label suggestions (from Space Type configuration + existing space contacts) for the Key Contacts editor. */
    public get dec11BriefKeyRoleSuggestions(): string[] {
        const labels = new Set<string>();
        for (const tpl of this.activeSpaceTypeKeyRoleTemplates) {
            if (tpl.label) labels.add(tpl.label);
        }
        for (const saved of this.prioritiesPayload.keyRoles ?? []) {
            if (saved.label?.trim()) labels.add(saved.label.trim());
        }
        return [...labels];
    }

    /** Configurable key contacts for the Brief tab (never hardcoded to fixed consulting roles). */
    public get dec11BriefKeyRoles(): CollabDec11KeyRole[] {
        const contacts = this.dec11BriefKeyContacts;
        const contactById = new Map<string, CollabDec11KeyContact>();
        for (const c of contacts) {
            contactById.set(NormalizeUUID(c.id), c);
            contactById.set(c.id.toLowerCase(), c);
        }
        const templates = this.activeSpaceTypeKeyRoleTemplates;
        const templateById = new Map(templates.map((t) => [t.id.toLowerCase(), t]));
        const stored = this.prioritiesPayload.keyRoles;

        if (stored !== undefined) {
            return stored.map((r) => {
                const tpl = templateById.get(r.roleId.toLowerCase());
                const person = r.personId
                    ? (contactById.get(NormalizeUUID(r.personId)) ?? contactById.get(r.personId.toLowerCase()) ?? null)
                    : null;
                const label = r.label?.trim() || tpl?.label || r.roleId;
                const isClientRole = person ? person.isExternal : (r.isClientRole ?? tpl?.isClientRole ?? false);
                return {
                    id: r.roleId,
                    label,
                    isClientRole,
                    person,
                };
            });
        }

        // No space-specific key contacts saved yet: offer Space Type's configured templates (unassigned), or empty so staff choose.
        if (templates.length > 0) {
            return templates.map((tpl) => ({
                id: tpl.id,
                label: tpl.label,
                isClientRole: tpl.isClientRole,
                person: null,
            }));
        }
        return [];
    }

    private lastRemovedOutcome: CollaborationSpacePriorityOkr | null = null;

    /** Add or edit an Agreed Outcome on the Brief (full status, kind, metric/milestone fields, check-ins, and linked tasks). */
    public async onDec11BriefOutcomeSaved(event: CollabDec11OutcomeSaveEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const existing = event.id ? this.prioritiesPayload.priorities.find((p) => UUIDsEqual(p.id, event.id ?? '')) : undefined;
        const targetBand = existing?.band ?? ('Shared' as const);
        if (targetBand === 'Shared' && !this.effectiveCanShareItems) return;
        const isCurrent = this.currentSelection();
        const isNew = !existing;
        const unit = event.unit ?? '';
        const viewerName = this.dec11CurrentUserName || this.currentUser.Name || 'You';
        const initialCheckins: SpaceOutcomeCheckin[] = existing?.checkins
            ? [...existing.checkins]
            : [
                  {
                      id: crypto.randomUUID(),
                      whenLabel: 'Today',
                      by: viewerName,
                      status: 'Not started',
                      note: 'Outcome agreed.',
                      ...(event.kind === 'metric' && event.base !== undefined ? { value: event.base } : {}),
                  },
              ];
        const priority: CollaborationSpacePriorityOkr = {
            id: existing?.id ?? crypto.randomUUID(),
            title: event.title,
            description: event.metric ?? existing?.description,
            group: existing?.group ?? '',
            band: existing?.band ?? ('Shared' as const),
            rollupMode: event.kind === 'metric' ? ('metric' as const) : ('tasks' as const),
            current: existing?.current ?? event.base ?? 0,
            target: event.target ?? existing?.target ?? 100,
            metricPrefix: unit.startsWith('$') ? '$' : undefined,
            unit: unit === '%' ? '%' : unit === '$M' ? 'M' : '',
            ownerId: event.ownerId ?? existing?.ownerId ?? null,
            ownerName: event.ownerName || existing?.ownerName || undefined,
            dueDate: event.due || existing?.dueDate,
            linkedTaskIds: event.taskIds,
            status: existing?.status ?? 'Not started',
            outcomeKind: event.kind,
            base: event.base ?? existing?.base ?? 0,
            done: existing?.done ?? false,
            checkins: initialCheckins,
            evidenceFileIds: existing?.evidenceFileIds,
        };
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                { SpaceID: spaceId, Action: 'upsert-priority', Priority: priority },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
                if (isNew && this.activeTab === 'Overview') {
                    const brief = this.dec11BriefInstance;
                    if (brief) {
                        void Promise.resolve().then(() => {
                            if (!this.destroyed && isCurrent()) {
                                brief.OpenOutcome(priority.id);
                            }
                        });
                    }
                }
            } else {
                LogError('The outcome was not saved: the server refused it.');
                SharedService.Instance.CreateSimpleNotification('The outcome was not saved.', 'error', 5000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save an outcome: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('The outcome was not saved: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onDec11BriefOutcomeCheckinAdded(event: CollabDec11OutcomeCheckinEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const existing = this.prioritiesPayload.priorities.find((p) => UUIDsEqual(p.id, event.outcomeId));
        if (!existing) return;
        if (existing.band === 'Shared' && !this.effectiveCanShareItems) return;
        const isCurrent = this.currentSelection();
        const viewerName = this.dec11CurrentUserName || this.currentUser.Name || 'You';
        const checkin: SpaceOutcomeCheckin = {
            id: crypto.randomUUID(),
            whenLabel: 'Today',
            by: viewerName,
            status: event.status,
            note: event.note,
            ...(event.value !== null ? { value: event.value } : {}),
        };
        const updated: CollaborationSpacePriorityOkr = {
            ...existing,
            status: event.status,
            current: event.value !== null ? event.value : existing.current,
            done: event.done !== null ? event.done : existing.done,
            dueDate: event.done === true && !existing.dueDate ? 'Today' : existing.dueDate,
            checkins: [checkin, ...(existing.checkins ?? [])],
        };
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                { SpaceID: spaceId, Action: 'upsert-priority', Priority: updated },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save outcome check-in: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Check-in could not be saved: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onDec11BriefOutcomeRemoved(outcomeId: string): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const existing = this.prioritiesPayload.priorities.find((p) => UUIDsEqual(p.id, outcomeId));
        if (existing?.band === 'Shared' && !this.effectiveCanShareItems) return;
        const isCurrent = this.currentSelection();
        if (existing) {
            this.lastRemovedOutcome = { ...existing, linkedTaskIds: [...existing.linkedTaskIds] };
        }
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                { SpaceID: spaceId, Action: 'delete-priority', PriorityID: outcomeId },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to remove outcome: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not remove outcome: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onDec11BriefOutcomeRemoveUndone(outcomeId: string): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const restore = this.lastRemovedOutcome && UUIDsEqual(this.lastRemovedOutcome.id, outcomeId)
            ? this.lastRemovedOutcome
            : null;
        if (!restore) return;
        if (restore.band === 'Shared' && !this.effectiveCanShareItems) return;
        const isCurrent = this.currentSelection();
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                { SpaceID: spaceId, Action: 'upsert-priority', Priority: restore },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
                this.lastRemovedOutcome = null;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to restore removed outcome: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not restore outcome: ' + msg, 'error', 5000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onDec11BriefKeyRolesSaved(assignments: ReadonlyArray<CollabDec11KeyRoleAssignment>): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanShareItems || this.isSpaceClosed || this.isClientPreview) return;
        const keyRoles: SpaceKeyRoleAssignment[] = assignments.map((a) => ({
            roleId: a.roleId,
            personId: a.personId ?? null,
            ...(a.label?.trim() ? { label: a.label.trim() } : {}),
            ...(a.isClientRole !== undefined ? { isClientRole: a.isClientRole } : {}),
        }));
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                { SpaceID: this.activeSpaceId, Action: 'save-key-roles', KeyRoles: keyRoles },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save key contact roles: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Key contacts could not be saved: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    /** Clicking an outcome in Tasks → Outcomes opens the outcome detail drawer right in Tasks (never jumps to Brief). */
    public onDec11TaskOutcomeOpened(outcomeId: string): void {
        if (!outcomeId) return;
        this.activeTasksOutcomeDrawerId = outcomeId;
        this.isTasksOutcomeCheckinOpen = false;
        this.RefreshView();
    }

    public onDec11BriefNeedsClicked(item: CollabDec11NeedsYouItem): void {
        const orig = this.overviewNeedsYou.find((n) => n.id === item.id);
        if (orig) {
            this.onNeedsYouAction(orig);
            return;
        }
        if (item.id.startsWith('task:')) {
            this.onTaskDoubleClicked(item.id.slice(5));
            return;
        }
        if (item.id.startsWith('draft:')) {
            const rowId = item.id.slice(6);
            const row = this.libraryRows.find((r) => UUIDsEqual(r.id, rowId));
            if (row && this.effectiveCanShareItems && !this.isClientPreview && !this.isSpaceClosed) {
                this.onShareRequested(row);
                return;
            }
            this.onTabSelectRequested('Library');
            return;
        }
        if (item.id.startsWith('notice:')) {
            const noticeId = item.id.slice(7);
            const notice = this.spaceNotices.find((n) => UUIDsEqual(n.ID, noticeId));
            if (notice?.TargetRecordID) {
                const targetId = bareRecordId(notice.TargetRecordID);
                const row = this.visibleLibraryRows.find(
                    (r) =>
                        UUIDsEqual(r.id, targetId) ||
                        UUIDsEqual(r.artifactId ?? '', targetId) ||
                        UUIDsEqual(r.fileId ?? '', targetId),
                );
                if (row) {
                    if (isMarkdownArtifactRow(row)) {
                        void this.openSpaceDocEditor(row);
                    } else {
                        this.openFileDrawer(row);
                    }
                    return;
                }
                const conv = this.visibleSpaceConversations.find((c) => UUIDsEqual(c.id, targetId));
                if (conv) {
                    this.onSpaceConversationSelected(conv.id);
                    return;
                }
            }
        }
        if (item.kind === 'seat' || item.id.startsWith('seat:')) this.onTabSelectRequested('People');
        else if (item.kind === 'reply') this.onTabSelectRequested('Chat');
        else if (item.kind === 'draft') this.onTabSelectRequested('Library');
        else this.onTabSelectRequested('Work');
    }

    public onDec11OpenTasksView(mode: CollabDec11TasksViewMode, outcomeId?: string | null): void {
        this.dec11TasksViewMode = mode;
        this.dec11FocusOutcomeId = outcomeId ?? null;
        this.workSubMode = mode === 'priorities' ? 'priorities' : 'tasks';
        this.workViewMode = mode === 'board' ? 'kanban' : mode === 'timeline' ? 'gantt' : 'list';
        this.onTabSelectRequested('Work');
    }

    public onDec11BriefActivityClicked(item: CollabDec11ActivityItem): void {
        if (item.id.startsWith('file-')) {
            const rowId = item.id.slice(5);
            const row = this.visibleLibraryRows.find((r) => UUIDsEqual(r.id, rowId));
            if (row) {
                if (isMarkdownArtifactRow(row)) {
                    void this.openSpaceDocEditor(row);
                } else {
                    this.openFileDrawer(row);
                }
                return;
            }
        }
        if (item.id.startsWith('msg-') || item.kind === 'chat') {
            this.onTabSelectRequested('Chat');
            return;
        }
        if (item.kind === 'meeting') this.onTabSelectRequested('Meetings');
        else if (item.kind === 'task') this.onTabSelectRequested('Work');
        else this.onTabSelectRequested('Library');
    }

    public onDec11BriefOpenChat(convId: string): void {
        this.onSpaceConversationSelected(convId);
    }

    public async onDec11BriefOpenFile(file: CollabDec11PinnedFile): Promise<void> {
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, file.id));
        if (!row) {
            this.onTabSelectRequested('Library');
            return;
        }
        if (file.isMjDoc || isMarkdownArtifactRow(row)) {
            await this.openSpaceDocEditor(row);
            void this.recordSpaceItemOpen(row.id);
            return;
        }
        if (row.artifactId) {
            this.openArtifactSlideover({ artifactId: row.artifactId, title: row.name });
            void this.recordSpaceItemOpen(row.id);
            return;
        }
        this.onTabSelectRequested('Library');
        this.onRowSelected(row);
    }

    public async onDec11BriefOpenMjDoc(file: CollabDec11PinnedFile): Promise<void> {
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, file.id));
        if (row) {
            await this.openSpaceDocEditor(row);
            void this.recordSpaceItemOpen(row.id);
        }
    }

    /** Every file opens in the file drawer; the drawer's Edit opens an MJ document in the editor. */
    public onDec11FilesOpenFile(file: CollabDec11FileItem): void {
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, file.id));
        if (row) this.openFileDrawer(row);
    }

    /** Opens the file drawer on a library row, whatever kind of file it is. */
    private openFileDrawer(row: LibraryRowModel): void {
        this.selectedItemId = row.id;
        this.isDrawerOpen = true;
        this.UpdateQueryParams({ item: row.id });
        void this.showPreviewFor(row.id);
        this.RefreshView();
    }

    private dec11FilesRef?: CollabDec11FilesComponent;
    /** A Move asked for from the drawer while Files was not on screen: it opens once Files is drawn. */
    private pendingMoveItemId: string | null = null;

    @ViewChild(CollabDec11FilesComponent)
    private set dec11FilesQuery(files: CollabDec11FilesComponent | undefined) {
        this.dec11FilesRef = files;
        const pending = this.pendingMoveItemId;
        if (!files || !pending) return;
        this.pendingMoveItemId = null;
        void Promise.resolve().then(() => files.OpenMoveDialog(pending));
    }

    public isNativeDocRow(row: LibraryRowModel): boolean {
        return isMarkdownArtifactRow(row);
    }

    public isLibraryRowPinned(row: LibraryRowModel): boolean {
        return !!this.libraryRowPin(row);
    }

    private libraryRowPin(row: LibraryRowModel): PinRow | undefined {
        const entityId = this.spaceItemsEntityId();
        return this.rawPins.find(
            (p) => p.Kind === 'Record' && UUIDsEqual(p.TargetEntityID, entityId) && UUIDsEqual(bareRecordId(p.TargetRecordID ?? ''), row.id),
        );
    }

    /** Pins are the person's own (Space Member Pins carry their user). */
    public async onPreviewPinToggled(row: LibraryRowModel, pinned: boolean): Promise<void> {
        const existing = this.libraryRowPin(row);
        if (pinned && !existing) {
            const entityId = this.spaceItemsEntityId();
            if (!entityId) return;
            if (await this.addPin({ Kind: 'Record', TargetEntityID: entityId, TargetRecordID: `ID|${row.id}`, GrantID: null })) {
                this.toasts.Show('Pinned (only you see your pins)');
            }
        } else if (!pinned && existing && (await this.removePin(existing.ID))) {
            this.toasts.Show('Unpinned');
        }
    }

    public onPreviewMoveRequested(itemId: string): void {
        this.onCloseDrawerRequested();
        if (this.dec11FilesRef) {
            this.dec11FilesRef.OpenMoveDialog(itemId);
            return;
        }
        this.pendingMoveItemId = itemId;
        this.onTabSelectRequested('Library');
    }

    public async onPreviewEditRequested(row: LibraryRowModel): Promise<void> {
        this.onCloseDrawerRequested();
        await this.openSpaceDocEditor(row);
        void this.recordSpaceItemOpen(row.id);
    }

    /** Discuss in chat: a new conversation about the file, in the file's band. */
    public onPreviewDiscussRequested(row: LibraryRowModel): void {
        this.onCloseDrawerRequested();
        this.openNewConversationDialog();
        if (this.isNewConversationDialogOpen) this.newConversationAbout = { kind: 'file', id: row.id, title: row.name, band: row.band };
    }

    /** The file the unshare, delete, and new-version dialogs are for. */
    public unshareItemId: string | null = null;
    public deleteItemId: string | null = null;
    public newVersionItemId: string | null = null;
    public isUploadingNewVersion = false;

    public get unshareRow(): LibraryRowModel | null {
        const id = this.unshareItemId;
        return id ? (this.libraryRows.find((r) => UUIDsEqual(r.id, id)) ?? null) : null;
    }

    public get deleteRow(): LibraryRowModel | null {
        const id = this.deleteItemId;
        return id ? (this.libraryRows.find((r) => UUIDsEqual(r.id, id)) ?? null) : null;
    }

    public get newVersionRow(): LibraryRowModel | null {
        const id = this.newVersionItemId;
        return id ? (this.libraryRows.find((r) => UUIDsEqual(r.id, id)) ?? null) : null;
    }

    public get previewFileVersions(): CollabFileVersion[] {
        const row = this.selectedLibraryRow;
        if (!row) return [];
        if (row.versions && row.versions.length > 0) {
            return row.versions.map((v) => ({
                Number: v.number,
                By: v.by,
                When: v.when,
                ...(v.note ? { Note: v.note } : {}),
            }));
        }
        return [{ Number: 1, By: row.who || 'Team member', When: row.when || '' }];
    }

    public nextVersionNumberFor(row: LibraryRowModel): number {
        const maxNum = (row.versions ?? []).reduce((acc, v) => Math.max(acc, v.number), 0);
        return Math.max(2, maxNum + 1);
    }

    public openNewVersionDialog(itemId: string): void {
        if (!this.effectiveCanAddHere || this.isSpaceClosed || this.isClientPreview) return;
        this.onCloseDrawerRequested();
        this.newVersionItemId = itemId;
        this.RefreshView();
    }

    public async onFileNewVersionSubmitted(row: LibraryRowModel, event: CollabFileNewVersionSubmit): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanAddHere || this.isSpaceClosed || this.isClientPreview) return;
        this.isUploadingNewVersion = true;
        this.RefreshView();
        try {
            const isDoc = isMarkdownArtifactRow(row) && /\.(md|markdown|txt)$/i.test(event.File.name);
            if (isDoc) {
                const content = await event.File.text();
                const res = await invokeCollaborationUpdateSpaceDocOperation(
                    {
                        SpaceItemID: row.id,
                        SpaceID: this.activeSpaceId,
                        Title: row.name,
                        Content: content,
                        ChangeNote: event.Note || `Uploaded ${event.File.name}`,
                    },
                    this.ProviderToUse,
                    this.currentUser,
                );
                if (!res?.Success) {
                    throw new Error('Could not save the new document version.');
                }
                this.newVersionItemId = null;
                this.toasts.Show(`Uploaded version ${res.VersionNumber} of "${row.name}"`);
            } else {
                const base64Data = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const result = typeof reader.result === 'string' ? reader.result : '';
                        resolve(result.includes(',') ? result.split(',')[1] : result);
                    };
                    reader.onerror = () => reject(reader.error ?? new Error('Could not read file.'));
                    reader.readAsDataURL(event.File);
                });
                const client = new CollaborationClient(this.graphQLExecutor);
                const res = await client.UploadSpaceFile({
                    SpaceID: this.activeSpaceId,
                    SpaceItemID: row.id,
                    FileName: event.File.name || row.name,
                    MimeType: event.File.type || 'application/octet-stream',
                    Base64Data: base64Data,
                    Folder: row.folder || 'General',
                    Band: row.band,
                    VersionNote: event.Note || null,
                });
                if (!res.Success) {
                    throw new Error(res.ErrorMessage || 'Could not upload new version.');
                }
                this.newVersionItemId = null;
                const verNum = res.VersionNumber ?? this.nextVersionNumberFor(row);
                this.toasts.Show(`Uploaded version ${verNum} of "${row.name}"`);
            }
            await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to upload new file version: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not upload new version: ' + msg, 'error', 5000);
        } finally {
            this.isUploadingNewVersion = false;
            this.RefreshView();
        }
    }

    public async onPreviewVersionInUseChanged(row: LibraryRowModel, versionNumber: number): Promise<void> {
        if (!this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const targetVersion = row.versions?.find((v) => v.number === versionNumber);
        if (!targetVersion?.id || !isValidUuid(targetVersion.id)) return;
        try {
            const res = await invokeCollaborationShareCheckOperation<
                SetActiveArtifactVersionForAIInput,
                SetActiveArtifactVersionForAIResult
            >(
                SET_ACTIVE_AI_VERSION_OPERATION_KEY,
                {
                    SpaceItemID: row.id,
                    ArtifactVersionID: targetVersion.id,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (!res?.Success) {
                throw new Error('The server refused the version change.');
            }
            const latestNum = row.versions?.[0]?.number ?? versionNumber;
            this.toasts.Show(
                versionNumber === latestNum
                    ? `Back to the latest, version ${versionNumber}`
                    : `Everyone now opens version ${versionNumber}`,
            );
            if (this.activeSpaceId) {
                await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to switch active file version: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not change active version: ' + msg, 'error', 5000);
        } finally {
            this.RefreshView();
        }
    }

    public openUnshareDialog(itemId: string): void {
        if (!this.effectiveCanShareItems || this.isSpaceClosed || this.isClientPreview) return;
        this.onCloseDrawerRequested();
        this.unshareItemId = itemId;
        this.RefreshView();
    }

    public openDeleteDialog(itemId: string): void {
        if (!this.effectiveCanAddHere || this.isSpaceClosed || this.isClientPreview) return;
        this.onCloseDrawerRequested();
        this.deleteItemId = itemId;
        this.RefreshView();
    }

    public onDec11FilesShare(file: CollabDec11FileItem): void {
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, file.id));
        if (row) this.onShareRequested(row);
    }

    public async onUnshareConfirmed(row: LibraryRowModel): Promise<void> {
        this.unshareItemId = null;
        if (!this.effectiveCanShareItems || this.isSpaceClosed || !this.currentUser) return;
        try {
            const res = await invokeCollaborationShareCheckOperation<UnshareSpaceItemInput, UnshareSpaceItemResult>(
                UNSHARE_SPACE_ITEM_OPERATION_KEY,
                { SpaceItemID: row.id, Reason: 'Unshared from Files library' },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success) {
                await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
                this.toasts.Show(`"${row.name}" is Team only again`);
            } else {
                SharedService.Instance.CreateSimpleNotification(`Could not unshare "${row.name}".`, 'error', 4000);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to unshare space file: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not unshare file: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onDeleteConfirmed(row: LibraryRowModel): Promise<void> {
        this.deleteItemId = null;
        if (!this.effectiveCanAddHere || this.isSpaceClosed || !this.currentUser || !isValidUuid(row.id)) return;
        try {
            if (await this.deleteSpaceItem(row.id)) this.toasts.Show(`Deleted "${row.name}"`);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to delete space file: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not delete file: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    /** Deletes a space item as the person and reads the library again. Throws when the item cannot be read or the delete is refused. */
    private async deleteSpaceItem(itemId: string): Promise<boolean> {
        const item = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
            'MJ_BizApps_Collaboration: Space Items',
            this.currentUser ?? undefined,
        );
        if (!(await item.Load(itemId))) throw new Error('The file could not be read.');
        if (!(await item.Delete())) throw new Error(item.LatestResult?.CompleteMessage || 'Delete failed');
        await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        return true;
    }

    private async persistCustomFolders(spaceId: string, folders: ReadonlyArray<string>): Promise<void> {
        if (!isValidUuid(spaceId) || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'save-custom-folders',
                    CustomFolders: [...folders],
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            LogError('Failed to persist custom folders: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    /** Renaming a folder moves its files; an empty custom folder is renamed in place. Files has already said so. */
    public async onDec11FolderRenamed(event: CollabDec11FolderRenameEvent): Promise<void> {
        if (!this.activeSpaceId || !this.effectiveCanAddHere || this.isSpaceClosed) return;
        const custom = this.customFoldersBySpace.Get(this.activeSpaceId) ?? [];
        const updated = custom.map((f) => (f === event.from ? event.to : f));
        this.customFoldersBySpace.Set(this.activeSpaceId, updated);
        const ids = this.libraryRows.filter((r) => r.folder === event.from).map((r) => r.id);
        if (ids.length > 0) await this.onDec11BulkMove({ ids, folder: event.to });
        void this.persistCustomFolders(this.activeSpaceId, updated);
        this.RefreshView();
    }

    public onDec11FolderDeleted(folder: string): void {
        if (!this.activeSpaceId) return;
        const custom = this.customFoldersBySpace.Get(this.activeSpaceId) ?? [];
        const updated = custom.filter((f) => f !== folder);
        this.customFoldersBySpace.Set(this.activeSpaceId, updated);
        void this.persistCustomFolders(this.activeSpaceId, updated);
        this.RefreshView();
    }

    public onDec11FolderCreated(folderName: string): void {
        const clean = folderName.trim();
        if (!clean || !this.activeSpaceId || !this.effectiveCanAddHere || this.isSpaceClosed) return;
        const existing = this.customFoldersBySpace.Get(this.activeSpaceId) ?? [];
        if (!existing.some((f) => f.toLowerCase() === clean.toLowerCase())) {
            const updated = [...existing, clean];
            this.customFoldersBySpace.Set(this.activeSpaceId, updated);
            void this.persistCustomFolders(this.activeSpaceId, updated);
        }
        this.RefreshView();
    }

    public async onDec11BulkShare(ids: string[]): Promise<void> {
        if (!this.effectiveCanShareItems || this.isSpaceClosed || !this.currentUser || ids.length === 0) return;
        if (ids.length === 1) {
            const single = this.libraryRows.find((r) => UUIDsEqual(r.id, ids[0]));
            if (single) this.onShareRequested(single);
            return;
        }
        let promoted = 0;
        let flaggedCount = 0;
        let eligibleCount = 0;
        for (const id of ids) {
            const row = this.libraryRows.find((r) => UUIDsEqual(r.id, id));
            if (!row || row.band === 'Shared' || !isValidUuid(id)) continue;
            eligibleCount += 1;
            try {
                // Every file promoted in bulk must pass Share Check first — never bypass the scan.
                const scanResult = await invokeCollaborationShareCheckOperation<
                    ScanSpaceItemForShareCheckInput,
                    ShareCheckScanResult
                >(
                    SCAN_SHARE_CHECK_OPERATION_KEY,
                    { SpaceItemID: id, SpaceID: this.activeSpaceId || null },
                    this.ProviderToUse,
                    this.currentUser,
                );
                if ((scanResult?.findings?.length ?? 0) > 0) {
                    flaggedCount += 1;
                    continue;
                }
                if (row.artifactId) {
                    const applied = await invokeCollaborationShareCheckOperation<
                        ApplyShareCheckAndPromoteInput,
                        ApplyShareCheckAndPromoteResult
                    >(
                        APPLY_SHARE_CHECK_OPERATION_KEY,
                        {
                            SpaceItemID: id,
                            Findings: [],
                            ChangeNote: 'Shared with space via bulk Share Check',
                        },
                        this.ProviderToUse,
                        this.currentUser,
                    );
                    if (applied?.Success) promoted += 1;
                } else {
                    const spaceItem = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                        'MJ_BizApps_Collaboration: Space Items',
                        this.currentUser,
                    );
                    if (await spaceItem.Load(id)) {
                        spaceItem.Band = 'Shared';
                        spaceItem.PromotedAt = new Date();
                        spaceItem.PromotedByUserID = this.currentUser.ID;
                        if (await spaceItem.Save()) promoted += 1;
                    }
                }
            } catch (err) {
                LogError('Bulk share item failed: ' + (err instanceof Error ? err.message : String(err)));
            }
        }
        if (promoted > 0) await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        if (flaggedCount > 0) {
            SharedService.Instance.CreateSimpleNotification(
                `${flaggedCount} flagged file${flaggedCount === 1 ? '' : 's'} skipped — review one at a time via Share Check before sharing.`,
                'warning',
                6000,
            );
        }
        const remainingExpected = Math.max(0, eligibleCount - flaggedCount);
        this.notifyBulkFailures(remainingExpected, promoted, 'shared');
        this.RefreshView();
    }

    public async onDec11BulkUnshare(ids: string[]): Promise<void> {
        if (!this.effectiveCanShareItems || this.isSpaceClosed || !this.currentUser || ids.length === 0) return;
        let moved = 0;
        for (const id of ids) {
            const row = this.libraryRows.find((r) => UUIDsEqual(r.id, id));
            if (!row || row.band !== 'Shared' || !isValidUuid(id)) continue;
            try {
                const res = await invokeCollaborationShareCheckOperation<UnshareSpaceItemInput, UnshareSpaceItemResult>(
                    UNSHARE_SPACE_ITEM_OPERATION_KEY,
                    { SpaceItemID: id, Reason: 'Bulk unshared from Files library' },
                    this.ProviderToUse,
                    this.currentUser,
                );
                if (res?.Success) moved += 1;
            } catch (err) {
                LogError('Bulk unshare item failed: ' + (err instanceof Error ? err.message : String(err)));
            }
        }
        if (moved > 0) await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        this.notifyBulkFailures(ids.length, moved, 'unshared');
        this.RefreshView();
    }

    public async onDec11BulkDelete(ids: string[]): Promise<void> {
        if (!this.effectiveCanAddHere || this.isSpaceClosed || !this.currentUser || ids.length === 0) return;
        let removed = 0;
        for (const id of ids) {
            if (!isValidUuid(id)) continue;
            try {
                const spaceItem = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                    'MJ_BizApps_Collaboration: Space Items',
                    this.currentUser,
                );
                if ((await spaceItem.Load(id)) && (await spaceItem.Delete())) {
                    removed += 1;
                }
            } catch (err) {
                LogError('Bulk delete item failed: ' + (err instanceof Error ? err.message : String(err)));
            }
        }
        if (removed > 0) await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        this.notifyBulkFailures(ids.length, removed, 'deleted');
        this.RefreshView();
    }

    public async onDec11BulkMove(event: CollabDec11BulkMoveEvent): Promise<void> {
        if (!this.effectiveCanAddHere || this.isSpaceClosed || !this.currentUser || event.ids.length === 0) return;
        const folder = event.folder.trim() || 'General';
        let moved = 0;
        for (const id of event.ids) {
            if (!isValidUuid(id)) continue;
            try {
                const spaceItem = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>(
                    'MJ_BizApps_Collaboration: Space Items',
                    this.currentUser,
                );
                if (await spaceItem.Load(id)) {
                    spaceItem.Folder = folder;
                    if (await spaceItem.Save()) moved += 1;
                }
            } catch (err) {
                LogError('Bulk move item failed: ' + (err instanceof Error ? err.message : String(err)));
            }
        }
        if (moved > 0) await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        this.notifyBulkFailures(event.ids.length, moved, 'moved');
        this.RefreshView();
    }

    /** Files has already announced a bulk change; the host says when part of it did not happen. */
    private notifyBulkFailures(requested: number, done: number, verb: string): void {
        if (done >= requested) return;
        const failed = requested - done;
        SharedService.Instance.CreateSimpleNotification(`${failed} of ${requested} file${requested === 1 ? '' : 's'} could not be ${verb}.`, 'error', 5000);
    }

    public async onDec11TaskToggled(taskId: string): Promise<void> {
        const matched = this.spaceTasks.find((t) => UUIDsEqual(t.id, taskId));
        if (matched) {
            const before = matched.status;
            await this.onTaskToggled(matched);
            if (matched.status === before) {
                this.dec11TasksRef?.ClearDoneOverride(taskId);
            }
            this.RefreshView();
        }
    }

    // ---- Task drawer and new task ---------------------------------------------------------------

    /** The task open in the task drawer. */
    public drawerTaskId: string | null = null;
    /** Comments on the drawer's task, oldest first. */
    public drawerTaskComments: CollabTaskDrawerComment[] = [];
    private readonly drawerCommentReads = new LatestOnly();
    public isNewTaskDialogOpen = false;

    public get dec11DrawerTask(): CollabTaskDrawerTask | null {
        const id = this.drawerTaskId;
        if (!id) return null;
        const item = this.dec11Tasks.find((t) => UUIDsEqual(t.id, id));
        if (!item) return null;
        const signOffRow = (this.prioritiesPayload.taskSignOffs ?? []).find((s) => UUIDsEqual(s.taskId, id));
        const signOff =
            signOffRow && (this.effectiveCanSeeTeamSide || signOffRow.band !== 'Team')
                ? { state: signOffRow.state, byName: signOffRow.byName }
                : item.signoffLabel
                  ? {
                        state: (item.status === 'Done' ? 'approved' : 'requested') as 'requested' | 'approved' | 'changes',
                        byName: this.dec11CurrentUserName || 'Reviewer',
                    }
                  : null;
        return mapTaskDrawerTask(item, this.spaceTasks.find((t) => UUIDsEqual(t.id, id)), signOff);
    }

    private async persistTaskSignOffState(
        taskId: string,
        state: 'requested' | 'approved' | 'changes',
        byName: string,
        byUserId?: string | null,
    ): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const task = this.spaceTasks.find((t) => UUIDsEqual(t.id, taskId));
        const band: SpaceBand = task?.band ?? 'Shared';
        const signOff: SpaceTaskSignOff = {
            taskId,
            state,
            byName: byName.trim() || this.dec11CurrentUserName || 'Reviewer',
            byUserId: byUserId ?? this.currentUser.ID,
            band,
            updatedAtIso: new Date().toISOString(),
        };
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: this.activeSpaceId,
                    Action: 'save-task-signoff',
                    TaskSignOff: signOff,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            LogError('Failed to save deliverable sign-off state: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    public async onTaskDrawerSignedOff(event: CollabTaskSignOffDecisionEvent): Promise<void> {
        if (!this.activeSpaceId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const signerName = this.dec11CurrentUserName || this.currentUser?.Name || 'You';
        await this.persistTaskSignOffState(event.TaskId, 'approved', signerName, this.currentUser?.ID ?? null);
        await this.saveTask(event.TaskId, 'Could not complete the deliverable on sign-off', (task) => {
            task.Status = 'Completed';
            task.PercentComplete = 100;
        });
        if (event.Comment?.trim()) {
            await this.onTaskDrawerCommentPosted({ TaskId: event.TaskId, Text: event.Comment.trim() });
        }
        this.RefreshView();
    }

    public async onTaskDrawerChangesRequested(event: CollabTaskSignOffDecisionEvent): Promise<void> {
        if (!this.activeSpaceId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const signerName = this.dec11CurrentUserName || this.currentUser?.Name || 'You';
        await this.persistTaskSignOffState(event.TaskId, 'changes', signerName, this.currentUser?.ID ?? null);
        await this.saveTask(event.TaskId, 'Could not reopen the deliverable for changes', (task) => {
            task.Status = 'InProgress';
        });
        if (event.Comment?.trim()) {
            await this.onTaskDrawerCommentPosted({ TaskId: event.TaskId, Text: event.Comment.trim() });
        }
        this.RefreshView();
    }

    // ---- People Sub-teams, Key Role Chips & Meeting Audience Groups -----------------------------

    public get dec11SpaceSubTeams(): CollabPeopleSubTeam[] {
        if (!this.effectiveCanSeeTeamSide || this.isClientPreview) return [];
        return (this.prioritiesPayload.subTeams ?? []).map((g) => ({
            id: g.id,
            name: g.name,
            memberUserIds: [...g.memberUserIds],
        }));
    }

    public get dec11MeetingAudienceGroups(): SpaceMeetingAudienceGroup[] {
        const activeUserIds = new Set(
            this.spaceMembers.filter((m) => m.status === 'Active').map((m) => NormalizeUUID(m.userId)),
        );
        return this.dec11SpaceSubTeams.map((g) => ({
            Id: g.id,
            Name: g.name,
            MemberCount: g.memberUserIds.filter((uid) => activeUserIds.has(NormalizeUUID(uid))).length,
        }));
    }

    public get dec11PersonDetails(): CollabPeoplePersonDetail[] {
        const rolesByMemberId = new Map<string, string[]>();
        for (const kr of this.dec11BriefKeyRoles) {
            if (!kr.person?.id) continue;
            const key = NormalizeUUID(kr.person.id);
            const list = rolesByMemberId.get(key) ?? [];
            if (!list.includes(kr.label)) list.push(kr.label);
            rolesByMemberId.set(key, list);
        }
        const out: CollabPeoplePersonDetail[] = [];
        for (const m of this.spaceMembers) {
            const keyRoles = rolesByMemberId.get(NormalizeUUID(m.id)) ?? [];
            if (keyRoles.length > 0 || m.roleName) {
                out.push({
                    userId: m.userId,
                    ...(keyRoles.length > 0 ? { keyRoles } : {}),
                });
            }
        }
        return out;
    }

    public async onSpaceSubTeamSaved(event: CollabPeopleSubTeamSave): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanSeeTeamSide || this.isClientPreview || this.isSpaceClosed) return;
        const isCurrent = this.currentSelection();
        const current: SpaceSubTeam[] = (this.prioritiesPayload.subTeams ?? []).map((g) => ({
            id: g.id,
            name: g.name,
            memberUserIds: [...g.memberUserIds],
        }));
        const entry: SpaceSubTeam = {
            id: event.id || crypto.randomUUID(),
            name: event.name.trim(),
            memberUserIds: [...event.memberUserIds],
        };
        const idx = current.findIndex((g) => UUIDsEqual(g.id, entry.id) || g.id === entry.id);
        if (idx >= 0) current[idx] = entry;
        else current.push(entry);
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'save-sub-teams',
                    SubTeams: current,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save sub-team: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not save sub-team: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onSpaceSubTeamDeleted(group: CollabPeopleSubTeam): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanSeeTeamSide || this.isClientPreview || this.isSpaceClosed) return;
        const isCurrent = this.currentSelection();
        const remaining: SpaceSubTeam[] = (this.prioritiesPayload.subTeams ?? [])
            .filter((g) => !UUIDsEqual(g.id, group.id) && g.id !== group.id)
            .map((g) => ({ id: g.id, name: g.name, memberUserIds: [...g.memberUserIds] }));
        try {
            const res = await invokeCollaborationPrioritiesOperation<SaveSpacePriorityOrKpiInput, SaveSpacePriorityOrKpiResult>(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'save-sub-teams',
                    SubTeams: remaining,
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to delete sub-team: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not delete sub-team: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public get dec11DrawerSubTasks(): CollabTaskDrawerSubTask[] {
        return this.drawerTaskId ? mapTaskDrawerSubTasks(this.dec11Tasks, this.drawerTaskId) : [];
    }

    public get dec11TaskPeople(): CollabTaskPerson[] {
        return mapTaskPeople(this.spaceMembers);
    }

    public closeTaskDrawer(): void {
        this.drawerTaskId = null;
        this.drawerTaskComments = [];
        this.RefreshView();
    }

    public async onTaskDrawerStatusChanged(event: CollabTaskStatusChangeEvent): Promise<void> {
        const status = TASK_ENTITY_STATUS[event.Status];
        await this.saveTask(event.TaskId, 'Could not change the task status', (task) => {
            task.Status = status;
            if (status === 'Completed') task.PercentComplete = 100;
        });
    }

    public async onTaskDrawerDescriptionSaved(event: CollabTaskDescriptionSaveEvent): Promise<void> {
        await this.saveTask(event.TaskId, 'Could not save the description', (task) => {
            task.Description = event.Description || null;
        });
    }

    public async onTaskDrawerSubTaskToggled(event: CollabTaskSubTaskToggleEvent): Promise<void> {
        await this.saveTask(event.TaskId, 'Could not update the sub-task', (task) => {
            task.Status = event.Done ? 'Completed' : 'Open';
            if (event.Done) task.PercentComplete = 100;
        });
    }

    /** A sub-task is created directly under its parent task (never filed as a separate root Space Item), inheriting the parent's type and due date when none was picked. */
    public async onTaskDrawerSubTaskAdded(event: CollabTaskSubTaskAddEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        const parent = this.spaceTasks.find((t) => UUIDsEqual(t.id, event.ParentTaskId));
        if (!parent || !spaceId || this.isSpaceClosed || this.isClientPreview || !this.effectiveCanContribute) return;
        const isCurrent = this.currentSelection();
        const parentRaw = this.cachedTaskRowsForSpace?.tasks.find((t) => UUIDsEqual(t.ID, parent.id));
        const parentDue = this.spaceWorkWidgetTasks.find((t) => UUIDsEqual(t.ID, parent.id))?.DueAt ?? parentRaw?.DueAt ?? null;
        const due = event.DueDate ? dateFromIsoDay(event.DueDate) : parentDue ? new Date(parentDue) : null;
        try {
            let typeId = parentRaw?.TypeID ?? null;
            if (!typeId) {
                const rv = new RunView(this.RunViewToUse);
                const typeRes = await rv.RunView<{ ID: string }>({
                    EntityName: 'MJ_BizApps_Tasks: Task Types',
                    ExtraFilter: `Code = 'GENERAL'`,
                    Fields: ['ID'],
                    ResultType: 'simple',
                    MaxRows: 1,
                });
                if (this.destroyed || !isCurrent()) return;
                typeId = typeRes?.Success ? (typeRes.Results?.[0]?.ID ?? null) : null;
            }
            const task = await this.ProviderToUse.GetEntityObject<TaskEntity>('MJ_BizApps_Tasks: Tasks', this.currentUser ?? undefined);
            if (this.destroyed || !isCurrent()) return;
            task.NewRecord();
            task.Name = event.Title;
            task.ParentID = parent.id;
            if (typeId) task.TypeID = typeId;
            task.Status = 'Open';
            task.Priority = 'Medium';
            if (due) task.DueAt = due;
            if (this.currentPersonId) task.CreatedByPersonID = this.currentPersonId;
            if (!(await task.Save()) || !task.ID) {
                const msg = task.LatestResult?.CompleteMessage ?? 'the save was refused';
                LogError('Could not create sub-task: ' + msg);
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification('Could not create the sub-task: ' + msg, 'error', 5000);
                }
                return;
            }
            if (this.destroyed || !isCurrent()) return;
            if (event.Owner?.Id) await this.assignTaskOwner(task.ID, event.Owner.Id);
            if (this.destroyed || !isCurrent()) return;
            await this.loadSpaceTasks(spaceId, isCurrent);
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Could not create sub-task: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not create the sub-task: ' + msg, 'error', 5000);
            }
        }
    }

    public async onTaskDrawerCommentPosted(event: CollabTaskCommentEvent): Promise<void> {
        if (this.isSpaceClosed || this.isClientPreview || !this.effectiveCanContribute) return;
        if (!this.currentPersonId) {
            SharedService.Instance.CreateSimpleNotification('Your comment could not be saved: your person record is not known.', 'error', 5000);
            return;
        }
        const isCurrent = this.currentSelection();
        try {
            const comment = await this.ProviderToUse.GetEntityObject<mjBizAppsTasksTaskCommentEntity>('MJ_BizApps_Tasks: Task Comments', this.currentUser ?? undefined);
            if (this.destroyed || !isCurrent()) return;
            comment.NewRecord();
            comment.TaskID = event.TaskId;
            comment.PersonID = this.currentPersonId;
            comment.Content = event.Text;
            if (!(await comment.Save())) {
                const msg = comment.LatestResult?.CompleteMessage ?? 'the save was refused';
                LogError('Could not save a task comment: ' + msg);
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification('Your comment could not be saved: ' + msg, 'error', 5000);
                }
                return;
            }
            if (this.destroyed || !isCurrent()) return;
            await this.loadDrawerTaskComments(event.TaskId);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Could not save a task comment: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Your comment could not be saved: ' + msg, 'error', 5000);
            }
        }
    }

    /** Discuss in chat: a new conversation about the task, with the task's audience. */
    public onTaskDrawerDiscussRequested(taskId: string): void {
        const task = this.dec11Tasks.find((t) => UUIDsEqual(t.id, taskId));
        if (!task) return;
        this.drawerTaskId = null;
        this.openNewConversationDialog();
        if (this.isNewConversationDialogOpen) this.newConversationAbout = { kind: 'task', id: task.id, title: task.title, band: task.band ?? 'Shared' };
    }

    /** Creates the task from the new-task dialog, then sets its due date, owner, deliverable sign-off, and optional outcome link. */
    public async onNewTaskCreated(event: CollabTaskCreateEvent): Promise<void> {
        this.isNewTaskDialogOpen = false;
        this.newTaskDefaultOutcomeId = null;
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const isCurrent = this.currentSelection();
        const allowed = this.bandChoice?.allowed ?? this.bothBands;
        const wanted: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        const band: SpaceBand = allowed.includes(wanted) ? wanted : (allowed[0] ?? 'Shared');
        const taskId = await this.onCreateTask({ name: event.Title, band, priority: '' });
        if (this.destroyed || !isCurrent() || !taskId) return;
        if (event.DueDate) {
            const due = dateFromIsoDay(event.DueDate);
            await this.saveTask(taskId, 'The task was created but its due date could not be saved', (task) => {
                task.DueAt = due;
            }, false);
            if (this.destroyed || !isCurrent()) return;
        }
        if (event.Owner?.Id) {
            await this.assignTaskOwner(taskId, event.Owner.Id);
            if (this.destroyed || !isCurrent()) return;
        }
        if (event.IsDeliverable) {
            const clientContact = this.dec11BriefKeyRoles.find((r) => r.isClientRole && r.person)?.person;
            const outsideMember = this.spaceMembers.find((m) => m.status === 'Active' && m.band === 'Shared');
            const signerName =
                (band === 'Shared' ? clientContact?.name || outsideMember?.name : null) ||
                this.dec11CurrentUserName ||
                'Reviewer';
            const signerUserId =
                (band === 'Shared' && outsideMember ? outsideMember.userId : null) ??
                this.currentUser?.ID ??
                null;
            await this.persistTaskSignOffState(taskId, 'requested', signerName, signerUserId);
            if (this.destroyed || !isCurrent()) return;
        }
        if (event.OutcomeId) {
            await this.linkTaskToOutcome(taskId, event.OutcomeId);
            if (this.destroyed || !isCurrent()) return;
            if (this.activeTab === 'Work' && this.dec11TasksViewMode === 'priorities') {
                this.dec11FocusOutcomeId = event.OutcomeId;
            }
        }
        await this.loadSpaceTasks(spaceId, isCurrent);
        if (!this.destroyed && isCurrent()) {
            this.RefreshView();
        }
    }

    private async linkTaskToOutcome(taskId: string, outcomeId: string): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser) return;
        const priority = this.prioritiesPayload.priorities.find((p) => UUIDsEqual(p.id, outcomeId));
        if (!priority) return;
        const isCurrent = this.currentSelection();
        const linkedSet = new Set(priority.linkedTaskIds.map((id) => NormalizeUUID(id)));
        const normTaskId = NormalizeUUID(taskId);
        const updatedLinkedIds = linkedSet.has(normTaskId)
            ? priority.linkedTaskIds
            : [...priority.linkedTaskIds, taskId];
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'upsert-priority',
                    Priority: {
                        ...priority,
                        linkedTaskIds: updatedLinkedIds,
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (!this.destroyed && isCurrent() && res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            LogError('Failed to link created task to outcome: ' + (err instanceof Error ? err.message : String(err)));
        }
    }

    /**
     * Loads a task as the person, applies one change and saves it. A refused or failed save is logged and shown, and the
     * space's tasks are read again after a save unless the caller reloads them itself.
     */
    private async saveTask(taskId: string, failure: string, change: (task: TaskEntity) => void, reload = true): Promise<boolean> {
        if (this.isSpaceClosed || !this.effectiveCanContribute || this.isClientPreview) return false;
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        try {
            const task = await this.ProviderToUse.GetEntityObject<TaskEntity>('MJ_BizApps_Tasks: Tasks', this.currentUser ?? undefined);
            if (this.destroyed || !isCurrent()) return false;
            if (!(await task.Load(taskId))) {
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification(`${failure}: the task could not be read.`, 'error', 5000);
                }
                return false;
            }
            if (this.destroyed || !isCurrent()) return false;
            change(task);
            if (!(await task.Save())) {
                const msg = task.LatestResult?.CompleteMessage ?? 'the save was refused';
                LogError(`${failure}: ${msg}`);
                if (!this.destroyed && isCurrent()) {
                    SharedService.Instance.CreateSimpleNotification(`${failure}: ${msg}`, 'error', 5000);
                }
                return false;
            }
            if (this.destroyed || !isCurrent()) return false;
            if (reload) await this.loadSpaceTasks(spaceId, isCurrent);
            return true;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`${failure}: ${msg}`);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification(`${failure}: ${msg}`, 'error', 5000);
            }
            return false;
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    /** Assigns a task to a person by their user id, through their People record. The server checks who may be assigned. */
    private async assignTaskOwner(taskId: string, userId: string): Promise<boolean> {
        const failure = 'The task was created but its owner could not be set';
        try {
            const people = this.ProviderToUse.EntityByName(PEOPLE_ENTITY);
            const persons = await ResolvePersonIDsForUsers([userId], this.ProviderToUse, this.currentUser ?? undefined, { ActiveOnly: true });
            const personId = persons.get(userId.toLowerCase());
            if (!people || !personId) {
                SharedService.Instance.CreateSimpleNotification(`${failure}: that person has no People record.`, 'warning', 5000);
                return false;
            }
            const row = await this.ProviderToUse.GetEntityObject<mjBizAppsTasksTaskAssignmentEntity>('MJ_BizApps_Tasks: Task Assignments', this.currentUser ?? undefined);
            row.NewRecord();
            row.TaskID = taskId;
            row.AssigneeEntityID = people.ID;
            row.AssigneeRecordID = personId;
            row.Status = 'Pending';
            row.AssignedAt = new Date();
            if (this.currentPersonId) row.AssignedByPersonID = this.currentPersonId;
            if (!(await row.Save())) {
                const msg = row.LatestResult?.CompleteMessage ?? 'the save was refused';
                LogError(`${failure}: ${msg}`);
                SharedService.Instance.CreateSimpleNotification(`${failure}: ${msg}`, 'error', 5000);
                return false;
            }
            return true;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`${failure}: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(`${failure}: ${msg}`, 'error', 5000);
            return false;
        }
    }

    /** Reads the drawer task's comments as the person. Only the newest read for the task still open may write. */
    private async loadDrawerTaskComments(taskId: string): Promise<void> {
        const isLatest = this.drawerCommentReads.Begin();
        if (!isValidUuid(taskId)) return;
        try {
            const res = await new RunView(this.RunViewToUse).RunView<{ Person: string | null; Content: string; __mj_CreatedAt: string }>({
                EntityName: 'MJ_BizApps_Tasks: Task Comments',
                ExtraFilter: `TaskID = '${taskId}'`,
                Fields: ['Person', 'Content', '__mj_CreatedAt'],
                OrderBy: '__mj_CreatedAt ASC',
                ResultType: 'simple',
                IgnoreMaxRows: true,
            });
            if (!isLatest() || !this.drawerTaskId || !UUIDsEqual(this.drawerTaskId, taskId)) return;
            if (!res.Success) {
                LogError(`Failed to load the comments of task ${taskId}: ${res.ErrorMessage ?? 'unknown error'}`);
                this.drawerTaskComments = [];
            } else {
                this.drawerTaskComments = (res.Results ?? []).map((c) => ({
                    AuthorName: c.Person || 'Someone',
                    TimeLabel: formatDateTime(c.__mj_CreatedAt),
                    Text: c.Content,
                }));
            }
            this.RefreshView();
        } catch (err) {
            LogError(`Error loading the comments of task ${taskId}: ${err instanceof Error ? err.message : String(err)}`);
        }
    }

    public newTaskDefaultOutcomeId: string | null = null;
    public activeTasksOutcomeDrawerId: string | null = null;
    public isTasksOutcomeCheckinOpen = false;
    public tasksOutcomeCheckinDraft: {
        value: string;
        done: boolean;
        status: 'Not started' | 'On track' | 'At risk' | 'Achieved';
        note: string;
    } = {
        value: '',
        done: false,
        status: 'On track',
        note: '',
    };
    public isNewOutcomeDialogOpen = false;
    public quickOutcomeDraft: {
        id: string | null;
        title: string;
        ownerId: string;
        kind: 'metric' | 'tasks' | 'milestone';
        metric: string;
        unit: '' | '%' | '$' | '$M';
        base: string;
        target: string;
        due: string;
        taskIds: string[];
    } = {
        id: null,
        title: '',
        ownerId: '',
        kind: 'tasks',
        metric: '',
        unit: '%',
        base: '0',
        target: '100',
        due: '',
        taskIds: [],
    };

    public get activeTasksOutcomeDrawer(): {
        outcome: CollabDec11AgreedOutcome;
        tasks: CollabDec11OutcomeTask[];
        pct: number;
        measure: string;
        chipClass: string;
        barClass: string;
        lastCheckin: CollabDec11AgreedOutcome['checkins'] extends ReadonlyArray<infer T> | undefined ? T | null : null;
    } | null {
        if (!this.activeTasksOutcomeDrawerId) return null;
        const outcome = this.dec11BriefAgreedOutcomes.find((o) => UUIDsEqual(o.id, this.activeTasksOutcomeDrawerId!));
        if (!outcome) return null;
        const tasks: CollabDec11OutcomeTask[] = [...(outcome.tasks ?? [])];
        const doneCount = tasks.filter((t) => t.done).length;
        let pct = 0;
        let measure = '';
        if (outcome.kind === 'milestone') {
            pct = outcome.done ? 100 : 0;
            measure = outcome.done ? 'Completed' : outcome.due ? `Due ${outcome.due}` : 'No date set';
        } else if (outcome.kind === 'tasks') {
            pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
            measure = `${doneCount} of ${tasks.length} tasks done`;
        } else {
            const base = outcome.base ?? 0;
            const current = outcome.current ?? base;
            const target = outcome.target ?? 100;
            const span = target - base;
            pct = span ? Math.max(0, Math.min(100, Math.round(((current - base) / span) * 100))) : 0;
            const prefix = outcome.unit === '$' || outcome.unit === '$M' ? '$' : '';
            const suffix = outcome.unit === '%' ? '%' : outcome.unit === '$M' ? 'M' : '';
            measure = `${prefix}${current.toLocaleString()}${suffix} · target ${prefix}${target.toLocaleString()}${suffix}`;
        }
        const chipClass = this.outcomeStatusChipClass(outcome.status);
        const barClass =
            outcome.status === 'At risk' ? 'warn' : outcome.status === 'Achieved' ? 'ok' : outcome.status === 'On track' ? '' : 'idle';
        const lastCheckin = outcome.checkins?.length ? outcome.checkins[0] : null;
        return { outcome, tasks, pct, measure, chipClass, barClass, lastCheckin };
    }

    public outcomeStatusChipClass(status: string): string {
        if (status === 'On track') return 'brand';
        if (status === 'At risk') return 'warn';
        if (status === 'Achieved') return 'ok';
        return '';
    }

    public openTasksOutcomeCheckin(outcome: CollabDec11AgreedOutcome): void {
        if (!this.effectiveCanContribute || !this.effectiveCanSeeTeamSide || this.isSpaceClosed || this.isClientPreview) return;
        this.tasksOutcomeCheckinDraft = {
            value: outcome.current != null ? String(outcome.current) : String(outcome.base ?? 0),
            done: outcome.done === true,
            status: outcome.status,
            note: '',
        };
        this.isTasksOutcomeCheckinOpen = true;
        this.RefreshView();
    }

    public onTasksOutcomeCheckinStatusChange(status: string): void {
        if (status === 'Not started' || status === 'On track' || status === 'At risk' || status === 'Achieved') {
            this.tasksOutcomeCheckinDraft.status = status;
        }
    }

    public async submitTasksOutcomeCheckin(outcome: CollabDec11AgreedOutcome): Promise<void> {
        const parsedVal = Number(this.tasksOutcomeCheckinDraft.value);
        const tasksDone = (outcome.tasks ?? []).filter((t) => t.done).length;
        this.isTasksOutcomeCheckinOpen = false;
        await this.onDec11BriefOutcomeCheckinAdded({
            outcomeId: outcome.id,
            status: this.tasksOutcomeCheckinDraft.status,
            note: this.tasksOutcomeCheckinDraft.note.trim(),
            value:
                outcome.kind === 'metric'
                    ? Number.isFinite(parsedVal)
                        ? parsedVal
                        : (outcome.current ?? outcome.base ?? 0)
                    : outcome.kind === 'tasks'
                      ? tasksDone
                      : null,
            done: outcome.kind === 'milestone' ? this.tasksOutcomeCheckinDraft.done : null,
        });
        this.toasts.Show('Check-in saved');
        this.RefreshView();
    }

    public openEditQuickOutcomeDialog(outcome: CollabDec11AgreedOutcome): void {
        if (!this.effectiveCanContribute || !this.effectiveCanSeeTeamSide || this.isSpaceClosed || this.isClientPreview) return;
        const unit = outcome.unit === '%' || outcome.unit === '$' || outcome.unit === '$M' ? outcome.unit : '';
        this.quickOutcomeDraft = {
            id: outcome.id,
            title: outcome.title,
            ownerId: outcome.ownerId ?? this.dec11OutcomeStaffPeople[0]?.id ?? '',
            kind: outcome.kind,
            metric: outcome.metric ?? '',
            unit,
            base: String(outcome.base ?? 0),
            target: String(outcome.target ?? 100),
            due: outcome.due ?? '',
            taskIds: (outcome.tasks ?? []).map((t) => t.id),
        };
        this.isNewOutcomeDialogOpen = true;
        this.RefreshView();
    }

    public async removeQuickOutcome(): Promise<void> {
        const id = this.quickOutcomeDraft.id;
        if (!id) return;
        this.isNewOutcomeDialogOpen = false;
        this.activeTasksOutcomeDrawerId = null;
        await this.onDec11BriefOutcomeRemoved(id);
        this.toasts.Show('Outcome removed');
        this.RefreshView();
    }

    public get dec11TaskOutcomeOptions(): CollabTaskOutcomeOption[] {
        return this.dec11TasksOutcomes.map((o) => ({ Id: o.Id, Title: o.Title }));
    }

    public get dec11OutcomeStaffPeople(): ReadonlyArray<{ id: string; name: string }> {
        const staff = this.dec11BriefKeyContacts.filter((p) => !p.isExternal);
        return (staff.length ? staff : this.dec11BriefKeyContacts).map((p) => ({ id: p.id, name: p.name }));
    }

    /** Clicking a single outcome on Brief opens its detail drawer in place; clicking "View all" goes to Tasks → Outcomes. */
    public onDec11BriefViewOutcomes(outcomeId: string | null): void {
        if (outcomeId && this.dec11BriefInstance) {
            this.dec11BriefInstance.OpenOutcome(outcomeId);
            return;
        }
        this.onDec11OpenTasksView('priorities', outcomeId);
    }

    /** Add outcome on the Work tab's Outcomes view: opens the Add outcome modal in place without leaving Tasks → Outcomes. */
    public onDec11AddOutcomeRequested(): void {
        if (!this.effectiveCanContribute || !this.effectiveCanSeeTeamSide || this.isSpaceClosed || this.isClientPreview) return;
        const firstOwner = this.dec11OutcomeStaffPeople[0]?.id ?? '';
        this.quickOutcomeDraft = {
            id: null,
            title: '',
            ownerId: firstOwner,
            kind: 'tasks',
            metric: '',
            unit: '%',
            base: '0',
            target: '100',
            due: '',
            taskIds: [],
        };
        this.isNewOutcomeDialogOpen = true;
        this.RefreshView();
    }

    public onQuickOutcomeKindChange(kind: string): void {
        this.quickOutcomeDraft.kind = kind === 'metric' || kind === 'milestone' ? kind : 'tasks';
        this.RefreshView();
    }

    public onQuickOutcomeUnitChange(unit: string): void {
        this.quickOutcomeDraft.unit = unit === '%' || unit === '$' || unit === '$M' ? unit : '';
        this.RefreshView();
    }

    public isQuickOutcomeTaskChecked(taskId: string): boolean {
        return this.quickOutcomeDraft.taskIds.some((id) => UUIDsEqual(id, taskId));
    }

    public toggleQuickOutcomeTask(taskId: string, checked: boolean): void {
        if (checked) {
            if (!this.isQuickOutcomeTaskChecked(taskId)) {
                this.quickOutcomeDraft.taskIds = [...this.quickOutcomeDraft.taskIds, taskId];
            }
        } else {
            this.quickOutcomeDraft.taskIds = this.quickOutcomeDraft.taskIds.filter((id) => !UUIDsEqual(id, taskId));
        }
    }

    public async submitQuickOutcomeDialog(): Promise<void> {
        const title = this.quickOutcomeDraft.title.trim();
        if (!title) return;
        const owner = this.dec11OutcomeStaffPeople.find((p) => UUIDsEqual(p.id, this.quickOutcomeDraft.ownerId));
        const kind = this.quickOutcomeDraft.kind;
        const base = Number(this.quickOutcomeDraft.base);
        const target = Number(this.quickOutcomeDraft.target);
        const isEdit = Boolean(this.quickOutcomeDraft.id);
        const saveEvent: CollabDec11OutcomeSaveEvent = {
            id: this.quickOutcomeDraft.id,
            title,
            kind,
            ownerId: owner?.id ?? null,
            ownerName: owner?.name ?? this.dec11CurrentUserName,
            taskIds: [...this.quickOutcomeDraft.taskIds],
            ...(kind === 'metric'
                ? {
                      metric: this.quickOutcomeDraft.metric.trim() || title,
                      unit: this.quickOutcomeDraft.unit,
                      base: Number.isFinite(base) ? base : 0,
                      target: Number.isFinite(target) ? target : 100,
                  }
                : {}),
            ...(kind === 'milestone' ? { due: this.quickOutcomeDraft.due.trim() || undefined } : {}),
        };
        this.isNewOutcomeDialogOpen = false;
        await this.onDec11BriefOutcomeSaved(saveEvent);
        this.toasts.Show(isEdit ? 'Outcome updated' : 'Outcome added');
        this.RefreshView();
    }

    /** Add KPI from the space header strip while on Tasks → Outcomes. */
    public onDec11AddKpiRequested(): void {
        if (!this.effectiveCanContribute || !this.effectiveCanSeeTeamSide || this.isSpaceClosed || this.isClientPreview) return;
        this.dec11TasksRef?.OpenKpiDialog();
    }

    private pendingOutcomeForm = false;
    private pendingOpenOutcomeId: string | null = null;
    private dec11BriefInstance?: CollabDec11BriefComponent;

    @ViewChild(CollabDec11BriefComponent)
    private set dec11BriefRef(brief: CollabDec11BriefComponent | undefined) {
        this.dec11BriefInstance = brief;
        if (!brief) return;
        if (this.pendingOutcomeForm) {
            this.pendingOutcomeForm = false;
            void Promise.resolve().then(() => brief.OpenOutcomeForm(null));
            return;
        }
        if (this.pendingOpenOutcomeId) {
            const id = this.pendingOpenOutcomeId;
            this.pendingOpenOutcomeId = null;
            void Promise.resolve().then(() => brief.OpenOutcome(id));
        }
    }

    /** Opens the new-task dialog, optionally pre-linked to an outcome. */
    public onDec11NewTaskRequested(event?: { outcomeId?: string | null }): void {
        if (!this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        this.newTaskDefaultOutcomeId = event?.outcomeId ?? null;
        this.isNewTaskDialogOpen = true;
        this.RefreshView();
    }

    public async onDec11TasksBulkDone(taskIds: string[]): Promise<void> {
        if (!this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview || !taskIds?.length) return;
        let completed = 0;
        for (const id of taskIds) {
            const task = this.spaceTasks.find((t) => UUIDsEqual(t.id, id));
            if (task && task.status !== 'Completed') {
                await this.onTaskToggled(task);
                completed += 1;
            }
        }
        if (completed > 0) {
            this.toasts.Show(completed === 1 ? 'Marked 1 task done' : `Marked ${completed} tasks done`);
        }
    }

    public async onDec11PriorityCreated(event: CollabPriorityCreateEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.currentUser || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) {
            return;
        }
        const isCurrent = this.currentSelection();
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        const priorityId =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `okr-${Date.now()}`;
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: spaceId,
                    Action: 'upsert-priority',
                    Priority: {
                        id: priorityId,
                        title: event.Title,
                        description: event.Description || undefined,
                        group: event.Group,
                        band: safeBand,
                        rollupMode: event.RollupMode,
                        current: event.MetricCurrent ?? 0,
                        target: event.MetricTarget ?? 100,
                        unit: event.MetricSuffix || '',
                        linkedTaskIds: [],
                        metricPrefix: event.MetricPrefix || undefined,
                        ownerName: event.OwnerName || undefined,
                        dueDate: event.DueDate ?? undefined,
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (this.destroyed || !isCurrent()) return;
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
                this.toasts.Show(`Added "${event.Title}"`);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save priority OKR: ' + msg);
            if (!this.destroyed && isCurrent()) {
                SharedService.Instance.CreateSimpleNotification('Could not save outcome: ' + msg, 'error', 4000);
            }
        } finally {
            if (!this.destroyed && isCurrent()) {
                this.RefreshView();
            }
        }
    }

    public async onDec11PriorityProgressUpdated(event: CollabDec11PriorityProgressEvent): Promise<void> {
        if (!event?.id || !this.effectiveCanContribute || this.isSpaceClosed || this.isClientPreview) return;
        const task = this.spaceTasks.find((t) => UUIDsEqual(t.id, event.id));
        if (task) {
            await this.onTaskToggled(task);
        }
    }

    public onDec11OpenFileVersion(event: CollabDec11FileVersionEvent): void {
        if (!event?.file?.id) return;
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, event.file.id));
        if (!row) return;
        if (row.artifactId && isValidUuid(row.artifactId)) {
            this.openArtifactSlideover({
                artifactId: row.artifactId,
                versionNumber: event.version,
                spaceItemId: row.id,
                spaceBand: row.band,
                title: row.name,
                canEdit: this.effectiveCanContribute && !this.isSpaceClosed && !this.isClientPreview,
                canShare: this.effectiveCanShareItems && !this.isSpaceClosed && !this.isClientPreview,
            });
            return;
        }
        this.onRowSelected(row);
    }

    public async onDec11UseFileVersion(event: CollabDec11FileVersionEvent): Promise<void> {
        if (!event?.file?.id) return;
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, event.file.id));
        if (!row) return;
        await this.onPreviewVersionInUseChanged(row, event.version);
    }

    public async onSpaceIconTintApplied(event: CollabSpaceIconTintEvent): Promise<void> {
        if (!event?.IconClass || !this.canConfigureCurrentSpace || !this.activeSpaceId) return;
        this.spaceSettings = { ...this.spaceSettings, iconClass: event.IconClass };
        await this.onSaveSettings(this.spaceSettings);
    }

    public onContactAction(channel: 'email' | 'phone' | 'chat', value?: string, contactId?: string): void {
        if (channel === 'chat') {
            const member = contactId
                ? this.spaceMembers.find((m) => UUIDsEqual(m.id, contactId) || UUIDsEqual(m.userId, contactId))
                : undefined;
            if (member) {
                this.onDirectMessageToMember(member);
            } else {
                this.onTabSelectRequested('Chat');
            }
            return;
        }
        const clean = (value ?? '').trim();
        if (!clean) return;
        if (channel === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
            window.open(`mailto:${encodeURIComponent(clean)}`, '_blank', 'noopener');
        } else if (channel === 'phone' && /^[+()\d\s.-]{5,30}$/.test(clean)) {
            window.open(`tel:${clean.replace(/\s+/g, '')}`, '_self');
        }
    }

    public onDec11TasksViewModeChanged(mode: CollabDec11TasksViewMode): void {
        this.dec11TasksViewMode = mode;
        if (mode === 'priorities') {
            this.setWorkSubMode('priorities');
            this.UpdateQueryParams({ workView: 'priorities' });
            return;
        }
        this.setWorkSubMode('tasks');
        const workMode = mode === 'board' ? 'kanban' : mode === 'timeline' ? 'gantt' : 'list';
        this.onWorkViewModeChanged(workMode);
    }

    // ── Mobile Bottom Nav Helper ───────────────────────────────────────────────────────────

    public onPhoneNavSelect(tabId: string): void {
        this.isPhoneMoreMenuOpen = false;
        if (!this.activeSpaceId && this.rawSpaces[0]?.ID) {
            this.openSpaceOnTab(this.rawSpaces[0].ID, tabId);
            return;
        }
        this.onTabSelectRequested(tabId);
    }

    private syncStateWithAgent(): void {
        this.navigationService?.SetAgentContext(this, {
            view: this.activeView,
            spaceId: this.activeSpaceId,
            spaceTitle: this.spaceTitle,
            tab: this.activeTab,
            selectedItemId: this.selectedItemId,
        });
    }
}

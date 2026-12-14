import { Component, ChangeDetectionStrategy, ChangeDetectorRef, ElementRef, HostListener, OnInit, OnDestroy, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NormalizeUUID, RegisterClass, UUIDMap, UUIDsEqual } from '@memberjunction/global';
import { type BaseEntity, CompositeKey, LogError, Metadata, RunView, type UserInfo } from '@memberjunction/core';
import { BaseResourceComponent, SharedService } from '@memberjunction/ng-shared';
import { SharedGenericModule } from '@memberjunction/ng-shared-generic';
import { FormResolverService } from '@memberjunction/ng-base-forms';
import { MJAlertComponent, MJPageLayoutComponent, MJPageBodyComponent, MJButtonDirective, MJClickableDirective, MJDialogComponent, MJEmptyStateComponent, type ViewToggleOption } from '@memberjunction/ng-ui-components';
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
import { chatState, type ChatState, type SeatLookup } from './logic/chat-state.js';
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
import { TaskEntity, type mjBizAppsTasksMeetingAgendaItemEntity, type mjBizAppsTasksTaskDependencyEntity } from '@mj-biz-apps/tasks-entities';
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
    MyTasksComponent,
    ApprovalInboxComponent,
    type BeforeKanbanStatusChangeEvent,
    type BeforeStatusChangeEvent,
    type TaskGanttDependencyInput,
    TaskEditPanelComponent,
} from '@mj-biz-apps/tasks-ng';
import {
    CollabSpaceWorkWorkspaceComponent,
    type SpaceWorkQuickAddEvent,
} from './space-work-workspace.component.js';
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
    CollabSpaceRailComponent,
    CollabSpaceHeaderComponent,
    CollabSpaceTabsComponent,
    CollabSpaceOverviewComponent,
    CollabSpaceLibraryComponent,
    CollabShareCheckDialogComponent,
    CollabAudiencePillComponent,
    CollabUploadDialogComponent,
    CollabSpaceChatComponent,
    CollabSpacePeopleComponent,
    CollabSpaceSettingsComponent,
    CollabNewConversationDialogComponent,
    CollabNewSpaceDialogComponent,
    CollabHomeListComponent,
    type HomeListRow,
    type NewConversationSubmitPayload,
    type NewSpaceSubmitPayload,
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
    type CollabUploadSubmitPayload,
    type TaskItemModel,
    type SpaceMemberModel,
    type SpaceSettingsModel,
    type SpaceDetailsFormDescriptor,
    type SpaceConversationItem,
    CollabTypeTileComponent,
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
    SpaceComingUpCardComponent,
    SpaceMeetingsWidgetAgendaProvider,
    collectSpaceAgendaItems,
    type NewSpaceMeetingDraft,
    type SpaceMeetingCardItem,
    COLLAB_TOKENS_CSS,
    CollabNotificationsBellPopoverComponent,
    type CollabBellNotificationItem,
    type CollabBellStatusSummary,
    type CollabBellItemSelection,
    CollabUserProfileComponent,
    type CollabUserProfileState,
    type CollabProfileTab,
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
    CollabSpacePrioritiesOkrsComponent,
    type CollabDeliverableSignOffEvent,
    type CollabDeliverableSignOffItem,
    type CollabKpiCreateEvent,
    type CollabPriorityCreateEvent,
    type CollabPriorityTaskItem,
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
    CollabChatFilesScopePanelComponent,
    CollabChatReadonlyBarComponent,
    type CollabScopedFileItem,
    type CollabChatReadonlyState,
    CollabSpaceMeetingDrawerComponent,
    CollabMeetingRailComponent,
    type CollabMeetingDrawerItem,
    type CollabMeetingAgendaToggleEvent,
    type CollabMeetingLinkedDocument,
    type CollabMeetingFilter,
    type SpaceChatBranchRequest,
} from '@mj-biz-apps/collaboration-ng-widgets';
import {
    buildBellNotifications,
    buildBellStatusSummary,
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
import { type AssignableSeat, assignableUsers, assigneeScopeFilter } from './logic/assignee-scope.js';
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

interface RawSpaceRecord {
    ID: mjBizAppsCollaborationSpaceEntity['ID'];
    Name: mjBizAppsCollaborationSpaceEntity['Name'];
    Description?: mjBizAppsCollaborationSpaceEntity['Description'];
    ParentID?: mjBizAppsCollaborationSpaceEntity['ParentID'];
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
        MJClickableDirective,
        MJEmptyStateComponent,
        CollabSpaceRailComponent,
        CollabSpaceHeaderComponent,
        CollabSpaceTabsComponent,
        CollabSpaceOverviewComponent,
        CollabSpaceLibraryComponent,
        CollabShareCheckDialogComponent,
        CollabAudiencePillComponent,
        CollabUploadDialogComponent,
        CollabSpaceWorkWorkspaceComponent,
        CollabSpaceChatComponent,
        CollabSpacePeopleComponent,
        CollabSpaceSettingsComponent,
        CollabNewConversationDialogComponent,
        CollabNewSpaceDialogComponent,
        CollabHomeListComponent,
        CollabTypeTileComponent,
        CollabSpaceNotesComponent,
        CollabPinnedStripComponent,
        CollabSpaceDataComponent,
        CollabContributedTabHostDirective,
        CollabArtifactSlideoverComponent,
        CollabNotificationsBellPopoverComponent,
        CollabUserProfileComponent,
        CollabMjDocsEditorComponent,
        CollabSpaceSwitcherPopoverComponent,
        CollabQuickJumpDialogComponent,
        CollabSpacePrioritiesOkrsComponent,
        CollabSpaceAssistantPanelComponent,
        CollabChatBranchDialogComponent,
        CollabChatFilesScopePanelComponent,
        CollabChatReadonlyBarComponent,
        CollabSpaceMeetingDrawerComponent,
        CollabMeetingRailComponent,
        MJDialogComponent,
        TaskEditPanelComponent,
        MJReactModule,
        CollaborationNoAccessComponent,
        MyTasksComponent,
        ApprovalInboxComponent,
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
            width: 100%;
            height: 100%;
            overflow: hidden;
            font-family: var(--mj-font-family, Inter, sans-serif);
            font-size: 14px;
        }
        .mjc-shell {
            display: flex;
            flex-direction: row;
            width: 100%;
            height: 100%;
            min-height: 0;
            overflow: hidden;
            position: relative;
            font-family: var(--mj-font-family, Inter, sans-serif);
            font-size: 14px;
        }
        .main {
            flex: 1 1 0;
            min-width: 0;
            min-height: 0;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            background: var(--mj-bg-page, #ffffff);
        }
        .content-area {
            flex: 1 1 auto;
            min-height: 0;
            overflow: auto;
            display: flex;
            flex-direction: column;
        }
        .contributed-tab-stage {
            flex: 1 1 auto;
            min-height: 0;
            width: 100%;
            display: flex;
            flex-direction: column;
        }
        .tab-placeholder {
            padding: 32px;
            color: var(--mj-text-secondary, #64748b);
            font-size: 14px;
        }
        .row { display: flex; align-items: center; }
        .gap8 { gap: 8px; }

        .collab-home-view {
            display: flex;
            flex-direction: column;
            height: 100%;
            overflow-y: auto;
            background: var(--mj-bg-surface-sunken, #f8fafc);
            padding: 24px;
            box-sizing: border-box;
        }
        .home-header {
            background: var(--mj-bg-surface-card, #ffffff);
            border: 1px solid var(--mj-border-default, #e2e8f0);
            border-radius: 12px;
            padding: 24px;
            margin-bottom: 24px;
            display: flex;
            flex-direction: column;
            gap: 20px;
        }
        .home-greeting {
            display: flex;
            align-items: center;
            gap: 16px;
        }
        .home-hero-icon {
            width: 52px;
            height: 52px;
            border-radius: 12px;
            background: linear-gradient(135deg, var(--mj-brand-primary) 0%, var(--mj-brand-primary-active) 100%);
            color: var(--mj-text-inverse);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
            flex-shrink: 0;
            box-shadow: 0 4px 12px color-mix(in srgb, var(--mj-brand-primary) 25%, transparent);
        }
        .home-title {
            margin: 0;
            font-size: 22px;
            font-weight: 700;
            color: var(--mj-text-primary, #0f172a);
        }
        .home-subtitle {
            margin: 4px 0 0;
            font-size: 13.5px;
            color: var(--mj-text-secondary, #64748b);
        }
        .home-quick-stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
            gap: 12px;
        }
        .stat-pill {
            background: var(--mj-bg-surface-sunken, #f8fafc);
            border: 1px solid var(--mj-border-default, #e2e8f0);
            border-radius: 8px;
            padding: 12px 16px;
            display: flex;
            flex-direction: column;
            gap: 2px;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .stat-pill:hover {
            background: var(--mj-bg-surface-hover, #f1f5f9);
            border-color: var(--mj-brand-primary, #0284c7);
            transform: translateY(-1px);
        }
        .stat-pill.active {
            border-color: var(--mj-brand-primary, #0284c7);
            background: var(--mj-bg-surface-hover, #f1f5f9);
        }
        .home-list-wrap {
            padding: 0 32px 8px;
        }
        .stat-val {
            font-size: 20px;
            font-weight: 700;
            color: var(--mj-brand-primary, #0284c7);
        }
        .stat-lbl {
            font-size: 12px;
            color: var(--mj-text-secondary, #64748b);
            font-weight: 500;
        }
        .spaces-directory-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 16px;
        }
        .space-directory-card {
            background: var(--mj-bg-surface-card, #ffffff);
            border: 1px solid var(--mj-border-default, #e2e8f0);
            border-radius: 10px;
            padding: 18px;
            cursor: pointer;
            transition: all 0.15s ease;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .space-directory-card.closed { opacity: 0.7; }
        .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        .space-directory-card:hover {
            border-color: var(--mj-brand-primary, #0284c7);
            box-shadow: var(--mj-shadow-md);
            transform: translateY(-2px);
        }
        .card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .space-icon-box {
            width: 38px;
            height: 38px;
            border-radius: 8px;
            background: var(--mj-brand-primary);
            color: var(--mj-text-inverse);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
        }
        .space-type-badge {
            font-size: 11px;
            font-weight: 600;
            padding: 2px 8px;
            border-radius: 999px;
            background: var(--mj-bg-surface-sunken, #f1f5f9);
            color: var(--mj-text-secondary, #475569);
        }
        .space-name {
            margin: 0;
            font-size: 15px;
            font-weight: 600;
            color: var(--mj-text-primary, #0f172a);
        }
        .space-desc {
            margin: 0;
            font-size: 12.5px;
            color: var(--mj-text-secondary, #64748b);
            line-height: 1.4;
            flex: 1;
        }
        .space-footer {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            border-top: 1px solid var(--mj-border-default, #f1f5f9);
            padding-top: 8px;
        }
        .open-link {
            font-size: 12px;
            font-weight: 600;
            color: var(--mj-brand-primary, #0284c7);
            display: inline-flex;
            align-items: center;
            gap: 4px;
        }
        .section-title-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 14px;
        }
        .section-title {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 16px;
            font-weight: 700;
            color: var(--mj-text-primary, #0f172a);
        }
        .section-badge {
            font-size: 12px;
            color: var(--mj-text-muted, #64748b);
        }
        .collab-inbox-view, .collab-tasks-view, .collab-files-view {
            display: flex;
            flex-direction: column;
            height: 100%;
            overflow-y: auto;
            padding: 20px 24px;
            box-sizing: border-box;
            background: var(--mj-bg-surface-sunken, #f8fafc);
            gap: 16px;
        }
        .section-view-header {
            display: flex;
            align-items: center;
            gap: 14px;
            background: var(--mj-bg-surface-card, #ffffff);
            border: 1px solid var(--mj-border-default, #e2e8f0);
            border-radius: 10px;
            padding: 16px 20px;
        }
        .header-icon-box {
            width: 44px;
            height: 44px;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            color: var(--mj-text-inverse);
            flex-shrink: 0;
        }
        .header-icon-box.inbox {
            background: var(--mj-status-warning);
        }
        .header-icon-box.tasks {
            background: var(--mj-status-success);
        }
        .header-icon-box.files {
            background: var(--mj-brand-accent);
        }
        .view-title {
            margin: 0;
            font-size: 19px;
            font-weight: 700;
            color: var(--mj-text-primary, #0f172a);
        }
        .view-subtitle {
            margin: 3px 0 0;
            font-size: 13px;
            color: var(--mj-text-secondary, #64748b);
        }
        .inbox-content, .tasks-content, .files-content {
            background: var(--mj-bg-surface-card, #ffffff);
            border: 1px solid var(--mj-border-default, #e2e8f0);
            border-radius: 10px;
            padding: 16px;
            min-height: 480px;
            box-shadow: var(--mj-shadow-sm);
            flex: 1;
        }
        .pinned-wrap { padding: 12px 16px 0; }
        .config-card { margin: 16px; padding: 14px 16px; border: 1px solid var(--mj-border-default, #e5e7eb); border-radius: 10px; background: var(--mj-bg-surface-card, #fff); }
        .config-title { font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px; }
        .config-sub { margin: 4px 0 12px; font-size: 12px; color: var(--mj-text-muted, #6b7280); }
        .config-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
        .config-h { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--mj-text-muted, #6b7280); margin-bottom: 6px; }
        .config-row { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; padding: 6px 8px; border-radius: 8px; font-size: 13px; cursor: pointer; }
        .config-row.static { cursor: default; }
        .config-row:not(.static):hover { background: var(--mj-bg-surface-sunken, #f3f4f6); }
        .config-kind { font-size: 11px; font-weight: 700; color: var(--mj-brand-primary, #2563eb); align-self: center; }
        .config-main { font-weight: 600; overflow-wrap: anywhere; }
        .config-meta { grid-column: 2; font-size: 11px; color: var(--mj-text-muted, #6b7280); overflow-wrap: anywhere; }
        .config-empty { font-size: 12px; color: var(--mj-text-muted, #6b7280); }
        .work-tab-container {
            display: flex;
            flex-direction: column;
            height: 100%;
            min-height: 0;
            flex: 1;
        }
        .work-view-toolbar {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            padding: 8px 16px;
            border-bottom: 1px solid var(--mj-border-default, #e2e8f0);
            background: var(--mj-bg-surface, #ffffff);
        }
        .work-view-body {
            flex: 1 1 auto;
            min-height: 0;
            overflow: auto;
            display: flex;
            flex-direction: column;
        }
        .work-kanban-pane, .work-gantt-pane, .work-workspace-pane {
            padding: 16px 20px;
            height: 100%;
            box-sizing: border-box;
            flex: 1;
        }

        .home-search-bar {
            margin-bottom: 16px;
            position: relative;
        }
        .home-search-input {
            width: 100%;
            padding: 10px 14px 10px 38px;
            border-radius: 8px;
            border: 1px solid var(--mj-border-default, #e2e8f0);
            background: var(--mj-bg-surface, #ffffff);
            font-size: 13.5px;
            color: var(--mj-text-primary, #0f172a);
            box-sizing: border-box;
            outline: none;
            transition: border-color 0.15s ease;
        }
        .home-search-input:focus {
            border-color: var(--mj-brand-primary, #0076b6);
            box-shadow: 0 0 0 2px color-mix(in srgb, var(--mj-brand-primary, #0076b6) 20%, transparent);
        }
        .home-search-icon {
            position: absolute;
            left: 12px;
            top: 50%;
            transform: translateY(-50%);
            color: var(--mj-text-muted, #94a3b8);
            font-size: 14px;
        }

        .collab-loading-state {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100%;
            min-height: 400px;
        }
        .collab-error-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100%;
            min-height: 400px;
            gap: 12px;
            color: var(--mj-text-secondary, #64748b);
            padding: 40px;
            text-align: center;
        }
        .collab-error-state i {
            font-size: 32px;
            color: var(--mj-status-warning, #f59e0b);
        }
        .collab-error-state h3 {
            margin: 0;
            font-size: 16px;
            font-weight: 600;
            color: var(--mj-text-primary, #0f172a);
        }
        .collab-error-state p {
            margin: 0;
            font-size: 13.5px;
            max-width: 480px;
        }
        .no-person-state {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 48px 24px;
            text-align: center;
            color: var(--mj-text-muted, #64748b);
            gap: 8px;
        }
        .no-person-state i {
            font-size: 28px;
            color: var(--mj-text-muted, #94a3b8);
            margin-bottom: 8px;
        }
        .no-person-state h3 {
            margin: 0;
            font-size: 15px;
            font-weight: 600;
            color: var(--mj-text-primary, #0f172a);
        }
        .no-person-state p {
            margin: 0;
            font-size: 13px;
            max-width: 360px;
        }

        /* ── Dec 11 Consolidated Shell, Top Bar, Client Preview, Assistant, Docs, Work & Mobile ── */
        .shell-center-col {
            flex: 1 1 0;
            min-width: 0;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        .shell-workspace-body {
            flex: 1 1 0;
            min-width: 0;
            min-height: 0;
            display: flex;
            flex-direction: row;
            overflow: hidden;
            position: relative;
        }
        .collab-topbar {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 8px 16px;
            background: var(--mj-bg-surface);
            border-bottom: 1px solid var(--mj-border-default);
            z-index: 30;
            flex-wrap: wrap;
        }
        .topbar-left,
        .topbar-right {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
        }
        .topbar-jump-btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            height: 32px;
            padding: 0 10px;
            border-radius: var(--mj-radius-md);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface-sunken);
            color: var(--mj-text-secondary);
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 500;
            cursor: pointer;
        }
        .topbar-jump-btn:hover {
            border-color: var(--mj-border-strong);
            color: var(--mj-text-primary);
            background: var(--mj-bg-surface-hover);
        }
        .topbar-kbd {
            padding: 1px 5px;
            border-radius: var(--mj-radius-sm);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface);
            color: var(--mj-text-muted);
            font-family: var(--mj-font-family-mono);
            font-size: 11px;
            font-weight: 600;
        }
        .topbar-pill-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 32px;
            padding: 0 10px;
            border-radius: var(--mj-radius-md);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface);
            color: var(--mj-text-secondary);
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 600;
            cursor: pointer;
        }
        .topbar-pill-btn:hover {
            background: var(--mj-bg-surface-hover);
            color: var(--mj-text-primary);
        }
        .topbar-pill-btn.active {
            background: var(--mjc-private-bg);
            border-color: var(--mjc-private-border);
            color: var(--mjc-private-strong);
        }
        .client-preview-banner {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 8px 16px;
            background: var(--mjc-private-bg);
            border-bottom: 1px solid var(--mjc-private-border);
            color: var(--mjc-private-strong);
            font-size: 13px;
            font-weight: 600;
        }
        .client-preview-copy {
            display: inline-flex;
            align-items: center;
            gap: 8px;
        }
        .assistant-pill-btn {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            height: 34px;
            padding: 0 12px;
            border-radius: var(--mj-radius-full);
            border: 1px solid var(--mjc-private-border);
            background: var(--mjc-private-bg);
            color: var(--mjc-private-strong);
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 700;
            cursor: pointer;
        }
        .assistant-pill-btn:hover:not(:disabled) {
            background: color-mix(in srgb, var(--mjc-private) 18%, transparent);
        }
        .assistant-pill-btn.active {
            background: var(--mjc-private);
            border-color: var(--mjc-private);
            color: var(--mjc-on-private);
        }
        .assistant-pill-btn:disabled {
            opacity: 0.55;
            cursor: not-allowed;
        }
        .docs-editor-overlay {
            flex: 1 1 auto;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            background: var(--mj-bg-surface);
        }
        .profile-view-wrap {
            flex: 1 1 auto;
            min-height: 0;
            overflow: auto;
            background: var(--mj-bg-page);
        }
        .work-submode-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 10px 20px 0;
            flex-wrap: wrap;
        }
        .work-submode-group {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 3px;
            border-radius: var(--mj-radius-md);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface-sunken);
        }
        .work-submode-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 28px;
            padding: 0 10px;
            border-radius: var(--mj-radius-sm);
            border: 1px solid transparent;
            background: transparent;
            color: var(--mj-text-secondary);
            font-family: inherit;
            font-size: 12.5px;
            font-weight: 600;
            cursor: pointer;
        }
        .work-submode-btn.active {
            background: var(--mj-bg-surface);
            border-color: var(--mj-border-subtle);
            color: var(--mj-text-primary);
        }
        .work-priorities-pane {
            flex: 1 1 auto;
            min-height: 0;
            overflow: auto;
            padding: 14px 20px 24px;
        }
        .chat-dec11-wrap {
            flex: 1 1 auto;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        .chat-dec11-toolbar {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            padding: 8px 16px;
            border-bottom: 1px solid var(--mj-border-subtle);
            background: var(--mj-bg-surface-card);
        }
        .chat-dec11-readonly-wrap {
            flex: 0 0 auto;
            padding: 8px 16px 0;
        }
        .chat-dec11-body {
            flex: 1 1 0;
            min-height: 0;
            display: flex;
            flex-direction: row;
            overflow: hidden;
        }
        .chat-dec11-main {
            flex: 1 1 0;
            min-width: 0;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        .meetings-dec11-bar {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 8px 16px;
            border-bottom: 1px solid var(--mj-border-subtle);
            background: var(--mj-bg-surface-card);
            flex-wrap: wrap;
        }
        .meetings-dec11-sync-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 30px;
            padding: 0 11px;
            border-radius: var(--mj-radius-md);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface);
            color: var(--mj-text-primary);
            font-family: inherit;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }
        .meetings-dec11-sync-btn.is-synced {
            border-color: var(--mjc-ok-border);
            background: var(--mjc-ok-bg);
            color: var(--mj-status-success-text);
        }
        .meetings-dec11-body {
            flex: 1 1 0;
            min-height: 0;
            display: flex;
            flex-direction: row;
            overflow: hidden;
        }
        .meetings-dec11-rail-wrap {
            flex: 0 0 240px;
            border-right: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface);
            overflow-y: auto;
        }
        .meetings-dec11-stage {
            flex: 1 1 0;
            min-width: 0;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }
        .phone-nav {
            display: none;
        }
        .phone-more-menu {
            position: fixed;
            bottom: 62px;
            right: 10px;
            min-width: 180px;
            padding: 6px;
            border-radius: var(--mj-radius-lg);
            border: 1px solid var(--mj-border-default);
            background: var(--mj-bg-surface-elevated);
            box-shadow: var(--mj-shadow-lg);
            z-index: 90;
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
        .phone-more-item {
            display: flex;
            align-items: center;
            gap: 8px;
            width: 100%;
            padding: 8px 10px;
            border: 0;
            border-radius: var(--mj-radius-md);
            background: transparent;
            color: var(--mj-text-primary);
            font-family: inherit;
            font-size: 13px;
            font-weight: 500;
            text-align: left;
            cursor: pointer;
        }
        .phone-more-item:hover {
            background: var(--mj-bg-surface-hover);
        }
        @media (max-width: 768px) {
            :host {
                overflow-y: auto;
            }
            .mjc-shell {
                flex-direction: column;
                overflow-y: auto;
                overflow-x: hidden;
            }
            .mjc-shell > mjc-space-rail {
                width: 100%;
                height: auto;
                flex-shrink: 0;
            }
            .main {
                flex: 1 0 auto;
                overflow: visible;
            }
            .content-area {
                overflow: visible;
            }
            .collab-home-view {
                padding: 14px;
                height: auto;
                overflow-y: visible;
            }
            .home-header {
                padding: 16px;
                margin-bottom: 16px;
                gap: 14px;
            }
            .home-greeting {
                align-items: flex-start;
                gap: 12px;
            }
            .home-title {
                font-size: 18px;
            }
            .home-quick-stats {
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
            }
            .home-list-wrap {
                padding: 0 0 8px;
            }
            .spaces-directory-grid {
                grid-template-columns: 1fr;
                gap: 12px;
            }
            .section-title-row {
                flex-wrap: wrap;
                gap: 8px;
            }
            .collab-inbox-view,
            .collab-tasks-view,
            .collab-files-view {
                padding: 12px;
                gap: 12px;
                height: auto;
                overflow-y: visible;
            }
            .section-view-header {
                padding: 12px 14px;
                gap: 10px;
            }
            .inbox-content,
            .tasks-content,
            .files-content {
                padding: 12px;
            }
            .work-view-toolbar {
                justify-content: flex-start;
                padding: 8px 12px;
                flex-wrap: wrap;
                gap: 8px;
            }
            .work-kanban-pane,
            .work-gantt-pane,
            .work-workspace-pane {
                padding: 12px;
            }
            .config-card {
                margin: 12px;
                padding: 12px;
            }
            .config-grid {
                grid-template-columns: 1fr;
            }
        }
        @media (max-width: 719px) {
            .mjc-shell > mjc-space-rail,
            .mjc-shell mjc-space-tabs {
                display: none;
            }
            .mjc-shell {
                padding-bottom: 58px;
            }
            .phone-nav {
                display: grid;
                grid-auto-flow: column;
                grid-auto-columns: 1fr;
                position: fixed;
                left: 0;
                right: 0;
                bottom: 0;
                height: 58px;
                background: var(--mj-bg-surface);
                border-top: 1px solid var(--mj-border-default);
                z-index: 80;
            }
            .phone-nav-btn {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 2px;
                border: 0;
                background: transparent;
                color: var(--mj-text-secondary);
                font-family: inherit;
                font-size: 10.5px;
                font-weight: 600;
                cursor: pointer;
            }
            .phone-nav-btn.active {
                color: var(--mj-brand-primary);
            }
        }
    `],
    template: `
        <mj-page-layout>
            <mj-page-body [Padding]="false">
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
                } @else if (!hasAccess) {
                    <mjc-no-access [Seats]="seats" />
                } @else {
                    <div class="mjc-shell" [class.is-standalone]="isStandaloneMode">
                        @if (!isStandaloneMode) {
                            <mjc-space-rail
                                [ActiveNav]="activeView"
                                [Spaces]="visibleRailSpaces"
                                [ActiveSpaceId]="activeView === 'space' ? activeSpaceId : ''"
                                [MyTaskCount]="myTaskCount"
                                [InboxCount]="0"
                                [CanCreateSpace]="canCreateSpace && !isClientPreview"
                                (SpaceCreateRequested)="openNewSpaceDialog()"
                                (SpaceOpenRequested)="onSpaceOpenRequested($event)"
                                (SpaceToggleRequested)="onSpaceToggleRequested($event)"
                                (NavSelectRequested)="onNavSelectRequested($event)"
                                (JumpOpenRequested)="openQuickJump()"
                            />
                        }

                        <div class="shell-center-col">
                            <header class="collab-topbar" data-testid="collab-topbar">
                                <div class="topbar-left">
                                    <mjc-space-switcher-popover
                                        [Spaces]="switcherSpaces"
                                        [CurrentSpaceId]="activeView === 'space' ? activeSpaceId : null"
                                        [CurrentSpaceName]="activeView === 'space' ? (spaceTitle || activeApplicationName) : activeApplicationName"
                                        [HasHome]="true"
                                        [NeedsCount]="bellUnreadCount"
                                        [CanCreateSpace]="canCreateSpace && !isClientPreview"
                                        (SpaceSelected)="onSpaceOpenRequested($event)"
                                        (HomeRequested)="onBackToSpacesRequested()"
                                        (NeedsRequested)="onBackToSpacesRequested()"
                                        (NewSpaceRequested)="openNewSpaceDialog()"
                                    />

                                    <button
                                        type="button"
                                        class="topbar-jump-btn"
                                        data-testid="topbar-quick-jump-btn"
                                        aria-label="Quick jump and search"
                                        (click)="openQuickJump()"
                                    >
                                        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                                        <span>Jump…</span>
                                        <span class="topbar-kbd">⌘K</span>
                                    </button>
                                </div>

                                <div class="topbar-right">
                                    <mjc-notifications-bell-popover
                                        [GlobalNotify]="notificationPrefs.Enabled"
                                        [UnreadCount]="bellUnreadCount"
                                        [AllMarkedRead]="bellAllMarkedRead"
                                        [Items]="bellNotificationItems"
                                        [StatusSummary]="bellStatusSummary"
                                        (ItemSelected)="onBellItemSelected($event)"
                                        (MarkAllReadRequested)="onBellMarkAllRead()"
                                        (OpenAllNeeds)="onBackToSpacesRequested()"
                                        (OpenEmailSettings)="openUserProfile('notifications')"
                                    />

                                    <button
                                        type="button"
                                        class="topbar-pill-btn"
                                        [class.active]="activeView === 'profile'"
                                        data-testid="topbar-user-profile-btn"
                                        (click)="openUserProfile('privacy')"
                                    >
                                        <i class="fa-regular fa-circle-user" aria-hidden="true"></i>
                                        <span>User Profile</span>
                                    </button>

                                    <button
                                        type="button"
                                        class="topbar-pill-btn"
                                        [class.active]="isStandaloneMode"
                                        data-testid="topbar-standalone-btn"
                                        [attr.aria-pressed]="isStandaloneMode"
                                        (click)="toggleStandaloneMode()"
                                    >
                                        <i [class]="isStandaloneMode ? 'fa-solid fa-table-columns' : 'fa-solid fa-expand'" aria-hidden="true"></i>
                                        <span>{{ isStandaloneMode ? 'Show rail' : 'Standalone' }}</span>
                                    </button>

                                    @if (canSeeTeamSide && activeSpaceId) {
                                        <button
                                            type="button"
                                            class="topbar-pill-btn"
                                            [class.active]="isClientPreview"
                                            data-testid="topbar-view-as-client-btn"
                                            [attr.aria-pressed]="isClientPreview"
                                            (click)="toggleClientPreview()"
                                        >
                                            <i class="fa-regular fa-eye" aria-hidden="true"></i>
                                            <span>{{ isClientPreview ? 'Exit client view' : 'View as client' }}</span>
                                        </button>
                                    }
                                </div>
                            </header>

                            @if (isClientPreview) {
                                <div class="client-preview-banner" role="status" data-testid="client-preview-banner">
                                    <span class="client-preview-copy">
                                        <i class="fa-solid fa-eye" aria-hidden="true"></i>
                                        <span>Viewing as client — Team-only items, Settings, and write actions are hidden.</span>
                                    </span>
                                    <button
                                        type="button"
                                        mjButton
                                        Variant="outline"
                                        Size="sm"
                                        data-testid="exit-client-preview-btn"
                                        (click)="exitClientPreview()"
                                    >
                                        Exit client view
                                    </button>
                                </div>
                            }

                            <div class="shell-workspace-body">
                            <main class="main">
                            @switch (activeView) {
                                @case ('home') {
                                    <div class="collab-home-view">
                                        <header class="home-header">
                                            <div class="home-greeting">
                                                <div class="home-hero-icon">
                                                    <i class="fa-solid fa-shapes"></i>
                                                </div>
                                                <div class="home-hero-text">
                                                    <h1 class="home-title">Welcome to {{ activeApplicationName }}</h1>
                                                    <p class="home-subtitle">Unified spaces, documents, tasks, and communications across your teams and collaborators.</p>
                                                </div>
                                            </div>
                                            <div class="home-quick-stats">
                                                <div class="stat-pill" [mjClickable]="homeCountLabel('spaces')" (click)="onHomeSpacesRequested()">
                                                    <span class="stat-val">{{ activeSpacesCount }}</span>
                                                    <span class="stat-lbl">Active Spaces</span>
                                                </div>
                                                <div class="stat-pill" [class.active]="homeList === 'tasks'" [mjClickable]="homeCountLabel('tasks')" (click)="onHomeListRequested('tasks')">
                                                    <span class="stat-val">{{ homeCountValue('tasks') }}</span>
                                                    <span class="stat-lbl">Open Tasks</span>
                                                </div>
                                                <div class="stat-pill" [class.active]="homeList === 'approvals'" [mjClickable]="homeCountLabel('approvals')" (click)="onHomeListRequested('approvals')">
                                                    <span class="stat-val">{{ homeCountValue('approvals') }}</span>
                                                    <span class="stat-lbl">Invitations Waiting</span>
                                                </div>
                                                <div class="stat-pill" [mjClickable]="homeCountLabel('files')" (click)="onNavSelectRequested('files')">
                                                    <span class="stat-val">{{ homeCountValue('files') }}</span>
                                                    <span class="stat-lbl">Shared Files</span>
                                                </div>
                                                <div class="stat-pill" [class.active]="homeList === 'pins'" [mjClickable]="homePinsLabel" (click)="onHomeListRequested('pins')">
                                                    <span class="stat-val">{{ homePins.length }}</span>
                                                    <span class="stat-lbl">My Pins</span>
                                                </div>
                                            </div>
                                        </header>

                                        @if (homeList) {
                                            <div class="home-list-wrap">
                                                <mjc-home-list
                                                    [Id]="homeList"
                                                    [Title]="homeListTitle"
                                                    [Rows]="homeListRows"
                                                    [TotalCount]="homeListTotal"
                                                    [IsLoading]="isLoadingHomeList"
                                                    [ErrorMessage]="homeListError"
                                                    [EmptyMessage]="homeListEmpty"
                                                    (RowSelected)="onHomeRowSelected($event)"
                                                    (RetryRequested)="loadHomeLists()"
                                                    (CloseRequested)="closeHomeList()"
                                                />
                                            </div>
                                        }

                                        <div class="home-body">
                                            <section class="home-section">
                                                <div class="section-title-row">
                                                    <div class="section-title">
                                                        <i class="fa-solid fa-layer-group"></i>
                                                        <span>All spaces</span>
                                                    </div>
                                                    <span class="section-badge">{{ filteredSpaces.length }} spaces</span>
                                                </div>
                                                <div class="home-search-bar">
                                                    <i class="fa-solid fa-magnifying-glass home-search-icon"></i>
                                                    <input
                                                        type="text"
                                                        class="home-search-input"
                                                        [(ngModel)]="spaceSearchQuery"
                                                        placeholder="Search spaces by name, description, or type..."
                                                    />
                                                </div>
                                                @if (filteredSpaces.length === 0) {
                                                    @if (spaceSearchQuery) {
                                                        <mj-empty-state Icon="fa-solid fa-magnifying-glass" Title="No spaces match" Message="Try another search."></mj-empty-state>
                                                    } @else {
                                                        <mj-empty-state Icon="fa-solid fa-compass" Title="No spaces yet" Message="Spaces you belong to will appear here."></mj-empty-state>
                                                    }
                                                }
                                                <div class="spaces-directory-grid">
                                                    @for (space of filteredSpaces; track space.id) {
                                                        <div class="space-directory-card" [class.closed]="space.isClosed" [mjClickable]="space.name" (click)="onSpaceOpenRequested(space.id)">
                                                            <div class="card-top">
                                                                <mjc-type-tile
                                                                    [IconClass]="space.iconClass"
                                                                    [Color]="space.color"
                                                                    [ImageUrl]="space.imageUrl || null"
                                                                    [IsClosed]="space.isClosed"
                                                                    Size="lg"
                                                                ></mjc-type-tile>
                                                                <div class="space-type-badge">
                                                                    @if (space.parentName) {
                                                                        <span>{{ space.parentName }} / </span>
                                                                    }
                                                                    {{ space.type }}
                                                                </div>
                                                            </div>
                                                            <h3 class="space-name">
                                                                {{ space.name }}
                                                                @if (space.isClosed) {
                                                                    <i class="fa-solid fa-lock" title="Closed" aria-hidden="true"></i>
                                                                    <span class="visually-hidden">(closed)</span>
                                                                }
                                                            </h3>
                                                            @if (space.description) {
                                                                <p class="space-desc">{{ space.description }}</p>
                                                            }
                                                            <div class="space-footer">
                                                                <span class="open-link">
                                                                    <span>Open Space</span>
                                                                    <i class="fa-solid fa-arrow-right"></i>
                                                                </span>
                                                            </div>
                                                        </div>
                                                    }
                                                </div>
                                            </section>
                                        </div>
                                    </div>
                                }

                                @case ('inbox') {
                                    <div class="collab-inbox-view">
                                        <header class="section-view-header">
                                            <div class="header-icon-box inbox">
                                                <i class="fa-solid fa-inbox"></i>
                                            </div>
                                            <div>
                                                <h1 class="view-title">Inbox</h1>
                                                <p class="view-subtitle">Review and sign off on tasks and deliverables awaiting your approval.</p>
                                            </div>
                                        </header>
                                        <div class="inbox-content">
                                            @if (currentPersonId) {
                                                <bizapps-approval-inbox
                                                    [ApproverPersonID]="currentPersonId"
                                                />
                                            } @else {
                                                <div class="no-person-state">
                                                    <i class="fa-solid fa-user-slash"></i>
                                                    <h3>No Person Profile Linked</h3>
                                                    <p>Your user account is not linked to a Person profile in the system. Approval requests cannot be queried.</p>
                                                </div>
                                            }
                                        </div>
                                    </div>
                                }

                                @case ('tasks') {
                                    <div class="collab-tasks-view">
                                        <header class="section-view-header">
                                            <div class="header-icon-box tasks">
                                                <i class="fa-solid fa-list-check"></i>
                                            </div>
                                            <div>
                                                <h1 class="view-title">My Tasks &amp; Deliverables</h1>
                                                <p class="view-subtitle">Tasks assigned to you across all collaboration spaces and projects.</p>
                                            </div>
                                        </header>
                                        <div class="tasks-content">
                                            @if (currentPersonId) {
                                                <bizapps-my-tasks
                                                    [PersonID]="currentPersonId"
                                                    [Provider]="ProviderToUse"
                                                    [ShowCreateButton]="false"
                                                    (AfterTaskSelected)="onMyTaskSelected($event.ID)"
                                                    (TaskDoubleClicked)="onTaskDoubleClicked($event.ID)"
                                                />
                                            } @else {
                                                <div class="no-person-state">
                                                    <i class="fa-solid fa-user-slash"></i>
                                                    <h3>No Person Profile Linked</h3>
                                                    <p>Your user account is not linked to a Person profile in the system. Assigned tasks cannot be queried.</p>
                                                </div>
                                            }
                                        </div>
                                    </div>
                                }

                                @case ('files') {
                                    <div class="collab-files-view">
                                        <header class="section-view-header">
                                            <div class="header-icon-box files">
                                                <i class="fa-solid fa-folder-open"></i>
                                            </div>
                                            <div>
                                                <h1 class="view-title">Recent Files &amp; Documents</h1>
                                                <p class="view-subtitle">Access files, working papers, and reports shared across all spaces.</p>
                                            </div>
                                        </header>
                                        <div class="files-content">
                                            <mjc-space-library
                                                [TotalCount]="librarySharedCount"
                                                [SharedCount]="librarySharedCount"
                                                [TeamCount]="0"
                                                [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                [Collections]="libraryCollections"
                                                [SmartViews]="librarySmartViews"
                                                [Rows]="homeSharedRows"
                                                [SelectedRowId]="selectedItemId || ''"
                                                [ShowDrawer]="isDrawerOpen"
                                                [PreviewMeta]="previewMeta"
                                                [PreviewParagraphs]="previewParagraphs"
                                                [PreviewBandLabel]="previewBandLabel"
                                                [PreviewAudienceSub]="previewAudienceSub"
                                                [PreviewStaffAvatars]="previewStaffAvatars"
                                                [PreviewFlagTitle]="previewFlagTitle"
                                                [PreviewFlagDescription]="previewFlagDescription"
                                                [PreviewRecentUses]="previewRecentUses"
                                                [IsOpeningFile]="isOpeningFile"
                                                [OpeningLabel]="openingFileLabel"
                                                (RowSelectRequested)="onRowSelected($event)"
                                                (ShareRequested)="onShareRequested($event)"
                                                (CloseDrawerRequested)="onCloseDrawerRequested()"
                                                (OpenFileRequested)="onOpenFileRequested($event)"
                                            />
                                        </div>
                                    </div>
                                }

                                @case ('profile') {
                                    <div class="profile-view-wrap" data-testid="collab-profile-view">
                                        <mjc-user-profile
                                            [Profile]="userProfileState"
                                            [ActiveTab]="profileActiveTab"
                                            [SpaceOptions]="profileSpaceNotifyOptions"
                                            [OptedInTasks]="profileOptedInTasks"
                                            [ShowCloseButton]="true"
                                            (ActiveTabChange)="onProfileTabChanged($event)"
                                            (ProfileChanged)="onUserProfileChanged($event)"
                                            (SpaceNotifyToggled)="onProfileSpaceNotifyToggled($event)"
                                            (TaskNotifyMuted)="onProfileTaskNotifyMuted($event)"
                                            (CalendarPrefsChanged)="onProfileCalendarPrefsChanged($event)"
                                            (CloseRequested)="closeUserProfile()"
                                        />
                                    </div>
                                }

                                @default {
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
                                    <mjc-space-header
                                        [Breadcrumbs]="breadcrumbs"
                                        [TypeColor]="headerTypeColor"
                                        [TypeIconClass]="headerTypeIcon"
                                        [ImageUrl]="headerImageUrl"
                                        [Title]="spaceTitle"
                                        [TypeName]="spaceTypeName"
                                        [Status]="spaceStatus"
                                        [Subtitle]="spaceSubtitle"
                                        [BackgroundImageUrl]="headerBackgroundImageUrl"
                                        [Chips]="headerContributedChips"
                                        [ShowStar]="!!currentUser"
                                        [IsStarred]="isSpaceStarred"
                                        [StarBusy]="isTogglingStar"
                                        (BreadcrumbSelectRequested)="onBreadcrumbSelected($event)"
                                        (StarToggleRequested)="onStarToggle()"
                                    >
                                        <div actions class="row gap8">
                                            <mjc-audience-pill
                                                [StaffAvatars]="headerStaffAvatars"
                                                [OutsideAvatars]="headerOutsideAvatars"
                                                [TotalPeople]="headerTotalPeople"
                                                [Summary]="headerAudienceSummary"
                                            />
                                            @for (act of headerContributedActions; track act.key) {
                                                <button
                                                    type="button"
                                                    mjButton
                                                    [Variant]="act.primary ? 'primary' : 'secondary'"
                                                    Size="md"
                                                    [disabled]="!!act.disabled"
                                                    (click)="onHeaderActionClicked(act)"
                                                >
                                                    @if (act.icon) {
                                                        <i [class]="act.icon" aria-hidden="true"></i>
                                                    }
                                                    <span>{{ act.label }}</span>
                                                </button>
                                            }
                                            <button
                                                type="button"
                                                class="assistant-pill-btn"
                                                [class.active]="isAssistantPanelOpen"
                                                data-testid="header-space-assistant-btn"
                                                [disabled]="isAssistantDisabled"
                                                [title]="assistantDisabledTooltip || 'Open private 1:1 Space Assistant'"
                                                (click)="toggleAssistantPanel()"
                                            >
                                                <i class="fa-solid fa-sparkles" aria-hidden="true"></i>
                                                <span>Space Assistant · Only you</span>
                                            </button>
                                            @if (activeTab === 'Overview') {
                                                @if (effectiveCanInviteHere) {
                                                    <button mjButton Variant="secondary" Size="md" (click)="onInviteClicked()">
                                                        <i class="fa-solid fa-user-plus"></i>Invite
                                                    </button>
                                                }
                                                @if (effectiveCanAddHere && hasTab('Work')) {
                                                    <button mjButton Variant="primary" Size="md" (click)="onNewClicked()">
                                                        <i class="fa-solid fa-plus"></i>New
                                                    </button>
                                                }
                                            } @else if (effectiveCanAddHere && hasTab('Library') && !contributedTabComponent) {
                                                @if (activeTab === 'Library') {
                                                    <button
                                                        type="button"
                                                        mjButton
                                                        Variant="secondary"
                                                        Size="md"
                                                        data-testid="library-new-doc-btn"
                                                        [disabled]="isCreatingDoc"
                                                        (click)="onCreateNewDocClicked()"
                                                    >
                                                        <i class="fa-solid fa-file-circle-plus"></i>{{ isCreatingDoc ? 'Creating…' : 'New doc' }}
                                                    </button>
                                                }
                                                <button mjButton Variant="primary" Size="md" (click)="onUploadClicked()">
                                                    <i class="fa-solid fa-arrow-up-from-bracket"></i>Upload
                                                </button>
                                            }
                                        </div>
                                        <mjc-space-tabs
                                            [Tabs]="visibleTabs"
                                            [ActiveTab]="activeTab"
                                            (TabSelectRequested)="onTabSelectRequested($event)"
                                        />
                                    </mjc-space-header>

                                    <div class="content-area">
                                        @if (isLoadingSpace) {
                                            <mj-loading Text="Loading space..."></mj-loading>
                                        } @else if (isDocEditorOpen && activeDocModel) {
                                            <div class="docs-editor-overlay" data-testid="space-docs-editor-overlay">
                                                <mjc-mj-docs-editor
                                                    [Document]="activeDocModel"
                                                    [CanEdit]="effectiveCanContribute && !isSpaceClosed"
                                                    [IsClientPreview]="isClientPreview"
                                                    [CanShare]="effectiveCanShareItems && !isSpaceClosed"
                                                    [IsSaving]="isSavingDocVersion"
                                                    (CloseRequested)="closeDocEditor()"
                                                    (SaveNewVersion)="onSaveDocNewVersion($event)"
                                                    (ActiveAiVersionChanged)="onSetActiveAiDocVersion($event)"
                                                    (RollbackRequested)="onRollbackDocVersion($event)"
                                                    (ShareRequested)="onDocEditorShareRequested()"
                                                    (UnshareRequested)="onDocEditorUnshareRequested()"
                                                />
                                            </div>
                                        } @else {
                                        @if (activeTab === 'Overview' && spacePins.length > 0) {
                                            <div class="pinned-wrap">
                                                <mjc-pinned-strip [Pins]="spacePins" [Title]="pinnedLabel" (OpenRequested)="onPinOpen($event)" (UnpinRequested)="onUnpin($event)" />
                                            </div>
                                        }
                                        @if (contributedTabComponent; as tabComponent) {
                                            @if (activeTab === 'Meetings') {
                                                <div class="meetings-dec11-bar" data-testid="meetings-dec11-bar">
                                                    <button
                                                        type="button"
                                                        class="meetings-dec11-sync-btn"
                                                        [class.is-synced]="calendarPrefs.outlookConnected"
                                                        data-testid="meetings-outlook-sync-btn"
                                                        (click)="openUserProfile('integrations')"
                                                    >
                                                        <i [class]="calendarPrefs.outlookConnected ? 'fa-solid fa-circle-check' : 'fa-regular fa-calendar-plus'" aria-hidden="true"></i>
                                                        <span>{{ calendarPrefs.outlookConnected ? 'Outlook / Teams synced' : 'Connect Outlook / Teams' }}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        mjButton
                                                        Variant="flat"
                                                        Size="sm"
                                                        data-testid="meetings-rail-toggle-btn"
                                                        (click)="isMeetingRailOpen = !isMeetingRailOpen; RefreshView()"
                                                    >
                                                        <i class="fa-solid fa-sliders" aria-hidden="true"></i>
                                                        <span>{{ isMeetingRailOpen ? 'Hide filter rail' : 'Meeting filters' }}</span>
                                                    </button>
                                                </div>
                                            }
                                            <div class="meetings-dec11-body">
                                                @if (activeTab === 'Meetings' && isMeetingRailOpen) {
                                                    <div class="meetings-dec11-rail-wrap">
                                                        <mjc-meeting-rail
                                                            [Meetings]="meetingDrawerItems"
                                                            [ActiveFilter]="meetingRailFilter"
                                                            [SearchQuery]="meetingRailSearch"
                                                            [IsCalendarSynced]="calendarPrefs.outlookConnected"
                                                            [IsStaff]="effectiveCanSeeTeamSide"
                                                            [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                            [IsClientPreview]="isClientPreview"
                                                            [CanWrite]="effectiveCanContribute && !isSpaceClosed"
                                                            (FilterChanged)="meetingRailFilter = $event; RefreshView()"
                                                            (SearchQueryChanged)="meetingRailSearch = $event; RefreshView()"
                                                            (OpenIntegrations)="openUserProfile('integrations')"
                                                            (AskInGeneralRequested)="onOpenChatRequested()"
                                                        />
                                                    </div>
                                                }
                                                <div class="contributed-tab-stage meetings-dec11-stage" data-testid="contributed-tab-stage">
                                                    <ng-container
                                                        [mjcContributedTabHost]="tabComponent"
                                                        [TabInputs]="{ SpaceId: activeSpaceId, SpaceTypeCode: activeSpaceTypeCode, SpaceName: spaceTitle, CanSchedule: effectiveCanAddHere, CanSeeTeamSide: effectiveCanSeeTeamSide, CurrentUserId: currentUser?.ID || '', ExternalFilter: meetingRailFilter, ExternalSearchQuery: meetingRailSearch, UseExternalDrawer: true, DefaultBand: bandChoice?.start ?? typeDefaultBand ?? spaceAudienceBand, AllowedBands: bandChoice?.allowed ?? bothBands, OpenArtifact: openArtifactSlideoverBound }"
                                                        (CreateMeetingRequested)="onCreateSpaceMeeting($event.draft, $event.instance)"
                                                        (OpenMeetingChatRequested)="onOpenMeetingChat($event)"
                                                        (OpenMeetingRequested)="onOpenMeetingRecord($event)"
                                                        (OpenArtifactRequested)="onOpenArtifactRequested($event)"
                                                        (OpenTaskRequested)="onOpenMeetingFollowUpTask($event)"
                                                        (MeetingsChanged)="onTabMeetingsChanged($event)"
                                                        (MeetingDrawerRequested)="onTabMeetingDrawerRequested($event)"
                                                    ></ng-container>
                                                </div>
                                            </div>
                                        } @else {
                                        @switch (activeTab) {
                                            @case ('Overview') {
                                                <mjc-space-overview
                                                    #spaceOverview
                                                    [SpaceId]="activeSpaceId"
                                                    [ContributedCards]="overviewContributedCards"
                                                    [ShowLibraryLink]="hasTab('Library')"
                                                    [ShowChatLink]="hasTab('Chat')"
                                                    [HasSharedBand]="overviewHasSharedBand"
                                                    [CanUpload]="effectiveCanAddHere && hasTab('Library')"
                                                    [SpaceName]="spaceTitle"
                                                    [FirmName]="firmName"
                                                    [ClientOrgName]="clientOrgName"
                                                    [AudienceCount]="discussionAudienceCount"
                                                    [SharedAudienceCount]="headerTotalPeople"
                                                    [NeedsYouItems]="effectiveCanSeeTeamSide ? overviewNeedsYou : []"
                                                    [SharedItems]="overviewSharedItems"
                                                    [TeamItems]="effectiveCanSeeTeamSide ? overviewTeamItems : []"
                                                    [TeamTotalCount]="effectiveCanSeeTeamSide ? libraryTeamCount : 0"
                                                    [RoomMessages]="overviewRoomMessages"
                                                    [SubSpaces]="overviewSubSpaces"
                                                    [CanAddSubSpace]="canCreateSpace && !isSpaceClosed && !isClientPreview"
                                                    [CanStartConversation]="canStartConversation && !isSpaceClosed && !isClientPreview && hasTab('Chat')"
                                                    [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                    [AgentAvailable]="chatDefaultAgentId !== null"
                                                    [IsSubmittingAsk]="isSubmittingAsk"
                                                    [DiscussionBand]="effectiveChatAudienceBand"
                                                    [HasAbout]="hasDetails"
                                                    [AboutTitle]="aboutTitle"
                                                    (OpenLibraryRequested)="onOpenLibraryRequested()"
                                                    (UploadRequested)="onUploadClicked()"
                                                    (OpenChatRequested)="onOpenChatRequested()"
                                                    (ItemSelectRequested)="onItemSelected($event)"
                                                    (ShareRequested)="onShareRequested($event)"
                                                    (SubSpaceSelectRequested)="onSpaceOpenRequested($event.id)"
                                                    (NewSubSpaceRequested)="openNewSpaceDialog(activeSpaceId)"
                                                    (AskRequested)="onOverviewAskRequested($event)"
                                                    (NeedsYouActionRequested)="onNeedsYouAction($event)"
                                                >
                                                    <div mjcAbout style="display: contents">
                                                        @if (spaceDetails; as details) {
                                                            @if (detailsView; as view) {
                                                                <mjc-space-details-view [Record]="details.Leaf" [Presentation]="view.presentation" [Fields]="view.fields" [Component]="view.component" [FormSections]="view.formSections" [EditMode]="false" />
                                                            }
                                                        }
                                                    </div>
                                                </mjc-space-overview>
                                            }
                                            @case ('Library') {
                                                <mjc-space-library
                                                    [TotalCount]="visibleLibraryRows.length"
                                                    [SharedCount]="librarySharedCount"
                                                    [TeamCount]="effectiveCanSeeTeamSide ? libraryTeamCount : 0"
                                                    [Collections]="libraryCollections"
                                                    [SmartViews]="librarySmartViews"
                                                    [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                    [CanShareItems]="effectiveCanShareItems"
                                                    [ShowUploadDisclosure]="canAddHere"
                                                    [HasCustomDocsTab]="hasCustomDocsTab"
                                                    [SpaceName]="spaceTitle"
                                                    [DefaultUploadBand]="bandChoice?.start ?? typeDefaultBand ?? null"
                                                    [UploadMaxBytes]="uploadMaxBytes"
                                                    [AgentRetrieval]="spaceSettings.agentRetrieval || 'Included'"
                                                    [Rows]="visibleLibraryRows"
                                                    [SelectedRowId]="selectedItemId || ''"
                                                    [ShowDrawer]="isDrawerOpen"
                                                    [PreviewMeta]="previewMeta"
                                                    [PreviewParagraphs]="previewParagraphs"
                                                    [PreviewBandLabel]="previewBandLabel"
                                                    [PreviewAudienceSub]="previewAudienceSub"
                                                    [PreviewStaffAvatars]="previewStaffAvatars"
                                                    [PreviewFlagTitle]="previewFlagTitle"
                                                    [PreviewFlagDescription]="previewFlagDescription"
                                                    [PreviewRecentUses]="previewRecentUses"
                                                    [IsOpeningFile]="isOpeningFile"
                                                    [OpeningLabel]="openingFileLabel"
                                                    (RowSelectRequested)="onRowSelected($event)"
                                                    (ShareRequested)="onShareRequested($event)"
                                                    (CloseDrawerRequested)="onCloseDrawerRequested()"
                                                    (OpenFileRequested)="onOpenFileRequested($event)"
                                                />
                                            }
                                            @case ('Work') {
                                                <div class="work-tab-container">
                                                    <div class="work-submode-bar" data-testid="work-submode-bar">
                                                        <div class="work-submode-group" role="tablist" aria-label="Work tab views">
                                                            <button
                                                                type="button"
                                                                role="tab"
                                                                class="work-submode-btn"
                                                                [class.active]="workSubMode === 'tasks'"
                                                                [attr.aria-selected]="workSubMode === 'tasks'"
                                                                data-testid="work-submode-tasks"
                                                                (click)="setWorkSubMode('tasks')"
                                                            >
                                                                <i class="fa-solid fa-list-check" aria-hidden="true"></i>
                                                                <span>Tasks &amp; WBS</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                role="tab"
                                                                class="work-submode-btn"
                                                                [class.active]="workSubMode === 'priorities'"
                                                                [attr.aria-selected]="workSubMode === 'priorities'"
                                                                data-testid="work-submode-priorities"
                                                                (click)="setWorkSubMode('priorities')"
                                                            >
                                                                <i class="fa-solid fa-bullseye" aria-hidden="true"></i>
                                                                <span>Priorities &amp; OKRs</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                    @if (workSubMode === 'priorities') {
                                                        <div class="work-priorities-pane" data-testid="work-priorities-pane">
                                                            <mjc-space-priorities-okrs
                                                                [Metrics]="prioritiesWidgetModel.metrics"
                                                                [Priorities]="prioritiesWidgetModel.priorities"
                                                                [Tasks]="prioritiesWidgetModel.tasks"
                                                                [Deliverables]="spaceDeliverablesForOkrs"
                                                                [CurrentUserId]="currentUser?.ID ?? null"
                                                                [IsStaff]="effectiveCanSeeTeamSide"
                                                                [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                                [IsClientPreview]="isClientPreview"
                                                                [CanCreate]="effectiveCanContribute && !isSpaceClosed"
                                                                [CanEdit]="effectiveCanContribute && !isSpaceClosed"
                                                                [ReadOnly]="isSpaceClosed || !effectiveCanContribute"
                                                                [ShowViewModeToolbar]="false"
                                                                [ActiveViewMode]="'priorities'"
                                                                (ViewModeChanged)="onPrioritiesViewModeChanged($event)"
                                                                (KpiMetricCreated)="onPriorityKpiCreated($event)"
                                                                (KpiMetricUpdated)="onPriorityKpiUpdated($event)"
                                                                (PriorityCreated)="onPriorityCreated($event)"
                                                                (AddTaskForPriority)="onAddTaskForPriority($event)"
                                                                (DeliverableSignOffAction)="onDeliverableSignOffAction($event)"
                                                                (TaskCircleToggled)="onPriorityTaskToggled($event)"
                                                                (TaskNotifyToggled)="onPriorityTaskNotifyToggled($event)"
                                                                (TaskSelected)="onPriorityTaskSelected($event)"
                                                            />
                                                        </div>
                                                    } @else {
                                                        <div class="work-view-body work-workspace-pane">
                                                            <mjc-space-work-workspace
                                                                [SpaceId]="activeSpaceId"
                                                                [Provider]="ProviderToUse"
                                                                [PersonID]="currentPersonId || null"
                                                                [Tasks]="spaceWorkWidgetTasks"
                                                                [Dependencies]="spaceTaskDependencies"
                                                                [TaskBands]="spaceTaskBands"
                                                                [ExtraFilter]="taskScopeFilter"
                                                                [ParentTaskFilter]="taskScopeFilter"
                                                                [DefaultBand]="bandChoice?.start ?? typeDefaultBand ?? spaceAudienceBand"
                                                                [AllowedBands]="bandChoice?.allowed ?? bothBands"
                                                                [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                                [CanCreateTask]="!isSpaceClosed && effectiveCanContribute"
                                                                [ReadOnly]="isSpaceClosed || !effectiveCanContribute"
                                                                [ShowOpenForm]="effectiveCanSeeTeamSide"
                                                                [ShowTimeEffort]="effectiveCanSeeTeamSide"
                                                                [ViewMode]="workViewMode"
                                                                PreferenceKey="Collaboration.SpaceWork.ViewMode"
                                                                (ViewModeChange)="onWorkViewModeChanged($event)"
                                                                (TaskAdd)="onWorkspaceTaskAdd($event)"
                                                                (BeforeStatusChange)="onBeforeWorkStatusChange($event)"
                                                                (BeforeKanbanStatusChange)="onBeforeKanbanStatusChange($event)"
                                                                (TaskMutated)="onWorkspaceTaskMutated($event)"
                                                            />
                                                        </div>
                                                    }
                                                </div>
                                            }
                                            @case ('Chat') {
                                                <div class="chat-dec11-wrap" data-testid="chat-dec11-wrap">
                                                    <div class="chat-dec11-toolbar">
                                                        <button
                                                            type="button"
                                                            mjButton
                                                            Variant="outline"
                                                            Size="sm"
                                                            data-testid="chat-branch-trigger-btn"
                                                            [disabled]="!activeConversationId || !effectiveCanContribute || isSpaceClosed || isClientPreview"
                                                            (click)="openChatBranchDialog()"
                                                        >
                                                            <i class="fa-solid fa-code-branch" aria-hidden="true"></i>
                                                            <span>Follow up / Branch</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            mjButton
                                                            [Variant]="isChatFilesScopeOpen ? 'secondary' : 'outline'"
                                                            Size="sm"
                                                            data-testid="chat-files-scope-toggle-btn"
                                                            (click)="toggleChatFilesScopePanel()"
                                                        >
                                                            <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
                                                            <span>Files in scope ({{ chatScopedFiles.length }})</span>
                                                        </button>
                                                    </div>
                                                    @if (chatReadonlyBarState; as roState) {
                                                        <div class="chat-dec11-readonly-wrap">
                                                            <mjc-chat-readonly-bar
                                                                [State]="roState"
                                                                [SpaceName]="spaceTitle"
                                                                [CustomMessage]="roState === 'preview' ? '' : chatReadOnlyNote"
                                                                [ActionLabel]="roState === 'preview' ? 'Exit client view' : ''"
                                                                (ActionClicked)="exitClientPreview()"
                                                            />
                                                        </div>
                                                    }
                                                    <div class="chat-dec11-body">
                                                        <div class="chat-dec11-main">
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
                                                            />
                                                        </div>
                                                        @if (isChatFilesScopeOpen) {
                                                            <mjc-chat-files-scope-panel
                                                                [Files]="chatScopedFiles"
                                                                [ThreadBand]="effectiveChatAudienceBand"
                                                                [IsStaff]="effectiveCanSeeTeamSide"
                                                                [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                                [IsClientPreview]="isClientPreview"
                                                                [IsCollapsed]="false"
                                                                (FileSelected)="onScopedFileSelected($event)"
                                                                (CollapsedChanged)="isChatFilesScopeOpen = !$event; RefreshView()"
                                                            />
                                                        }
                                                    </div>
                                                </div>
                                            }
                                            @case ('Data') {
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
                                            }
                                            @case ('Notes') {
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
                                            }
                                            @case ('People') {
                                                <mjc-space-people
                                                    [Members]="spaceMembers"
                                                    [SpaceName]="spaceTitle"
                                                    [IsSendingInvite]="isSendingInvite"
                                                    [InviteOutcome]="inviteOutcome"
                                                    [RedemptionUrl]="inviteRedemptionUrl"
                                                    [CanInvite]="effectiveCanInviteHere"
                                                    [CanSeeTeamSide]="effectiveCanSeeTeamSide"
                                                    [RoleOptions]="grantableRoleOptions"
                                                    [CanManageSeats]="effectiveCanInviteHere"
                                                    [IsBusy]="isChangingSeat"
                                                    (InviteMemberRequested)="onInviteMember($event)"
                                                    (InviteOutcomeDismissed)="inviteOutcome = null; inviteRedemptionUrl = null"
                                                    (ApproveMemberRequested)="onApproveMember($event)"
                                                    (RemoveMemberRequested)="onRemoveMember($event)"
                                                    (ChangeRoleRequested)="onChangeMemberRole($event)"
                                                />
                                            }
                                            @case ('Settings') {
                                                <mjc-space-settings
                                                    [Settings]="spaceSettings"
                                                    [isSaving]="isSavingSettings"
                                                    [saveSuccessMessage]="settingsSaveSuccess"
                                                    [saveInfoMessage]="settingsInfoMessage"
                                                    [IsRootSpace]="!activeSpaceRecord?.ParentID"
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
                                                @if (settingsAccessNow.canEdit && spaceConfigurationFull; as configuration) {
                                                    <section class="config-card" aria-label="Grants, anchors and data reach">
                                                        <div class="config-title"><i class="fa-solid fa-diagram-project"></i> What this space is given</div>
                                                        <p class="config-sub">The grants, anchors and data reach in force here, resolved from the app, the type and the chain of spaces. A grant or anchor opens its record to edit it.</p>
                                                        <div class="config-grid">
                                                            <div class="config-col">
                                                                <div class="config-h">Grants</div>
                                                                @if (configurationGrants.length === 0) { <div class="config-empty">None.</div> }
                                                                @for (grant of configurationGrants; track grant.GrantID) {
                                                                    <div class="config-row" [mjClickable]="'Open grant ' + (grant.Label || grant.Kind)" (click)="openConfigurationRecord('MJ_BizApps_Collaboration: Space Grants', grant.GrantID)">
                                                                        <span class="config-kind">{{ grant.Kind }}</span>
                                                                        <span class="config-main">{{ grant.Label || grant.TargetRecordID }}</span>
                                                                        <span class="config-meta">{{ grant.Band }} · from the {{ grant.Level | lowercase }}</span>
                                                                    </div>
                                                                }
                                                            </div>
                                                            <div class="config-col">
                                                                <div class="config-h">Anchors</div>
                                                                @if (spaceAnchors.length === 0) { <div class="config-empty">None.</div> }
                                                                @for (anchor of spaceAnchors; track anchor.ID) {
                                                                    <div class="config-row" [mjClickable]="'Open anchor ' + anchor.Role" (click)="openConfigurationRecord('MJ_BizApps_Collaboration: Space Anchors', anchor.ID)">
                                                                        <span class="config-kind">{{ anchor.Role }}</span>
                                                                        <span class="config-main">{{ anchor.Entity }}</span>
                                                                        <span class="config-meta">{{ anchor.RecordID }}{{ anchor.IsPrimary ? ' · primary' : '' }}</span>
                                                                    </div>
                                                                }
                                                            </div>
                                                            <div class="config-col">
                                                                <div class="config-h">Data reach</div>
                                                                @if (configuration.DataReach.length === 0) { <div class="config-empty">None declared by the type.</div> }
                                                                @for (reach of configuration.DataReach; track $index) {
                                                                    <div class="config-row static">
                                                                        <span class="config-kind">{{ reach.Band }}</span>
                                                                        <span class="config-main">{{ reach.Entity }}</span>
                                                                        <span class="config-meta">{{ reach.Fields.length ? reach.Fields.length + ' field' + (reach.Fields.length === 1 ? '' : 's') : 'every field' }}</span>
                                                                    </div>
                                                                }
                                                            </div>
                                                        </div>
                                                    </section>
                                                }
                                            }
                                        }
                                        }
                                        }
                                    </div>
                                }
                            }
                        </main>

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
                        </div>

                        <nav class="phone-nav" aria-label="Mobile space navigation" data-testid="phone-nav">
                            @if (hasTab('Overview')) {
                                <button
                                    type="button"
                                    class="phone-nav-btn"
                                    [class.active]="activeView === 'space' && activeTab === 'Overview'"
                                    (click)="onPhoneNavSelect('Overview')"
                                >
                                    <i class="fa-solid fa-house-laptop" aria-hidden="true"></i>
                                    <span>Brief</span>
                                </button>
                            }
                            @if (hasTab('Library')) {
                                <button
                                    type="button"
                                    class="phone-nav-btn"
                                    [class.active]="activeView === 'space' && activeTab === 'Library'"
                                    (click)="onPhoneNavSelect('Library')"
                                >
                                    <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
                                    <span>Files</span>
                                </button>
                            }
                            @if (hasTab('Work')) {
                                <button
                                    type="button"
                                    class="phone-nav-btn"
                                    [class.active]="activeView === 'space' && activeTab === 'Work'"
                                    (click)="onPhoneNavSelect('Work')"
                                >
                                    <i class="fa-solid fa-list-check" aria-hidden="true"></i>
                                    <span>Tasks</span>
                                </button>
                            }
                            @if (hasTab('Chat')) {
                                <button
                                    type="button"
                                    class="phone-nav-btn"
                                    [class.active]="activeView === 'space' && activeTab === 'Chat'"
                                    (click)="onPhoneNavSelect('Chat')"
                                >
                                    <i class="fa-regular fa-comments" aria-hidden="true"></i>
                                    <span>Chat</span>
                                </button>
                            }
                            <button
                                type="button"
                                class="phone-nav-btn"
                                [class.active]="isAssistantPanelOpen"
                                [disabled]="isAssistantDisabled"
                                [title]="assistantDisabledTooltip || 'Open private 1:1 Space Assistant'"
                                (click)="toggleAssistantPanel()"
                            >
                                <i class="fa-solid fa-sparkles" aria-hidden="true"></i>
                                <span>Assistant</span>
                            </button>
                            <button
                                type="button"
                                class="phone-nav-btn"
                                data-testid="phone-nav-more-btn"
                                [class.active]="isPhoneMoreMenuOpen"
                                (click)="isPhoneMoreMenuOpen = !isPhoneMoreMenuOpen; RefreshView()"
                            >
                                <i class="fa-solid fa-ellipsis" aria-hidden="true"></i>
                                <span>More</span>
                            </button>
                        </nav>

                        @if (isPhoneMoreMenuOpen) {
                            <div class="phone-more-menu" role="menu" data-testid="phone-more-menu">
                                @if (hasTab('Meetings')) {
                                    <button type="button" role="menuitem" class="phone-more-item" (click)="onPhoneNavSelect('Meetings')">
                                        <i class="fa-regular fa-calendar" aria-hidden="true"></i>
                                        <span>Meetings</span>
                                    </button>
                                }
                                @if (hasTab('People')) {
                                    <button type="button" role="menuitem" class="phone-more-item" (click)="onPhoneNavSelect('People')">
                                        <i class="fa-solid fa-users" aria-hidden="true"></i>
                                        <span>People</span>
                                    </button>
                                }
                                @if (!isClientPreview && showsSettings) {
                                    <button type="button" role="menuitem" class="phone-more-item" (click)="onPhoneNavSelect('Settings')">
                                        <i class="fa-solid fa-gear" aria-hidden="true"></i>
                                        <span>Settings</span>
                                    </button>
                                }
                                <button type="button" role="menuitem" class="phone-more-item" (click)="isPhoneMoreMenuOpen = false; openUserProfile('privacy')">
                                    <i class="fa-regular fa-circle-user" aria-hidden="true"></i>
                                    <span>Profile</span>
                                </button>
                                <button type="button" role="menuitem" class="phone-more-item" (click)="isPhoneMoreMenuOpen = false; onBackToSpacesRequested()">
                                    <i class="fa-solid fa-house" aria-hidden="true"></i>
                                    <span>Home</span>
                                </button>
                            </div>
                        }

                        @if (taskEditorTaskId) {
                            <mj-dialog [Visible]="true" Title="Task details" [Width]="640" (Close)="closeTaskEditor()">
                                <bizapps-task-edit-panel
                                    [TaskID]="taskEditorTaskId"
                                    [AssigneeScope]="taskEditorScope"
                                    [ParentTaskFilter]="taskScopeFilter"
                                    (Saved)="onTaskEditorSaved()"
                                    (Cancel)="closeTaskEditor()"
                                />
                            </mj-dialog>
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
                                [InitialTitle]="chatBranchInitialTitle"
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
                                (CancelRequested)="onUploadDialogCancel()"
                                (SubmitRequested)="onUploadDialogSubmit($event)"
                            />
                        }

                        @if (isNewSpaceDialogOpen) {
                            <mjc-new-space-dialog
                                [Types]="newSpaceKinds"
                                [SelectedTypeId]="newSpaceTypeId"
                                [HasDetails]="!!newSpaceView"
                                [DetailsTitle]="newSpaceDetailsTitle"
                                [DetailsIncomplete]="newSpaceDetailsIncomplete"
                                [IsSubmitting]="isCreatingSpace"
                                [ErrorMessage]="newSpaceError"
                                [ParentName]="newSpaceParentName"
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
                        }

                        @if (isNewConversationDialogOpen) {
                            <mjc-new-conversation-dialog
                                [SpaceName]="spaceTitle"
                                [AllowedKinds]="canStartConversationKinds"
                                [IsSubmitting]="isCreatingConversation"
                                [Tasks]="workstreamTaskOptions"
                                [Files]="workstreamFileOptions"
                                (CancelRequested)="closeNewConversationDialog()"
                                (SubmitRequested)="onSubmitNewConversation($event)"
                            />
                        }

                        <mjc-artifact-slideover
                            [IsOpen]="isArtifactSlideoverOpen"
                            [ArtifactId]="activeArtifactSlideoverId"
                            [VersionNumber]="activeArtifactSlideoverVersion"
                            [Title]="activeArtifactSlideoverTitle"
                            [CurrentUser]="currentUser"
                            [CanEdit]="activeArtifactSlideoverCanEdit"
                            [CanShare]="activeArtifactSlideoverCanShare"
                            (Closed)="closeArtifactSlideover()"
                            (ArtifactSelected)="onArtifactSlideoverSelected($event)"
                            (OpenEntityRecordRequested)="onArtifactSlideoverOpenEntityRecord($event)"
                        />
                    </div>
                }
            </mj-page-body>
        </mj-page-layout>
    `,
})
@RegisterClass(BaseResourceComponent, 'CollaborationSectionResource')
export class CollaborationSectionResource extends BaseResourceComponent implements OnInit, OnDestroy {
    public isLoading = true;
    public hasAccess = false;
    public seats: { spaceName: string; status: string }[] = [];

    // Query parameters state
    public activeView = 'space';
    public activeSpaceId = '';
    public activeTab = 'Overview';
    @ViewChild('spaceOverview') public spaceOverviewComponent?: CollabSpaceOverviewComponent;

    public selectedItemId: string | null = null;
    public isDrawerOpen = false;
    public isShareDialogOpen = false;
    public isUploadDialogOpen = false;
    public isArtifactSlideoverOpen = false;
    public activeArtifactSlideoverId: string | null = null;
    public activeArtifactSlideoverVersion: number | undefined = undefined;
    public activeArtifactSlideoverTitle = '';
    public activeArtifactSlideoverCanEdit = false;
    public activeArtifactSlideoverCanShare = false;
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

    /** Opens an `MJ: Artifacts` record in Collaboration's in-place right-hand slide-over without altering the host route. */
    public openArtifactSlideover(request: string | SpaceArtifactOpenRequest): void {
        const normalized = normalizeArtifactOpenRequest(request);
        if (!normalized) return;
        this.activeArtifactSlideoverId = normalized.artifactId;
        this.activeArtifactSlideoverVersion = normalized.versionNumber;
        this.activeArtifactSlideoverTitle = normalized.title ?? '';
        this.activeArtifactSlideoverCanEdit = normalized.canEdit === true;
        this.activeArtifactSlideoverCanShare = normalized.canShare === true;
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
        this.activeArtifactSlideoverTitle = '';
        this.activeArtifactSlideoverCanEdit = false;
        this.activeArtifactSlideoverCanShare = false;
        this.RefreshView();
    }

    public onArtifactSlideoverSelected(artifactId: string): void {
        const cleanId = (artifactId ?? '').trim();
        if (!cleanId) return;
        this.activeArtifactSlideoverId = cleanId;
        this.activeArtifactSlideoverVersion = undefined;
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
            if (resolved) {
                choice = uploadBandChoice(type?.DefaultBand ?? null, resolved.role.canSeeTeamBand, resolved.role.canPromoteBand);
            }
        } catch (error) {
            // The page couldn't check: that is said as such, with a way to try again, and not as a person who has no seat
            lookup = 'failed';
            LogError(`Failed to resolve the caller's seat on space ${space.ID}: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (!isCurrent()) return;
        const offeredBefore = this.spaceOffersData(space.ID);
        this.bandChoice = choice;
        this.callerSeat = resolved;
        this.seatLookup = lookup;
        this.typeDefaultBand = type?.DefaultBand ?? null;
        this.grantableRoleOptions = resolved ? grantableRoles(CollaborationEngineBase.Instance.SpaceRoleTypes, resolved.role) : [];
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
    public isCreatingConversation = false;
    public composerDraft: string | null = null;
    public chatAgentReplyMode: AgentReplyMode = 'MentionOnly';
    public chatAllowedAgentIds: readonly string[] = [];
    public chatDecisionRoutingAvailable = false;
    public chatDefaultAgentId: string | null = null;
    public chatDefaultAgentName: string | null = null;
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
            case 'Library': return this.libraryTotalCount;
            case 'Work': return this.taskCount;
            case 'Chat': return this.spaceConversations.length;
            case 'People': return this.headerTotalPeople;
            default: return 0;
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
        void SpaceComingUpCardComponent;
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
    /** The seats that reach the space shown, each with its role's flags: who a task here may be given to. */
    private memberSeats: AssignableSeat[] = [];
    /** The task the details dialog edits after New files it, and the People its assignee picker may offer. */
    public taskEditorTaskId: string | null = null;
    public taskEditorScope = '1 = 0';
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
                    const activeSpaceIds = this.rawSpaces.filter((s) => !s.ClosedAt).map((s) => s.ID);
                    this.homeAgendaItems = activeSpaceIds.length > 0
                        ? await collectSpaceAgendaItems({
                              spaceIds: activeSpaceIds,
                              viewerId: this.currentUser?.ID ?? '',
                              provider: this.RunViewToUse,
                          })
                        : [];
                } catch {
                    this.homeAgendaItems = [];
                }
                if (token !== this.homeListLoadToken) return;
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
        return this.rawSpaces.find(s => UUIDsEqual(s.ID, this.activeSpaceId));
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
        if (!this.currentUser) return false;
        if (this.callerSeat) return this.callerSeat.role.canContribute;
        const currentUserId = this.currentUser.ID;
        const member = this.spaceMembers.find(m => UUIDsEqual(m.userId, currentUserId));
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

    public get taskScopeFilter(): string {
        if (!this.spaceTasks || this.spaceTasks.length === 0) {
            return '1 = 0';
        }
        const ids = this.spaceTasks.map(t => `'${t.id}'`).join(',');
        return `(ID IN (${ids}) OR RootParentID IN (${ids}))`;
    }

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

            // Load Spaces
            const spacesRes = await rv.RunView<RawSpaceRecord>({
                EntityName: 'MJ_BizApps_Collaboration: Spaces',
                ResultType: 'simple',
                MaxRows: 100,
            });

            if (spacesRes?.Success) {
                if (spacesRes.Results && spacesRes.Results.length > 0) {
                    this.hasAccess = true;
                    this.loadErrorMessage = '';
                    this.rawSpaces = spacesRes.Results;
                    this.primeEngineSpacesCache();
                    this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
                    void this.loadHomeCounts();
                    // The pins count is the viewer's own list, read here so Home shows it before the list is opened
                    void this.loadHomePins();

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
                    await this.loadOwnSeats(rv);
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
        this.activeMeetingDrawerItem = null;
        this.meetingDrawerItems = [];
        this.isMeetingRailOpen = true;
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

        if (tabId === 'Settings' && !UUIDsEqual(this.loadedAnchorsForSpace ?? '', spaceId)) {
            this.loadedAnchorsForSpace = spaceId;
            void this.loadSpaceAnchors(spaceId, isCurrent).then(() => {
                if (isCurrent()) this.RefreshView();
            });
        }

        if (tabId === 'Work' && !UUIDsEqual(this.loadedWorkHeavyForSpace ?? '', spaceId)) {
            if (this.cachedTaskRowsForSpace && UUIDsEqual(this.cachedTaskRowsForSpace.spaceId, spaceId)) {
                this.loadedWorkHeavyForSpace = spaceId;
                void this.hydrateWorkHeavyDetails(spaceId, this.cachedTaskRowsForSpace.taskItemMap, this.cachedTaskRowsForSpace.tasks, isCurrent);
            }
        }

        if (tabId === 'Work' && this.workSubMode === 'priorities' && !UUIDsEqual(this.loadedPrioritiesForSpace ?? '', spaceId)) {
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

    private async addPin(target: { Kind: 'Record' | 'Grant'; TargetEntityID: string | null; TargetRecordID: string | null; GrantID: string | null }): Promise<void> {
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
        } catch (err) {
            SharedService.Instance.CreateSimpleNotification(err instanceof Error ? err.message : String(err), 'error', 6000);
        } finally {
            this.RefreshView();
        }
    }

    private async removePin(pinId: string): Promise<void> {
        const spaceId = this.activeSpaceId;
        try {
            const md = new Metadata();
            const pin = await md.GetEntityObject<mjBizAppsCollaborationSpaceMemberPinEntity>('MJ_BizApps_Collaboration: Space Member Pins');
            if (!(await pin.Load(pinId))) throw new Error('The pin could not be loaded.');
            if (!(await pin.Delete())) throw new Error(pin.LatestResult?.CompleteMessage || 'The pin was not removed.');
            this.homePins = this.homePins.filter((p) => !UUIDsEqual(p.id, pinId));
            if (UUIDsEqual(this.activeSpaceId, spaceId)) await this.loadSpacePins(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
        } catch (err) {
            SharedService.Instance.CreateSimpleNotification(err instanceof Error ? err.message : String(err), 'error', 6000);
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
                Fields: ['ID', 'SpaceID', 'ConversationID', 'Name', 'Subject', 'Kind', 'Status', '__mj_CreatedAt', '__mj_UpdatedAt'],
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
        if (hasPinsQuery && this.currentUser) {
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
        const pinsRes = hasPinsQuery
            ? (stage1Results[3] as { Success?: boolean; ErrorMessage?: string; Results?: PinRow[] } | undefined)
            : undefined;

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
        let tasksIdx = -1;
        let usersIdx = -1;
        let peopleIdx = -1;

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

        const stage2Results = stage2Queries.length > 0 ? await rv.RunViews(stage2Queries) : [];
        if (!isCurrent()) return;

        // 1. Hydrate Space Members FIRST so Overview messages get outside rings + photos on the single initial pass!
        const usersStage2 = usersIdx >= 0
            ? (stage2Results[usersIdx] as { Success?: boolean; Results?: Array<UserPhotoRow & { Email: string }> } | undefined)
            : undefined;
        const peopleStage2 = peopleIdx >= 0
            ? (stage2Results[peopleIdx] as { Success?: boolean; ErrorMessage?: string; Results?: Array<PersonPhotoRow & { Phone?: string | null }> } | undefined)
            : undefined;
        if (peopleIdx >= 0 && peopleStage2 && !peopleStage2.Success) {
            LogError(`Member photos from People could not be read: ${peopleStage2.ErrorMessage ?? 'unknown error'}`);
        }
        const personRows: Array<PersonPhotoRow & { Phone?: string | null }> = peopleStage2?.Success ? (peopleStage2.Results ?? []) : [];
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
        this.activeConversationId = chooseActiveConversation(chatEntries, pendingConvId)?.id ?? '';
        const activeConvItem = chatEntries.find(i => UUIDsEqual(i.id, this.activeConversationId));
        this.chatAudienceBand = activeConvItem && activeConvItem.band !== 'Team' ? 'Shared' : 'Team';
        if (this._pendingConvId === (pendingConvId ?? null)) this._pendingConvId = null;

        // 4. Hydrate lightweight Tasks from Stage-2 (deferring heavy WBS assignees & dependencies unless on Work tab!)
        const tasksStage2 = tasksIdx >= 0
            ? (stage2Results[tasksIdx] as { Success?: boolean; ErrorMessage?: string; Results?: RawTaskRow[] } | undefined)
            : undefined;
        this.applyLightweightTasks(spaceId, taskItems, tasksStage2);

        // 5. Load Overview messages ONCE (members are already loaded, so zero second pass needed!)
        if (this.activeConversationId) {
            await this.loadOverviewMessages(this.activeConversationId, isCurrent);
            if (!isCurrent()) return;
        } else {
            this.cachedOverviewDetails = null;
            this.overviewRoomMessages = [];
            this.clearConversationSourceReceipts();
        }

        // 6. Trigger lazy tab-specific heavy loaders ONLY if the user is currently on Work, Settings, Chat, or Notes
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

    private async loadSpaceConversations(spaceId: string, isCurrent: () => boolean, preferredConvId?: string): Promise<void> {
        if (!isValidUuid(spaceId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            const filter = this.isSpaceClosed
                ? `SpaceID = '${spaceId}' AND Status IN ('Active', 'Archived')`
                : `SpaceID = '${spaceId}' AND Status = 'Active'`;

            const spaceChatsRes = await rv.RunView<{
                ID: string;
                SpaceID: string;
                ConversationID: string;
                Name: string;
                Subject?: string | null;
                Kind: string;
                Status: string;
                __mj_CreatedAt: string;
                __mj_UpdatedAt: string;
            }>({
                EntityName: 'MJ_BizApps_Collaboration: Space Chats',
                ExtraFilter: filter,
                OrderBy: '__mj_UpdatedAt DESC',
                Fields: ['ID', 'SpaceID', 'ConversationID', 'Name', 'Subject', 'Kind', 'Status', '__mj_CreatedAt', '__mj_UpdatedAt'],
                ResultType: 'simple',
                MaxRows: 100,
            });

            if (!isCurrent()) return;
            let items: SpaceConversationItem[] = [];
            if (spaceChatsRes?.Success && spaceChatsRes.Results) {
                items = buildConversationEntries(spaceChatsRes.Results);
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

            this.activeConversationId = chooseActiveConversation(items, preferredConvId)?.id ?? '';

            const activeItem = items.find(i => UUIDsEqual(i.id, this.activeConversationId));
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
            (message) => parser.ToPlainText(message),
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
        let dependencies: TaskGanttDependencyInput[] = [];
        try {
            const [assignmentsRes, depsRes] = await rv.RunViews([
                {
                    EntityName: 'MJ_BizApps_Tasks: Task Assignments',
                    ExtraFilter: `TaskID IN (${quoted})`,
                    Fields: ['TaskID', 'AssigneeEntityID', 'AssigneeRecordID', 'Status', 'AssignedAt'],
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
                assignees = await this.resolveTaskAssigneeLabels(rv, (assignmentsRes.Results ?? []) as TaskAssignmentRow[]);
            } else if (assignmentsRes) {
                LogError(`Failed to load task assignments: ${assignmentsRes.ErrorMessage ?? 'unknown error'}`);
            }
        } catch (err) {
            LogError('Error loading work heavy details: ' + (err instanceof Error ? err.message : String(err)));
        }
        if (!isCurrent() || !UUIDsEqual(this.activeSpaceId, spaceId)) return;
        this.buildTaskModels(taskItemMap, tasks, assignees, dependencies);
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
        const mine = this.callerSeat?.role;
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

        this.memberSeats = reached.map(({ row: m, from }) => {
            const roleType = m.SpaceRoleTypeID ? CollaborationEngineBase.Instance.SpaceRoleTypeById(m.SpaceRoleTypeID) : null;
            return {
                userId: m.UserID,
                seatSpaceId: from.id,
                role: {
                    level: roleType?.Level ?? 0,
                    maxGrantableLevel: roleType?.MaxGrantableLevel ?? 0,
                    canInvite: !!roleType?.CanInvite,
                    canPromoteBand: !!roleType?.CanPromoteBand,
                    canSeeTeamBand: !!roleType?.CanSeeTeamBand,
                    isOwnerRole: !!roleType?.IsOwnerRole,
                    canContribute: !!roleType?.CanContribute,
                },
            };
        });

        const activeSpace = this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, spaceId)) ?? this.activeSpaceRecord;
        const spacePrivacyLevel: SpaceContactPrivacyLevel = isSpaceContactPrivacyLevel(
            activeSpace?.ContactPrivacyLevel,
        )
            ? activeSpace.ContactPrivacyLevel
            : 'Standard';
        const viewerUserId = this.currentUser?.ID ?? '';
        const viewerCanSeeTeamBand = this.effectiveCanSeeTeamSide;

        this.spaceMembers = reached.map(({ row: m, from, inherited, ownSeat }, _i, all) => {
            const name = m.User || 'Member';
            const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
            const roleType = m.SpaceRoleTypeID
                ? CollaborationEngineBase.Instance.SpaceRoleTypeById(m.SpaceRoleTypeID)
                : null;
            const roleCode = roleType?.Code || 'member';
            const canContribute = roleType ? roleType.CanContribute : false;
            const isSelf = Boolean(viewerUserId && UUIDsEqual(m.UserID, viewerUserId));
            const rawEmail = userEmailMap.get(m.UserID) ?? m.UserEmail ?? '';
            const rawPhone = m.UserID ? (userPhoneMap.get(NormalizeUUID(m.UserID)) ?? '') : '';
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
    }

    public onNewClicked(): void {
        if (!this.hasTab('Work')) return;
        this.onTabSelectRequested('Work');
    }

    public override ngOnInit(): void {
        super.ngOnInit();
        this.isStandaloneMode = readStandaloneModePreference(UserInfoEngine.Instance);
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
        }

        if (params['tab']) {
            this.activeTab = tabIdFromUrl(params['tab']);
        }

        if (params['conv'] && isValidUuid(params['conv'])) {
            const prevConvId = this.activeConversationId;
            this._pendingConvId = params['conv'];
            const match = this.spaceConversations.find(c => UUIDsEqual(c.id, params['conv']));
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
        const targetSpaceId = requestedSpace && this.rawSpaces.some(s => UUIDsEqual(s.ID, requestedSpace))
            ? requestedSpace
            : (this._loadedSpaceId && this.rawSpaces.some(s => UUIDsEqual(s.ID, this._loadedSpaceId))
                ? this._loadedSpaceId
                : this.rawSpaces[0]?.ID);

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
            this.selectedItemId = params['item'];
            this.isDrawerOpen = true;
            void this.showPreviewFor(params['item']);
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
        if (tabId === 'Settings' && !this.showsSettings) {
            tabId = 'Overview';
            SharedService.Instance.CreateSimpleNotification('You do not have permission to configure this space.', 'warning', 3000);
        }
        this.setTab(tabId);
        if (this.activeTab === 'Notes' && this.activeSpaceId) {
            void this.loadSpaceNotes(this.activeSpaceId, this.currentSelection());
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
            this.UpdateQueryParams({ workView: mode });
            this.RefreshView();
        }
    }

    public async onWorkspaceTaskAdd(event: SpaceWorkQuickAddEvent): Promise<void> {
        await this.onCreateTask({
            name: event.Title,
            band: event.Band,
            priority: event.Priority,
        });
    }

    public async onWorkspaceTaskMutated(_taskId: string): Promise<void> {
        if (!this.activeSpaceId) return;
        await this.loadSpaceTasks(this.activeSpaceId, this.currentSelection());
        this.RefreshView();
    }

    public onTaskDoubleClicked(taskId: string): void {
        if (!taskId) return;
        SharedService.Instance.OpenEntityRecord('MJ_BizApps_Tasks: Tasks', CompositeKey.FromID(taskId));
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
        if (this.canSeeTeamSide) {
            SharedService.Instance.OpenEntityRecord('MJ_BizApps_Tasks: Tasks', CompositeKey.FromID(cleanId));
        }
        this.RefreshView();
    }

    public async onCreateSpaceMeeting(draft: NewSpaceMeetingDraft, instance: ContributedMeetingTabInstance | null): Promise<void> {
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        try {
            let resolvedJoinUrl = draft.VideoJoinURL || null;
            if (!resolvedJoinUrl && this.calendarPrefs.outlookConnected && this.calendarPrefs.teamsAutoLink && this.currentUser) {
                try {
                    const provisioned = await invokeCollaborationCalendarOperation<
                        ProvisionMeetingJoinLinkInput,
                        ProvisionMeetingLinkResult
                    >(
                        PROVISION_MEETING_JOIN_LINK_OPERATION_KEY,
                        {
                            SpaceID: spaceId,
                            MeetingTitle: draft.Name,
                            StartsAtIso: draft.StartsAt,
                            EndsAtIso: draft.EndsAt,
                        },
                        this.ProviderToUse,
                        this.currentUser,
                    );
                    if (provisioned?.joinUrl) {
                        resolvedJoinUrl = provisioned.joinUrl;
                    }
                } catch (provErr) {
                    LogError(
                        'Teams auto-link provisioning fallback to manual/.ics: ' +
                            (provErr instanceof Error ? provErr.message : String(provErr)),
                    );
                }
            }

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
                Visibility: draft.Visibility,
            });
            if (!res.Success) {
                const msg = res.ErrorMessage || 'Could not schedule the meeting.';
                LogError('Failed to create space meeting: ' + msg);
                instance?.failSchedule?.(msg);
                this.RefreshView();
                return;
            }
            instance?.completeSchedule?.();
            SharedService.Instance.CreateSimpleNotification(`"${draft.Name}" scheduled.`, 'info', 3000);
            if (isCurrent()) {
                await instance?.loadForSpace?.(spaceId);
                await this.loadSpaceItems(spaceId, isCurrent);
                this.RefreshView();
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error creating space meeting: ' + msg);
            instance?.failSchedule?.(msg);
            this.RefreshView();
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
        this.librarySpaceIdLoaded = null;
        const item = this.spaceConversations.find(c => UUIDsEqual(c.id, convId));
        // A conversation the list doesn't hold says nothing of its band: the band stays what it was
        if (item) this.chatAudienceBand = item.band === 'Team' ? 'Team' : 'Shared';
        this.setTab('Chat');
        this.UpdateQueryParams({ view: 'space', tab: this.activeTab.toLowerCase(), conv: convId });
        void this.loadOverviewMessages(convId, this.currentSelection());
        void this.loadSpaceChatHostRules(this.activeSpaceId, convId);
        void this.loadConversationSourceReceipts(this.activeSpaceId, convId, this.currentSelection());
        this.syncStateWithAgent();
        this.RefreshView();
    }

    public onBackToSpacesRequested(): void {
        this.activeView = 'home';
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
    private async showPreviewFor(itemId: string): Promise<void> {
        const isLatest = this.previewReads.Begin();
        this.previewRecentUses = [];
        const row = this.libraryRows.find((r) => UUIDsEqual(r.id, itemId));
        this.previewMeta = row ? `${row.folder} · ${row.who}, ${row.when}` : '';
        this.previewBandLabel = row?.band === 'Team' ? 'Team only' : 'Shared';
        this.previewAudienceSub = row?.band === 'Team'
            ? 'Only the team can see this'
            : `${this.headerTotalPeople} ${this.headerTotalPeople === 1 ? 'person' : 'people'} can see this`;
        if (!row || !isValidUuid(itemId)) return;
        try {
            const rv = new RunView(this.RunViewToUse);
            await guardedLoad(
                () => isLatest() && !!this.selectedItemId && UUIDsEqual(this.selectedItemId, itemId),
                async () => {
                    const res = await rv.RunView<{ ID: string; UserID: string; User?: string; UsedAt: string; Kind: string }>({
                        EntityName: 'MJ_BizApps_Collaboration: Item Uses',
                        ExtraFilter: `ItemID = '${itemId}'`,
                        OrderBy: 'UsedAt DESC',
                        ResultType: 'simple',
                        MaxRows: 5,
                    });
                    if (!res.Success) LogError(`Failed to load the recent use of item ${itemId}: ${res.ErrorMessage ?? 'unknown error'}`);
                    return res;
                },
                (res) => {
                    if (!res.Success) return;
                    this.previewRecentUses = (res.Results ?? []).map((use) => ({
                        id: use.ID,
                        text: `${this.currentUser && UUIDsEqual(use.UserID, this.currentUser.ID) ? 'You' : (use.User || 'Someone')} opened this`,
                        timestamp: formatDateTime(use.UsedAt),
                    }));
                    this.RefreshView();
                },
            );
        } catch (err) {
            LogError(`Error loading the recent use of item ${itemId}: ${err instanceof Error ? err.message : String(err)}`);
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
            void this.openSpaceDocEditor(targetItem);
            void this.recordSpaceItemOpen(targetItem.id);
            return;
        }
        if (targetItem.artifactId) {
            this.openArtifactSlideover({ artifactId: targetItem.artifactId, title: targetItem.name });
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

    public async onShareCompleted(result: { applyFixes: boolean; notify: boolean }): Promise<void> {
        this.isShareDialogOpen = false;
        const targetItemId = this.shareDialogItemId;
        if (!targetItemId) {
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
                if (!applied?.Success) {
                    const err = 'Failed to apply Share Check and promote document.';
                    LogError(err);
                    SharedService.Instance.CreateSimpleNotification(err, 'error', 5000);
                    return;
                }
                const summary =
                    applied.RedactionsApplied > 0
                        ? `Shared with ${applied.RedactionsApplied} redaction${applied.RedactionsApplied === 1 ? '' : 's'} applied (v${applied.VersionNumber})${result.notify ? ' and participants notified.' : ' without notifying participants.'}`
                        : result.notify
                          ? 'Document shared and participants notified.'
                          : 'Document shared without notifying participants.';
                SharedService.Instance.CreateSimpleNotification(summary, 'success', 4000);
            } else {
                const md = this.ProviderToUse;
                const spaceItem = await md.GetEntityObject<mjBizAppsCollaborationSpaceItemEntity>('MJ_BizApps_Collaboration: Space Items', this.currentUser || undefined);
                if (await spaceItem.Load(targetItemId)) {
                    spaceItem.Band = 'Shared';
                    spaceItem.PromotedAt = new Date();
                    spaceItem.PromotedByUserID = md.CurrentUser?.ID || null;
                    const saved = await spaceItem.Save();
                    if (!saved) {
                        const err = spaceItem.LatestResult?.CompleteMessage || 'Failed to promote item to shared';
                        LogError('Failed to promote space item: ' + err);
                        SharedService.Instance.CreateSimpleNotification(err, 'error', 5000);
                        return;
                    }
                    const summary = result.notify
                        ? 'Shared item with space and notified participants.'
                        : 'Shared item with space without notifying participants.';
                    SharedService.Instance.CreateSimpleNotification(summary, 'success', 4000);
                } else {
                    const err = 'Failed to load space item to promote to shared';
                    LogError(err);
                    SharedService.Instance.CreateSimpleNotification(err, 'error', 5000);
                    return;
                }
            }
            if (result.notify && this.activeSpaceId && this.currentUser) {
                void invokeCollaborationRemoteOperation<PublishSpaceNoticeEventInput, PublishSpaceNoticeEventResult>(
                    PUBLISH_SPACE_NOTICE_EVENT_OPERATION_KEY,
                    {
                        SpaceID: this.activeSpaceId,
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
            SharedService.Instance.CreateSimpleNotification('Failed to share item: ' + errMsg, 'error', 5000);
            return;
        }

        const item = this.libraryRows.find((r) => UUIDsEqual(r.id, targetItemId));
        if (item) {
            item.band = 'Shared';
            item.flagCount = undefined;
        }
        await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        if (this.isDocEditorOpen && this.activeDocSpaceItemId && UUIDsEqual(this.activeDocSpaceItemId, targetItemId)) {
            const updatedRow = this.libraryRows.find((r) => UUIDsEqual(r.id, targetItemId));
            if (updatedRow) {
                await this.openSpaceDocEditor(updatedRow);
            }
        }
        this.RefreshView();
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

    public onUploadClicked(): void {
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
                if (stillHere) {
                    this.isUploadDialogOpen = false;
                    await this.loadSpaceItems(spaceId, () => UUIDsEqual(this.activeSpaceId, spaceId));
                    SharedService.Instance.CreateSimpleNotification('File uploaded successfully.', 'info', 3000);
                } else {
                    // The person has moved on: the file went where they chose it, and the notice says where. Their dialog is theirs.
                    SharedService.Instance.CreateSimpleNotification(`File uploaded to ${spaceName}.`, 'info', 4000);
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
        try {
            this.canCreateSpace = !!this.currentUser && this.mayAdministerSpaces
                && !!this.ProviderToUse.EntityByName('MJ_BizApps_Collaboration: Spaces')?.GetUserPermisions(this.currentUser).CanCreate;
        } catch (err) {
            this.logOnce('create-space', `Could not check the right to create a space: ${err instanceof Error ? err.message : String(err)}`);
            this.canCreateSpace = false;
        }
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
        const kinds = newSpaceKinds(CollaborationEngineBase.Instance.SpaceTypes);
        const parent = parentId ? this.rawSpaces.find((sp) => UUIDsEqual(sp.ID, parentId)) : undefined;
        if (parentId && !parent) {
            SharedService.Instance.CreateSimpleNotification('The parent space could not be read.', 'warning', 3000);
            return;
        }
        const parentType = parent ? CollaborationEngineBase.Instance.SpaceTypeById(parent.SpaceTypeID) : undefined;
        this.newSpaceParentId = parent ? parent.ID : null;
        this.newSpaceParentName = parent ? parent.Name : '';
        this.newSpaceKinds = parent ? subSpaceKinds(kinds, parentType?.Configuration ?? null) : kinds;
        this.resetNewSpace();
        this.isNewSpaceDialogOpen = true;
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
                parentId: this.newSpaceParentId,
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
            SharedService.Instance.CreateSimpleNotification(`${payload.name} created.`, 'info', 3000);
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
        CollaborationEngineBase.Instance.InvalidateSpaceCache();
        this.primeEngineSpacesCache();
        this.spaces = this.buildSpaceRailNodes(this.rawSpaces);
    }

    public openNewConversationDialog(): void {
        if (!this.hasTab('Chat')) return;
        if (!this.canStartConversation) {
            SharedService.Instance.CreateSimpleNotification('You do not have permission to start conversations in this space.', 'warning', 3000);
            return;
        }
        this.isNewConversationDialogOpen = true;
        this.RefreshView();
    }

    public closeNewConversationDialog(): void {
        this.isNewConversationDialogOpen = false;
        this.RefreshView();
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

            if (res.ConversationID && payload.kind === 'Topic' && payload.linkedAction) {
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

            SharedService.Instance.CreateSimpleNotification('Conversation created.', 'info', 3000);
            this.isNewConversationDialogOpen = false; // closed either way: it must not stay open over the next space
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

    private async loadSpaceChatHostRules(spaceId: string, conversationId?: string): Promise<void> {
        // Rules for a space the person has left must not replace the rules of the one shown now
        if (!UUIDsEqual(spaceId, this.activeSpaceId)) return;
        const requestId = ++this.hostRulesRequestId;
        // Reset to safe defaults first
        this.chatAgentReplyMode = 'MentionOnly';
        this.chatAllowedAgentIds = [];
        this.chatDecisionRoutingAvailable = false;
        this.chatDefaultAgentId = null;
        this.chatDefaultAgentName = null;
        this.chatAgentHistoryFrom = null;
        this.chatMentionPeople = [];
        this.canStartConversation = false;
        this.canStartConversationKinds = [];

        if (!isValidUuid(spaceId)) return;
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
            if (UUIDsEqual(targetSpaceId, this.activeSpaceId)) {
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

    /**
     * Opens the task details dialog on a task just filed here, so its description, due date and assignees can be set in one go.
     * The assignee picker is scoped to the people the server would accept: every seat that reaches this space, put through the
     * assignment rule for the task's band, then mapped to their People records. A failed read scopes the picker to nobody.
     */
    public async openTaskEditor(taskId: string, band: SpaceBand): Promise<void> {
        const spaceId = this.activeSpaceId;
        const space = this.activeSpaceRecord as (RawSpaceRecord & { AllowParentAssignees?: boolean | null }) | null;
        const allowParentAssignees = space?.AllowParentAssignees === undefined || space?.AllowParentAssignees === null ? true : !!space.AllowParentAssignees;
        let scope = assigneeScopeFilter([]);
        try {
            const userIds = assignableUsers(this.memberSeats, {
                taskSpaceId: spaceId,
                taskBand: band,
                allowParentAssignees,
                callerMayAdminister: this.mayAdministerSpaces,
            });
            const persons = await ResolvePersonIDsForUsers(userIds, this.ProviderToUse, undefined, { ActiveOnly: true });
            scope = assigneeScopeFilter([...persons.values()]);
        } catch (err) {
            LogError('Could not scope the task assignee picker: ' + (err instanceof Error ? err.message : String(err)));
        }
        if (!UUIDsEqual(spaceId, this.activeSpaceId)) return;
        this.taskEditorScope = scope;
        this.taskEditorTaskId = taskId;
        this.RefreshView();
    }

    public closeTaskEditor(): void {
        this.taskEditorTaskId = null;
        this.RefreshView();
    }

    public async onTaskEditorSaved(): Promise<void> {
        this.taskEditorTaskId = null;
        await this.loadSpaceTasks(this.activeSpaceId, this.currentSelection());
        this.RefreshView();
    }

    public async onCreateTask(
        payload: { name: string; band: SpaceBand; priority: string },
        options?: { skipOpenEditor?: boolean },
    ): Promise<string | null> {
        try {
            const client = new CollaborationClient(this.graphQLExecutor);
            const res = await client.CreateSpaceTask({
                SpaceID: this.activeSpaceId,
                Name: payload.name,
                Band: payload.band,
            });
            if (!res.Success) {
                const msg = res.ErrorMessage || 'Failed to create task';
                LogError('Failed to create space task: ' + msg);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 5000);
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

            await this.loadSpaceTasks(this.activeSpaceId, this.currentSelection());
            SharedService.Instance.CreateSimpleNotification('Task created successfully.', 'info', 3000);
            this.RefreshView();
            if (res.TaskID && !options?.skipOpenEditor) await this.openTaskEditor(res.TaskID, payload.band);
            return res.TaskID ?? null;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error creating task: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Error creating task: ' + msg, 'error', 5000);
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
                this.spaceOverviewComponent?.clearAskBox();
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
    public inviteOutcome: { ok: boolean; message: string } | null = null;

    /**
     * Invites a person through MintSpaceLink, which saves the seat through the member gate and emails a sign-in link.
     * The person needs no account yet, and a client admin (whose role may invite) can do it: the browser reads no other user.
     */
    public async onInviteMember(payload: { email: string; role: string }): Promise<void> {
        // The space and selection are taken before the first await: an invite that finishes after a switch must not
        // show its banner in the next space
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        const failed = (message: string): void => {
            LogError(`Invite refused: ${message}`);
            if (isCurrent()) this.inviteOutcome = { ok: false, message };
            SharedService.Instance.CreateSimpleNotification(message, 'error', 5000);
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
            if (!result.Success) {
                failed(result.ErrorMessage || 'Invite refused.');
                return;
            }
            // On success the server's message says what happened: seated, Invited awaiting approval, already seated, and whether a link was sent
            const message = result.Message || 'They are seated.';
            if (isCurrent()) {
                this.inviteOutcome = { ok: true, message };
                this.inviteRedemptionUrl = result.RedemptionUrl ?? null;
            }
            SharedService.Instance.CreateSimpleNotification(message, 'info', 6000);
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            await this.loadSpaceMembers(spaceId, isCurrent);
        } catch (error) {
            failed(error instanceof Error ? error.message : String(error));
        } finally {
            this.isSendingInvite = false;
            this.RefreshView();
        }
    }

    /** True while a seat change is with the server. */
    public isChangingSeat = false;

    /** Changes one of this space's own seats, then reads the people again. A refusal is shown as the server worded it. */

    private async changeSeat(member: SpaceMemberModel, change: (seat: mjBizAppsCollaborationSpaceMemberEntity) => void, doing: string): Promise<void> {
        if (this.isChangingSeat) return;
        this.isChangingSeat = true;
        const spaceId = this.activeSpaceId;
        const isCurrent = this.currentSelection();
        try {
            const seat = await this.ProviderToUse.GetEntityObject<mjBizAppsCollaborationSpaceMemberEntity>('MJ_BizApps_Collaboration: Space Members', this.currentUser ?? undefined);
            if (!(await seat.Load(member.id))) {
                SharedService.Instance.CreateSimpleNotification(`Could not ${doing}: the seat was not found.`, 'error', 5000);
                return;
            }
            change(seat);
            if (!(await seat.Save())) {
                const msg = seat.LatestResult?.CompleteMessage || `Could not ${doing}.`;
                LogError(`Could not ${doing} for ${member.name}: ${msg}`);
                SharedService.Instance.CreateSimpleNotification(msg, 'error', 6000);
                return;
            }
            SharedService.Instance.CreateSimpleNotification(`Done: ${doing} for ${member.name}.`, 'info', 3000);
            CollaborationEngineBase.Instance.InvalidateSpaceCache(spaceId);
            // A change to the caller's own seat changes what they may do here: resolve the seat (and the right to configure) again
            if (this.currentUser && UUIDsEqual(member.userId, this.currentUser.ID) && isCurrent()) {
                const space = this.activeSpaceRecord;
                if (space) await this.updateBandChoice(space, isCurrent);
                await this.updateCanConfigureCurrentSpace();
            }
            await this.loadSpaceMembers(spaceId, isCurrent);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Could not ${doing}: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(`Could not ${doing}: ${msg}`, 'error', 6000);
        } finally {
            this.isChangingSeat = false;
            this.RefreshView();
        }
    }

    public onApproveMember(member: SpaceMemberModel): Promise<void> {
        return this.changeSeat(member, (seat) => { seat.Status = 'Active'; }, 'approve the seat');
    }

    public onRemoveMember(member: SpaceMemberModel): Promise<void> {
        return this.changeSeat(member, (seat) => { seat.Status = 'Removed'; }, 'remove the seat');
    }

    public onChangeMemberRole(change: { member: SpaceMemberModel; roleCode: string }): Promise<void> {
        const roleId = CollaborationEngineBase.Instance.SpaceRoleTypeByCode(change.roleCode)?.ID;
        if (!roleId) {
            SharedService.Instance.CreateSimpleNotification(`There is no role called ${change.roleCode}.`, 'error', 5000);
            return Promise.resolve();
        }
        return this.changeSeat(change.member, (seat) => { seat.SpaceRoleTypeID = roleId; }, 'change the role');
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
            SharedService.Instance.CreateSimpleNotification(closing ? 'Space closed.' : 'Space reopened.', 'info', 3000);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError(`Error trying to ${verb} space ${spaceId}: ${msg}`);
            SharedService.Instance.CreateSimpleNotification(`Could not ${verb} the space: ${msg}`, 'error', 6000);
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
                SharedService.Instance.CreateSimpleNotification(this.settingsInfoMessage, 'info', 3000);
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
                SharedService.Instance.CreateSimpleNotification('Space settings saved successfully.', 'info', 3000);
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

    public profileActiveTab: CollabProfileTab = 'privacy';
    private viewBeforeProfile = 'space';
    private profileEmailOverride: string | null = null;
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
    public isChatBranchDialogOpen = false;
    public chatBranchSourceMessageId = '';
    public chatBranchSourceAuthorName = '';
    public chatBranchSourceMessageText = '';
    public chatBranchInitialTitle = '';
    public isSubmittingChatBranch = false;

    public isMeetingRailOpen = true;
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

    public get visibleSpaceConversations(): SpaceConversationItem[] {
        return filterConversationsForAudience(this.spaceConversations, this.effectiveCanSeeTeamSide);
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
                return !this.isStaffOnlySpaceRecord(raw);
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
                    isSealed: node.isLocked,
                    status: status ?? (raw?.ClosedAt ? 'Closed' : 'Active'),
                    spaceType: raw?.SpaceType ?? typeDef?.name,
                };
            });
    }

    public get quickJumpResults(): CollabQuickJumpResult[] {
        const allowTeamSpaces = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return buildQuickJumpResults({
            spaces: this.rawSpaces
                .filter((s) => allowTeamSpaces || !this.isStaffOnlySpaceRecord(s))
                .map((s) => {
                    const typeDef = this.spaceTypeMap.get(s.SpaceTypeID);
                    return {
                        id: s.ID,
                        name: s.Name,
                        description: s.Description ?? undefined,
                        spaceType: s.SpaceType ?? typeDef?.name,
                        iconClass: s.IconClass || typeDef?.icon || 'fa-solid fa-compass',
                        isSealed: s.InheritsMembership === false,
                        isClosed: Boolean(s.ClosedAt),
                        isStaffOnly: this.isStaffOnlySpaceRecord(s),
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

    public get bellStatusSummary(): CollabBellStatusSummary {
        return buildBellStatusSummary(this.notificationPrefs, this.rawSpaces.length);
    }

    public get userProfileState(): CollabUserProfileState {
        return buildUserProfileState({
            displayName: this.currentUser?.FirstLast || this.currentUser?.Name || 'Your Profile',
            email: this.profileEmailOverride ?? this.currentUser?.Email ?? '',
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
        const mutedSet = new Set(this.notificationPrefs.MutedSpaceIDs.map((id) => NormalizeUUID(id)));
        return this.rawSpaces.map((s) => {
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
        return (
            this.spaceSettings.agentRetrieval === 'Off' ||
            this.spaceSettings.agentRetrieval === 'ExcludedEntirely' ||
            !this.chatDefaultAgentId
        );
    }

    public get assistantDisabledTooltip(): string | null {
        if (
            this.spaceSettings.agentRetrieval === 'Off' ||
            this.spaceSettings.agentRetrieval === 'ExcludedEntirely'
        ) {
            return 'Space Assistant is turned off for this space in Settings.';
        }
        if (!this.chatDefaultAgentId) {
            return 'No AI assistant is configured for this space.';
        }
        return null;
    }

    public get assistantSpaceOptions(): CollabAssistantSpaceOption[] {
        const allowTeamSpaces = this.effectiveCanSeeTeamSide && !this.isClientPreview;
        return this.rawSpaces
            .filter((s) => !s.ClosedAt && (allowTeamSpaces || !this.isStaffOnlySpaceRecord(s)))
            .map((s) => {
                const subSpaces = this.rawSpaces.filter((c) => c.ParentID && UUIDsEqual(c.ParentID, s.ID));
                const excludedNames = subSpaces
                    .filter((c) => c.AgentRetrieval === 'ExcludedFromParentScope' || c.AgentRetrieval === 'ExcludedEntirely')
                    .map((c) => c.Name);
                return {
                    Id: s.ID,
                    Name: s.Name,
                    Subtitle: s.SpaceType || undefined,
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
            if (this.isQuickJumpOpen) {
                this.closeQuickJump();
            } else {
                this.openQuickJump();
            }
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

    @HostListener('document:click', ['$event'])
    public onGlobalDocumentClick(event: MouseEvent): void {
        if (!this.isPhoneMoreMenuOpen) {
            return;
        }
        const target = event.target as HTMLElement | null;
        if (!target || (!target.closest('.phone-more-menu') && !target.closest('[data-testid="phone-nav-more-btn"]'))) {
            this.isPhoneMoreMenuOpen = false;
            this.RefreshView();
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
            this.onSpaceConversationSelected(rawConvId);
        }
    }

    public toggleStandaloneMode(): void {
        this.isStandaloneMode = !this.isStandaloneMode;
        writeStandaloneModePreference(this.isStandaloneMode, UserInfoEngine.Instance);
        this.RefreshView();
    }

    private applyClientPreviewTransition(): void {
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
                if (!hasVisibleSharedRow) {
                    this.closeArtifactSlideover();
                }
            }
            if (this.activeMeetingDrawerItem?.Band === 'Team') {
                this.activeMeetingDrawerItem = null;
            }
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
            this.assistantClientSafeMode = true;
            if (this.activeConversationId && this.activeSpaceId) {
                void this.loadOverviewMessages(this.activeConversationId, this.currentSelection());
                void this.loadSpaceChatHostRules(this.activeSpaceId, this.activeConversationId);
                void this.loadConversationSourceReceipts(this.activeSpaceId, this.activeConversationId, this.currentSelection());
            }
        } else if (this.activeConversationId && this.activeSpaceId) {
            void this.loadOverviewMessages(this.activeConversationId, this.currentSelection());
            void this.loadSpaceChatHostRules(this.activeSpaceId, this.activeConversationId);
            void this.loadConversationSourceReceipts(this.activeSpaceId, this.activeConversationId, this.currentSelection());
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

    public openUserProfile(tab: CollabProfileTab = 'privacy'): void {
        if (this.activeView !== 'profile') {
            this.viewBeforeProfile = this.activeView || 'space';
        }
        this.profileActiveTab = tab;
        this.activeView = 'profile';
        void this.loadDec11UserPreferencesAndNotices();
        this.RefreshView();
    }

    public closeUserProfile(): void {
        this.activeView = this.viewBeforeProfile || (this.activeSpaceId ? 'space' : 'home');
        this.RefreshView();
    }

    public onProfileTabChanged(tab: CollabProfileTab): void {
        this.profileActiveTab = tab;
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
                emailChanged;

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
                    },
                    provider,
                    user,
                );
                if (privacyRes?.Success && privacyRes.Preferences) {
                    this.contactPrivacyPrefs = privacyRes.Preferences;
                    this.contactPrivacyMode = privacyRes.SpaceMemberContactPrivacyMode ?? null;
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

    public async onProfileTaskNotifyMuted(taskId: string): Promise<void> {
        const user = this.currentUser;
        if (!user || !taskId) {
            return;
        }
        const remaining = (this.notificationPrefs.optedInTaskIds ?? []).filter(
            (id) => !UUIDsEqual(id, taskId),
        );
        try {
            const res = await invokeCollaborationNotificationOperation<
                UpdateUserNotificationPreferencesInput,
                UpdateUserNotificationPreferencesResult
            >(
                UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
                {
                    Patch: { optedInTaskIds: remaining },
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success && res.Preferences) {
                this.notificationPrefs = res.Preferences;
            }
        } catch (err) {
            LogError('Failed to mute task notifications: ' + (err instanceof Error ? err.message : String(err)));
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
                this.calendarPrefs = res.Preferences;
                SharedService.Instance.CreateSimpleNotification(
                    event.outlookSyncEnabled
                        ? 'Outlook & Teams preferences saved.'
                        : 'Outlook calendar sync disconnected.',
                    'info',
                    3000,
                );
            }
        } catch (err) {
            LogError('Failed to update calendar connection: ' + (err instanceof Error ? err.message : String(err)));
            SharedService.Instance.CreateSimpleNotification('Could not update calendar settings.', 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public onBellItemSelected(selection: CollabBellItemSelection): void {
        if (!selection.spaceId) {
            return;
        }
        if (!UUIDsEqual(selection.spaceId, this.activeSpaceId) || this.activeView !== 'space') {
            this.openSpaceOnTab(selection.spaceId, selection.view || 'Overview');
            return;
        }
        if (selection.view) {
            this.onTabSelectRequested(selection.view);
        }
    }

    public async onBellMarkAllRead(): Promise<void> {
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
        if (!this.effectiveCanAddHere || !this.activeSpaceId || !this.currentUser || this.isCreatingDoc) {
            return;
        }
        this.isCreatingDoc = true;
        this.RefreshView();
        const spaceId = this.activeSpaceId;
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
            if (!created?.Success) {
                throw new Error('Could not create document.');
            }
            const nowLabel = formatDateTime(new Date());
            const authorName = this.currentUser.FirstLast || this.currentUser.Name || 'You';
            this.activeDocSpaceItemId = created.SpaceItemID;
            this.activeDocVersionIdsByNumber.clear();
            this.activeDocVersionIdsByNumber.set(created.VersionNumber, created.VersionID);
            this.activeDocModel = {
                id: created.SpaceItemID,
                artifactId: created.ArtifactID,
                title: created.Title,
                folder: created.Folder ?? 'Documents',
                band: created.Band,
                clientOrgName: this.clientOrgName || undefined,
                content: '# Untitled Document\n\nStart writing here…\n',
                lastSavedBy: authorName,
                lastSavedWhen: nowLabel,
                activeAiVersionNumber: created.VersionNumber,
                versions: [
                    {
                        versionNumber: created.VersionNumber,
                        authorName,
                        timestamp: nowLabel,
                        changeNote: 'Initial draft',
                        content: '# Untitled Document\n\nStart writing here…\n',
                        isLatest: true,
                    },
                ],
            };
            this.isDocEditorOpen = true;
            await this.loadSpaceItems(spaceId, this.currentSelection());
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to create space doc: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not create document: ' + msg, 'error', 5000);
        } finally {
            this.isCreatingDoc = false;
            this.RefreshView();
        }
    }

    public async openSpaceDocEditor(row: LibraryRowModel): Promise<void> {
        if (!row.artifactId || !isValidUuid(row.artifactId)) {
            return;
        }
        if (!isValidUuid(row.id)) {
            this.openArtifactSlideover({ artifactId: row.artifactId, title: row.name });
            return;
        }
        const rv = new RunView(this.RunViewToUse);
        try {
            const [itemRes, versionsRes] = await rv.RunViews([
                {
                    EntityName: 'MJ_BizApps_Collaboration: Space Items',
                    ExtraFilter: `ID = '${row.id}'`,
                    Fields: ['ID', 'Band', 'Folder', 'ArtifactVersionID'],
                    ResultType: 'simple',
                    MaxRows: 1,
                },
                {
                    EntityName: 'MJ: Artifact Versions',
                    ExtraFilter: `ArtifactID = '${row.artifactId}'`,
                    Fields: ['ID', 'ArtifactID', 'VersionNumber', 'Name', 'Content', 'Description', 'UserID', '__mj_CreatedAt'],
                    OrderBy: 'VersionNumber DESC',
                    ResultType: 'simple',
                    // row-cap-ok: bounded version history display for a single MJ Docs artifact
                    MaxRows: 100,
                },
            ]);

            const itemRow = (itemRes?.Results as Array<{
                ID: string;
                Band: SpaceBand;
                Folder?: string | null;
                ArtifactVersionID?: string | null;
            }> | undefined)?.[0];

            const versionRows = (versionsRes?.Results as Array<{
                ID: string;
                ArtifactID: string;
                VersionNumber: number;
                Name?: string | null;
                Content?: string | null;
                Description?: string | null;
                UserID?: string | null;
                __mj_CreatedAt?: string | Date | null;
            }> | undefined) ?? [];

            const userNameById = new UUIDMap<string>();
            if (this.currentUser?.ID) {
                userNameById.Set(
                    this.currentUser.ID,
                    this.currentUser.FirstLast || this.currentUser.Name || 'You',
                );
            }
            for (const member of this.spaceMembers) {
                if (member.userId && member.name) {
                    userNameById.Set(member.userId, member.name);
                }
            }
            const missingAuthorIds = [
                ...new Set(
                    versionRows
                        .map((v) => v.UserID ?? '')
                        .filter((uid) => isValidUuid(uid) && !userNameById.Has(uid)),
                ),
            ];
            if (missingAuthorIds.length > 0) {
                try {
                    const usersRes = await rv.RunView<{ ID: string; FirstLast?: string | null; Name?: string | null }>({
                        EntityName: 'MJ: Users',
                        ExtraFilter: `ID IN ('${missingAuthorIds.join("','")}')`,
                        Fields: ['ID', 'Name', 'FirstLast'],
                        ResultType: 'simple',
                        MaxRows: missingAuthorIds.length,
                    });
                    if (usersRes?.Success && Array.isArray(usersRes.Results)) {
                        for (const u of usersRes.Results) {
                            const label = (u.FirstLast || u.Name || '').trim();
                            if (label) {
                                userNameById.Set(u.ID, label);
                            }
                        }
                    }
                } catch (userLookupErr) {
                    LogError('Could not load doc version author names: ' + (userLookupErr instanceof Error ? userLookupErr.message : String(userLookupErr)));
                }
            }

            this.activeDocVersionIdsByNumber.clear();
            const versions: CollabMjDocVersion[] = versionRows.map((v, idx) => {
                this.activeDocVersionIdsByNumber.set(v.VersionNumber, v.ID);
                const ts = v.__mj_CreatedAt
                    ? formatDateTime(v.__mj_CreatedAt instanceof Date ? v.__mj_CreatedAt.toISOString() : v.__mj_CreatedAt)
                    : row.when;
                const resolvedAuthor = v.UserID ? userNameById.Get(v.UserID) : undefined;
                return {
                    versionNumber: v.VersionNumber,
                    authorName: resolvedAuthor || row.who || 'Team member',
                    timestamp: ts,
                    changeNote: (v.Description ?? '').trim() || (idx === versionRows.length - 1 ? 'Initial version' : 'Updated document'),
                    content: v.Content ?? '',
                    isLatest: idx === 0,
                };
            });

            const latestVersion = versions[0];
            const pinnedVersionRow = itemRow?.ArtifactVersionID
                ? versionRows.find((v) => UUIDsEqual(v.ID, itemRow.ArtifactVersionID ?? ''))
                : undefined;
            const activeAiVersionNumber = pinnedVersionRow?.VersionNumber ?? latestVersion?.versionNumber ?? 1;

            this.activeDocSpaceItemId = row.id;
            this.activeDocModel = {
                id: row.id,
                artifactId: row.artifactId,
                title: row.name,
                folder: itemRow?.Folder ?? row.folder ?? 'Documents',
                band: itemRow?.Band ?? row.band,
                clientOrgName: this.clientOrgName || undefined,
                content: latestVersion?.content ?? '',
                lastSavedBy: latestVersion?.authorName ?? row.who ?? 'Team member',
                lastSavedWhen: latestVersion?.timestamp ?? row.when,
                activeAiVersionNumber,
                versions,
            };
            this.isDocEditorOpen = true;
            this.RefreshView();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to open MJ Docs editor: ' + msg);
            this.openArtifactSlideover({ artifactId: row.artifactId, title: row.name });
        }
    }

    public closeDocEditor(): void {
        this.isDocEditorOpen = false;
        this.activeDocModel = null;
        this.activeDocSpaceItemId = null;
        this.activeDocVersionIdsByNumber.clear();
        this.RefreshView();
    }

    public async onSaveDocNewVersion(event: CollabMjDocSaveEvent): Promise<void> {
        const doc = this.activeDocModel;
        const spaceItemId = this.activeDocSpaceItemId;
        const user = this.currentUser;
        if (!doc?.artifactId || !spaceItemId || !user || !this.activeSpaceId || this.isSavingDocVersion || !this.effectiveCanContribute) {
            return;
        }
        this.isSavingDocVersion = true;
        this.RefreshView();
        try {
            const updated: UpdateSpaceDocResult = await invokeCollaborationUpdateSpaceDocOperation(
                {
                    SpaceID: this.activeSpaceId,
                    SpaceItemID: spaceItemId,
                    Content: event.content,
                    Title: event.title || doc.title,
                    ChangeNote: event.changeNote,
                },
                this.ProviderToUse,
                user,
            );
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
            SharedService.Instance.CreateSimpleNotification(`Saved v${savedVersionNumber}.`, 'success', 3000);
            await this.loadSpaceItems(this.activeSpaceId, this.currentSelection());
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save MJ Docs version: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not save version: ' + msg, 'error', 5000);
        } finally {
            this.isSavingDocVersion = false;
            this.RefreshView();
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
                SharedService.Instance.CreateSimpleNotification(
                    `Space Assistant will cite v${res.VersionNumber}.`,
                    'info',
                    3000,
                );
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
        if (!doc || !spaceItemId || !user || !targetVersionId || !this.effectiveCanContribute) {
            return;
        }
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
            SharedService.Instance.CreateSimpleNotification('Could not roll back version: ' + msg, 'error', 5000);
        } finally {
            this.isSavingDocVersion = false;
            this.RefreshView();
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
                SharedService.Instance.CreateSimpleNotification('Document moved back to Team only.', 'info', 3000);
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
        this.loadedPrioritiesForSpace = spaceId;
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
            if (res?.Success && UUIDsEqual(this.activeSpaceId, spaceId)) {
                this.prioritiesPayload = res.Payload ?? createEmptySpacePrioritiesPayload();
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
            SharedService.Instance.CreateSimpleNotification(
                event.Action === 'sign-off'
                    ? `Signed off "${event.Deliverable.Title}".`
                    : `Requested changes for "${event.Deliverable.Title}".`,
                'success',
                3500,
            );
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
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanContribute) {
            return;
        }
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
                    SpaceID: this.activeSpaceId,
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
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save KPI metric: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not save KPI metric: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onPriorityKpiUpdated(event: { Id: string; Current: number }): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanContribute) {
            return;
        }
        const existing = this.prioritiesPayload.metrics.find((m) => m.id === event.Id);
        if (!existing) {
            return;
        }
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: this.activeSpaceId,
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
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            LogError('Failed to update KPI metric: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            this.RefreshView();
        }
    }

    public async onPriorityCreated(event: CollabPriorityCreateEvent): Promise<void> {
        if (!this.activeSpaceId || !this.currentUser || !this.effectiveCanContribute) {
            return;
        }
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        const priorityId =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `pri-${Date.now()}`;
        try {
            const res = await invokeCollaborationPrioritiesOperation<
                SaveSpacePriorityOrKpiInput,
                SaveSpacePriorityOrKpiResult
            >(
                SAVE_SPACE_PRIORITY_OPERATION_KEY,
                {
                    SpaceID: this.activeSpaceId,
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
                        metricPrefix: event.MetricPrefix || undefined,
                        unit: event.MetricSuffix || '',
                        ownerName: event.OwnerName || undefined,
                        dueDate: event.DueDate ?? undefined,
                        linkedTaskIds: [],
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Failed to save priority: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Could not save priority: ' + msg, 'error', 4000);
        } finally {
            this.RefreshView();
        }
    }

    public async onAddTaskForPriority(event: {
        PriorityId: string;
        PriorityTitle: string;
        Band: SpaceBand;
    }): Promise<void> {
        if (!this.activeSpaceId || !this.effectiveCanContribute) {
            return;
        }
        const safeBand: SpaceBand = this.effectiveCanSeeTeamSide ? event.Band : 'Shared';
        const createdTaskId = await this.onCreateTask(
            {
                name: `Action for ${event.PriorityTitle}`,
                band: safeBand,
                priority: 'Medium',
            },
            { skipOpenEditor: true },
        );
        if (!createdTaskId || !this.currentUser) {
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
                    SpaceID: this.activeSpaceId,
                    Action: 'upsert-priority',
                    Priority: {
                        ...priority,
                        linkedTaskIds: updatedLinkedIds,
                    },
                },
                this.ProviderToUse,
                this.currentUser,
            );
            if (res?.Success && res.Payload) {
                this.prioritiesPayload = res.Payload;
            }
        } catch (err) {
            LogError('Failed to link created task to priority: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            this.RefreshView();
        }
    }

    public async onPriorityTaskToggled(task: CollabPriorityTaskItem): Promise<void> {
        const matched = this.spaceTasks.find((t) => UUIDsEqual(t.id, task.Id));
        if (matched) {
            await this.onTaskToggled(matched);
        }
    }

    public async onPriorityTaskNotifyToggled(event: {
        TaskId: string;
        NotifyEnabled: boolean;
        Task: CollabPriorityTaskItem;
    }): Promise<void> {
        const user = this.currentUser;
        if (!user) {
            return;
        }
        const current = new Set((this.notificationPrefs.optedInTaskIds ?? []).map((id) => NormalizeUUID(id)));
        const norm = NormalizeUUID(event.TaskId);
        if (event.NotifyEnabled) {
            current.add(norm);
        } else {
            current.delete(norm);
        }
        try {
            const res = await invokeCollaborationNotificationOperation<
                UpdateUserNotificationPreferencesInput,
                UpdateUserNotificationPreferencesResult
            >(
                UPDATE_USER_NOTIFICATION_PREFERENCES_OPERATION_KEY,
                {
                    Patch: { optedInTaskIds: [...current] },
                },
                this.ProviderToUse,
                user,
            );
            if (res?.Success && res.Preferences) {
                this.notificationPrefs = res.Preferences;
            }
        } catch (err) {
            LogError('Failed to toggle task notification opt-in: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
            this.RefreshView();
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
        this.chatBranchInitialTitle = excerpt
            ? `Follow up: ${excerpt.slice(0, 48)}`
            : `Follow up: ${this.activeConversationName || 'General'}`;
        this.isChatBranchDialogOpen = true;
        this.RefreshView();
    }

    public async onChatBranchSubmitted(event: CollabChatBranchSubmitEvent): Promise<void> {
        const spaceId = this.activeSpaceId;
        if (!spaceId || !this.effectiveCanContribute || this.isSubmittingChatBranch) {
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
                if (this.chatBranchSourceMessageText.trim()) {
                    const authorPrefix = this.chatBranchSourceAuthorName
                        ? `**${this.chatBranchSourceAuthorName}:** `
                        : '';
                    await client.PostSpaceMessage({
                        SpaceID: spaceId,
                        ConversationID: res.ConversationID,
                        Text: `> ${authorPrefix}${this.chatBranchSourceMessageText.trim()}`,
                    });
                }
            } catch (branchContextErr) {
                LogError('Could not attach source context to branched thread: ' + (branchContextErr instanceof Error ? branchContextErr.message : String(branchContextErr)));
            }

            this.isChatBranchDialogOpen = false;
            if (!isCurrent()) {
                return;
            }
            await this.loadSpaceConversations(spaceId, isCurrent, res.ConversationID);
            if (!isCurrent()) {
                return;
            }
            this.onSpaceConversationSelected(res.ConversationID);
            SharedService.Instance.CreateSimpleNotification(`Started follow-up "${event.Title}".`, 'info', 3000);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            LogError('Error branching conversation: ' + msg);
            SharedService.Instance.CreateSimpleNotification('Failed to branch conversation: ' + msg, 'error', 5000);
        } finally {
            this.isSubmittingChatBranch = false;
            this.RefreshView();
        }
    }

    public toggleChatFilesScopePanel(): void {
        this.isChatFilesScopeOpen = !this.isChatFilesScopeOpen;
        this.RefreshView();
    }

    public onScopedFileSelected(file: CollabScopedFileItem): void {
        const row = this.visibleLibraryRows.find((r) => UUIDsEqual(r.id, file.Id));
        if (row) {
            this.onRowSelected(row);
        }
    }

    // ── Meetings Drawer Handlers ───────────────────────────────────────────────────────────

    public onTabMeetingsChanged(items: CollabMeetingDrawerItem[]): void {
        this.meetingDrawerItems = items;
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
        const adjustedMsg = this.assistantMessages.find((m) => m.Id === messageId);
        this.assistantMessages = this.assistantMessages.map((m) =>
            m.Id === messageId ? { ...m, PlanStatus: 'adjusted' } : m,
        );
        this.RefreshView();
        const planSummary = adjustedMsg?.PlanSteps?.map((s) => s.Title).join('; ') ?? '';
        void this.onAssistantMessageSent({
            Text: planSummary
                ? `Adjusted plan — please revise and proceed from: ${planSummary}`
                : 'Please refine and execute the adjusted plan.',
            SpaceId: this.assistantSpaceId || this.activeSpaceId,
            ScopeMode: this.assistantScopeMode,
            ClientSafeMode: this.assistantClientSafeMode,
            PlanFirst: false,
        });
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
            let agentId = UUIDsEqual(targetSpaceId, this.activeSpaceId) ? this.chatDefaultAgentId : null;
            if (!agentId) {
                const rulesRes = await client.GetSpaceChatHostRules(targetSpaceId, convId);
                if (isStale()) return;
                agentId = rulesRes?.DefaultAgentID ?? this.chatDefaultAgentId;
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

export {
    CollabArtifactSlideoverComponent,
    COLLAB_OPEN_ARTIFACT,
    normalizeArtifactOpenRequest,
    type SpaceArtifactOpenRequest,
    type SpaceArtifactOpenCallback,
    type SpaceArtifactViewMode,
    type SpaceArtifactVersionSavedEvent,
} from './lib/artifact-slideover.component';
export { BaseSpaceTab } from './lib/base-space-tab';
export { BaseSpaceOverviewCard } from './lib/base-space-overview-card';
export { BaseSpaceSettingsSection } from './lib/base-space-settings-section';
export {
    BaseSpaceTypeUIDriver,
    UIDriverRegistry,
    assembleSpaceContributions,
    overlayDescriptors,
} from './lib/base-space-type-ui-driver';
export type {
    SpaceUIContext,
    SpaceTabDescriptor,
    SpaceOverviewCardDescriptor,
    SpaceOverviewCardPlacement,
    SpaceHeaderChipDescriptor,
    SpaceHeaderActionDescriptor,
    SpaceSettingsSectionDescriptor,
    SpaceNewStepDescriptor,
    SpaceDetailsFormDescriptor,
    SpaceContributionMetadata,
    CancellableSpaceUIEvent,
    BeforeInviteEvent,
    BeforeCreateChildSpaceEvent,
    BeforeStartChatEvent,
    BeforeAddToChatEvent,
    BeforePostMessageEvent,
    BeforeCloseSpaceEvent,
    AfterSpaceOpenedEvent,
} from './lib/base-space-type-ui-driver';

export * from './lib/types';
export { CollabAvatarComponent, AvatarSize } from './lib/avatar.component';
export { CollabAvatarStackComponent } from './lib/avatar-stack.component';
export { CollabTypeTileComponent, TileSize } from './lib/type-tile.component';
export { CollabBandChipComponent } from './lib/band-chip.component';
export { CollabAudiencePillComponent } from './lib/audience-pill.component';
export { CollabSpaceHeaderComponent } from './lib/space-header.component';
export { CollabSpaceTabsComponent } from './lib/space-tabs.component';
export { CollabSpaceRailComponent, type SpaceRailPref } from './lib/space-rail.component';
export { CollabFileIconComponent } from './lib/file-icon.component';
export { CollabItemCardComponent } from './lib/item-card.component';
export {
    CollabSpaceNotesComponent,
    formatNotePreviewText,
    type PromotedNoteDocLink,
} from './lib/space-notes.component';
export { CollabPinnedStripComponent } from './lib/pinned-strip.component';
export { CollabSpaceDataComponent } from './lib/space-data.component';
export { CollabItemRowComponent } from './lib/item-row.component';
export { CollabAskBoxComponent } from './lib/ask-box.component';
export { CollabNeedsYouCardComponent } from './lib/needs-you-card.component';
export {
    CollabGovernedApprovalCardComponent,
    type GovernedApprovalCardModel,
    type GovernedApprovalDecisionEvent,
    type GovernedApprovalRiskClass,
} from './lib/governed-approval-card.component';
export { CollabItemPreviewComponent, type CollabFilePerson, type CollabFileVersion } from './lib/item-preview.component';
export { CollabFileUnshareDialogComponent } from './lib/file-unshare-dialog.component';
export { CollabFileDeleteDialogComponent } from './lib/file-delete-dialog.component';
export { CollabFileNewVersionDialogComponent, type CollabFileNewVersionSubmit } from './lib/file-new-version-dialog.component';
export { CollabFileConfirmExternalDialogComponent } from './lib/file-confirm-external-dialog.component';
export { CollabShareCheckComponent } from './lib/share-check.component';
export { CollabSpaceOverviewComponent, RoomMiniMessage, SubSpaceSummary } from './lib/space-overview.component';
export { CollabSpaceLibraryComponent, LibraryCollection, LibrarySmartView } from './lib/space-library.component';
export { CollabShareCheckDialogComponent } from './lib/share-check-dialog.component';
export { CollabUploadDialogComponent, CollabUploadSubmitPayload } from './lib/upload-dialog.component';
export {
    CollabUploadIngestDisclosureComponent,
    UploadIngestDisclosureComponent,
    buildUploadIngestDisclosureModel,
    type UploadIngestBandDisplay,
    type UploadIngestDisclosureInput,
    type UploadIngestDisclosureItem,
    type UploadIngestDisclosureModel,
    type UploadIngestMode,
} from './lib/upload-ingest-disclosure.component';
export {
    CollabNewConversationDialogComponent,
    NewConversationSubmitPayload,
    type WorkstreamLinkTaskOption,
    type WorkstreamLinkFileOption,
    type WorkstreamActionLinkPayload,
    type NewConversationPerson,
    type NewDirectMessageSubmitPayload,
    type NewConversationAbout,
} from './lib/new-conversation-dialog.component';
export { CollabNewSpaceDialogComponent, NewSpaceTypeOption, NewSpaceSubmitPayload, type NewSpaceParentOption } from './lib/new-space-dialog.component';
export { CollabHomeListComponent, HomeListRow } from './lib/home-list.component';
export { CollabSpaceWorkComponent } from './lib/space-work.component';
export {
    CollabSpaceChatComponent,
    CollabChatScopeBarComponent,
    type SpaceChatCitationModel,
    type SpaceChatBranchRequest,
    type WorkstreamLinkedItem,
    type ChatThreadMessageLike,
    type ChatRecordLink,
    type ChatMessagePart,
    type PendingAgentPromptState,
    type CachedAiAgentMetadata,
    type ChatParticipantListItem,
    type SpaceChatConversationItem,
    type SpaceChatDirectPerson,
    type SpaceChatMessageFollowUp,
    type SpaceChatMentionItem,
} from './lib/space-chat.component';
export {
    CollabAnswerSourceReceiptsComponent,
    canDisplaySourceReceiptInAudience,
    sortAnswerSourceReceipts,
    stripCitationMarkdown,
} from './lib/answer-source-receipts.component';
export {
    CollabSpacePeopleComponent,
    type CollabDirectoryUser,
    type CollabPeoplePersonDetail,
    type CollabPeopleSubTeam,
    type CollabPeopleSubTeamSave,
} from './lib/space-people.component';
export { CollabPeopleWhoDrawerComponent } from './lib/people-who-drawer.component';
export { CollabPeopleWelcomeDialogComponent, type CollabPeopleWelcomeChoice } from './lib/people-welcome-dialog.component';
export {
    CollabSpaceSettingsComponent,
    SPACE_ICON_CHOICES,
    SPACE_TINT_CHOICES,
    SpaceIconFor,
    type CollabSpaceIconChoice,
    type CollabSpaceIconTintEvent,
} from './lib/space-settings.component';
export {
    CollabSpaceAvatarStudioComponent,
    buildSpaceAvatarPrompt,
    extractGeneratedImageSource,
    convertDataUrlToPngBase64,
    buildSourceImageForEdit,
    downscaleImageToSquareWebp,
    SPACE_AVATAR_STYLE_PRESETS,
    SPACE_AVATAR_QUICK_REFINEMENTS,
    CURATED_SPACE_ICONS,
    CURATED_SPACE_COLORS,
    GENERATE_IMAGE_ACTION_FALLBACK_ID,
    SPACE_AVATAR_MAX_UNDO_STEPS,
    SPACE_AVATAR_DIMENSION,
    SPACE_AVATAR_WEBP_QUALITY,
    SPACE_AVATAR_REFINE_PNG_SIZE,
    type SpaceAvatarStudioTab,
    type SpaceAvatarChangePayload,
    type SpaceAvatarStylePreset,
    type CachedAvatarPngSource,
    type MediaOutputEntry,
    type ActionParamResultEntry,
    type RunActionResultLike,
    type ExtractImageSourceInput,
} from './lib/space-avatar-studio.component';
export { COLLAB_TOKENS_CSS, COLLAB_UI_TOKENS_CSS } from './lib/tokens';
export { COLLAB_UI_CSS } from './lib/ui-styles';
export { CollabUiStylesComponent } from './lib/ui-styles.component';
export { CollabIconComponent, type CollabIconName } from './lib/icon.component';
export { CollabDialogComponent, type CollabDialogMode } from './lib/dialog.component';
export { AvatarTintOf, FileBadgeKindOf, FileBadgeOf, InitialsOf, TileIconOf, TileTintOf, type AvatarTint, type FileBadgeKind, type TileTint } from './lib/ui-helpers';
export { CollabToastComponent, CollabToastService, type CollabToast } from './lib/toast';
export {
    SpaceMeetingsTabComponent,
    buildMeetingIcsContent,
    clearSpaceMeetingsCache,
    computeMeetingPermissions,
    createDefaultSpaceMeetingDraft,
    filterSpaceMeetings,
    getCachedSpaceMeetings,
    invalidateSpaceMeetingsCache,
    isUpcomingMeeting,
    loadSpaceChildSpaces,
    loadSpaceMeetingCards,
    loadSpaceMeetingDetail,
    loadSpaceMeetingsWithRollup,
    meetingVisibilityToSpaceBand,
    primeSpaceMeetingsCache,
    resolveViewerPersonId,
    sanitizeMeetingJoinUrl,
    saveAgendaItemDraft,
    saveAttendeeResponse,
    saveMeetingFollowUpDraft,
    saveMeetingNoteDraft,
    saveMeetingStatusTransition,
    toMeetingRow,
    updateAgendaItemLiveState,
    validateNewSpaceMeetingDraft,
    type MeetingDrawerSection,
    type NewSpaceMeetingDraft,
    type RawSpaceMeetingLinkRow,
    type RawSpaceMeetingRow,
    type SpaceChildSummary,
    type SpaceMeetingCardItem,
    type SpaceMeetingDetailBundle,
    type SpaceMeetingsBandFilter,
    type SpaceMeetingsCacheKeyOptions,
    type SpaceMeetingsExternalFilter,
    type SpaceMeetingsFilterMode,
    type SpaceMeetingsLoadOptions,
    type SpaceMeetingsLoadResult,
    type NewSpaceMeetingAudience,
    type SpaceMeetingAudienceGroup,
} from './lib/space-meetings-tab.component';
export {
    SpaceComingUpCardComponent,
    SpaceMeetingsWidgetAgendaProvider,
    collectSpaceAgendaItems,
    type SpaceAgendaBatchContext,
} from './lib/space-coming-up-card.component';
export {
    COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS,
    COLLABORATION_UNIFIED_INBOX_URL,
    CollabNotificationsBellPopoverComponent,
    type CollabUnifiedInboxRedirectEvent,
    type CollabBellNotificationItem,
    type CollabBellStatusSummary,
    type CollabBellItemSelection,
    type CollabBellEmailCadence,
} from './lib/notifications-bell-popover.component';
export {
    CollabUserProfileComponent,
    type CollabUserProfileState,
    type CollabProfileTab,
    type CollabProfileEmailCadence,
    type CollabProfileNotificationScope,
    type CollabSpaceNotifyOption,
    type CollabTaskNotifyOption,
    type CollabSpaceNotifyToggleEvent,
    type CollabCalendarPrefsChangeEvent,
    type CollabNotifyLevel,
    type CollabPageWidth,
    type CollabSpaceNotifyLevelEvent,
} from './lib/user-profile.component';
export {
    CollabMjDocsEditorComponent,
    parseMjDocInlineSegments,
    type CollabMjDocModel,
    type CollabMjDocVersion,
    type CollabMjDocSaveEvent,
    type CollabMjDocFormatCommand,
    type CollabMjDocInlineSegment,
} from './lib/mj-docs-editor.component';
export {
    CollabSpaceSwitcherPopoverComponent,
    type CollabSpaceSwitcherItem,
} from './lib/space-switcher-popover.component';
export {
    CollabQuickJumpDialogComponent,
    type CollabQuickJumpResult,
    type CollabQuickJumpCategory,
} from './lib/quick-jump-dialog.component';
export {
    CollabSpacePrioritiesOkrsComponent,
    computeProgressPercent,
    getProgressTone,
    filterAudienceVisible,
    computePriorityRollupPercent,
    type CollabKpiMetricItem,
    type CollabPriorityOkrItem,
    type CollabPriorityTaskItem,
    type CollabDeliverableSignOffItem,
    type CollabKpiCreateEvent,
    type CollabKpiUpdateEvent,
    type CollabPriorityCreateEvent,
    type CollabDeliverableSignOffEvent,
    type CollabAddTaskForPriorityEvent,
    type CollabTaskNotifyToggleEvent,
    type CollabWorkViewMode,
    type CollabWorkStatFilter,
    type CollabProgressTone,
    type CollabPriorityRollupMode,
} from './lib/space-priorities-okrs.component';
export {
    CollabSpaceAssistantPanelComponent,
    filterAssistantReceiptsForViewer,
    formatExcludedSubSpacesNotice,
    type CollabAssistantMessage,
    type CollabAssistantSourceReceipt,
    type CollabAssistantPlanStep,
    type CollabAssistantSpaceOption,
    type CollabAssistantSendEvent,
    type CollabAssistantScopeMode,
} from './lib/space-assistant-panel.component';
export {
    CollabChatBranchDialogComponent,
    resolveAllowedBranchBands,
    resolveEffectiveBranchBand,
    type CollabChatBranchSubmitEvent,
} from './lib/chat-branch-dialog.component';
export {
    CollabChatFilesScopePanelComponent,
    CollabChatReadonlyBarComponent,
    filterScopedFilesForThread,
    type CollabScopedFileItem,
    type CollabChatReadonlyState,
    ChatReadonlyText,
    ChatReadonlyIcon,
    type CollabChatReadonlyTextOptions,
} from './lib/chat-files-scope-panel.component';
export {
    CollabSpaceMeetingDrawerComponent,
    CollabMeetingRailComponent,
    filterVisibleMeetings,
    getVisibleMeetingDocuments,
    type CollabMeetingDrawerItem,
    type CollabMeetingAgendaItem,
    type CollabMeetingLinkedDocument,
    type CollabMeetingLocationKind,
    type CollabMeetingFilter,
    type CollabMeetingAgendaToggleEvent,
    type CollabMeetingRsvp,
    type CollabMeetingParticipant,
    type CollabMeetingPersonInfo,
    type CollabMeetingCalendarState,
    meetingWhereLabel,
} from './lib/space-meeting-drawer.component';
export {
    CollabDec11HomeComponent,
    type CollabDec11HomeTab,
    type CollabDec11NeedsKind,
    type CollabDec11TaskDueBucket,
    type CollabDec11FileKind as CollabDec11HomeFileKind,
    type CollabDec11HomeSpace,
    type CollabDec11HomeNeedsItem,
    type CollabDec11HomeWaitingItem,
    type CollabDec11HomeMeetingItem,
    type CollabDec11HomeTaskItem,
    type CollabDec11HomeFileItem,
    type CollabDec11HomeSinceItem,
    type CollabDec11HomePageWidth,
} from './lib/dec11-home.component';
export {
    CollabDec11BriefComponent,
    type CollabDec11SinceKind,
    type CollabDec11SinceItem,
    type CollabDec11NeedsYouKind,
    type CollabDec11NeedsYouItem,
    type CollabDec11OutcomeItem,
    type CollabDec11ActivityKind,
    type CollabDec11ActivityItem,
    type CollabDec11MainChat,
    type CollabDec11PinnedFileKind,
    type CollabDec11PinnedFile,
    type CollabDec11KeyContact,
    type CollabDec11ChildSpace,
    type CollabDec11ContactActionEvent,
    type CollabDec11AgreedOutcome,
    type CollabDec11OutcomeStatus,
    type CollabDec11OutcomeKind,
    type CollabDec11OutcomeUnit,
    type CollabDec11OutcomeCheckin,
    type CollabDec11OutcomeTask,
    type CollabDec11OutcomeSaveEvent,
    type CollabDec11OutcomeCheckinEvent,
    type CollabDec11KeyRole,
    type CollabDec11KeyRoleAssignment,
} from './lib/dec11-brief.component';
export {
    CollabDec11FilesComponent,
    type CollabDec11FileKind,
    type CollabDec11FileSortField,
    type CollabDec11SortDirection,
    type CollabDec11FileViewMode,
    type CollabDec11FileItem,
    type CollabDec11BulkMoveEvent,
    type CollabDec11FileVersion,
    type CollabDec11FolderRenameEvent,
    type CollabDec11FileVersionEvent,
} from './lib/dec11-files.component';
export {
    CollabDec11TasksComponent,
    type CollabDec11TaskStatus,
    type CollabDec11TasksViewMode,
    type CollabDec11TasksStatFilter,
    type CollabDec11TaskItem,
    type CollabDec11PriorityProgressEvent,
    type SpaceKpiMetricWidgetItem,
    type SpacePriorityWidgetItem,
    type CollabKpiEditEvent,
    // The tasks screen's outcome Kind and Status are the same unions as the Brief's, exported above.
    type CollabDec11TaskOutcomeItem,
} from './lib/dec11-tasks.component';
export {
    CollabTaskDrawerComponent,
    type CollabTaskDrawerTask,
    type CollabTaskSignOff,
    type CollabTaskDrawerSubTask,
    type CollabTaskDrawerComment,
    type CollabTaskDrawerFile,
    type CollabTaskPerson,
    type CollabTaskTimeCost,
    type CollabTaskStatusChangeEvent,
    type CollabTaskDescriptionSaveEvent,
    type CollabTaskCommentEvent,
    type CollabTaskSubTaskAddEvent,
    type CollabTaskSubTaskToggleEvent,
    type CollabTaskSignOffDecisionEvent,
} from './lib/task-drawer.component';
export { CollabTaskNewDialogComponent, type CollabTaskCreateEvent, type CollabTaskOutcomeOption } from './lib/task-new-dialog.component';


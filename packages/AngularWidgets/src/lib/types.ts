/**
 * Common presentation interfaces for Collaboration widgets.
 */

export interface AvatarItem {
  id?: string;
  initials: string;
  name?: string;
  avatarUrl?: string;
  iconClass?: string;
  colorClass?: string;
  isAi?: boolean;
  isOutside?: boolean;
  isOnline?: boolean;
}

export interface TabItem {
  id: string;
  label: string;
  iconClass?: string;
  count?: number;
}

export interface BreadcrumbItem {
  label: string;
  url?: string;
  active?: boolean;
  spaceId?: string;
}

export interface RailSpaceNode {
  id: string;
  name: string;
  iconClass: string;
  color?: string;
  imageUrl?: string | null;
  level?: 0 | 1 | 2;
  unread?: boolean;
  isLocked?: boolean;
  isStarred?: boolean;
  meta?: string | number;
  isDim?: boolean;
  hasChildren?: boolean;
  isExpanded?: boolean;
}

export type SpaceBand = 'Shared' | 'Team';

export type FileKind = 'pdf' | 'doc' | 'xls' | 'ppt' | 'img' | 'txt' | 'zip' | string;

export interface ItemCardModel {
  id: string;
  kind: FileKind;
  title: string;
  meta: string;
  stamp: string;
  openers?: AvatarItem[];
  citationCount?: number;
  isImage?: boolean;
  fileId?: string;
  entityName?: string;
  artifactId?: string;
  artifactType?: string;
}

export interface ItemRowModel {
  id: string;
  fileId?: string;
  entityName?: string;
  artifactId?: string;
  artifactType?: string;
  kind: FileKind;
  title: string;
  author: string;
  timestamp: string;
  flagCount?: number;
  statusLabel?: string;
  canShare?: boolean;
}

export interface NeedsYouItemModel {
  id: string;
  variant: 'blue' | 'warn' | 'red';
  iconClass?: string;
  isSpark?: boolean;
  title: string;
  subtitle: string;
  actionLabel: string;
}

export interface FindingModel {
  id: string;
  quotation: string;
  originalPhrase: string;
  suggestedPhrase: string;
  status: 'Flagged' | 'Applied' | 'Dismissed';
}

export interface LibraryRowVersionModel {
  id: string;
  number: number;
  by: string;
  when: string;
  sizeLabel?: string;
  note?: string;
  fileId?: string | null;
}

export interface LibraryRowModel {
  id: string;
  fileId?: string;
  entityName?: string;
  artifactId?: string;
  artifactVersionId?: string | null;
  artifactType?: string;
  kind: FileKind;
  name: string;
  folder: string;
  band: SpaceBand;
  who: string;
  when: string;
  /** When the item last changed (ISO): the "Recently updated" view sorts on it. */
  updatedAt?: string;
  sizeBytes?: number;
  sizeLabel?: string;
  flagCount?: number;
  openers?: AvatarItem[];
  aiSeenCount?: number;
  selected?: boolean;
  versions?: ReadonlyArray<LibraryRowVersionModel>;
  activeVersionNumber?: number | null;
}

export interface RecentUseModel {
  id: string;
  isSpark?: boolean;
  avatar?: AvatarItem;
  text: string;
  timestamp: string;
}

export interface RecipientPersonModel {
  id: string;
  avatar: AvatarItem;
  name: string;
  role: string;
  isMore?: boolean;
  moreCount?: number;
  moreSubtitle?: string;
}

export type ChatPrivacyType = 'Shared' | 'Internal' | 'Direct' | 'Assistant';

export interface ChatSummaryModel {
  id: string;
  title: string;
  privacy: ChatPrivacyType;
  timestamp: string;
  avatars: AvatarItem[];
  audienceLabel: string;
  unreadCount?: number;
  lastSender?: string;
  lastMessage: string;
  isActive?: boolean;
}

export interface SpaceConversationItem {
  id: string;
  name: string;
  kind: 'General' | 'Topic' | 'Private' | string;
  band: SpaceBand;
  unreadCount?: number;
  lastMessageSnippet?: string;
  lastMessageTime?: string;
  isActive?: boolean;
  isPinned?: boolean;
}

export interface ChatMessageCitation {
  id: string;
  label: string;
  kind: FileKind;
  page?: number | string;
}

export interface ChatMessageSplitCard {
  sharedTitle: string;
  sharedText: string;
  sharedCitations?: ChatMessageCitation[];
  internalTitle: string;
  internalText: string;
  internalCitation?: ChatMessageCitation;
}

export interface ChatMessageAction {
  id: string;
  label: string;
  iconClass?: string;
}

export interface ChatAnswerReceiptModel {
  sharedCount: number;
  teamCount: number;
  isInternal: boolean;
  clientOrgName?: string;
  thumbsUpCount?: number;
}

export interface ChatMessageModel {
  id: string;
  authorName: string;
  authorAvatar: AvatarItem;
  orgBadge?: string;
  isAssistant?: boolean;
  timestamp: string;
  text: string;
  bullets?: { text: string; citation?: ChatMessageCitation }[];
  splitCards?: ChatMessageSplitCard;
  suggestedActions?: ChatMessageAction[];
  answerReceipt?: ChatAnswerReceiptModel;
}

export interface ChatLensPinnedItem {
  id: string;
  kind: FileKind;
  title: string;
  meta: string;
}

export interface ChatLensAudienceGroup {
  name: string;
  count: number;
  members: AvatarItem[];
}

export interface TaskItemModel {
  id: string;
  name: string;
  description?: string;
  status: 'Not Started' | 'In Progress' | 'Completed' | 'Deferred' | 'Blocked' | string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent' | string;
  band: SpaceBand;
  assigneeName?: string;
  assigneeInitials?: string;
  assigneeAvatarUrl?: string;
  assigneeNames?: readonly string[];
  assignedByName?: string | null;
  dueDate?: string;
  percentComplete?: number | null;
  subtaskCount?: number;
  parentId?: string | null;
  blockedReason?: string | null;
  kindLabel?: string | null;
  sequence?: number | null;
}

export interface SpaceMemberModel {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone?: string;
  hideContactEmail?: boolean;
  hideContactPhone?: boolean;
  contactPrivacyTooltip?: string;
  initials: string;
  avatarUrl?: string;
  iconClass?: string;
  colorClass?: string;
  roleName: string;
  roleCode: string;
  roleId?: string;
  canContribute?: boolean;
  band: SpaceBand;
  status: 'Active' | 'Invited' | 'Removed' | string;
  joinedDate?: string;
  /** The space the seat sits on, when it isn't this one (the seat is inherited). */
  source?: string;
  inherited?: boolean;
  /** Set when the person's own seat on this space is Invited or Removed while they still reach it through an ancestor. */
  ownSeat?: { id: string; status: string; roleName: string; roleCode: string; canApprove: boolean; canRemove: boolean };
  /** Whether the viewer may approve, remove or change the role of this seat. */
  canApprove?: boolean;
  canRemove?: boolean;
  canChangeRole?: boolean;
}

export interface SpaceSettingsModel {
  id: string;
  name: string;
  description: string;
  spaceType: string;
  spaceTypeId: string;
  iconClass: string;
  color: string;
  imageUrl?: string | null;
  backgroundImageUrl: string;
  inheritsMembership: boolean;
  agentRetrieval: 'Included' | 'ExcludedFromParentScope' | 'ExcludedEntirely' | string;
  /** The name of the space's status (stage 1: one of its type's statuses). */
  status: string;
  /** True when the current status is terminal (Closed / Archived) and cannot be reopened. */
  isTerminal?: boolean;
  /** True when the current status is read-only (e.g. Paused, Closed, Archived). */
  isReadOnly?: boolean;
  /** Optional per-space MJ Communication Provider name for invite emails (empty/null inherits host default). */
  emailProviderName?: string | null;
  /** Optional per-space verified sender email address for invite emails (empty/null inherits host default). */
  emailFromAddress?: string | null;
}




/** A note of the space (B21), as the Notes tab lists it. */
export interface NoteModel {
  id: string;
  title: string;
  body: string;
  band: SpaceBand;
  visibility: 'Space' | 'Private';
  authorUserId: string;
  authorName: string;
  /** When it last changed, already formatted. */
  updatedLabel: string;
  /** The viewer wrote it: they edit and delete it. */
  isMine: boolean;
  /** The viewer may move it from Team to Shared (the plan's call 15). */
  canPromote: boolean;
  isPinned: boolean;
}

/** What the composer hands back: a new note (id null) or an edit. */
export interface NoteDraft {
  id: string | null;
  title: string;
  body: string;
  band: SpaceBand;
  visibility: 'Space' | 'Private';
}

/** What a member keeps at the top of a space (B22): a note, an item, or a granted view, query, dashboard or component. */
export interface PinModel {
  id: string;
  kind: 'Record' | 'Grant';
  title: string;
  subtitle: string;
  iconClass: string;
  /** Where it opens: a note ('note:<id>'), an item ('item:<id>') or a data entry ('grant:<id>'). */
  target: string;
  spaceId: string;
  spaceName: string;
}

/** One thing the data surface offers (B19): a granted view, query, dashboard or component. */
export interface DataEntryModel {
  grantId: string;
  kind: 'View' | 'Query' | 'Dashboard' | 'Component';
  label: string;
  band: SpaceBand;
  isDefault: boolean;
  isPinned: boolean;
}

export type SourceReceiptKind = 'SpaceItem' | 'KnowledgeSource';
export type SourceReceiptRankingMode = 'vector' | 'lexical' | 'grant' | 'none';

/** Persisted provenance receipt for an in-reach source supplied to or cited in a space agent answer (CT-2). */
export interface SpaceChatAnswerSourceReceipt {
  id: string;
  conversationDetailId: string;
  spaceId: string;
  sourceKind: SourceReceiptKind;
  spaceItemId: string | null;
  contentSourceId: string | null;
  targetEntityId: string | null;
  targetRecordId: string | null;
  sourceTitle: string;
  band: SpaceBand;
  wasSupplied: boolean;
  wasCited: boolean;
  retrievalRank: number | null;
  relevanceScore: number | null;
  rankingMode: SourceReceiptRankingMode;
  citationOrdinal: number | null;
  estimatedTokens: number;
  wasTruncated: boolean;
  sequence: number;
  originatingScopeId?: string | null;
  originatingScopeName?: string | null;
}

export type DataRowValue = string | number | boolean | Date | object | null | undefined;

/** What running an entry gave: rows for a view or query; an embedded host for a dashboard or component; or why nothing. */
export interface DataRunModel {
  grantId: string;
  status: 'running' | 'rows' | 'embedded' | 'unavailable' | 'error';
  columns: string[];
  rows: Record<string, DataRowValue>[];
  rowCount: number;
  message: string;
}

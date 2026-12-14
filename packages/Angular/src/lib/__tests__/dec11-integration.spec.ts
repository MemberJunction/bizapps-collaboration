/**
 * SPDX-License-Identifier: BUSL-1.1
 *
 * Real runtime integration & shell-state tests for the Dec 11 Collaboration UX:
 * - Pure helpers in `dec11-shell-state.ts` and `agent-turn.ts`
 * - Instantiated `CollaborationSectionResource` via Angular TestBed exercising:
 *   F-P0-1 Space Assistant persistence, targetSpaceId, ClientSafe/PlanMode, plan approval, clearing
 *   F-P0-2 View as Client Team isolation across conversations, drawer, slideover, switcher, and bell
 *   F-P0-3 MJ Docs save via Collaboration.UpdateSpaceDoc & per-version author resolution
 *   F-P0-4 Contact privacy masking via projectParticipantContactForViewer & profile persistence
 *   F-P0-5 Meeting rail/drawer integration & agenda persistence + revert on failure
 *   F-P0-6 Priorities deliverables sign-off, + Task linking, Client Preview task mutation guard
 *   F-P1-2 Share Check quotation <mark> match, "Share as is", notify behavior
 *   F-P1-3 Bell Mark All Read persistence via UserInfoEngine & multi-space watermarks
 *   F-P1-4 Per-message chat branching with Subject, quoted body, and active thread switch
 *   F-P1-5 Cross-space opted-in task titles
 *   F-P1-6 Client Portal auto-home-skip checking all spaces & mobile phone-nav gating
 *   F-P1-7 isMarkdownArtifactRow MIME / extension rejection of Office/binary files
 */
// @vitest-environment jsdom
import '@angular/compiler';
import { Component, EventEmitter, NO_ERRORS_SCHEMA, type Type } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { BehaviorSubject, Subject } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EntityFieldInfo, EntityInfo, UserInfo } from '@memberjunction/core';
import { UserInfoEngine } from '@memberjunction/core-entities';
import { FormResolverService } from '@memberjunction/ng-base-forms';
import { NavigationService, SharedService } from '@memberjunction/ng-shared';
import { MJReactModule } from '@memberjunction/ng-react';
import {
    createDefaultCalendarConnectionPreferences,
    createDefaultCollaborationNotificationPreferences,
    createDefaultContactPrivacyPreferences,
    type ShareCheckFinding,
    type SpacePrioritiesPayload,
} from '@mj-biz-apps/collaboration-core';
import { CollaborationEngineBase } from '@mj-biz-apps/collaboration-engine-base';
import {
    CollabAudiencePillComponent,
    CollabChatBranchDialogComponent,
    CollabChatFilesScopePanelComponent,
    CollabChatReadonlyBarComponent,
    CollabHomeListComponent,
    CollabMeetingRailComponent,
    CollabMjDocsEditorComponent,
    CollabNewConversationDialogComponent,
    CollabNewSpaceDialogComponent,
    CollabNotificationsBellPopoverComponent,
    CollabPinnedStripComponent,
    CollabQuickJumpDialogComponent,
    CollabShareCheckDialogComponent,
    CollabSpaceAssistantPanelComponent,
    CollabSpaceChatComponent,
    CollabSpaceDataComponent,
    CollabSpaceLibraryComponent,
    CollabSpaceMeetingDrawerComponent,
    CollabSpaceNotesComponent,
    CollabSpacePeopleComponent,
    CollabSpacePrioritiesOkrsComponent,
    CollabSpaceRailComponent,
    CollabSpaceSettingsComponent,
    CollabSpaceSwitcherPopoverComponent,
    CollabUserProfileComponent,
    CollabUploadDialogComponent,
    type CollabMeetingDrawerItem,
    type LibraryRowModel,
    type SpaceConversationItem,
    type TabItem,
    type TaskItemModel,
} from '@mj-biz-apps/collaboration-ng-widgets';
import { ApprovalInboxComponent, MyTasksComponent, TaskEditPanelComponent } from '@mj-biz-apps/tasks-ng';
import { spaceTurnInput } from '../logic/agent-turn.js';
import {
    BELL_ACK_PREFERENCE_KEY,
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
    readBellAckKeys,
    readStandaloneModePreference,
    resolveEffectiveAudienceForPreview,
    shouldSkipHomeForClientPortal,
    writeBellAckKeys,
    writeStandaloneModePreference,
} from '../logic/dec11-shell-state.js';
import { CollaborationNoAccessComponent } from '../no-access.component.js';
import { SpaceDetailsViewComponent } from '../space-details-view.component.js';
import { CollabSpaceWorkWorkspaceComponent } from '../space-work-workspace.component.js';
import { CollabContributedTabHostDirective } from '../contributed-tab-host.directive.js';
import { CollaborationSectionResource } from '../collaboration-section.component.js';

@Component({ selector: 'mjc-space-rail', standalone: true, template: '' })
class RailStub {}
@Component({ selector: 'mjc-audience-pill', standalone: true, template: '' })
class AudiencePillStub {}
@Component({ selector: 'mjc-collaboration-no-access', standalone: true, template: '' })
class NoAccessStub {}

const USER_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_USER_ID = '55555555-5555-4555-8555-555555555555';
const SPACE_1_ID = '11111111-1111-4111-8111-111111111111';
const SPACE_2_ID = '22222222-2222-4222-8222-222222222222';
const TYPE_STD_ID = '33333333-3333-4333-8333-333333333301';
const TYPE_STAFF_ID = '33333333-3333-4333-8333-333333333302';
const ROLE_OWNER_ID = '66666666-6666-4666-8666-666666666601';
const ROLE_CLIENT_ID = '66666666-6666-4666-8666-666666666602';
const AGENT_ID = '77777777-7777-4777-8777-777777777777';

interface MockGqlCall {
    query: string;
    variables: Record<string, object | string | number | boolean | null | undefined>;
}

interface MockRemoteOpCall {
    operationKey: string;
    input: object;
}

interface MockEntityInstance {
    ID: string;
    ConversationID?: string;
    Role?: string;
    Message?: string;
    UserID?: string | null;
    Status?: string;
    EndedAt?: Date | null;
    PercentComplete?: number | null;
    Subject?: string | null;
    Email?: string;
    LatestResult?: { CompleteMessage?: string };
    NewRecord: () => void;
    Load: (id: string) => Promise<boolean>;
    Save: () => Promise<boolean>;
}

interface MockRunViewParams {
    EntityName: string;
    ExtraFilter?: string;
    Fields?: string[];
}

interface MockRunViewResultRow {
    [key: string]: string | number | boolean | null | undefined;
}

interface MockRunViewResponse {
    Success: boolean;
    Results: MockRunViewResultRow[];
    ErrorMessage?: string;
}

const cleanups: Array<() => void> = [];

beforeAll(() => {
    if (!getTestBed().platform) {
        getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    }
});

afterEach(() => {
    while (cleanups.length > 0) {
        cleanups.pop()?.();
    }
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function configureSectionTestBed(): void {
    const activeApp$ = new BehaviorSubject<{ Name: string } | null>({ Name: 'Client Portal' });
    const navStub = {
        AppManager: {
            GetActiveApp: () => activeApp$.value,
            ActiveApp: activeApp$.asObservable(),
        },
        QueryParamChanged$: new Subject(),
        ObserveTabQueryParams: () => new BehaviorSubject<Record<string, string>>({}),
        IsTabShowingResource: () => true,
        GetTabQueryParams: () => ({}),
        SetAgentContext: vi.fn(),
        UpdateTabQueryParams: vi.fn(),
    };

    TestBed.configureTestingModule({
        providers: [
            { provide: NavigationService, useValue: navStub },
            { provide: FormResolverService, useValue: { ResolveFormForEntity: async () => ({ kind: 'none' }) } },
        ],
    });

    TestBed.overrideComponent(CollaborationSectionResource, {
        remove: {
            imports: [
                CollabSpaceRailComponent,
                CollabAudiencePillComponent,
                CollaborationNoAccessComponent,
                SpaceDetailsViewComponent,
                CollabSpaceLibraryComponent,
                CollabSpaceWorkWorkspaceComponent,
                CollabSpaceChatComponent,
                CollabSpacePeopleComponent,
                CollabSpaceNotesComponent,
                CollabPinnedStripComponent,
                CollabSpaceDataComponent,
                CollabNewConversationDialogComponent,
                CollabNewSpaceDialogComponent,
                CollabUploadDialogComponent,
                CollabShareCheckDialogComponent,
                CollabHomeListComponent,
                TaskEditPanelComponent,
                MJReactModule,
                MyTasksComponent,
                ApprovalInboxComponent,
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
                CollabSpaceSettingsComponent,
            ],
        },
        add: {
            imports: [RailStub, AudiencePillStub, NoAccessStub],
            schemas: [NO_ERRORS_SCHEMA],
        },
    });
}

function createHarnessProvider(options?: {
    runViewHandler?: (params: MockRunViewParams) => Promise<MockRunViewResponse>;
    entityFactory?: (entityName: string) => MockEntityInstance;
    gqlHandler?: (
        query: string,
        variables: Record<string, object | string | number | boolean | null | undefined>,
    ) => Promise<Record<string, object | null | undefined>>;
    routeOpHandler?: (
        operationKey: string,
        input: object,
    ) => Promise<{ Success: boolean; Output?: object; ErrorMessage?: string }>;
}) {
    const gqlCalls: MockGqlCall[] = [];
    const remoteOpCalls: MockRemoteOpCall[] = [];
    const currentUser = new UserInfo(undefined, {
        ID: USER_ID,
        Name: 'Ada Owner',
        FirstLast: 'Ada Owner',
        Email: 'ada@acme.com',
        Type: 'Owner',
        UserRoles: [],
    });

    const spacesEntityInfo = new EntityInfo({
        ID: 'ent-spaces',
        Name: 'MJ_BizApps_Collaboration: Spaces',
        BaseTable: 'Space',
        BaseView: 'vwSpaces',
    });
    spacesEntityInfo.Fields.push(new EntityFieldInfo({ ID: 'f-1', Name: 'ID', IsPrimaryKey: true, Type: 'uniqueidentifier' }));

    const providerStub = {
        CurrentUser: currentUser,
        Authorizations: [],
        AuthorizationRoles: [],
        EntityByName: (name: string) =>
            name === 'MJ_BizApps_Collaboration: Spaces' ? spacesEntityInfo : undefined,
        RunView: async (params: MockRunViewParams): Promise<MockRunViewResponse> =>
            options?.runViewHandler
                ? options.runViewHandler(params)
                : { Success: true, Results: [] },
        RunViews: async (queries: MockRunViewParams[]): Promise<MockRunViewResponse[]> =>
            Promise.all(queries.map((q) => providerStub.RunView(q))),
        GetEntityObject: async (entityName: string): Promise<MockEntityInstance> => {
            if (options?.entityFactory) {
                return options.entityFactory(entityName);
            }
            let recordId = '';
            return {
                get ID() {
                    return recordId;
                },
                set ID(val: string) {
                    recordId = val;
                },
                NewRecord() {
                    recordId = '11111111-aaaa-4111-8111-111111111111';
                },
                Load: async (id: string) => {
                    recordId = id;
                    return true;
                },
                Save: async () => true,
            };
        },
        ExecuteGQL: async (
            query: string,
            variables: Record<string, object | string | number | boolean | null | undefined>,
        ) => {
            gqlCalls.push({ query, variables });
            if (options?.gqlHandler) {
                return options.gqlHandler(query, variables);
            }
            return {};
        },
        RouteOperation: async (operationKey: string, input: object) => {
            remoteOpCalls.push({ operationKey, input });
            if (options?.routeOpHandler) {
                return options.routeOpHandler(operationKey, input);
            }
            return { Success: true, Output: { Success: true } };
        },
    };

    const proto = CollaborationSectionResource.prototype;
    const origProvider = Object.getOwnPropertyDescriptor(proto, 'ProviderToUse');
    const origRunView = Object.getOwnPropertyDescriptor(proto, 'RunViewToUse');
    Object.defineProperty(proto, 'ProviderToUse', { configurable: true, get: () => providerStub });
    Object.defineProperty(proto, 'RunViewToUse', { configurable: true, get: () => providerStub });
    cleanups.push(() => {
        if (origProvider) Object.defineProperty(proto, 'ProviderToUse', origProvider);
        else Reflect.deleteProperty(proto, 'ProviderToUse');
        if (origRunView) Object.defineProperty(proto, 'RunViewToUse', origRunView);
        else Reflect.deleteProperty(proto, 'RunViewToUse');
    });

    const notifySpy = vi.fn();
    vi.spyOn(SharedService, 'Instance', 'get').mockReturnValue({
        CreateSimpleNotification: notifySpy,
        OpenEntityRecord: vi.fn(),
    } as Partial<SharedService> as SharedService);

    return { providerStub, currentUser, gqlCalls, remoteOpCalls, notifySpy };
}

describe('Dec 11 pure shell-state & agent-turn helpers', () => {
    it('forwards ClientSafe and PlanMode options in spaceTurnInput (F-P0-1)', () => {
        const input = spaceTurnInput(
            SPACE_2_ID,
            { ConversationId: 'conv-asst', UserMessageId: 'msg-uuid-1', AgentId: AGENT_ID },
            'Subtree',
            { clientSafe: true, planMode: true },
        );
        expect(input).toEqual({
            SpaceID: SPACE_2_ID,
            ConversationID: 'conv-asst',
            UserMessageID: 'msg-uuid-1',
            AgentID: AGENT_ID,
            RetrievalScope: 'Subtree',
            ClientSafe: true,
            PlanMode: true,
            Background: true,
        });
    });

    it('drops write gates, Settings tab, Team rows, and Team threads during View as Client (F-P0-2)', () => {
        const effective = resolveEffectiveAudienceForPreview({
            canSeeTeamSide: true,
            canAddHere: true,
            canContribute: true,
            canInviteHere: true,
            canShareItems: true,
            isClientPreview: true,
        });
        expect(effective).toEqual({
            canSeeTeamSide: false,
            canAddHere: false,
            canContribute: false,
            canInviteHere: false,
            canShareItems: false,
            isReadOnlyPreview: true,
        });

        const tabs: TabItem[] = [
            { id: 'Overview', label: 'Overview', icon: '' },
            { id: 'Chat', label: 'Chat', icon: '' },
            { id: 'Settings', label: 'Settings', icon: '' },
        ];
        expect(filterTabsForClientPreview(tabs, true).map((t) => t.id)).toEqual(['Overview', 'Chat']);

        const rows: LibraryRowModel[] = [
            { id: 'r1', kind: 'doc', name: 'Shared.md', band: 'Shared', folder: 'Docs', who: 'Ada', when: 'Today', tags: [], artifactId: 'a1' },
            { id: 'r2', kind: 'doc', name: 'Team.md', band: 'Team', folder: 'Internal', who: 'Ada', when: 'Today', tags: [], artifactId: 'a2' },
        ];
        expect(filterLibraryRowsForAudience(rows, effective.canSeeTeamSide).map((r) => r.id)).toEqual(['r1']);
        expect(mapLibraryRowsToScopedFiles(rows, 'Northwind', false).map((f) => f.Id)).toEqual(['r1']);

        const convs: SpaceConversationItem[] = [
            { id: 'c-1', name: 'General', kind: 'General', band: 'Shared' },
            { id: 'c-2', name: 'Staff Sync', kind: 'Private', band: 'Team' },
        ];
        expect(filterConversationsForAudience(convs, false).map((c) => c.id)).toEqual(['c-1']);

        const quickJump = buildQuickJumpResults({
            spaces: [{ id: SPACE_1_ID, name: 'Northwind' }],
            libraryRows: rows,
            conversations: convs,
            effectiveCanSeeTeamSide: false,
            activeSpaceId: SPACE_1_ID,
            activeSpaceName: 'Northwind',
        });
        expect(quickJump.some((r) => r.band === 'Team')).toBe(false);
    });

    it('includes saysNow verbatim in quotation for <mark> highlighting and forces apply=false on "Share as is" (F-P1-2)', () => {
        const findings: ShareCheckFinding[] = [
            {
                id: 'f-1',
                saysNow: 'Internal margin is 42%',
                becomes: '[Removed margin]',
                reason: 'Contains internal pricing margin',
                category: 'internal-jargon',
                severity: 'high',
                selectedByDefault: true,
            },
            {
                id: 'f-2',
                saysNow: 'TODO: verify date',
                becomes: '',
                reason: 'Draft marker remaining in text',
                category: 'draft-marker',
                severity: 'medium',
                selectedByDefault: true,
            },
        ];

        const dialogModels = mapShareCheckFindingsToDialogModels(findings);
        expect(dialogModels[0].quotation.indexOf(dialogModels[0].originalPhrase)).toBeGreaterThanOrEqual(0);
        expect(dialogModels[1].quotation.indexOf(dialogModels[1].originalPhrase)).toBeGreaterThanOrEqual(0);

        // "Share as is" (applyFixes = false) MUST NOT apply staged appliedIds
        const shareAsIs = buildShareCheckRedactionInstructions(findings, false, new Set(['f-1', 'f-2']));
        expect(shareAsIs.every((i) => i.apply === false)).toBe(true);

        // "Apply & Share" honors selective appliedIds when provided, or applies all when empty
        const selectiveApply = buildShareCheckRedactionInstructions(findings, true, new Set(['f-1']));
        expect(selectiveApply.map((i) => i.apply)).toEqual([true, false]);

        const applyAll = buildShareCheckRedactionInstructions(findings, true);
        expect(applyAll.every((i) => i.apply === true)).toBe(true);
    });

    it('filters Team notices and staff-only Needs You / Invitations when includeTeam=false and respects bell ack keys (F-P0-2, F-P1-3)', () => {
        const baseInput = {
            spaceNotices: [
                {
                    ID: 'n-shared',
                    SpaceID: SPACE_1_ID,
                    ActorUserID: USER_ID,
                    EventKind: 'Mention' as const,
                    Band: 'Shared' as const,
                    Title: 'Shared mention',
                    Body: 'Please review',
                    TargetEntityID: null,
                    TargetRecordID: 'msg-1',
                    MetadataJSON: null,
                    EventTimestamp: '2026-12-13T10:00:00Z',
                    IsUnread: true,
                },
                {
                    ID: 'n-team',
                    SpaceID: SPACE_1_ID,
                    ActorUserID: USER_ID,
                    EventKind: 'Reply' as const,
                    Band: 'Team' as const,
                    Title: 'Internal team reply',
                    Body: 'Staff only',
                    TargetEntityID: null,
                    TargetRecordID: 'msg-2',
                    MetadataJSON: null,
                    EventTimestamp: '2026-12-13T10:01:00Z',
                    IsUnread: true,
                },
            ],
            overviewNeedsYou: [
                { id: 'ny-1', variant: 'warn' as const, title: 'Approve seat', subtitle: 'Waiting', actionLabel: 'Review' },
            ],
            homeInvitations: [
                { SeatID: 'seat-1', SpaceID: SPACE_1_ID, SpaceName: 'Northwind', Person: 'Guest', RoleName: 'Member', InvitedAt: '2026-12-12T08:00:00Z' },
            ],
            homeTasks: [
                { TaskID: 't-1', Name: 'Review brief', Status: 'Open', Priority: 'High', DueAt: '2026-12-20', SpaceID: SPACE_1_ID, SpaceName: 'Northwind' },
            ],
            spaceTitle: 'Northwind',
            activeSpaceId: SPACE_1_ID,
        };

        const clientPreviewItems = buildBellNotifications({ ...baseInput, includeTeam: false });
        expect(clientPreviewItems.map((i) => i.id)).toEqual(['notice:n-shared', 'task:t-1']);

        const staffItemsAcked = buildBellNotifications({
            ...baseInput,
            includeTeam: true,
            acknowledgedKeys: new Set(['need:ny-1', 'invite:seat-1']),
        });
        expect(staffItemsAcked.find((i) => i.id === 'need:ny-1')?.isUnread).toBe(false);
        expect(staffItemsAcked.find((i) => i.id === 'invite:seat-1')?.isUnread).toBe(false);
    });

    it('rejects .docx, .pdf, .xlsx, .pptx, and binary MIME types in isMarkdownArtifactRow (F-P1-7)', () => {
        const makeRow = (overrides: Partial<LibraryRowModel>): LibraryRowModel => ({
            id: 'item-1',
            kind: 'doc',
            name: 'File',
            band: 'Shared',
            folder: 'Docs',
            who: 'Ada',
            when: 'Today',
            tags: [],
            artifactId: 'art-1',
            ...overrides,
        });

        expect(isMarkdownArtifactRow(makeRow({ name: 'Client Brief.md', artifactType: 'Markdown Document' }))).toBe(true);
        expect(isMarkdownArtifactRow(makeRow({ name: 'Notes', artifactType: 'text/markdown' }))).toBe(true);
        expect(isMarkdownArtifactRow(makeRow({ name: 'Meeting Notes', artifactType: 'Document' }))).toBe(true);

        expect(isMarkdownArtifactRow(makeRow({ name: 'Engagement.docx', artifactType: 'Document' }))).toBe(false);
        expect(isMarkdownArtifactRow(makeRow({ name: 'Signed.pdf', artifactType: 'application/pdf' }))).toBe(false);
        expect(isMarkdownArtifactRow(makeRow({ name: 'Forecast.xlsx', artifactType: 'Spreadsheet' }))).toBe(false);
        expect(isMarkdownArtifactRow(makeRow({ name: 'Deck.pptx', artifactType: 'Presentation' }))).toBe(false);
        expect(
            isMarkdownArtifactRow(
                makeRow({
                    name: 'UploadedDoc',
                    artifactType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                }),
            ),
        ).toBe(false);
    });

    it('preserves Description, OwnerName, DueDate, and MetricPrefix in mapSpacePrioritiesToWidgetModels (F-P0-6)', () => {
        const payload: SpacePrioritiesPayload = {
            version: 1,
            metrics: [
                {
                    id: 'm-1',
                    title: 'Net Revenue',
                    group: 'Finance',
                    current: 80,
                    target: 100,
                    prefix: '$',
                    metricPrefix: '$',
                    suffix: 'M',
                    band: 'Shared',
                    updatedAtIso: '2026-12-13T10:00:00Z',
                },
            ],
            priorities: [
                {
                    id: 'p-1',
                    title: 'Close Q4 Audit',
                    description: 'Complete external audit sign-off',
                    group: 'Compliance',
                    band: 'Shared',
                    rollupMode: 'metric',
                    current: 50,
                    target: 100,
                    metricPrefix: '~',
                    unit: '%',
                    ownerName: 'Ada Owner',
                    dueDate: '2026-12-31',
                    linkedTaskIds: ['t-1'],
                },
                {
                    id: 'p-2',
                    title: 'Internal Staffing',
                    description: 'Team-only goal',
                    group: 'Ops',
                    band: 'Team',
                    rollupMode: 'tasks',
                    current: 1,
                    target: 2,
                    unit: 'tasks',
                    linkedTaskIds: [],
                },
            ],
        };
        const tasks: TaskItemModel[] = [
            { id: 't-1', name: 'Prepare working papers', status: 'Completed', priority: 'High', band: 'Shared' },
        ];

        const projected = mapSpacePrioritiesToWidgetModels(payload, tasks, false, 'Ada Owner', new Set(['t-1']));
        expect(projected.metrics[0].Prefix).toBe('$');
        expect(projected.priorities).toHaveLength(1);
        expect(projected.priorities[0]).toMatchObject({
            Id: 'p-1',
            Description: 'Complete external audit sign-off',
            OwnerName: 'Ada Owner',
            DueDate: '2026-12-31',
            MetricPrefix: '~',
            MetricSuffix: '%',
        });
        expect(projected.tasks[0].PriorityId).toBe('p-1');
    });

    it('persists bell ack keys and standalone preference cleanly via preference bridge (F-P1-3)', () => {
        const store = new Map<string, string>();
        const bridge = {
            GetSetting: (k: string) => store.get(k),
            SetSettingDebounced: (k: string, v: string) => {
                store.set(k, v);
            },
        };

        writeBellAckKeys(['need:n-1', 'invite:seat-1'], bridge);
        expect(store.get(BELL_ACK_PREFERENCE_KEY)).toBeDefined();
        expect(readBellAckKeys(bridge)).toEqual(['need:n-1', 'invite:seat-1']);

        writeStandaloneModePreference(true, bridge);
        expect(readStandaloneModePreference(bridge)).toBe(true);

        expect(
            shouldSkipHomeForClientPortal({ isStaff: false, visibleSpaceCount: 2 }),
        ).toBe(true);
        expect(
            shouldSkipHomeForClientPortal({ isStaff: true, visibleSpaceCount: 2 }),
        ).toBe(false);

        const profile = buildUserProfileState({
            displayName: 'Ada Owner',
            email: 'ada@acme.com',
            privacy: { ...createDefaultContactPrivacyPreferences(), hideContactOnMagicLink: true },
            contactPrivacyMode: 'Team Only',
            notifications: createDefaultCollaborationNotificationPreferences(),
            calendar: createDefaultCalendarConnectionPreferences(),
        });
        expect(profile.hideContactOnMagicLink).toBe(true);
        expect(profile.contactPrivacyMode).toBe('Team Only');

        const summary = buildBellStatusSummary(createDefaultCollaborationNotificationPreferences(), 3);
        expect(summary.optedInSpaceCount).toBe(3);
    });
});

describe('CollaborationSectionResource real runtime integration tests', () => {
    it('toggleClientPreview closes Team drawer/slideover/meeting, switches away from Team thread, filters bell & StaffOnly spaces, and clears assistantMessages (F-P0-2)', () => {
        createHarnessProvider();
        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;

        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);
        vi.spyOn(CollaborationEngineBase.Instance, 'SpaceTypeById').mockImplementation((id: string) => {
            if (id === TYPE_STAFF_ID) {
                return {
                    ID: TYPE_STAFF_ID,
                    Name: 'Internal Ops',
                    Configuration: JSON.stringify({ Seats: { Audience: 'StaffOnly' } }),
                } as ReturnType<typeof CollaborationEngineBase.Instance.SpaceTypeById>;
            }
            return {
                ID: TYPE_STD_ID,
                Name: 'Client Space',
                Configuration: null,
            } as ReturnType<typeof CollaborationEngineBase.Instance.SpaceTypeById>;
        });

        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [
            { ID: SPACE_1_ID, Name: 'Client Engagement', SpaceTypeID: TYPE_STD_ID },
            { ID: SPACE_2_ID, Name: 'Internal Practice', SpaceTypeID: TYPE_STAFF_ID },
        ];
        comp.spaces = [
            { id: SPACE_1_ID, name: 'Client Engagement', iconClass: 'fa-solid fa-compass', color: '', level: 0, isStarred: false, unread: false, isLocked: false },
            { id: SPACE_2_ID, name: 'Internal Practice', iconClass: 'fa-solid fa-lock', color: '', level: 0, isStarred: false, unread: false, isLocked: false },
        ];
        comp.spaceConversations = [
            { id: 'conv-team', name: 'Team Sync', kind: 'Private', band: 'Team' },
            { id: 'conv-shared', name: 'General', kind: 'General', band: 'Shared' },
        ];
        comp.activeConversationId = 'conv-team';
        comp.libraryRows = [
            { id: 'item-team', kind: 'doc', name: 'Internal.md', band: 'Team', folder: 'Internal', who: 'Ada', when: 'Today', tags: [], artifactId: 'art-team' },
            { id: 'item-shared', kind: 'doc', name: 'Brief.md', band: 'Shared', folder: 'Docs', who: 'Ada', when: 'Today', tags: [], artifactId: 'art-shared' },
        ];
        comp.selectedItemId = 'item-team';
        comp.isDrawerOpen = true;
        comp.activeArtifactSlideoverId = 'art-team';
        comp.isArtifactSlideoverOpen = true;
        comp.activeMeetingDrawerItem = {
            Id: 'mtg-team',
            Title: 'Staff Debrief',
            Band: 'Team',
            DateLabel: 'Dec 13',
            TimeLabel: '10:00 AM',
            Status: 'Scheduled',
            Agenda: [],
            LinkedDocs: [],
        } as CollabMeetingDrawerItem;
        comp.assistantMessages = [
            { Id: 'm1', Role: 'user', Text: 'Internal question' },
        ];
        comp.spaceNotices = [
            { ID: 'n1', SpaceID: SPACE_1_ID, ActorUserID: USER_ID, EventKind: 'Reply', Band: 'Team', Title: 'Team ping', Body: 'Internal', TargetEntityID: null, TargetRecordID: null, MetadataJSON: null, EventTimestamp: '2026-12-13T10:00:00Z', IsUnread: true },
            { ID: 'n2', SpaceID: SPACE_1_ID, ActorUserID: USER_ID, EventKind: 'Share', Band: 'Shared', Title: 'Shared doc', Body: 'Client visible', TargetEntityID: null, TargetRecordID: null, MetadataJSON: null, EventTimestamp: '2026-12-13T10:01:00Z', IsUnread: true },
        ];
        comp.overviewNeedsYou = [{ id: 'ny-1', variant: 'warn', title: 'Approve seat', subtitle: 'Wait', actionLabel: 'Go' }];

        comp.toggleClientPreview();

        expect(comp.isClientPreview).toBe(true);
        expect(comp.effectiveCanSeeTeamSide).toBe(false);
        expect(comp.isDrawerOpen).toBe(false);
        expect(comp.selectedItemId).toBeNull();
        expect(comp.isArtifactSlideoverOpen).toBe(false);
        expect(comp.activeArtifactSlideoverId).toBeNull();
        expect(comp.activeMeetingDrawerItem).toBeNull();
        expect(comp.activeConversationId).toBe('conv-shared');
        expect(comp.visibleSpaceConversations.map((c) => c.id)).toEqual(['conv-shared']);
        expect(comp.assistantMessages).toEqual([]);
        expect(comp.bellNotificationItems.map((b) => b.id)).toEqual(['notice:n2']);
        expect(comp.switcherSpaces.map((s) => s.id)).toEqual([SPACE_1_ID]);
    });

    it('onAssistantMessageSent persists real user UUID, enforces targetSpaceId/ClientSafe/PlanMode, loads real reply, and aborts cleanly on save error (F-P0-1)', async () => {
        const REAL_USER_MSG_UUID = '99999999-1111-4111-8111-111111111111';
        const ASSISTANT_CONV_UUID = '88888888-2222-4222-8222-222222222222';
        let userDetailSaveShouldSucceed = true;
        let lastSavedConversationDetail: MockEntityInstance | null = null;

        const { currentUser, gqlCalls } = createHarnessProvider({
            runViewHandler: async (params) => {
                if (params.EntityName === 'MJ: Conversation Details') {
                    return {
                        Success: true,
                        Results: [
                            {
                                ID: '77777777-3333-4333-8333-333333333333',
                                Message: '1. Audit Shared brief\n2. Draft client checklist',
                                Status: 'Complete',
                            },
                        ],
                    };
                }
                return { Success: true, Results: [] };
            },
            entityFactory: (entityName) => {
                let id = '';
                const entity: MockEntityInstance = {
                    get ID() {
                        return id;
                    },
                    set ID(val: string) {
                        id = val;
                    },
                    LatestResult: { CompleteMessage: 'DB constraint error' },
                    NewRecord() {
                        id = REAL_USER_MSG_UUID;
                    },
                    Load: async (loadId: string) => {
                        id = loadId;
                        return true;
                    },
                    Save: async () => userDetailSaveShouldSucceed,
                };
                if (entityName === 'MJ: Conversation Details') {
                    lastSavedConversationDetail = entity;
                }
                return entity;
            },
            gqlHandler: async (query) => {
                if (query.includes('CreateSpaceConversation')) {
                    return { CreateSpaceConversation: { Success: true, ConversationID: ASSISTANT_CONV_UUID } };
                }
                if (query.includes('GetSpaceChatHostRules')) {
                    return { GetSpaceChatHostRules: { Success: true, DefaultAgentID: AGENT_ID } };
                }
                if (query.includes('ExecuteSpaceChatTurn')) {
                    return {
                        ExecuteSpaceChatTurn: {
                            Success: true,
                            ReplyDetailIDs: ['77777777-3333-4333-8333-333333333333'],
                            AgentRunID: 'run-1',
                            CitationsJSON: JSON.stringify([
                                { SpaceItemID: 'i-shared', SpaceID: SPACE_2_ID, EntityID: 'e1', RecordID: 'r-s', Name: 'Shared Brief', Band: 'Shared' },
                                { SpaceItemID: 'i-team', SpaceID: SPACE_2_ID, EntityID: 'e1', RecordID: 'r-t', Name: 'Team Notes', Band: 'Team' },
                            ]),
                        },
                    };
                }
                return {};
            },
        });

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [
            { ID: SPACE_1_ID, Name: 'Space One', SpaceTypeID: TYPE_STD_ID },
            { ID: SPACE_2_ID, Name: 'Space Two', SpaceTypeID: TYPE_STD_ID },
        ];
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);

        await comp.onAssistantMessageSent({
            Text: 'Summarize Space Two',
            SpaceId: SPACE_2_ID,
            ScopeMode: 'sub-spaces',
            ClientSafeMode: true,
            PlanFirst: true,
        });

        expect(lastSavedConversationDetail?.ConversationID).toBe(ASSISTANT_CONV_UUID);
        expect(comp.assistantMessages[0].Id).toBe(REAL_USER_MSG_UUID);
        expect(comp.assistantMessages[0].Id).not.toContain('asst-u-');

        const turnCall = gqlCalls.find((c) => c.query.includes('ExecuteSpaceChatTurn'));
        expect(turnCall).toBeDefined();
        expect(turnCall?.variables['input']).toEqual({
            SpaceID: SPACE_2_ID,
            ConversationID: ASSISTANT_CONV_UUID,
            UserMessageID: REAL_USER_MSG_UUID,
            AgentID: AGENT_ID,
            Route: 'HostDefault',
            RetrievalScope: 'Subtree',
            ClientSafe: true,
            PlanMode: true,
            Background: true,
        });

        const assistantReply = comp.assistantMessages[1];
        expect(assistantReply.Text).toBe('1. Audit Shared brief\n2. Draft client checklist');
        expect(assistantReply.PlanSteps?.map((s) => s.Title)).toEqual([
            'Audit Shared brief',
            'Draft client checklist',
        ]);
        expect(assistantReply.Sources?.map((s) => s.Title)).toEqual(['Shared Brief']);

        // Approving plan fires real follow-up turn with PlanMode: false
        comp.onAssistantPlanApproved(assistantReply.Id);
        await new Promise((r) => setTimeout(r, 10));
        const turnCallsAfterApprove = gqlCalls.filter((c) => c.query.includes('ExecuteSpaceChatTurn'));
        expect(turnCallsAfterApprove.length).toBe(2);
        expect((turnCallsAfterApprove[1].variables['input'] as { PlanMode?: boolean }).PlanMode).toBe(false);

        // Selecting another space clears assistantMessages to avoid cross-space leaks
        comp.onAssistantSpaceSelected({ Id: SPACE_1_ID, Name: 'Space One' });
        expect(comp.assistantMessages).toEqual([]);

        // When persisting user message fails, handleAgentTurn MUST NOT be invoked
        userDetailSaveShouldSucceed = false;
        const countBeforeFail = gqlCalls.filter((c) => c.query.includes('ExecuteSpaceChatTurn')).length;
        await comp.onAssistantMessageSent({
            Text: 'Should fail safely',
            SpaceId: SPACE_2_ID,
            ScopeMode: 'this-space',
            ClientSafeMode: false,
            PlanFirst: false,
        });
        expect(gqlCalls.filter((c) => c.query.includes('ExecuteSpaceChatTurn')).length).toBe(countBeforeFail);
        expect(comp.assistantMessages.some((m) => m.Text.includes('DB constraint error'))).toBe(true);
    });

    it('blocks onTaskToggled mutations during Client Preview (F-P0-6)', async () => {
        const { providerStub, notifySpy } = createHarnessProvider();
        const entitySpy = vi.spyOn(providerStub, 'GetEntityObject');

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        vi.spyOn(comp, 'canContribute', 'get').mockReturnValue(true);
        comp.isClientPreview = true;

        const task: TaskItemModel = {
            id: 'task-1',
            name: 'Shared task',
            status: 'Open',
            priority: 'Medium',
            band: 'Shared',
        };
        await comp.onTaskToggled(task);

        expect(task.status).toBe('Open');
        expect(entitySpy).not.toHaveBeenCalled();
        expect(notifySpy).toHaveBeenCalled();
    });

    it('routes MJ Docs saves through Collaboration.UpdateSpaceDoc and resolves per-version authors (F-P0-3)', async () => {
        const DOC_ITEM_ID = 'dddd1111-1111-4111-8111-111111111101';
        const DOC_ARTIFACT_ID = 'dddd2222-2222-4222-8222-222222222201';
        const VER_1_ID = 'dddd3333-3333-4333-8333-333333333301';
        const VER_2_ID = 'dddd3333-3333-4333-8333-333333333302';
        const VER_3_ID = 'dddd3333-3333-4333-8333-333333333303';
        let updateShouldSucceed = true;
        const { currentUser, remoteOpCalls, notifySpy } = createHarnessProvider({
            runViewHandler: async (params) => {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                    return {
                        Success: true,
                        Results: [{ ID: DOC_ITEM_ID, Band: 'Shared', Folder: 'Docs', ArtifactVersionID: VER_2_ID }],
                    };
                }
                if (params.EntityName === 'MJ: Artifact Versions') {
                    return {
                        Success: true,
                        Results: [
                            { ID: VER_2_ID, ArtifactID: DOC_ARTIFACT_ID, VersionNumber: 2, Content: '# V2', Description: 'Edit', UserID: OTHER_USER_ID, __mj_CreatedAt: '2026-12-13T12:00:00Z' },
                            { ID: VER_1_ID, ArtifactID: DOC_ARTIFACT_ID, VersionNumber: 1, Content: '# V1', Description: 'Init', UserID: USER_ID, __mj_CreatedAt: '2026-12-12T12:00:00Z' },
                        ],
                    };
                }
                if (params.EntityName === 'MJ: Users') {
                    return {
                        Success: true,
                        Results: [{ ID: OTHER_USER_ID, Name: 'Jordan Reviewer', FirstLast: 'Jordan Reviewer' }],
                    };
                }
                return { Success: true, Results: [] };
            },
            routeOpHandler: async (operationKey) => {
                if (operationKey === 'Collaboration.UpdateSpaceDoc') {
                    if (!updateShouldSucceed) {
                        return { Success: false, ErrorMessage: 'Permission denied by server' };
                    }
                    return {
                        Success: true,
                        Output: {
                            Success: true,
                            SpaceItemID: DOC_ITEM_ID,
                            ArtifactID: DOC_ARTIFACT_ID,
                            ArtifactVersionID: VER_3_ID,
                            VersionNumber: 3,
                            Title: 'Updated Charter.md',
                        },
                    };
                }
                return { Success: true, Output: { Success: true } };
            },
        });

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);
        vi.spyOn(comp, 'canContribute', 'get').mockReturnValue(true);

        await comp.openSpaceDocEditor({
            id: DOC_ITEM_ID,
            kind: 'doc',
            name: 'Charter.md',
            band: 'Shared',
            folder: 'Docs',
            who: 'Fallback User',
            when: 'Yesterday',
            tags: [],
            artifactId: DOC_ARTIFACT_ID,
        });

        expect(comp.activeDocModel?.versions.map((v) => v.authorName)).toEqual([
            'Jordan Reviewer',
            'Ada Owner',
        ]);

        await comp.onSaveDocNewVersion({
            docId: DOC_ITEM_ID,
            title: 'Updated Charter.md',
            content: '# Updated content',
            changeNote: 'Added section 2',
        });

        const updateCall = remoteOpCalls.find((c) => c.operationKey === 'Collaboration.UpdateSpaceDoc');
        expect(updateCall).toBeDefined();
        expect(updateCall?.input).toMatchObject({
            SpaceItemID: DOC_ITEM_ID,
            Title: 'Updated Charter.md',
            Content: '# Updated content',
            ChangeNote: 'Added section 2',
        });
        expect(comp.activeDocModel?.versions[0].versionNumber).toBe(3);
        expect(notifySpy).toHaveBeenCalledWith('Saved v3.', 'success', 3000);

        // On server error, must NOT increment versions or claim "Saved"
        updateShouldSucceed = false;
        notifySpy.mockClear();
        await comp.onSaveDocNewVersion({
            docId: DOC_ITEM_ID,
            title: 'Should Fail',
            content: '# Bad',
            changeNote: 'Should not persist',
        });
        expect(comp.activeDocModel?.versions[0].versionNumber).toBe(3);
        expect(notifySpy).toHaveBeenCalledWith(
            expect.stringContaining('Could not save version'),
            'error',
            5000,
        );
    });

    it('masks opted-out member contact details in Client Preview via projectParticipantContactForViewer and persists profile privacy (F-P0-4)', async () => {
        const { currentUser, remoteOpCalls } = createHarnessProvider();
        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [{ ID: SPACE_1_ID, Name: 'Client Space', SpaceTypeID: TYPE_STD_ID, ContactPrivacyLevel: 'Standard' }];
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);

        comp['applySpaceMembersResult'](
            SPACE_1_ID,
            {
                Success: true,
                Results: [
                    {
                        ID: 'seat-self',
                        SpaceID: SPACE_1_ID,
                        UserID: USER_ID,
                        User: 'Ada Owner',
                        SpaceRoleTypeID: ROLE_OWNER_ID,
                        Band: 'Team',
                        Status: 'Active',
                        __mj_CreatedAt: '2026-12-01',
                    },
                    {
                        ID: 'seat-other',
                        SpaceID: SPACE_1_ID,
                        UserID: OTHER_USER_ID,
                        User: 'Jordan OptOut',
                        HideContactEmailFromParticipants: true,
                        ContactPrivacyMode: 'Team Only',
                        SpaceRoleTypeID: ROLE_CLIENT_ID,
                        Band: 'Shared',
                        Status: 'Active',
                        __mj_CreatedAt: '2026-12-01',
                    },
                ],
            },
            [{ id: SPACE_1_ID, name: 'Client Space' }],
            [
                { ID: USER_ID, Email: 'ada@acme.com', UserImageURL: '' },
                { ID: OTHER_USER_ID, Email: 'secret-jordan@client.com', UserImageURL: '' },
            ],
            [{ ID: 'per-2', LinkedUserID: OTHER_USER_ID, PhotoURL: '', Phone: '555-0199' }],
        );

        // Staff viewer sees Jordan's email before preview
        expect(comp.spaceMembers.find((m) => m.userId === OTHER_USER_ID)?.email).toBe('secret-jordan@client.com');

        // Toggle Client Preview -> projectParticipantContactForViewer masks Jordan's email & phone!
        comp.toggleClientPreview();
        const maskedMember = comp.spaceMembers.find((m) => m.userId === OTHER_USER_ID);
        expect(maskedMember?.email).toBe('');
        expect(maskedMember?.phone).toBeUndefined();
        expect(maskedMember?.hideContactEmail).toBe(true);
        expect(maskedMember?.hideContactPhone).toBe(true);
        expect(maskedMember?.contactPrivacyTooltip).toBeTruthy();

        await comp.onUserProfileChanged({
            ...comp.userProfileState,
            showEmail: false,
            hideContactOnMagicLink: true,
            contactPrivacyMode: 'Team Only',
        });

        const privacyCall = remoteOpCalls.find((c) => c.operationKey === 'Collaboration.UpdateContactPrivacy');
        expect(privacyCall).toBeDefined();
        expect(privacyCall?.input).toMatchObject({
            HideContactEmailFromParticipants: true,
            ContactPrivacyMode: 'Team Only',
            ApplyToAllSpaces: true,
            Patch: {
                shareEmail: false,
                hideContactOnMagicLink: true,
            },
        });
    });

    it('links newly created tasks to priorities and persists/reverts meeting agenda item state (F-P0-5, F-P0-6)', async () => {
        const NEW_TASK_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
        let agendaSaveResult = false;
        let savedAgendaStatus = '';

        const { currentUser, remoteOpCalls, notifySpy } = createHarnessProvider({
            entityFactory: (entityName) => {
                let id = '';
                return {
                    get ID() {
                        return id;
                    },
                    set ID(val: string) {
                        id = val;
                    },
                    LatestResult: { CompleteMessage: 'Agenda write rejected' },
                    NewRecord() {
                        id = 'ent-1';
                    },
                    Load: async (loadId: string) => {
                        id = loadId;
                        return true;
                    },
                    Save: async function (this: MockEntityInstance) {
                        if (entityName === 'MJ_BizApps_Tasks: Meeting Agenda Items') {
                            savedAgendaStatus = this.Status ?? '';
                            return agendaSaveResult;
                        }
                        return true;
                    },
                };
            },
            gqlHandler: async (query) => {
                if (query.includes('CreateSpaceTask')) {
                    return { CreateSpaceTask: { Success: true, TaskID: NEW_TASK_ID } };
                }
                return {};
            },
        });

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);
        vi.spyOn(comp, 'canContribute', 'get').mockReturnValue(true);

        comp.prioritiesPayload = {
            version: 1,
            metrics: [],
            priorities: [
                {
                    id: 'pri-1',
                    title: 'Ship Deliverables',
                    group: 'Delivery',
                    band: 'Shared',
                    rollupMode: 'tasks',
                    current: 0,
                    target: 1,
                    unit: 'tasks',
                    linkedTaskIds: [],
                },
            ],
        };

        await comp.onAddTaskForPriority({ PriorityId: 'pri-1', PriorityTitle: 'Ship Deliverables', Band: 'Shared' });
        const priUpsertCall = remoteOpCalls.find((c) => c.operationKey === 'Collaboration.SaveSpacePriorityOrKpi');
        expect(priUpsertCall).toBeDefined();
        expect((priUpsertCall?.input as { Priority?: { linkedTaskIds?: string[] } }).Priority?.linkedTaskIds).toContain(
            NEW_TASK_ID,
        );

        // Meeting drawer agenda toggle reverts on failed Save and persists 'Done' on success
        comp.activeMeetingDrawerItem = {
            Id: 'mtg-1',
            Title: 'Weekly Sync',
            Band: 'Shared',
            DateLabel: 'Dec 13',
            TimeLabel: '2:00 PM',
            Status: 'Scheduled',
            Agenda: [{ Id: 'ag-1', Title: 'Review risk register', Completed: false }],
            LinkedDocs: [],
        } as CollabMeetingDrawerItem;

        await comp.onMeetingDrawerAgendaToggled({
            MeetingId: 'mtg-1',
            AgendaItemId: 'ag-1',
            Completed: true,
        });
        expect(comp.activeMeetingDrawerItem.Agenda[0].Completed).toBe(false);
        expect(notifySpy).toHaveBeenCalledWith(expect.stringContaining('Could not update agenda item'), 'error', 5000);

        agendaSaveResult = true;
        await comp.onMeetingDrawerAgendaToggled({
            MeetingId: 'mtg-1',
            AgendaItemId: 'ag-1',
            Completed: true,
        });
        expect(comp.activeMeetingDrawerItem.Agenda[0].Completed).toBe(true);
        expect(savedAgendaStatus).toBe('Done');
    });

    it('persists bell acknowledgments + advances all space watermarks and supports per-message chat branching (F-P1-3, F-P1-4)', async () => {
        const BRANCHED_CONV_ID = 'bbbbbbbb-2222-4222-8222-222222222222';
        let savedChatSubject: string | null = null;
        const settingStore = new Map<string, string>();
        vi.spyOn(UserInfoEngine.Instance, 'GetSetting').mockImplementation((key: string) => settingStore.get(key));
        vi.spyOn(UserInfoEngine.Instance, 'SetSettingDebounced').mockImplementation((key: string, val: string) => {
            settingStore.set(key, val);
        });

        const { currentUser, gqlCalls, remoteOpCalls } = createHarnessProvider({
            runViewHandler: async (params) => {
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Chats') {
                    return { Success: true, Results: [{ ID: 'sc-branch-1' }] };
                }
                return { Success: true, Results: [] };
            },
            entityFactory: (entityName) => {
                let id = '';
                return {
                    get ID() {
                        return id;
                    },
                    set ID(val: string) {
                        id = val;
                    },
                    NewRecord() {
                        id = 'rec-1';
                    },
                    Load: async (loadId: string) => {
                        id = loadId;
                        return true;
                    },
                    Save: async function (this: MockEntityInstance) {
                        if (entityName === 'MJ_BizApps_Collaboration: Space Chats') {
                            savedChatSubject = this.Subject ?? null;
                        }
                        return true;
                    },
                };
            },
            gqlHandler: async (query) => {
                if (query.includes('CreateSpaceConversation')) {
                    return { CreateSpaceConversation: { Success: true, ConversationID: BRANCHED_CONV_ID } };
                }
                return {};
            },
        });

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [
            { ID: SPACE_1_ID, Name: 'Space One', SpaceTypeID: TYPE_STD_ID },
            { ID: SPACE_2_ID, Name: 'Space Two', SpaceTypeID: TYPE_STD_ID },
        ];
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);
        vi.spyOn(comp, 'canContribute', 'get').mockReturnValue(true);

        comp.overviewNeedsYou = [{ id: 'ny-ack', variant: 'warn', title: 'Approve invite', subtitle: 'Pending', actionLabel: 'Open' }];
        comp.homeInvitations = [{ SeatID: 'seat-ack', SpaceID: SPACE_2_ID, SpaceName: 'Space Two', Person: 'Alex', RoleName: 'Member', InvitedAt: '2026-12-13' }];

        await comp.onBellMarkAllRead();
        const persistedKeys = readBellAckKeys(UserInfoEngine.Instance);
        expect(persistedKeys).toContain('need:ny-ack');
        expect(persistedKeys).toContain('invite:seat-ack');
        expect(comp.bellNotificationItems.find((i) => i.id === 'need:ny-ack')?.isUnread).toBe(false);

        const watermarkSpaceIds = remoteOpCalls
            .filter((c) => c.operationKey === 'Collaboration.AdvanceSpaceNoticeWatermark')
            .map((c) => (c.input as { SpaceID: string }).SpaceID);
        expect(watermarkSpaceIds).toEqual(expect.arrayContaining([SPACE_1_ID, SPACE_2_ID]));

        comp.activeConversationId = 'conv-root';
        comp.openChatBranchDialog({
            conversationId: 'conv-root',
            messageId: 'msg-source-42',
            authorName: 'Jordan',
            excerpt: 'Confirm delivery milestone for Clause 4',
        });
        expect(comp.chatBranchSourceMessageId).toBe('msg-source-42');
        expect(comp.chatBranchSourceAuthorName).toBe('Jordan');
        expect(comp.chatBranchSourceMessageText).toBe('Confirm delivery milestone for Clause 4');

        await comp.onChatBranchSubmitted({
            SourceMessageId: 'msg-source-42',
            SourceThreadTitle: 'General',
            SourceBand: 'Shared',
            Title: 'Clause 4 Follow-up',
            TargetBand: 'Shared',
        });

        expect(savedChatSubject).toContain('Branched from General');
        const postMsgCall = gqlCalls.find((c) => c.query.includes('PostSpaceMessage'));
        expect((postMsgCall?.variables['input'] as { Text?: string }).Text).toContain('**Jordan:** Confirm delivery milestone for Clause 4');
        expect(comp.activeConversationId).toBe(BRANCHED_CONV_ID);
    });

    it('forwards MeetingDrawerRequested with PascalCase Id from CollabContributedTabHostDirective and drops lowercase id (REQ #7)', async () => {
        class DrawerTabStub {
            public MeetingDrawerRequested = new EventEmitter<CollabMeetingDrawerItem | { id: string; title: string }>();
        }
        Component({
            standalone: true,
            selector: 'drawer-tab-stub',
            template: '<div>stub</div>',
            outputs: ['MeetingDrawerRequested'],
        })(DrawerTabStub);

        class DrawerHostShell {
            public ComponentType: Type<DrawerTabStub> = DrawerTabStub;
            public Received: CollabMeetingDrawerItem[] = [];
        }
        Component({
            standalone: true,
            selector: 'drawer-host-shell',
            imports: [CollabContributedTabHostDirective],
            template: `
                <ng-container
                    [mjcContributedTabHost]="ComponentType"
                    (MeetingDrawerRequested)="Received.push($event)"
                ></ng-container>
            `,
        })(DrawerHostShell);

        const fixture = TestBed.createComponent(DrawerHostShell);
        fixture.detectChanges();
        await fixture.whenStable();

        const tabEl = fixture.debugElement.query((de) => de.componentInstance instanceof DrawerTabStub);
        expect(tabEl).not.toBeNull();
        const stub = tabEl.componentInstance as DrawerTabStub;

        // Invalid lowercase payload is ignored cleanly
        stub.MeetingDrawerRequested.emit({ id: 'lowercase-only', title: 'Should Ignore' });
        expect(fixture.componentInstance.Received).toHaveLength(0);

        // Valid PascalCase CollabMeetingDrawerItem is forwarded
        const validItem: CollabMeetingDrawerItem = {
            Id: 'mtg-pascal-1',
            Title: 'Q4 Audit Review',
            IsUpcoming: true,
            LocationKind: 'Microsoft Teams',
            Band: 'Shared',
            WhenLabel: 'Dec 18 · 10:00 AM',
            HostName: 'Ada Owner',
            Agenda: [],
        };
        stub.MeetingDrawerRequested.emit(validItem);
        expect(fixture.componentInstance.Received).toEqual([validItem]);
    });

    it('isolates Client Preview across Quick Jump, Left Rail, Bell homeTasks, Overview NeedsYouItems, Data grants, and Notes (REQ #8)', () => {
        createHarnessProvider();
        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;

        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);
        vi.spyOn(CollaborationEngineBase.Instance, 'SpaceTypeById').mockImplementation((id: string) => {
            if (id === TYPE_STAFF_ID) {
                return {
                    ID: TYPE_STAFF_ID,
                    Name: 'Internal Ops',
                    Configuration: JSON.stringify({ Seats: { Audience: 'StaffOnly' } }),
                } as ReturnType<typeof CollaborationEngineBase.Instance.SpaceTypeById>;
            }
            return {
                ID: TYPE_STD_ID,
                Name: 'Client Space',
                Configuration: null,
            } as ReturnType<typeof CollaborationEngineBase.Instance.SpaceTypeById>;
        });

        comp.isLoading = false;
        comp.hasAccess = true;
        comp.activeView = 'space';
        comp.activeTab = 'Overview';
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [
            { ID: SPACE_1_ID, Name: 'Client Engagement', SpaceTypeID: TYPE_STD_ID },
            { ID: SPACE_2_ID, Name: 'Internal Practice', SpaceTypeID: TYPE_STAFF_ID },
        ];
        comp.spaces = [
            { id: SPACE_1_ID, name: 'Client Engagement', iconClass: 'fa-solid fa-compass', color: '', level: 0, isStarred: false, unread: false, isLocked: false },
            { id: SPACE_2_ID, name: 'Internal Practice', iconClass: 'fa-solid fa-lock', color: '', level: 0, isStarred: false, unread: false, isLocked: false },
        ];
        comp.overviewNeedsYou = [{ id: 'ny-1', variant: 'warn', title: 'Approve seat', subtitle: 'Waiting', actionLabel: 'Review' }];
        comp.spaceTasks = [
            { id: 'aaaa1111-0000-4000-8000-000000000001', name: 'Shared task', status: 'Open', priority: 'Medium', band: 'Shared' },
            { id: 'aaaa2222-0000-4000-8000-000000000002', name: 'Internal team task', status: 'Open', priority: 'High', band: 'Team' },
        ];
        comp.homeOpenTaskList = [
            { TaskID: 'aaaa1111-0000-4000-8000-000000000001', Name: 'Shared task', Status: 'Open', Priority: 'Medium', DueAt: null, SpaceID: SPACE_1_ID, SpaceName: 'Client Engagement' },
            { TaskID: 'aaaa2222-0000-4000-8000-000000000002', Name: 'Internal team task', Status: 'Open', Priority: 'High', DueAt: null, SpaceID: SPACE_1_ID, SpaceName: 'Client Engagement' },
            { TaskID: 'aaaa3333-0000-4000-8000-000000000003', Name: 'StaffOnly space task', Status: 'Open', Priority: 'High', DueAt: null, SpaceID: SPACE_2_ID, SpaceName: 'Internal Practice' },
        ];
        comp.spaceNotes = [
            { id: 'note-shared', title: 'Client Summary', body: 'Public', band: 'Shared', visibility: 'Space', authorUserId: USER_ID, authorName: 'Ada', updatedLabel: 'Now', isMine: true, canPromote: false, isPinned: false },
            { id: 'note-team', title: 'Staff Prep', body: 'Team', band: 'Team', visibility: 'Space', authorUserId: USER_ID, authorName: 'Ada', updatedLabel: 'Now', isMine: true, canPromote: true, isPinned: false },
            { id: 'note-priv', title: 'Personal Note', body: 'Private', band: 'Shared', visibility: 'Private', authorUserId: USER_ID, authorName: 'Ada', updatedLabel: 'Now', isMine: true, canPromote: false, isPinned: false },
        ];

        comp['rememberConfiguration'](
            SPACE_1_ID.toLowerCase(),
            JSON.stringify({
                Settings: {},
                Audience: 'StaffAndParticipants',
                Grants: {
                    Agent: [],
                    Action: [],
                    View: [],
                    Dashboard: [],
                    Component: [],
                    KnowledgeSource: [],
                    Query: [
                        { GrantID: 'g-shared', Kind: 'Query', TargetEntityID: 'e1', TargetRecordID: 'r1', Label: 'Client Metrics', Band: 'Shared', IsDefault: false, Sequence: 0, Bindings: {}, Settings: null, Level: 'Space', LevelID: SPACE_1_ID },
                        { GrantID: 'g-team', Kind: 'Query', TargetEntityID: 'e1', TargetRecordID: 'r2', Label: 'Margin Report', Band: 'Team', IsDefault: false, Sequence: 1, Bindings: {}, Settings: null, Level: 'Space', LevelID: SPACE_1_ID },
                    ],
                },
                DefaultAgentGrantID: null,
                DataReach: [],
                Chain: [],
                ReplacedKinds: [],
            }),
            true,
        );
        comp['refreshDataEntries'](SPACE_1_ID);
        comp.selectedDataGrantId = 'g-team';
        fixture.detectChanges();

        // Staff sees both spaces, all bell tasks, Team + Shared data grants, Team + Private notes, and Overview NeedsYouItems
        expect(comp.quickJumpResults.filter((r) => r.category === 'space').map((r) => r.spaceId)).toEqual([SPACE_1_ID, SPACE_2_ID]);
        expect(comp.visibleRailSpaces.map((s) => s.id)).toEqual([SPACE_1_ID, SPACE_2_ID]);
        expect(comp.bellNotificationItems.filter((i) => i.id.startsWith('task:')).map((i) => i.itemId)).toHaveLength(3);
        expect(comp.dataEntries.map((e) => e.grantId)).toEqual(['g-shared', 'g-team']);
        expect(comp.visibleSpaceNotes.map((n) => n.id)).toEqual(['note-shared', 'note-team', 'note-priv']);
        const overviewBefore = fixture.debugElement.query((de) => de.name === 'mjc-space-overview');
        const overviewBeforeInst = overviewBefore?.componentInstance as
            | { NeedsYouItems?: ReadonlyArray<{ id: string }> }
            | undefined;
        expect(overviewBeforeInst?.NeedsYouItems?.map((i) => i.id)).toEqual(['ny-1']);
        expect((overviewBefore?.nativeElement as HTMLElement | undefined)?.textContent).toContain('Approve seat');

        // Toggle Client Preview -> ALL 5 shell surfaces strip Team & StaffOnly items!
        comp.toggleClientPreview();
        fixture.detectChanges();

        expect(comp.quickJumpResults.filter((r) => r.category === 'space').map((r) => r.spaceId)).toEqual([SPACE_1_ID]);
        expect(comp.visibleRailSpaces.map((s) => s.id)).toEqual([SPACE_1_ID]);
        expect(comp.bellNotificationItems.filter((i) => i.id.startsWith('task:')).map((i) => i.itemId)).toEqual([
            'aaaa1111-0000-4000-8000-000000000001',
        ]);
        expect(comp.dataEntries.map((e) => e.grantId)).toEqual(['g-shared']);
        expect(comp.selectedDataGrantId).toBeNull();
        expect(comp.visibleSpaceNotes.map((n) => n.id)).toEqual(['note-shared']);
        const overviewAfter = fixture.debugElement.query((de) => de.name === 'mjc-space-overview');
        const overviewAfterInst = overviewAfter?.componentInstance as
            | { NeedsYouItems?: ReadonlyArray<{ id: string }> }
            | undefined;
        expect(overviewAfterInst?.NeedsYouItems).toEqual([]);
        expect((overviewAfter?.nativeElement as HTMLElement | undefined)?.textContent).not.toContain('Approve seat');
    });

    it('drops stale in-flight Space Assistant replies on Client Preview toggle, space switch, and destroy; retries empty poll 0 (REQ #8, Smaller #9)', async () => {
        const ASSISTANT_CONV_UUID = '88888888-2222-4222-8222-222222222222';
        const REPLY_ID = '77777777-3333-4333-8333-333333333333';
        let resolveTurn!: (val: Record<string, object | null | undefined>) => void;
        let pollAttempt = 0;

        const { currentUser } = createHarnessProvider({
            runViewHandler: async (params) => {
                if (params.EntityName === 'MJ: Conversation Details') {
                    pollAttempt += 1;
                    if (pollAttempt === 1) {
                        // Poll 0 returns no row yet — must NOT abort early!
                        return { Success: true, Results: [] };
                    }
                    return {
                        Success: true,
                        Results: [{ ID: REPLY_ID, Message: 'Delayed Team-grounded answer', Status: 'Complete' }],
                    };
                }
                return { Success: true, Results: [] };
            },
            gqlHandler: (query) => {
                if (query.includes('CreateSpaceConversation')) {
                    return Promise.resolve({ CreateSpaceConversation: { Success: true, ConversationID: ASSISTANT_CONV_UUID } });
                }
                if (query.includes('GetSpaceChatHostRules')) {
                    return Promise.resolve({ GetSpaceChatHostRules: { Success: true, DefaultAgentID: AGENT_ID } });
                }
                if (query.includes('ExecuteSpaceChatTurn')) {
                    return new Promise<Record<string, object | null | undefined>>((resolve) => {
                        resolveTurn = resolve;
                    });
                }
                return Promise.resolve({});
            },
        });

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [{ ID: SPACE_1_ID, Name: 'Space One', SpaceTypeID: TYPE_STD_ID }];
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);

        // 1. Start in-flight Assistant turn, then toggle Client Preview BEFORE turn finishes
        const pendingTurn = comp.onAssistantMessageSent({
            Text: 'Give me internal notes',
            SpaceId: SPACE_1_ID,
            ScopeMode: 'this-space',
            ClientSafeMode: false,
            PlanFirst: false,
        });

        await new Promise((r) => setTimeout(r, 10));
        expect(typeof resolveTurn).toBe('function');

        comp.toggleClientPreview();
        resolveTurn({
            ExecuteSpaceChatTurn: {
                Success: true,
                ReplyDetailIDs: [REPLY_ID],
                AgentRunID: 'run-stale',
                CitationsJSON: '[]',
            },
        });
        await pendingTurn;

        // Stale Team-grounded reply MUST NOT be appended after Client Preview toggled
        expect(comp.assistantMessages).toEqual([]);
        expect(comp.isAssistantSending).toBe(false);

        // 2. Retry poll 0 when !row via loadAssistantReplyDetail and clean up on ngOnDestroy
        vi.useFakeTimers();
        try {
            pollAttempt = 0;
            const gen = comp['assistantTurnGeneration'];
            const pollPromise = comp['loadAssistantReplyDetail'](ASSISTANT_CONV_UUID, REPLY_ID, gen);
            await vi.advanceTimersByTimeAsync(1000);
            const row = await pollPromise;
            expect(row?.ID).toBe(REPLY_ID);
            expect(pollAttempt).toBe(2);

            // Destroy cancels an in-flight poll immediately
            pollAttempt = 0;
            const destroyedPoll = comp['loadAssistantReplyDetail'](ASSISTANT_CONV_UUID, REPLY_ID, comp['assistantTurnGeneration']);
            comp.ngOnDestroy();
            const cancelledRow = await destroyedPoll;
            expect(cancelledRow).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('syncs Patch.Digest from emailCadence, skips UpdateContactPrivacy when privacy is unchanged, and passes viewerIsMagicLink (Smaller #1, #2b, #15)', async () => {
        const { currentUser, remoteOpCalls } = createHarnessProvider();
        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [{ ID: SPACE_1_ID, Name: 'Client Space', SpaceTypeID: TYPE_STD_ID, ContactPrivacyLevel: 'Standard' }];

        // 1. Toggle ONLY emailCadence -> UpdateContactPrivacy must NOT be called, and Patch.Digest syncs
        await comp.onUserProfileChanged({
            ...comp.userProfileState,
            emailCadence: 'weekly',
        });
        expect(remoteOpCalls.filter((c) => c.operationKey === 'Collaboration.UpdateContactPrivacy')).toHaveLength(0);
        const notifCalls = remoteOpCalls.filter((c) => c.operationKey === 'Collaboration.UpdateNotificationPreferences');
        expect(notifCalls).toHaveLength(1);
        expect((notifCalls[0].input as { Patch?: { Digest?: { Enabled: boolean; Cadence?: string } } }).Patch?.Digest).toEqual({
            Enabled: true,
            Cadence: 'Weekly',
        });

        await comp.onUserProfileChanged({
            ...comp.userProfileState,
            emailCadence: 'off',
        });
        const notifOff = remoteOpCalls.filter((c) => c.operationKey === 'Collaboration.UpdateNotificationPreferences')[1];
        expect((notifOff.input as { Patch?: { Digest?: { Enabled: boolean } } }).Patch?.Digest).toEqual({ Enabled: false });

        // 2. Magic link anonymous viewer masks target with hideContactOnMagicLink=true (Smaller #2b)
        const magicUser = new UserInfo(undefined, {
            ID: USER_ID,
            Name: 'Guest Magic',
            Email: 'guest@client.com',
            Type: 'User',
            UserRoles: [],
        });
        magicUser.IsMagicLinkAnonymous = true;
        comp.currentUser = magicUser;
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(false);

        comp['applySpaceMembersResult'](
            SPACE_1_ID,
            {
                Success: true,
                Results: [
                    {
                        ID: 'seat-other-magic',
                        SpaceID: SPACE_1_ID,
                        UserID: OTHER_USER_ID,
                        User: 'Jordan Staff',
                        HideContactEmailFromParticipants: false,
                        ContactPrivacyMode: 'Inherit',
                        SpaceRoleTypeID: ROLE_OWNER_ID,
                        Band: 'Shared',
                        Status: 'Active',
                        __mj_CreatedAt: '2026-12-01',
                    },
                ],
            },
            [{ id: SPACE_1_ID, name: 'Client Space' }],
            [{ ID: OTHER_USER_ID, Email: 'jordan@firm.com', UserImageURL: '' }],
            [],
        );

        const maskedForMagic = comp.spaceMembers.find((m) => m.userId === OTHER_USER_ID);
        expect(maskedForMagic?.email).toBe('');
        expect(maskedForMagic?.hideContactEmail).toBe(true);
    });

    it('persists/maps KPI description/ownerName/dueDate, queries canonical ID|taskId in loadMissingOptedInTaskMetadata, guards ExtraFilter UUIDs, gates SetActiveAiDocVersion, and scopes Bell watermarks (Smaller #3b, #4, #5, #14, #15)', async () => {
        const TASK_UUID = 'eeee1111-1111-4111-8111-111111111101';
        const SPACE_3_ID = '33333333-1111-4111-8111-111111111103';
        const recordedFilters: Array<{ entity: string; filter: string }> = [];

        const { currentUser, remoteOpCalls } = createHarnessProvider({
            runViewHandler: async (params) => {
                recordedFilters.push({ entity: params.EntityName, filter: params.ExtraFilter ?? '' });
                if (params.EntityName === 'MJ_BizApps_Tasks: Tasks') {
                    return { Success: true, Results: [{ ID: TASK_UUID, Name: 'Cross-space deliverable', DueAt: '2026-12-31' }] };
                }
                if (params.EntityName === 'MJ_BizApps_Collaboration: Space Items') {
                    return { Success: true, Results: [{ SpaceID: SPACE_2_ID, RecordID: `ID|${TASK_UUID.toUpperCase()}` }] };
                }
                return { Success: true, Results: [] };
            },
        });

        configureSectionTestBed();
        const fixture = TestBed.createComponent(CollaborationSectionResource);
        const comp = fixture.componentInstance;
        comp.currentUser = currentUser;
        comp.activeSpaceId = SPACE_1_ID;
        comp.rawSpaces = [
            { ID: SPACE_1_ID, Name: 'Space One', SpaceTypeID: TYPE_STD_ID },
            { ID: SPACE_2_ID, Name: 'Space Two', SpaceTypeID: TYPE_STD_ID },
            { ID: SPACE_3_ID, Name: 'Space Three', SpaceTypeID: TYPE_STD_ID },
        ];
        vi.spyOn(comp, 'canSeeTeamSide', 'get').mockReturnValue(true);
        vi.spyOn(comp, 'canContribute', 'get').mockReturnValue(true);

        // Smaller #3b: KPI metadata preserved in onPriorityKpiCreated and mapSpacePrioritiesToWidgetModels
        await comp.onPriorityKpiCreated({
            Title: 'Gross Margin',
            Description: 'Target engagement margin',
            Group: 'Finance',
            Current: 42,
            Target: 50,
            Prefix: '',
            Suffix: '%',
            Band: 'Shared',
            OwnerName: 'Ada Owner',
            DueDate: '2026-12-31',
        });
        const kpiSave = remoteOpCalls.find((c) => c.operationKey === 'Collaboration.SaveSpacePriorityOrKpi');
        expect((kpiSave?.input as { Metric?: Record<string, string | number> }).Metric).toMatchObject({
            title: 'Gross Margin',
            description: 'Target engagement margin',
            ownerName: 'Ada Owner',
            dueDate: '2026-12-31',
        });
        const mapped = mapSpacePrioritiesToWidgetModels(
            {
                metrics: [
                    {
                        id: 'kpi-1',
                        title: 'Gross Margin',
                        description: 'Target engagement margin',
                        group: 'Finance',
                        current: 42,
                        target: 50,
                        prefix: '',
                        suffix: '%',
                        band: 'Shared',
                        ownerName: 'Ada Owner',
                        dueDate: '2026-12-31',
                        updatedAtIso: '2026-12-13T12:00:00Z',
                    },
                ],
                priorities: [],
            },
            [],
            true,
        );
        expect(mapped.metrics[0]).toMatchObject({
            Description: 'Target engagement margin',
            OwnerName: 'Ada Owner',
            DueDate: '2026-12-31',
        });

        // Smaller #4: loadMissingOptedInTaskMetadata queries Space Items with both ID|<uuid> and bare <uuid>
        comp.notificationPrefs = {
            ...createDefaultCollaborationNotificationPreferences(),
            optedInTaskIds: [TASK_UUID],
        };
        await comp['loadMissingOptedInTaskMetadata']();
        const spaceItemFilter = recordedFilters.find((f) => f.entity === 'MJ_BizApps_Collaboration: Space Items')?.filter ?? '';
        expect(spaceItemFilter).toContain(`'ID|${TASK_UUID}'`);
        expect(spaceItemFilter).toContain(`'${TASK_UUID}'`);
        expect(comp.profileOptedInTasks[0]?.spaceId).toBe(SPACE_2_ID);
        expect(comp.profileOptedInTasks[0]?.spaceName).toBe('Space Two');

        // Smaller #5: openSpaceDocEditor rejects non-UUID IDs before building ExtraFilter
        const filtersBeforeBadDoc = recordedFilters.length;
        await comp.openSpaceDocEditor({
            id: "bad' OR '1'='1",
            kind: 'doc',
            name: 'Inject.md',
            band: 'Shared',
            folder: 'Docs',
            who: 'Ada',
            when: 'Now',
            artifactId: "art' OR '1'='1",
        });
        expect(recordedFilters.length).toBe(filtersBeforeBadDoc);

        // Smaller #14: onSetActiveAiDocVersion refuses when !effectiveCanContribute
        comp.activeDocSpaceItemId = 'item-1';
        comp['activeDocVersionIdsByNumber'].set(1, 'ver-1');
        comp.activeDocModel = {
            id: 'item-1',
            artifactId: 'art-1',
            title: 'Doc',
            folder: 'Docs',
            band: 'Shared',
            content: 'Body',
            lastSavedBy: 'Ada',
            lastSavedWhen: 'Now',
            activeAiVersionNumber: 2,
            versions: [],
        };
        comp.isClientPreview = true;
        await comp.onSetActiveAiDocVersion(1);
        expect(remoteOpCalls.some((c) => c.operationKey === 'Collaboration.SetActiveArtifactVersionForAI')).toBe(false);

        // Smaller #15: onBellMarkAllRead only advances watermark for spaces with unread notices, NOT all spaces in rawSpaces
        comp.isClientPreview = false;
        comp.overviewNeedsYou = [];
        comp.homeInvitations = [];
        comp.spaceNotices = [
            {
                ID: 'n-unread',
                SpaceID: SPACE_1_ID,
                ActorUserID: USER_ID,
                EventKind: 'Mention',
                Band: 'Shared',
                Title: 'Ping',
                Body: 'Hi',
                TargetEntityID: null,
                TargetRecordID: null,
                MetadataJSON: null,
                EventTimestamp: '2026-12-13T10:00:00Z',
                IsUnread: true,
            },
            {
                ID: 'n-read',
                SpaceID: SPACE_2_ID,
                ActorUserID: USER_ID,
                EventKind: 'Mention',
                Band: 'Shared',
                Title: 'Old ping',
                Body: 'Old',
                TargetEntityID: null,
                TargetRecordID: null,
                MetadataJSON: null,
                EventTimestamp: '2026-12-12T10:00:00Z',
                IsUnread: false,
            },
        ];
        await comp.onBellMarkAllRead();
        const watermarkCalls = remoteOpCalls
            .filter((c) => c.operationKey === 'Collaboration.AdvanceSpaceNoticeWatermark')
            .map((c) => (c.input as { SpaceID: string }).SpaceID);
        expect(watermarkCalls).toEqual([SPACE_1_ID]);
        expect(watermarkCalls).not.toContain(SPACE_2_ID);
        expect(watermarkCalls).not.toContain(SPACE_3_ID);
    });
});

// @vitest-environment jsdom
import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { IMetadataProvider, RunViewParams, RunViewResult } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import {
    BaseDashboardPart,
    DiscoverCompiledWidgets,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import {
    COLLABORATION_APP_ID,
    COLLABORATION_MY_SPACES_WIDGET_CLASS,
    COLLABORATION_NEEDS_YOU_WIDGET_CLASS,
    COLLABORATION_PENDING_APPROVALS_WIDGET_CLASS,
    COLLABORATION_PRIORITIES_OVERVIEW_WIDGET_CLASS,
    COLLABORATION_SPACE_ACTIVITY_WIDGET_CLASS,
    COLLABORATION_SPACE_ITEMS_WIDGET_CLASS,
    COLLABORATION_UPCOMING_MEETINGS_WIDGET_CLASS,
    CollaborationMySpacesWidgetComponent,
    CollaborationNeedsYouWidgetComponent,
    CollaborationPendingApprovalsWidgetComponent,
    CollaborationPrioritiesOverviewWidgetComponent,
    CollaborationSpaceActivityWidgetComponent,
    CollaborationSpaceItemsWidgetComponent,
    CollaborationUpcomingMeetingsWidgetComponent,
    LoadCollaborationDashboardWidgets,
    eventKindIcon,
    eventKindNeedsVariant,
    filterAndMapUpcomingMeetings,
    isValidUuid,
    mergeSpaceLibraryItems,
    parseGovernedApprovalPayload,
    parseTargetRecordId,
    priorityLevelTone,
    rankCollaborationNeedsYou,
    rankPrioritySpaces,
    resolveBooleanSetting,
    resolveEntityNameById,
    resolveEnumSetting,
    resolvePositiveIntSetting,
    toPendingApprovalItem,
    toSpaceActivityItem,
    toSpaceHomeListRow,
} from '../index';

const here = dirname(fileURLToPath(import.meta.url));
const applicationsMetadataPath = resolve(
    here,
    '../../../../../../metadata/applications/.applications.json',
);

interface ApplicationMetadataRecord {
    primaryKey: { ID: string };
    fields: { Name: string };
    relatedEntities?: {
        'MJ: Components'?: Array<{
            primaryKey: { ID: string };
            fields: {
                ApplicationID: string;
                Name: string;
                Title: string;
                Type: string;
                Status: string;
                ApprovalStatus: string;
                ExecutionMode: string;
                DriverClass: string;
                SupportedSurfaces: string;
                Specification: {
                    driverClass: string;
                    defaultColSpan: number;
                    defaultRowSpan: number;
                    supportedSurfaces: string[];
                };
            };
        }>;
    };
}

const EXPECTED_WIDGETS: Array<{
    classKey: string;
    meta: WidgetDiscoveryMetadata;
}> = [
    {
        classKey: COLLABORATION_MY_SPACES_WIDGET_CLASS,
        meta: CollaborationMySpacesWidgetComponent.WidgetDiscoveryMetadata,
    },
    {
        classKey: COLLABORATION_NEEDS_YOU_WIDGET_CLASS,
        meta: CollaborationNeedsYouWidgetComponent.WidgetDiscoveryMetadata,
    },
    {
        classKey: COLLABORATION_UPCOMING_MEETINGS_WIDGET_CLASS,
        meta: CollaborationUpcomingMeetingsWidgetComponent.WidgetDiscoveryMetadata,
    },
    {
        classKey: COLLABORATION_SPACE_ACTIVITY_WIDGET_CLASS,
        meta: CollaborationSpaceActivityWidgetComponent.WidgetDiscoveryMetadata,
    },
    {
        classKey: COLLABORATION_SPACE_ITEMS_WIDGET_CLASS,
        meta: CollaborationSpaceItemsWidgetComponent.WidgetDiscoveryMetadata,
    },
    {
        classKey: COLLABORATION_PRIORITIES_OVERVIEW_WIDGET_CLASS,
        meta: CollaborationPrioritiesOverviewWidgetComponent.WidgetDiscoveryMetadata,
    },
    {
        classKey: COLLABORATION_PENDING_APPROVALS_WIDGET_CLASS,
        meta: CollaborationPendingApprovalsWidgetComponent.WidgetDiscoveryMetadata,
    },
];

function createStubCdr(): ChangeDetectorRef {
    return {
        markForCheck: vi.fn(),
        detectChanges: vi.fn(),
        detach: vi.fn(),
        reattach: vi.fn(),
        checkNoChanges: vi.fn(),
    } as ChangeDetectorRef;
}

describe('Collaboration dashboard widgets registration & discovery', () => {
    it('registers all 7 compiled widgets under BaseDashboardPart via LoadCollaborationDashboardWidgets', () => {
        LoadCollaborationDashboardWidgets();

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const byClass = new Map(discovered.map((w) => [w.CompiledWidgetClassName, w]));

        for (const expected of EXPECTED_WIDGETS) {
            const found = byClass.get(expected.classKey);
            expect(found, `Expected widget ${expected.classKey} to be discovered`).toBeDefined();
            expect(found?.Kind).toBe('compiled-angular');
            expect(found?.ApplicationID).toBe(COLLABORATION_APP_ID);
            expect(found?.ApplicationName).toBe('Collaboration');
            expect(found?.Title).toBe(expected.meta.Title);
            expect(found?.SupportedSurfaces).toEqual(expected.meta.SupportedSurfaces);

            const reg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseDashboardPart, expected.classKey);
            expect(reg).not.toBeNull();
        }
    });

    it('matches metadata/applications/.applications.json MJ: Components entries verbatim', () => {
        const parsed = JSON.parse(readFileSync(applicationsMetadataPath, 'utf8')) as ApplicationMetadataRecord[];
        const app = parsed.find((a) => a.primaryKey.ID === COLLABORATION_APP_ID);
        expect(app).toBeDefined();

        const components = app?.relatedEntities?.['MJ: Components'] ?? [];
        expect(components.length).toBe(EXPECTED_WIDGETS.length);

        const seenIds = new Set<string>();
        for (const comp of components) {
            expect(isValidUuid(comp.primaryKey.ID)).toBe(true);
            expect(seenIds.has(comp.primaryKey.ID.toLowerCase())).toBe(false);
            seenIds.add(comp.primaryKey.ID.toLowerCase());

            expect(comp.fields.ApplicationID).toBe('@parent:ID');
            expect(comp.fields.Type).toBe('Widget');
            expect(comp.fields.Status).toBe('Published');
            expect(comp.fields.ApprovalStatus).toBe('Approved');
            expect(comp.fields.ExecutionMode).toBe('Compiled');
            expect(comp.fields.DriverClass).toBe(comp.fields.Name);
            expect(comp.fields.Specification.driverClass).toBe(comp.fields.DriverClass);

            const matchingWidget = EXPECTED_WIDGETS.find((w) => w.classKey === comp.fields.DriverClass);
            expect(matchingWidget, `Metadata component ${comp.fields.DriverClass} should match a widget class`).toBeDefined();
            expect(comp.fields.Title).toBe(matchingWidget?.meta.Title);
            expect(comp.fields.SupportedSurfaces.split(',')).toEqual(matchingWidget?.meta.SupportedSurfaces);
            expect(comp.fields.Specification.supportedSurfaces).toEqual(matchingWidget?.meta.SupportedSurfaces);
            expect(comp.fields.Specification.defaultColSpan).toBe(matchingWidget?.meta.DefaultColSpan);
            expect(comp.fields.Specification.defaultRowSpan).toBe(matchingWidget?.meta.DefaultRowSpan);
        }
    });
});

describe('Collaboration widget helpers', () => {
    it('validates UUIDs and strips composite RecordID prefixes', () => {
        expect(isValidUuid('94F5906B-38AB-4A9F-BFCA-3D395BBBC198')).toBe(true);
        expect(isValidUuid("'; DROP TABLE Spaces; --")).toBe(false);
        expect(isValidUuid(null)).toBe(false);

        expect(parseTargetRecordId('ID|abc-123')).toBe('abc-123');
        expect(parseTargetRecordId('  xyz-789  ')).toBe('xyz-789');
        expect(parseTargetRecordId('   ')).toBeNull();
    });

    it('resolves entity names from provider metadata by UUID', () => {
        const provider = {
            Entities: [
                { ID: '11111111-1111-1111-1111-111111111111', Name: 'MJ_BizApps_Collaboration: Spaces' },
            ],
        } as unknown as IMetadataProvider;

        expect(resolveEntityNameById(provider, '11111111-1111-1111-1111-111111111111')).toBe(
            'MJ_BizApps_Collaboration: Spaces',
        );
        expect(resolveEntityNameById(provider, 'not-a-uuid')).toBeNull();
    });

    it('resolves bounded numeric, boolean, and enum settings from hostProps or panel config', () => {
        expect(
            resolvePositiveIntSetting(
                { userSettings: { maxItems: 12 } },
                { props: { maxItems: 4 } },
                'maxItems',
                6,
                10,
            ),
        ).toBe(10);
        expect(
            resolvePositiveIntSetting(null, { props: { maxItems: 5 } }, 'maxItems', 6, 10),
        ).toBe(5);
        expect(
            resolvePositiveIntSetting(null, { props: { maxItems: 0 } }, 'maxItems', 6, 10),
        ).toBe(6);

        expect(resolveBooleanSetting({ userSettings: { onlyWithObjectives: true } }, null, 'onlyWithObjectives', false)).toBe(true);
        expect(resolveBooleanSetting(null, { props: { onlyWithObjectives: true } }, 'onlyWithObjectives', false)).toBe(true);

        expect(
            resolveEnumSetting({ userSettings: { bandFilter: 'Shared' } }, null, 'bandFilter', ['all', 'Shared', 'Team'] as const, 'all'),
        ).toBe('Shared');
        expect(
            resolveEnumSetting({ userSettings: { bandFilter: 'Invalid' } }, null, 'bandFilter', ['all', 'Shared', 'Team'] as const, 'all'),
        ).toBe('all');
    });

    it('maps event kinds and priority levels to icons and visual tones', () => {
        expect(eventKindIcon('Approval')).toBe('fa-solid fa-file-signature');
        expect(eventKindIcon('Unknown')).toBe('fa-solid fa-bell');
        expect(eventKindNeedsVariant('Approval')).toBe('red');
        expect(eventKindNeedsVariant('Mention')).toBe('warn');
        expect(eventKindNeedsVariant('Share')).toBe('blue');
        expect(priorityLevelTone('Critical')).toBe('error');
        expect(priorityLevelTone('High')).toBe('warning');
        expect(priorityLevelTone('Normal')).toBe('info');
        expect(priorityLevelTone('Low')).toBe('neutral');
    });

    it('parses governed approval payloads strictly and rejects malformed JSON', () => {
        expect(parseGovernedApprovalPayload('not-json', 'id1', 'Title', 'Team')).toBeNull();
        expect(parseGovernedApprovalPayload('{"flowName":"OnlyOne"}', 'id1', 'Title', 'Team')).toBeNull();

        const valid = parseGovernedApprovalPayload(
            JSON.stringify({
                flowName: 'ScaleCluster',
                targetSystemName: 'Compute',
                riskClass: 'ElevatedWrite',
                audienceBand: 'Tiered',
                blastRadiusCount: 3,
                maxBlastRadiusCount: 5,
                monthlySpendDeltaUsd: 120,
                beforeStateSummary: '2 nodes',
                intendedDiffSummary: '5 nodes',
                rollbackRecipe: 'Revert to 2 nodes',
            }),
            'evt-1',
            'Scale up worker pool',
            'Team',
            'Alex',
        );
        expect(valid).toEqual({
            taskId: 'evt-1',
            title: 'Scale up worker pool',
            flowName: 'ScaleCluster',
            targetSystemName: 'Compute',
            riskClass: 'ElevatedWrite',
            audienceBand: 'Tiered',
            blastRadiusCount: 3,
            maxBlastRadiusCount: 5,
            monthlySpendDeltaUsd: 120,
            beforeStateSummary: '2 nodes',
            intendedDiffSummary: '5 nodes',
            rollbackRecipe: 'Revert to 2 nodes',
            requestedByName: 'Alex',
        });
    });
});

describe('Collaboration widget mappers & filters', () => {
    it('maps space rows to HomeListRow with band seat label', () => {
        const row = toSpaceHomeListRow(
            {
                ID: 'sp-1',
                Name: 'Launch Ops',
                SpaceType: 'Workspace',
                Status: 'Active',
                PriorityLevel: 'High',
                IconClass: 'fa-solid fa-rocket',
                Color: '#264FAF', // hex-ok: test fixture matching MJ: Applications.Color
            },
            'Team',
        );
        expect(row.key).toBe('sp-1');
        expect(row.title).toBe('Launch Ops');
        expect(row.detail).toContain('Workspace');
        expect(row.detail).toContain('High');
        expect(row.spaceName).toBe('Team seat');
        expect(row.actionLabel).toBe('Open');
    });

    it('ranks Needs You entries by urgency: invites -> approvals -> mentions -> replies -> shares', () => {
        const ranked = rankCollaborationNeedsYou({
            shares: [{ ID: 'sh-1', SpaceID: 'sp-1', Space: 'Ops', ItemID: 'it-1' }],
            notices: [
                { ID: 'n-rep', SpaceID: 'sp-1', Space: 'Ops', EventKind: 'Reply', Title: 'Reply' },
                { ID: 'n-app', SpaceID: 'sp-1', Space: 'Ops', EventKind: 'Approval', Title: 'Approval' },
                { ID: 'n-men', SpaceID: 'sp-1', Space: 'Ops', EventKind: 'Mention', Title: 'Mention' },
            ],
            invites: [{ ID: 'inv-1', SpaceID: 'sp-1', Space: 'Ops', User: 'Jordan', Band: 'Shared' }],
        });
        expect(ranked.map((r) => r.id)).toEqual([
            'invite:inv-1',
            'notice:n-app',
            'notice:n-men',
            'notice:n-rep',
            'share:sh-1',
        ]);
    });

    it('filters out private, cancelled, completed, and past meetings', () => {
        const now = Date.parse('2026-12-18T12:00:00.000Z');
        const result = filterAndMapUpcomingMeetings(
            [
                { ID: 'm-priv', Name: 'Private', StartsAt: '2026-12-19T12:00:00Z', EndsAt: '2026-12-19T13:00:00Z', Visibility: 'Private', Status: 'Scheduled' },
                { ID: 'm-done', Name: 'Done', StartsAt: '2026-12-19T12:00:00Z', EndsAt: '2026-12-19T13:00:00Z', Status: 'Completed' },
                { ID: 'm-past', Name: 'Past', StartsAt: '2026-12-17T10:00:00Z', EndsAt: '2026-12-17T11:00:00Z', Status: 'Scheduled' },
                { ID: 'm-ok', Name: 'Weekly Sync', StartsAt: '2026-12-19T12:00:00Z', EndsAt: '2026-12-19T13:00:00Z', Status: 'Scheduled', Visibility: 'Standard' },
            ],
            now,
        );
        expect(result.map((m) => m.ID)).toEqual(['m-ok']);
    });

    it('merges library items and space notes newest first while skipping private notes', () => {
        const merged = mergeSpaceLibraryItems(
            [
                {
                    ID: 'i-1',
                    SpaceID: 'sp-1',
                    Space: 'Alpha',
                    EntityID: '11111111-1111-1111-1111-111111111111',
                    Entity: 'Files',
                    RecordID: 'ID|f-1',
                    Band: 'Shared',
                    Folder: 'Contracts',
                    __mj_UpdatedAt: '2026-12-18T10:00:00Z',
                },
            ],
            [
                {
                    ID: 'n-priv',
                    SpaceID: 'sp-1',
                    Title: 'Private Draft',
                    Band: 'Team',
                    Visibility: 'Private',
                    __mj_UpdatedAt: '2026-12-18T12:00:00Z',
                },
                {
                    ID: 'n-pub',
                    SpaceID: 'sp-1',
                    Space: 'Alpha',
                    Title: 'Kickoff Notes',
                    Band: 'Shared',
                    Visibility: 'Space',
                    __mj_UpdatedAt: '2026-12-18T11:00:00Z',
                },
            ],
        );
        expect(merged.map((m) => m.id)).toEqual(['note:n-pub', 'item:i-1']);
    });

    it('ranks priority spaces Critical -> High -> Normal -> Low and respects onlyWithObjectives', () => {
        const spaces = [
            { ID: 's-low', Name: 'Backlog', PriorityLevel: 'Low' as const },
            { ID: 's-crit', Name: 'Launch', PriorityLevel: 'Critical' as const, ObjectiveSummary: 'Ship v2' },
            { ID: 's-high', Name: 'Hiring', PriorityLevel: 'High' as const, KpiTargetSummary: '3 hires' },
        ];
        expect(rankPrioritySpaces(spaces, false).map((s) => s.id)).toEqual(['s-crit', 's-high', 's-low']);
        expect(rankPrioritySpaces(spaces, true).map((s) => s.id)).toEqual(['s-crit', 's-high']);
    });

    it('maps activity and approval notice rows cleanly', () => {
        const activity = toSpaceActivityItem({
            ID: 'a-1',
            SpaceID: 'sp-1',
            Space: 'Core',
            ActorUser: 'Sam',
            EventKind: 'Share',
            Band: 'Shared',
            Title: 'Shared budget',
            EventTimestamp: '2026-12-18T11:00:00Z',
        });
        expect(activity.targetEntityName).toBe('MJ_BizApps_Collaboration: Spaces');
        expect(activity.targetRecordId).toBe('sp-1');

        const approval = toPendingApprovalItem({
            ID: 'ap-1',
            SpaceID: 'sp-9',
            Space: 'Ops',
            ActorUser: 'Morgan',
            Band: 'Team',
            Title: 'Deploy update',
            MetadataJSON: null,
            EventTimestamp: '2026-12-18T11:00:00Z',
        });
        expect(approval.governed).toBeNull();
        expect(approval.targetRecordId).toBe('sp-9');
    });
});

describe('CollaborationMySpacesWidgetComponent loadContent & navigation', () => {
    beforeAll(() => {
        if (!getTestBed().platform) {
            getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
        }
    });

    it('loads spaces via batched RunViews and delegates open-record via WidgetHostProps', async () => {
        const runViewsCalls: RunViewParams[][] = [];
        const provider = {
            CurrentUser: { ID: '22222222-2222-2222-2222-222222222222' },
            EntityByName: (name: string) =>
                name === 'MJ_BizApps_Collaboration: Spaces' || name === 'MJ_BizApps_Collaboration: Space Members'
                    ? { Name: name }
                    : null,
            RunViews: async (paramsList: RunViewParams[]): Promise<RunViewResult[]> => {
                runViewsCalls.push(paramsList);
                return [
                    {
                        Success: true,
                        Results: [
                            { ID: 'sp-1', Name: 'Alpha', SpaceType: 'Workspace', Status: 'Active', PriorityLevel: 'Critical', ClosedAt: null },
                            { ID: 'sp-2', Name: 'Archive', SpaceType: 'Workspace', Status: 'Closed', PriorityLevel: 'Low', ClosedAt: '2026-01-01T00:00:00Z' },
                        ],
                        RowCount: 2,
                        TotalRowCount: 2,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                        UserViewRunID: '',
                    },
                    {
                        Success: true,
                        Results: [{ SpaceID: 'sp-1', Band: 'Team', Status: 'Active' }],
                        RowCount: 1,
                        TotalRowCount: 1,
                        ExecutionTime: 1,
                        ErrorMessage: '',
                        UserViewRunID: '',
                    },
                ];
            },
        } as unknown as IMetadataProvider;

        const widget = TestBed.runInInjectionContext(
            () => new CollaborationMySpacesWidgetComponent(createStubCdr()),
        );
        widget.Provider = provider;
        const onOpenRecord = vi.fn().mockResolvedValue(undefined);
        widget.WidgetHostProps = { onOpenRecord };

        await widget.loadContent();

        expect(runViewsCalls.length).toBe(1);
        expect(runViewsCalls[0][0].ResultType).toBe('simple');
        expect(widget.TotalSpaces).toBe(2);
        expect(widget.ActiveSpaces).toBe(1);
        expect(widget.HighPrioritySpaces).toBe(1);
        expect(widget.Rows[0].spaceName).toBe('Team seat');

        widget.OnOpenSpace('sp-1');
        expect(onOpenRecord).toHaveBeenCalledWith({
            entityName: 'MJ_BizApps_Collaboration: Spaces',
            primaryKey: [{ fieldName: 'ID', value: 'sp-1' }],
            openMode: 'default',
        });
    });
});

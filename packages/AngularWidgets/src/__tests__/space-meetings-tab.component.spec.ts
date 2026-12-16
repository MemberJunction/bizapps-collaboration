// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installBrowserStandIns } from '../lib/__tests__/browser-stand-ins.ts';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { IRunViewProvider, RunViewParams, RunViewResult } from '@memberjunction/core';
import {
    buildMeetingIcsContent,
    clearSpaceMeetingsCache,
    computeMeetingPermissions,
    createDefaultSpaceMeetingDraft,
    filterSpaceMeetings,
    getCachedSpaceMeetings,
    invalidateSpaceMeetingsCache,
    loadSpaceChildSpaces,
    loadSpaceMeetingDetail,
    loadSpaceMeetingsWithRollup,
    meetingVisibilityToSpaceBand,
    primeSpaceMeetingsCache,
    sanitizeMeetingJoinUrl,
    type SpaceMeetingCardItem,
    SpaceMeetingsTabComponent,
    toMeetingRow,
    validateNewSpaceMeetingDraft,
} from '../public-api.ts';

beforeAll(() => {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    installBrowserStandIns();
});

afterEach(() => {
    clearSpaceMeetingsCache();
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
});

function futureIso(hoursFromNow: number): string {
    return new Date(Date.now() + hoursFromNow * 3_600_000).toISOString();
}

function makeMeeting(overrides: Partial<SpaceMeetingCardItem> = {}): SpaceMeetingCardItem {
    return {
        ID: 'M1000001-0000-4000-8000-000000000001',
        Name: 'Quarterly Architecture Review',
        StartsAt: futureIso(24),
        EndsAt: futureIso(25),
        TimeZone: 'America/Chicago',
        Status: 'Scheduled',
        LocationType: 'Virtual',
        Location: 'Zoom Room A',
        VideoJoinURL: 'https://meet.example.com/q4-arch',
        Visibility: 'Standard',
        Description: 'Review system architecture milestones.',
        SpaceID: 'S1000001-0000-4000-8000-000000000001',
        SpaceName: 'Program Hub',
        SpaceChatID: null,
        ConversationID: null,
        AttendeeCount: 4,
        MyAttendeeID: 'A1000001-0000-4000-8000-000000000001',
        MyResponse: 'None',
        IsMine: false,
        ...overrides,
    };
}

function mockRunViewProvider(
    handler: (params: RunViewParams) => RunViewResult<Record<string, unknown>>,
): IRunViewProvider {
    return {
        RunView: vi.fn(async (params: RunViewParams) => handler(params)),
        RunViews: vi.fn(async (batch: RunViewParams[]) => batch.map((p) => handler(p))),
    } as unknown as IRunViewProvider;
}

describe('SpaceMeetingsTabComponent (meetings widget composition, drawer, sub-space rollup, band security)', () => {
    it('enforces strict band & read-only permissions for external viewers vs team contributors', () => {
        const external = computeMeetingPermissions({
            CanSeeTeamSide: false,
            CanSchedule: true,
            IsOrganizer: true,
        });
        expect(external).toEqual({
            canEdit: false,
            canRun: false,
            canInvite: false,
            canWriteNotes: false,
            canAddFollowUps: false,
        });

        const teamContributor = computeMeetingPermissions({
            CanSeeTeamSide: true,
            CanSchedule: true,
            IsOrganizer: false,
        });
        expect(teamContributor).toEqual({
            canEdit: true,
            canRun: true,
            canInvite: true,
            canWriteNotes: true,
            canAddFollowUps: true,
        });

        const teamReadOnly = computeMeetingPermissions({
            CanSeeTeamSide: true,
            CanSchedule: false,
            IsOrganizer: false,
        });
        expect(teamReadOnly.canEdit).toBe(false);
        expect(teamReadOnly.canRun).toBe(false);
    });

    it('filters out Private meetings for !CanSeeTeamSide and supports Upcoming / Past / All + search + sub-space provenance', () => {
        const rootSpaceId = 'S1000001-0000-4000-8000-000000000001';
        const childSpaceId = 'S1000001-0000-4000-8000-000000000002';

        const sharedUpcoming = makeMeeting({
            ID: 'M1000001-0000-4000-8000-000000000001',
            Name: 'Shared Steering Sync',
            Visibility: 'Standard',
            SpaceID: rootSpaceId,
            SpaceName: 'Program Hub',
        });
        const privateUpcoming = makeMeeting({
            ID: 'M1000001-0000-4000-8000-000000000002',
            Name: 'Internal Margin Review',
            Visibility: 'Private',
            SpaceID: rootSpaceId,
            SpaceName: 'Program Hub',
        });
        const childPast = makeMeeting({
            ID: 'M1000001-0000-4000-8000-000000000003',
            Name: 'Discovery Kickoff',
            StartsAt: futureIso(-48),
            EndsAt: futureIso(-47),
            Status: 'Completed',
            Visibility: 'Standard',
            SpaceID: childSpaceId,
            SpaceName: 'Discovery Workstream',
            TypeName: 'Kickoff',
        });

        const all = [sharedUpcoming, privateUpcoming, childPast];

        // External viewer never sees Private
        const extAll = filterSpaceMeetings(all, { CanSeeTeamSide: false, FilterMode: 'all' });
        expect(extAll.map((m) => m.ID)).toEqual([sharedUpcoming.ID, childPast.ID]);

        // Team viewer sees Private and can filter by Team band
        const teamOnly = filterSpaceMeetings(all, {
            CanSeeTeamSide: true,
            FilterMode: 'all',
            BandFilter: 'Team',
        });
        expect(teamOnly.map((m) => m.ID)).toEqual([privateUpcoming.ID]);

        // Search matches child room name
        const byRoom = filterSpaceMeetings(all, {
            CanSeeTeamSide: false,
            FilterMode: 'all',
            SearchQuery: 'discovery workstream',
        });
        expect(byRoom.map((m) => m.ID)).toEqual([childPast.ID]);

        // Child space provenance appears on MeetingRow.typeName
        const row = toMeetingRow(childPast, rootSpaceId);
        expect(row.typeName).toBe('Discovery Workstream · Kickoff');
        const rootRow = toMeetingRow(sharedUpcoming, rootSpaceId);
        expect(rootRow.typeName).toBeNull();
    });

    it('hides Team (Private) meetings from an external viewer in the list and in the drawer, and opens a Shared one in the in-place drawer', async () => {
        const fixture = TestBed.createComponent(SpaceMeetingsTabComponent);
        const comp = fixture.componentInstance;

        const rootSpaceId = 'S1000001-0000-4000-8000-000000000001';
        const childSpaceId = 'S1000001-0000-4000-8000-000000000002';
        const sharedMeeting = makeMeeting({
            ID: 'M1000001-0000-4000-8000-000000000010',
            Name: 'Shared Steering Committee',
            Visibility: 'Standard',
            SpaceID: childSpaceId,
            SpaceName: 'Workstream Alpha',
        });
        const privateMeeting = makeMeeting({
            ID: 'M1000001-0000-4000-8000-000000000011',
            Name: 'Secret Internal Prep',
            Visibility: 'Private',
            SpaceID: rootSpaceId,
            SpaceName: 'Program Hub',
        });

        fixture.componentRef.setInput('SpaceId', rootSpaceId);
        fixture.componentRef.setInput('SpaceName', 'Program Hub');
        fixture.componentRef.setInput('CanSeeTeamSide', false);
        fixture.componentRef.setInput('CanSchedule', true);
        fixture.componentRef.setInput('Meetings', [sharedMeeting, privateMeeting]);
        Object.defineProperty(comp, 'RunViewToUse', {
            value: mockRunViewProvider(() => ({
                Success: true,
                Results: [],
                RowCount: 0,
                TotalRowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: '',
            })),
            configurable: true,
        });

        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('[data-testid="meetings-upcoming-section"] .meet-card')).not.toBeNull();
        expect(host.textContent).toContain('Shared Steering Committee');
        expect(host.textContent).not.toContain('Secret Internal Prep');

        // External viewer cannot open a Private meeting programmatically either
        comp.openMeetingDrawer(privateMeeting);
        fixture.detectChanges();
        expect(host.querySelector('mjc-space-meeting-drawer')).toBeNull();
        expect(host.textContent).not.toContain('Secret Internal Prep');

        // Click the Shared meeting card -> opens the in-place drawer, with no staff-only parts
        const cardBtn = host.querySelector<HTMLElement>(
            '[data-testid="meeting-card-open-M1000001-0000-4000-8000-000000000010"]',
        );
        expect(cardBtn).not.toBeNull();
        cardBtn!.click();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const drawer = host.querySelector<HTMLElement>('mjc-space-meeting-drawer dialog.drawer');
        expect(drawer).not.toBeNull();
        expect(drawer?.querySelector('.dlg-head h2')?.textContent?.trim()).toBe('Shared Steering Committee');
        expect(drawer?.querySelector('[data-testid="md-team-chip"]')).toBeNull();
        expect(drawer?.querySelector('[data-testid="md-send-invites-btn"]')).toBeNull();
    });

    it('lets staff team contributors see and open Private meetings, marked Team only, and close the drawer', async () => {
        const fixture = TestBed.createComponent(SpaceMeetingsTabComponent);
        const comp = fixture.componentInstance;

        const privateMeeting = makeMeeting({
            ID: 'M1000001-0000-4000-8000-000000000020',
            Name: 'Team Delivery Sync',
            Visibility: 'Private',
            Status: 'InProgress',
        });

        fixture.componentRef.setInput('SpaceId', 'S1000001-0000-4000-8000-000000000001');
        fixture.componentRef.setInput('CanSeeTeamSide', true);
        fixture.componentRef.setInput('CanSchedule', true);
        fixture.componentRef.setInput('Meetings', [privateMeeting]);
        Object.defineProperty(comp, 'RunViewToUse', {
            value: mockRunViewProvider(() => ({
                Success: true,
                Results: [],
                RowCount: 0,
                TotalRowCount: 0,
                ExecutionTime: 1,
                ErrorMessage: '',
            })),
            configurable: true,
        });

        fixture.detectChanges();
        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.textContent).toContain('Team Delivery Sync');
        expect(host.querySelector(`[data-testid="meeting-team-chip-${privateMeeting.ID}"]`)).not.toBeNull();

        comp.openMeetingDrawer(privateMeeting);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const drawer = host.querySelector<HTMLElement>('mjc-space-meeting-drawer dialog.drawer');
        expect(drawer).not.toBeNull();
        expect(drawer?.querySelector('.dlg-head h2')?.textContent?.trim()).toBe('Team Delivery Sync');
        expect(drawer?.querySelector('[data-testid="md-team-chip"]')?.textContent?.trim()).toBe('Team only');

        // Close drawer
        host.querySelector<HTMLButtonElement>('[data-testid="md-close-btn"]')!.click();
        fixture.detectChanges();
        expect(host.querySelector('mjc-space-meeting-drawer')).toBeNull();
    });

    it('recursively discovers descendant spaces in loadSpaceChildSpaces and terminates cleanly on cycles', async () => {
        const provider = mockRunViewProvider((params) => {
            const filter = String(params.ExtraFilter ?? '');
            if (filter.includes("'root-1'")) {
                return {
                    Success: true,
                    Results: [
                        { ID: 'child-1', Name: 'Child Alpha', ParentID: 'root-1' },
                        { ID: 'child-2', Name: 'Child Beta', ParentID: 'root-1' },
                    ],
                    RowCount: 2,
                    TotalRowCount: 2,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            if (filter.includes("'child-1'")) {
                return {
                    Success: true,
                    Results: [
                        { ID: 'grandchild-1', Name: 'Grandchild Gamma', ParentID: 'child-1' },
                        { ID: 'root-1', Name: 'Cycle Back', ParentID: 'child-1' },
                    ],
                    RowCount: 2,
                    TotalRowCount: 2,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            return { Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
        });

        const children = await loadSpaceChildSpaces('root-1', provider);
        expect(children.map((c) => c.ID)).toEqual(['child-1', 'child-2', 'grandchild-1']);
    });

    it('validates drafts, maps visibility to band, and formats valid RFC 5545 .ics calendar downloads', () => {
        expect(meetingVisibilityToSpaceBand('Standard')).toBe('Shared');
        expect(meetingVisibilityToSpaceBand('Private')).toBe('Team');

        const draft = createDefaultSpaceMeetingDraft(new Date('2026-11-25T14:00:00Z'));
        expect(validateNewSpaceMeetingDraft(draft).valid).toBe(false);
        draft.Name = 'Architecture Sync';
        expect(validateNewSpaceMeetingDraft(draft).valid).toBe(true);

        const ics = buildMeetingIcsContent(makeMeeting({ Name: 'Sync, Q4; Review' }));
        expect(ics).toContain('BEGIN:VCALENDAR');
        expect(ics).toContain('BEGIN:VEVENT');
        expect(ics).toContain('SUMMARY:Sync\\, Q4\\; Review');
        expect(ics).toContain('URL:https://meet.example.com/q4-arch');
        expect(ics).toContain('END:VCALENDAR');
    });

    it('batches independent queries in loadSpaceMeetingsWithRollup and loadSpaceMeetingDetail via single RunViews calls', async () => {
        const rootSpaceId = 'S1000001-0000-4000-8000-000000000001';
        const meetingId = 'M1000001-0000-4000-8000-000000000001';
        const provider = mockRunViewProvider((params) => {
            if (params.EntityName === 'MJ_BizApps_Tasks: Meeting Links') {
                return {
                    Success: true,
                    Results: [{ ID: 'ML-1', MeetingID: meetingId, SeriesID: null, RecordID: rootSpaceId }],
                    RowCount: 1,
                    TotalRowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            if (params.EntityName === 'MJ_BizApps_Tasks: Meetings') {
                return {
                    Success: true,
                    Results: [{
                        ID: meetingId,
                        Name: 'Batched Architecture Sync',
                        StartsAt: futureIso(24),
                        EndsAt: futureIso(25),
                        Status: 'Scheduled',
                        Visibility: 'Standard',
                    }],
                    RowCount: 1,
                    TotalRowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            if (params.EntityName === 'MJ_BizApps_Common: People') {
                return {
                    Success: true,
                    Results: [{ ID: 'P-VIEWER', Name: 'Jane Viewer', LinkedUserID: 'U-VIEWER' }],
                    RowCount: 1,
                    TotalRowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            return { Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
        });

        const rollup = await loadSpaceMeetingsWithRollup(rootSpaceId, provider, {
            CurrentUserId: 'U-VIEWER',
            IncludeSubSpaces: false,
            CanSeeTeamSide: true,
        });
        expect(rollup.Meetings).toHaveLength(1);
        // Batch 1: Meetings + Space Chats + Viewer Person; Batch 2: Meeting Attendees + Meeting Agenda Items
        expect(provider.RunViews).toHaveBeenCalledTimes(2);

        const detailProvider = mockRunViewProvider((params) => {
            if (params.EntityName === 'MJ_BizApps_Common: People') {
                return {
                    Success: true,
                    Results: [{ ID: 'P-VIEWER', Name: 'Jane Viewer', LinkedUserID: 'U-VIEWER' }],
                    RowCount: 1,
                    TotalRowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            return { Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
        });

        const detail = await loadSpaceMeetingDetail(makeMeeting({ ID: meetingId }), detailProvider, {
            CurrentUserId: 'U-VIEWER',
            CanSeeTeamSide: true,
        });
        expect(detail.Meeting.ID).toBe(meetingId);
        // All 7 independent detail reads (Agenda, ItemTypes, Attendees, Notes, TaskLinks, People, ViewerPerson) batch into ONE RunViews call
        expect(detailProvider.RunViews).toHaveBeenCalledTimes(1);
        expect(detailProvider.RunView).not.toHaveBeenCalled();

        // Fast-path: when ChildSpaces, PreloadedMeetingLinks, PreloadedMeetings, PreloadedSpaceChats, and CurrentPersonId
        // are provided by the host, ZERO RunView calls run and ONLY 1 RunViews batch runs (Attendees + Agenda Items).
        const fastProvider = mockRunViewProvider((params) => {
            if (params.EntityName === 'MJ_BizApps_Tasks: Meeting Attendees') {
                return { Success: true, Results: [{ ID: 'ATT-1', MeetingID: meetingId, UserID: 'U-VIEWER', Role: 'Organizer', ResponseStatus: 'Accepted' }], RowCount: 1, TotalRowCount: 1, ExecutionTime: 1, ErrorMessage: '' };
            }
            if (params.EntityName === 'MJ_BizApps_Tasks: Meeting Agenda Items') {
                return { Success: true, Results: [{ ID: 'AG-1', MeetingID: meetingId }, { ID: 'AG-2', MeetingID: meetingId }], RowCount: 2, TotalRowCount: 2, ExecutionTime: 1, ErrorMessage: '' };
            }
            throw new Error(`Unexpected query on preloaded fast-path: ${params.EntityName}`);
        });
        const fastRollup = await loadSpaceMeetingsWithRollup(rootSpaceId, fastProvider, {
            CurrentUserId: 'U-VIEWER',
            CurrentPersonId: 'P-VIEWER',
            IncludeSubSpaces: true,
            CanSeeTeamSide: true,
            ChildSpaces: [],
            PreloadedMeetingLinks: [{ ID: 'L1', MeetingID: meetingId, SeriesID: null, RecordID: rootSpaceId }],
            PreloadedMeetings: [{ ID: meetingId, Name: 'Batched Sync', StartsAt: futureIso(4), EndsAt: futureIso(5), Status: 'Scheduled', Visibility: 'Standard' }],
            PreloadedSpaceChats: [],
        });
        expect(fastRollup.Meetings).toHaveLength(1);
        expect(fastRollup.Meetings[0].AgendaCount).toBe(2);
        expect(fastRollup.Meetings[0].AttendeeCount).toBe(1);
        expect(fastProvider.RunView).not.toHaveBeenCalled();
        expect(fastProvider.RunViews).toHaveBeenCalledTimes(1);
    });

    it('keys spaceMeetingsCache by spaceId, userId, canSeeTeamSide, and includeSubSpaces and supports clearSpaceMeetingsCache()', async () => {
        const spaceId = 'S5000001-0000-4000-8000-000000000001';
        const teamMeetings = [makeMeeting({ ID: 'M-TEAM', Visibility: 'Private' })];
        const sharedMeetings = [makeMeeting({ ID: 'M-SHARED', Visibility: 'Standard' })];

        primeSpaceMeetingsCache(spaceId, teamMeetings, { UserId: 'u-staff', CanSeeTeamSide: true, IncludeSubSpaces: true });
        primeSpaceMeetingsCache(spaceId, sharedMeetings, { UserId: 'u-client', CanSeeTeamSide: false, IncludeSubSpaces: true });

        expect(await getCachedSpaceMeetings(spaceId, { UserId: 'u-staff', CanSeeTeamSide: true, IncludeSubSpaces: true })).toEqual(teamMeetings);
        expect(await getCachedSpaceMeetings(spaceId, { UserId: 'u-client', CanSeeTeamSide: false, IncludeSubSpaces: true })).toEqual(sharedMeetings);
        // Client/preview/direct queries must NOT hit the staff rollup entry (cache poisoning check)
        expect(getCachedSpaceMeetings(spaceId, { UserId: 'u-staff', CanSeeTeamSide: false, IncludeSubSpaces: true })).toBeNull();
        expect(getCachedSpaceMeetings(spaceId, { UserId: 'u-staff', CanSeeTeamSide: true, IncludeSubSpaces: false })).toBeNull();

        invalidateSpaceMeetingsCache(spaceId);
        expect(getCachedSpaceMeetings(spaceId, { UserId: 'u-staff', CanSeeTeamSide: true, IncludeSubSpaces: true })).toBeNull();
        expect(getCachedSpaceMeetings(spaceId, { UserId: 'u-client', CanSeeTeamSide: false, IncludeSubSpaces: true })).toBeNull();

        primeSpaceMeetingsCache(spaceId, teamMeetings, { UserId: 'u-staff', CanSeeTeamSide: true, IncludeSubSpaces: false });
        clearSpaceMeetingsCache();
        expect(getCachedSpaceMeetings(spaceId, { UserId: 'u-staff', CanSeeTeamSide: true, IncludeSubSpaces: false })).toBeNull();
    });

    it('sanitizes join URLs (XSS/CRLF defense) across sanitizeMeetingJoinUrl, validateNewSpaceMeetingDraft, and buildMeetingIcsContent', () => {
        expect(sanitizeMeetingJoinUrl('https://meet.example.com/room?a=1')).toBe('https://meet.example.com/room?a=1');
        expect(sanitizeMeetingJoinUrl('http://localhost:8080/call')).toBe('http://localhost:8080/call');
        expect(sanitizeMeetingJoinUrl('javascript:alert(1)')).toBeNull();
        expect(sanitizeMeetingJoinUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
        expect(sanitizeMeetingJoinUrl('vbscript:msgbox(1)')).toBeNull();
        expect(sanitizeMeetingJoinUrl('')).toBeNull();

        const baseDraft = createDefaultSpaceMeetingDraft(new Date('2026-12-20T10:00:00Z'));
        baseDraft.Name = 'Quarterly Sync';
        expect(validateNewSpaceMeetingDraft({ ...baseDraft, VideoJoinURL: 'javascript:alert(1)' }).valid).toBe(false);
        expect(validateNewSpaceMeetingDraft({ ...baseDraft, VideoJoinURL: 'https://zoom.us/j/123\r\nX-EVIL: 1' }).valid).toBe(false);
        expect(validateNewSpaceMeetingDraft({ ...baseDraft, VideoJoinURL: 'https://zoom.us/j/123' }).valid).toBe(true);

        const xssIcs = buildMeetingIcsContent(
            makeMeeting({ Location: '', VideoJoinURL: 'javascript:alert(1)\r\nBEGIN:VALARM' }),
        );
        expect(xssIcs).not.toContain('javascript:');
        expect(xssIcs).not.toContain('URL:');
        expect(xssIcs).not.toContain('LOCATION:');
        expect(xssIcs).not.toContain('BEGIN:VALARM');

        const crlfIcs = buildMeetingIcsContent(
            makeMeeting({ Location: '', VideoJoinURL: 'https://meet.example.com/room\r\nX-INJECT: evil' }),
        );
        expect(crlfIcs).not.toContain('\r\nX-INJECT:');
    });

    it('suppresses attendee raw emails when CanSeeTeamSide is false', async () => {
        const meetingId = 'M6000001-0000-4000-8000-000000000001';
        let capturedAttendeeFields: readonly string[] | undefined;
        const provider = mockRunViewProvider((params) => {
            if (params.EntityName === 'MJ_BizApps_Tasks: Meeting Attendees') {
                capturedAttendeeFields = params.Fields;
                return {
                    Success: true,
                    Results: [
                        {
                            ID: 'ATT-PRIV',
                            MeetingID: meetingId,
                            PersonID: null,
                            UserID: null,
                            DisplayName: '',
                            Person: '',
                            Email: 'secret.partner@firm.com',
                            Role: 'Required',
                            ResponseStatus: 'Accepted',
                        },
                    ],
                    RowCount: 1,
                    TotalRowCount: 1,
                    ExecutionTime: 1,
                    ErrorMessage: '',
                };
            }
            return { Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 1, ErrorMessage: '' };
        });

        const bundle = await loadSpaceMeetingDetail(makeMeeting({ ID: meetingId }), provider, {
            CurrentUserId: 'U-CLIENT',
            CanSeeTeamSide: false,
        });
        expect(capturedAttendeeFields).toBeDefined();
        expect(capturedAttendeeFields).not.toContain('Email');
        expect(bundle.Attendees[0].email).toBeNull();
        expect(bundle.Attendees[0].name).toBe('Attendee');
    });
});

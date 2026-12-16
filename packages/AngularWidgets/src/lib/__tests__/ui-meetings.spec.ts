// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TestBed, getTestBed, type ComponentFixture } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabMeetingRailComponent,
  CollabSpaceMeetingDrawerComponent,
  type CollabMeetingAgendaToggleEvent,
  type CollabMeetingDrawerItem,
  type CollabMeetingFilter,
} from '../space-meeting-drawer.component.ts';
import {
  SpaceComingUpCardComponent,
} from '../space-coming-up-card.component.ts';
import {
  SpaceMeetingsTabComponent,
  type NewSpaceMeetingDraft,
  type SpaceMeetingCardItem,
} from '../space-meetings-tab.component.ts';
import { CollabToastService } from '../toast.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // jsdom has no modal dialog API; the shared dialog shell needs showModal / close.
  const proto = HTMLDialogElement.prototype;
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function (this: HTMLDialogElement): void {
      this.setAttribute('open', '');
    };
  }
  if (typeof proto.close !== 'function') {
    proto.close = function (this: HTMLDialogElement): void {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const HOUR_MS = 3_600_000;
const iso = (hoursFromNow: number): string => new Date(Date.now() + hoursFromNow * HOUR_MS).toISOString();

function meeting(overrides: Partial<SpaceMeetingCardItem> = {}): SpaceMeetingCardItem {
  return {
    ID: 'M0000001-0000-4000-8000-000000000001',
    Name: 'Phase 2 kickoff',
    StartsAt: iso(24),
    EndsAt: iso(25),
    Status: 'Scheduled',
    LocationType: 'Virtual',
    Location: 'Zoom',
    Visibility: 'Standard',
    OrganizerName: 'Pat Lee',
    AttendeeCount: 4,
    AgendaItems: [
      { Id: 'a1', Title: 'Kickoff goals', Completed: false },
      { Id: 'a2', Title: 'Roles and timeline', Completed: true },
    ],
    ...overrides,
  };
}

const upcoming = meeting();
const past = meeting({ ID: 'M0000001-0000-4000-8000-000000000002', Name: 'Discovery readout', StartsAt: iso(-48), EndsAt: iso(-47), LocationType: 'InPerson', Location: 'Dayton DC', AgendaItems: [] });
const teamOnly = meeting({ ID: 'M0000001-0000-4000-8000-000000000003', Name: 'Internal prep', Visibility: 'Private' });

function el<T extends HTMLElement = HTMLElement>(root: HTMLElement, testId: string): T | null {
  return root.querySelector<T>(`[data-testid="${testId}"]`);
}

function text(node: Element | null): string {
  return (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function renderTab(inputs: Record<string, unknown>): ComponentFixture<SpaceMeetingsTabComponent> {
  const fixture = TestBed.createComponent(SpaceMeetingsTabComponent);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture;
}

describe('CollabMeetingRailComponent (renderMeetingsRail)', () => {
  it('renders the narrow rail with Show and the four filters, counts and the current filter', () => {
    const fixture = TestBed.createComponent(CollabMeetingRailComponent);
    const items: CollabMeetingDrawerItem[] = [
      { Id: 'm1', Title: 'A', IsUpcoming: true, IsStarred: true, LocationKind: 'Zoom', Band: 'Shared', WhenLabel: '', HostName: 'Pat', Agenda: [] },
      { Id: 'm2', Title: 'B', IsUpcoming: false, LocationKind: 'Zoom', Band: 'Shared', WhenLabel: '', HostName: 'Pat', Agenda: [] },
      { Id: 'm3', Title: 'C', IsUpcoming: true, LocationKind: 'Zoom', Band: 'Team', WhenLabel: '', HostName: 'Pat', Agenda: [] },
    ];
    fixture.componentRef.setInput('Meetings', items);
    fixture.componentRef.setInput('ActiveFilter', 'upcoming');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    const rail = host.querySelector('aside.ctx-rail.narrow');
    expect(rail?.getAttribute('aria-label')).toBe('Meeting filters');
    expect(text(rail!.querySelector('.rail-head'))).toBe('Show');
    const buttons = Array.from(rail!.querySelectorAll('button.rail-item'));
    expect(buttons.map((b) => text(b.querySelector('.rail-l')))).toEqual(['All meetings', 'Starred', 'Coming up', 'Past']);
    expect(buttons.map((b) => text(b.querySelector('.tab-cnt')))).toEqual(['3', '1', '2', '1']);
    expect(buttons.map((b) => b.getAttribute('aria-current'))).toEqual([null, null, 'page', null]);
    expect(rail!.querySelectorAll('mjc-icon').length).toBe(4);

    const picked: CollabMeetingFilter[] = [];
    fixture.componentInstance.FilterChanged.subscribe((f) => picked.push(f));
    (buttons[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(picked).toEqual(['past']);
    expect(el(host, 'mr-filter-past')?.getAttribute('aria-current')).toBe('page');

    // A client never counts Team meetings.
    fixture.componentRef.setInput('IsStaff', false);
    fixture.detectChanges();
    expect(text(el(host, 'mr-count-all'))).toBe('2');
  });
});

describe('SpaceMeetingsTabComponent (renderMeetingsMain)', () => {
  it('renders the rail first and the main pane after it, with no styles of its own', () => {
    const fixture = renderTab({ Meetings: [upcoming, past], CanSeeTeamSide: true, IsCalendarSynced: true });
    const host = fixture.nativeElement as HTMLElement;
    expect(Array.from(host.children).map((c) => c.tagName)).toEqual(['MJC-MEETING-RAIL', 'MAIN']);
    expect(host.querySelector('mjc-meeting-rail > aside.ctx-rail.narrow')).not.toBeNull();
    expect(host.querySelector('main.main-pane > .container')).not.toBeNull();
    expect(host.querySelector('style')).toBeNull();
    expect(text(el(host, 'mr-count-all'))).toBe('2');
  });

  it('draws the design card for each meeting under Coming up and Past', () => {
    const fixture = renderTab({ Meetings: [upcoming, past], CanSeeTeamSide: true, IsCalendarSynced: true });
    const host = fixture.nativeElement as HTMLElement;

    expect(text(host.querySelector('[data-testid="meetings-upcoming-section"] .sec-title'))).toBe('Coming up (1)');
    expect(text(host.querySelector('[data-testid="meetings-past-section"] .sec-title'))).toBe('Past (1)');
    expect(text(el(host, 'meetings-count'))).toBe('2 meetings');

    const card = el(host, `meeting-card-${upcoming.ID}`)!;
    expect(card.matches('article.card.meet-card')).toBe(true);
    expect(text(card.querySelector('.meet-card-top .t-sm.fw6.secondary'))).toMatch(/^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} · \d{1,2}:\d{2} [AP]M$/);
    expect(card.querySelector('.meet-card-top .t-sm.fw6.secondary')).not.toBeNull();
    const open = card.querySelector('button.meet-card-btn')!;
    expect(text(open)).toContain('Phase 2 kickoff');
    expect(text(open)).toContain('Zoom · Host: Pat Lee');
    expect(text(open)).toContain('4 invited');
    expect(text(open)).toContain('2 agenda items');
    expect(text(open)).toContain('Open details');
    expect(open.querySelector('.av-stack')).not.toBeNull();
    expect(text(el(host, `meeting-card-${past.ID}`))).toContain('On site · Dayton DC · Host: Pat Lee');
    expect(el(host, 'meetings-empty')).toBeNull();
  });

  it('shows clients the scheduling note with Ask in General and hides Team meetings; staff see Team only chips instead', () => {
    const fixture = renderTab({ Meetings: [upcoming, teamOnly], CanSeeTeamSide: false, FirmName: 'Meridian', LeadName: 'Dana Fox', IsCalendarSynced: true });
    const host = fixture.nativeElement as HTMLElement;
    const note = el(host, 'meetings-client-notice');
    expect(note?.classList.contains('since-bar')).toBe(true);
    expect(text(note)).toContain('Meridian schedules meetings for this space. Need to add or reschedule one? Ask Dana Fox.');
    expect(note?.querySelector('strong')?.textContent).toBe('Dana Fox');
    expect(host.textContent).not.toContain('Internal prep');
    expect(host.querySelector('.chip.team')).toBeNull();

    let asked = 0;
    fixture.componentInstance.AskInGeneralRequested.subscribe(() => asked++);
    el<HTMLButtonElement>(host, 'meetings-ask-general-btn')!.click();
    expect(asked).toBe(1);

    fixture.componentRef.setInput('CanWrite', false);
    fixture.detectChanges();
    expect(el(host, 'meetings-ask-general-btn')).toBeNull();

    fixture.componentRef.setInput('CanSeeTeamSide', true);
    fixture.detectChanges();
    expect(el(host, 'meetings-client-notice')).toBeNull();
    expect(text(el(host, `meeting-team-chip-${teamOnly.ID}`))).toBe('Team only');
  });

  it('does not show an unbacked Outlook connection banner', () => {
    const fixture = renderTab({ Meetings: [upcoming], CanSeeTeamSide: true });
    const host = fixture.nativeElement as HTMLElement;
    expect(el(host, 'meetings-calendar-note')).toBeNull();
    expect(el(host, 'meetings-connect-calendar-btn')).toBeNull();
  });

  it('filters with the buttons, the rail and the search box, and says when nothing matches', () => {
    const fixture = renderTab({ Meetings: [upcoming, past], CanSeeTeamSide: true, IsCalendarSynced: true });
    const host = fixture.nativeElement as HTMLElement;
    const filters: CollabMeetingFilter[] = [];
    const searches: string[] = [];
    fixture.componentInstance.FilterChanged.subscribe((f) => filters.push(f));
    fixture.componentInstance.SearchQueryChanged.subscribe((q) => searches.push(q));

    expect(host.querySelector('.seg.show-narrow')).not.toBeNull();
    el<HTMLButtonElement>(host, 'meetings-filter-past')!.click();
    fixture.detectChanges();
    expect(el(host, 'meetings-filter-past')?.getAttribute('aria-pressed')).toBe('true');
    expect(el(host, `meeting-card-${upcoming.ID}`)).toBeNull();
    expect(el(host, `meeting-card-${past.ID}`)).not.toBeNull();
    expect(el(host, 'mr-filter-past')?.getAttribute('aria-current')).toBe('page');

    el<HTMLButtonElement>(host, 'mr-filter-starred')!.click();
    fixture.detectChanges();
    expect(text(el(host, 'meetings-empty'))).toBe('No meetings match.');

    el<HTMLButtonElement>(host, 'meetings-filter-all')!.click();
    const search = el<HTMLInputElement>(host, 'meetings-search-input')!;
    expect(search.placeholder).toBe('Search meetings…');
    search.value = 'readout';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el(host, `meeting-card-${upcoming.ID}`)).toBeNull();
    expect(el(host, `meeting-card-${past.ID}`)).not.toBeNull();
    expect(filters).toEqual(['past', 'starred', 'all']);
    expect(searches).toEqual(['readout']);
  });

  it('takes the filter and search text the host passes in', () => {
    const fixture = renderTab({ Meetings: [upcoming, past], CanSeeTeamSide: true, ExternalFilter: 'upcoming' });
    expect(fixture.componentInstance.FilteredMeetings.map((m) => m.ID)).toEqual([upcoming.ID]);
    fixture.componentRef.setInput('ExternalFilter', 'all');
    fixture.componentRef.setInput('ExternalSearchQuery', 'readout');
    fixture.detectChanges();
    expect(fixture.componentInstance.FilteredMeetings.map((m) => m.ID)).toEqual([past.ID]);
  });

  it('stars a meeting without opening it and updates the Starred count', () => {
    const fixture = renderTab({ Meetings: [upcoming], CanSeeTeamSide: true, IsCalendarSynced: true });
    const host = fixture.nativeElement as HTMLElement;
    const starred: boolean[] = [];
    const opened: CollabMeetingDrawerItem[] = [];
    fixture.componentInstance.StarToggled.subscribe((e) => starred.push(e.starred));
    fixture.componentInstance.MeetingDrawerRequested.subscribe((m) => opened.push(m));

    const star = el<HTMLButtonElement>(host, `meeting-star-${upcoming.ID}`)!;
    expect(star.getAttribute('aria-label')).toBe('Star Phase 2 kickoff');
    expect(star.getAttribute('aria-pressed')).toBe('false');
    star.click();
    fixture.detectChanges();
    expect(starred).toEqual([true]);
    expect(opened).toEqual([]);
    expect(el(host, `meeting-star-${upcoming.ID}`)?.getAttribute('aria-pressed')).toBe('true');
    expect(text(el(host, 'mr-count-starred'))).toBe('1');
  });

  it('says a meeting is not on calendars yet when the host says so, and hands the drawer item to the host', () => {
    const fixture = renderTab({
      Meetings: [upcoming, past],
      CanSeeTeamSide: true,
      UseExternalDrawer: true,
      MeetingCalendarStates: [{ MeetingId: upcoming.ID.toLowerCase(), OnCalendar: false }],
    });
    const host = fixture.nativeElement as HTMLElement;
    expect(text(el(host, `meeting-card-${upcoming.ID}`))).toContain('4 invited · not on calendars yet');
    expect(text(el(host, `meeting-card-${past.ID}`))).not.toContain('not on calendars yet');

    const opened: CollabMeetingDrawerItem[] = [];
    fixture.componentInstance.MeetingDrawerRequested.subscribe((m) => opened.push(m));
    el<HTMLButtonElement>(host, `meeting-card-open-${upcoming.ID}`)!.click();
    fixture.detectChanges();
    expect(opened.map((m) => [m.Id, m.OnCalendar, m.HostName])).toEqual([[upcoming.ID, false, 'Pat Lee']]);
    expect(host.querySelector('mjc-space-meeting-drawer')).toBeNull();
  });

  it('opens its own drawer when the host has none; Discuss in General closes it and asks for General', () => {
    const fixture = renderTab({ Meetings: [upcoming], CanSeeTeamSide: true, IsCalendarSynced: true });
    vi.spyOn(fixture.componentInstance, 'refreshMeetingDetail').mockResolvedValue();
    const host = fixture.nativeElement as HTMLElement;
    let asked = 0;
    fixture.componentInstance.AskInGeneralRequested.subscribe(() => asked++);

    el<HTMLButtonElement>(host, `meeting-card-open-${upcoming.ID}`)!.click();
    fixture.detectChanges();
    const drawer = host.querySelector('mjc-space-meeting-drawer dialog.drawer');
    expect(drawer).not.toBeNull();
    expect(text(drawer!.querySelector('.dlg-head h1'))).toBe('Phase 2 kickoff');
    expect(text(el(host, 'md-agenda-heading'))).toBe('Agenda (1 of 2 covered)');

    el<HTMLButtonElement>(host, 'md-discuss-btn')!.click();
    fixture.detectChanges();
    expect(asked).toBe(1);
    expect(host.querySelector('mjc-space-meeting-drawer')).toBeNull();
  });
});

describe('CollabSpaceMeetingDrawerComponent (drawerMeeting)', () => {
  const item: CollabMeetingDrawerItem = {
    Id: 'm1',
    Title: 'Phase 2 kickoff',
    IsUpcoming: true,
    LocationKind: 'On site',
    LocationDetail: 'Dayton DC',
    Band: 'Team',
    WhenLabel: 'Thu, Oct 9 · 2:00 PM',
    HostName: 'Pat Lee',
    Agenda: [
      { Id: 'a1', Title: 'Kickoff goals', Completed: true },
      { Id: 'a2', Title: 'Roles and timeline', Completed: false },
    ],
    PrepNotes: 'Bring the timeline.',
    Participants: [
      { Id: 'p1', Name: 'Pat Lee', Subtitle: 'Partner · Meridian', Rsvp: 'Organizer' },
      { Id: 'p2', Name: 'Sam Ortiz', Subtitle: 'CFO · Acme', IsExternal: true, Rsvp: 'Accepted' },
      { Id: 'p3', Name: 'Kim Wu', Rsvp: 'No response' },
    ],
    OnCalendar: false,
  };

  function renderDrawer(inputs: Record<string, unknown>): ComponentFixture<CollabSpaceMeetingDrawerComponent> {
    const fixture = TestBed.createComponent(CollabSpaceMeetingDrawerComponent);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    return fixture;
  }

  it('renders chips, facts, participants, agenda, prep notes and the footer', () => {
    const fixture = renderDrawer({ Meeting: item });
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('dialog.drawer')).not.toBeNull();
    expect(el(host, 'md-timeframe-badge')?.className).toBe('chip brand');
    expect(text(el(host, 'md-team-chip'))).toBe('Team only');
    expect(Array.from(host.querySelectorAll('dl.facts dt')).map(text)).toEqual(['When', 'Where', 'Host']);
    expect(text(el(host, 'md-where'))).toBe('On site · Dayton DC');
    expect(text(el(host, 'md-host'))).toBe('PLPat Lee');
    expect(text(el(host, 'md-participants-section')?.querySelector('.sec-title') ?? null)).toBe('Participants (3)');
    const rows = Array.from(host.querySelectorAll('ul.ver-list.in-drawer > li'));
    expect(rows.map((r) => r.querySelector('.chip')?.className)).toEqual(['chip brand', 'chip ok', 'chip']);
    expect(text(rows[1])).toContain('CFO · Acme');
    expect(rows[1].querySelector('.av')?.classList.contains('ext')).toBe(true);
    expect(text(el(host, 'md-agenda-heading'))).toBe('Agenda (1 of 2 covered)');
    expect(el(host, 'md-agenda-item-a1')?.querySelector('.done-text')).not.toBeNull();
    expect(el(host, 'md-agenda-item-a2')?.querySelector('.done-text')).toBeNull();
    expect(text(el(host, 'md-notes-section')?.querySelector('.sec-title') ?? null)).toBe('Prep notes');
    expect(text(host.querySelector('.doc-preview'))).toBe('Bring the timeline.');

    let closed = 0;
    const discussed: string[] = [];
    fixture.componentInstance.CloseRequested.subscribe(() => closed++);
    fixture.componentInstance.DiscussRequested.subscribe((m) => discussed.push(m.Id));
    const discuss = el<HTMLButtonElement>(host, 'md-discuss-btn')!;
    expect(discuss.className).toBe('btn primary sm');
    expect(text(discuss)).toBe('Discuss in General');
    discuss.click();
    expect(discussed).toEqual(['m1']);
    el<HTMLButtonElement>(host, 'md-close-btn')!.click();
    expect(closed).toBe(1);
  });

  it('offers staff Send invites for a meeting listed here only, and nobody else', () => {
    const fixture = renderDrawer({ Meeting: item });
    const host = fixture.nativeElement as HTMLElement;
    const note = el(host, 'md-calendar-note')!;
    expect(note.className).toBe('aud-note ext');
    expect(text(note)).toContain('Listed here only. Nobody has a calendar invite yet.');
    const sent: string[] = [];
    fixture.componentInstance.SendInvitesRequested.subscribe((m) => sent.push(m.Id));
    el<HTMLButtonElement>(host, 'md-send-invites-btn')!.click();
    expect(sent).toEqual(['m1']);

    fixture.componentRef.setInput('ReadOnly', true);
    fixture.detectChanges();
    expect(el(host, 'md-send-invites-btn')).toBeNull();

    fixture.componentRef.setInput('ReadOnly', false);
    fixture.componentRef.setInput('Meeting', { ...item, OnCalendar: true });
    fixture.detectChanges();
    expect(el(host, 'md-calendar-note')?.className).toBe('aud-note');
    expect(text(el(host, 'md-calendar-note'))).toContain("On each participant's Outlook calendar. Changes made in Outlook show up here.");
    expect(el(host, 'md-send-invites-btn')).toBeNull();

    fixture.componentRef.setInput('Meeting', { ...item, OnCalendar: undefined });
    fixture.detectChanges();
    expect(el(host, 'md-calendar-note')).toBeNull();
  });

  it('ticks agenda items unless read-only', () => {
    const fixture = renderDrawer({ Meeting: item });
    const host = fixture.nativeElement as HTMLElement;
    const toggles: CollabMeetingAgendaToggleEvent[] = [];
    fixture.componentInstance.AgendaItemToggled.subscribe((e) => toggles.push(e));
    const box = el<HTMLInputElement>(host, 'md-agenda-checkbox-a2')!;
    box.click();
    expect(toggles.map((t) => [t.AgendaItemId, t.Completed])).toEqual([['a2', true]]);

    fixture.componentRef.setInput('ReadOnly', true);
    fixture.detectChanges();
    expect(el<HTMLInputElement>(host, 'md-agenda-checkbox-a2')!.disabled).toBe(true);
  });

  it('shows a client nothing for a Team meeting, and the Summary for a past one', () => {
    const fixture = renderDrawer({ Meeting: item, IsStaff: false });
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('dialog')).toBeNull();

    fixture.componentRef.setInput('Meeting', { ...item, Band: 'Shared', IsUpcoming: false, Summary: 'Agreed the plan.' });
    fixture.detectChanges();
    expect(el(host, 'md-timeframe-badge')?.className).toBe('chip');
    expect(text(el(host, 'md-notes-section')?.querySelector('.sec-title') ?? null)).toBe('Summary');
    expect(text(host.querySelector('.doc-preview'))).toBe('Agreed the plan.');
    expect(el(host, 'md-send-invites-btn')).toBeNull();
  });
});

describe('SpaceMeetingsTabComponent schedule dialog (dlgNewMeeting)', () => {
  it('renders the design form and submits the draft with where, participants, invites and agenda', () => {
    const fixture = renderTab({ Meetings: [], CanSeeTeamSide: true, SpaceName: 'Program Hub', FirmName: 'Meridian', PeopleCount: 12, StaffCount: 4 });
    const comp = fixture.componentInstance;
    const created: NewSpaceMeetingDraft[] = [];
    comp.CreateMeetingRequested.subscribe((d) => created.push(d));
    comp.openScheduleDialog();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    const dlg = host.querySelector('dialog.modal')!;
    expect(text(dlg.querySelector('.dlg-head h1'))).toBe('Schedule meeting');
    expect(Array.from(dlg.querySelectorAll('.form-field label')).map(text)).toEqual([
      'Title',
      'When',
      'Where',
      'Meeting link (optional)',
      'Participants',
      'Agenda (one item per line)',
    ]);
    expect(Array.from(el<HTMLSelectElement>(host, 'schedule-meeting-where')!.options).map((o) => o.text)).toEqual(['Microsoft Teams', 'Zoom', 'On site']);
    expect(Array.from(el<HTMLSelectElement>(host, 'schedule-meeting-who')!.options).map((o) => o.text)).toEqual(['Everyone in Program Hub (12)', 'Meridian team only (4)']);
    expect(el<HTMLInputElement>(host, 'schedule-meeting-cal')!.checked).toBe(true);
    expect(text(el(host, 'schedule-meeting-submit'))).toBe('Schedule');
    expect(text(el(host, 'schedule-meeting-cancel'))).toBe('Cancel');

    const title = el<HTMLInputElement>(host, 'schedule-meeting-title')!;
    title.value = 'Phase 2 kickoff';
    title.dispatchEvent(new Event('input'));
    const where = el<HTMLSelectElement>(host, 'schedule-meeting-where')!;
    where.value = 'Zoom';
    where.dispatchEvent(new Event('change'));
    const link = el<HTMLInputElement>(host, 'schedule-meeting-link')!;
    link.value = 'https://zoom.us/j/123456789';
    link.dispatchEvent(new Event('input'));
    const who = el<HTMLSelectElement>(host, 'schedule-meeting-who')!;
    who.value = 'staff';
    who.dispatchEvent(new Event('change'));
    const agenda = el<HTMLTextAreaElement>(host, 'schedule-meeting-agenda')!;
    agenda.value = 'Kickoff goals\n\n Roles and timeline ';
    agenda.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    dlg.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      Name: 'Phase 2 kickoff',
      LocationType: 'Virtual',
      Location: 'Zoom',
      VideoJoinURL: 'https://zoom.us/j/123456789',
      Visibility: 'Private',
      Audience: 'staff',
      SendCalendarInvites: true,
      AgendaItems: ['Kickoff goals', 'Roles and timeline'],
    });
  });

  it('shows participant avatars on meeting cards immediately from preloaded Attendees without clicking', () => {
    const withAttendees: SpaceMeetingCardItem = {
      ...upcoming,
      AttendeeCount: 2,
      Attendees: [
        { id: 'att-1', personId: 'p-1', userId: null, email: 'ada@example.com', name: 'Ada Lovell', role: 'Organizer', responseStatus: 'Accepted', attendanceStatus: 'Unknown', isMe: true },
        { id: 'att-2', personId: 'p-2', userId: null, email: 'casey@example.com', name: 'Casey Morgan', role: 'Required', responseStatus: 'Pending', attendanceStatus: 'Unknown', isMe: false },
      ],
    };
    const fixture = renderTab({ Meetings: [withAttendees], CanSeeTeamSide: true });
    const host = fixture.nativeElement as HTMLElement;
    const avatars = [...host.querySelectorAll(`[data-testid="meeting-card-${upcoming.ID}"] .av-stack .av`)].map(text);
    expect(avatars).toEqual(['AL', 'CM']);
  });

  it('offers clients no team-only option, shows a refusal, and confirms with a toast when the host saves', () => {
    const fixture = renderTab({ Meetings: [], CanSeeTeamSide: false, SpaceName: 'Program Hub' });
    const comp = fixture.componentInstance;
    comp.openScheduleDialog();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(Array.from(el<HTMLSelectElement>(host, 'schedule-meeting-who')!.options).map((o) => o.text)).toEqual(['Everyone in Program Hub']);

    comp.failSchedule('Server refused.');
    fixture.detectChanges();
    expect(text(el(host, 'schedule-meeting-error'))).toBe('Server refused.');

    const toast = TestBed.inject(CollabToastService);
    comp.completeSchedule();
    fixture.detectChanges();
    expect(host.querySelector('dialog')).toBeNull();
    expect(toast.Current()?.Message).toBe('Meeting scheduled');
    toast.Dismiss();
  });

  it('hides Private meetings and team controls when CanSeeTeamSide is true and IsClientPreview is true, and clears selected meeting on SpaceId change', () => {
    const fixture = renderTab({
      SpaceId: 'S-1',
      Meetings: [upcoming, teamOnly],
      CanSeeTeamSide: true,
      IsClientPreview: true,
      SpaceName: 'Program Hub',
    });
    const comp = fixture.componentInstance;
    const host = fixture.nativeElement as HTMLElement;

    expect(comp.effectiveCanSeeTeam).toBe(false);
    expect(comp.allowsPrivate).toBe(false);
    expect(comp.VisibleMeetings.map((m) => m.ID)).toEqual([upcoming.ID]);
    expect(el(host, `meeting-card-${teamOnly.ID}`)).toBeNull();
    expect(el(host, 'meetings-client-notice')).not.toBeNull();

    // Opening a Private meeting is refused in Client Preview
    comp.openMeetingDrawer(teamOnly);
    expect(comp.SelectedMeeting).toBeNull();

    // Selecting a visible meeting then changing SpaceId resets drawer selection
    comp.openMeetingDrawer(upcoming);
    expect(comp.SelectedMeeting?.ID).toBe(upcoming.ID);
    fixture.componentRef.setInput('SpaceId', 'S-2');
    fixture.detectChanges();
    expect(comp.SelectedMeeting).toBeNull();
  });

  it('filters Private meetings and sanitizes dangerous join URLs in SpaceComingUpCardComponent', () => {
    TestBed.configureTestingModule({ imports: [SpaceComingUpCardComponent] });
    const fixture = TestBed.createComponent(SpaceComingUpCardComponent);
    fixture.componentRef.setInput('CanSeeTeamSide', false);
    fixture.componentRef.setInput('UpcomingMeetings', [
      meeting({ ID: 'M-PUB', Name: 'Public Sync', Visibility: 'Standard', VideoJoinURL: 'javascript:alert(1)' }),
      meeting({ ID: 'M-PRIV', Name: 'Internal Prep', Visibility: 'Private', VideoJoinURL: 'https://zoom.us/j/999' }),
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Public Sync');
    expect(host.textContent).not.toContain('Internal Prep');
    expect(host.querySelector('a[href]')).toBeNull();
  });
});

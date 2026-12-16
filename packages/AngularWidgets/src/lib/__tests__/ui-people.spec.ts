// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { SpaceMemberModel } from '../types.ts';
import { CollabToastService } from '../toast.ts';
import { CollabSpacePeopleComponent, type CollabPeopleSubTeam, type CollabPeopleSubTeamSave } from '../space-people.component.ts';
import { CollabPeopleEmailDialogComponent } from '../people-email-dialog.component.ts';
import { CollabPeopleWhoDrawerComponent } from '../people-who-drawer.component.ts';
import { CollabPeopleWelcomeDialogComponent, type CollabPeopleWelcomeChoice } from '../people-welcome-dialog.component.ts';
import {
  CollabUserProfileComponent,
  type CollabCalendarPrefsChangeEvent,
  type CollabPageWidth,
  type CollabSpaceNotifyLevelEvent,
  type CollabSpaceNotifyToggleEvent,
  type CollabUserProfileState,
} from '../user-profile.component.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // jsdom has no modal dialog: open and close the element the way a browser does, firing `close`.
  const proto = HTMLDialogElement.prototype;
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const ADA = 'AAAAAAAA-0000-0000-0000-000000000001';
const member = (over: Partial<SpaceMemberModel> & Pick<SpaceMemberModel, 'id' | 'name' | 'band'>): SpaceMemberModel => ({
  userId: `user-${over.id}`,
  email: '',
  initials: '',
  roleName: 'Member',
  roleCode: 'member',
  status: 'Active',
  ...over,
});

const ada = member({ id: 'm-ada', userId: ADA.toLowerCase(), name: 'Ada Lovell', band: 'Team', roleName: 'Owner', roleCode: 'owner', email: 'ada@meridian.example', phone: '(312) 555-0101' });
const nora = member({ id: 'm-nora', name: 'Nora Bell', band: 'Team', roleName: 'Admin', roleCode: 'admin', email: 'nora@meridian.example', phone: '(312) 555-0199', hideContactPhone: true, canChangeRole: true, canRemove: true });
const casey = member({ id: 'm-casey', name: 'Casey Morgan', band: 'Shared', roleName: 'Outside member', roleCode: 'client-member', email: 'casey@northwind.example', phone: '(614) 555-0100', canChangeRole: true, canRemove: true });
const lena = member({ id: 'm-lena', name: 'Lena Fischer', band: 'Shared', roleName: 'Outside admin', roleCode: 'client-admin', email: 'lena-secret@northwind.example', phone: '614-SECRET', hideContactEmail: true, hideContactPhone: true, canRemove: true });
const jordan = member({ id: 'm-jordan', name: 'Jordan Lee', band: 'Shared', status: 'Invited', roleName: 'Guest', roleCode: 'guest', canApprove: true, canRemove: true });
const pat = member({ id: 'm-pat', name: 'Pat Invited', band: 'Shared', status: 'Invited', email: 'pat@northwind.example', canRemove: true });
const quiet = member({ id: 'm-quiet', name: 'Quinn Quiet', band: 'Shared', status: 'Invited', email: 'quinn-hidden@northwind.example', hideContactEmail: true, canRemove: true });
const remy = member({ id: 'm-remy', name: 'Remy Gallo', band: 'Shared', status: 'Removed', roleName: 'Guest' });
const MEMBERS: SpaceMemberModel[] = [ada, nora, casey, lena, jordan, pat, quiet, remy];
const GROUP: CollabPeopleSubTeam = { id: 'g1', name: 'Power Users', memberUserIds: [casey.userId, nora.userId] };

function text(el: Element | null): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function people(inputs: Record<string, unknown> = {}): ComponentFixture<CollabSpacePeopleComponent> {
  const fixture = TestBed.createComponent(CollabSpacePeopleComponent);
  const all: Record<string, unknown> = {
    Members: MEMBERS, SpaceName: 'Discovery', FirmName: 'Meridian', ClientOrgName: 'Northwind', CurrentUserId: ADA,
    CanManageSeats: true, CanInvite: true, CanMessage: true, SubTeams: [GROUP], ShowSubTeams: true,
    PersonDetails: [{ userId: casey.userId, title: 'Procurement lead', keyRoles: ['Client Key POC'] }],
    ...inputs,
  };
  for (const [key, value] of Object.entries(all)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture;
}

function q<T extends Element = HTMLElement>(fixture: ComponentFixture<unknown>, selector: string): T | null {
  return (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
}

function choose(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('People tab (staff viewer)', () => {
  it('renders the toolbar, the counts and both team sections with the design classes, staff first', () => {
    const f = people();
    expect(q(f, 'main.main-pane > .container > .toolbar > .toolbar-l > input#people-q.input')).toBeTruthy();
    expect(q(f, '.toolbar-l > select#people-role.select')).toBeTruthy();
    expect(text(q(f, '[data-testid="people-email-team"]'))).toBe('Email team');
    expect([...(f.nativeElement as HTMLElement).querySelectorAll('.toolbar-r > .counts > span')].map(text)).toEqual(['4 people', '2 Meridian', '2 Northwind']);
    const titles = [...(f.nativeElement as HTMLElement).querySelectorAll('[data-testid="people-lists-col"] .sec-title')].map(text);
    expect(titles).toEqual(['Your team · Meridian (2)', 'Outside · Northwind (2)']);
    expect(text(q(f, '[data-testid="people-team-section"] .sec-head .t-sm.muted'))).toBe('Sees Team and Shared');
    expect(text(q(f, '[data-testid="people-outside-section"] .sec-head .t-sm.muted'))).toBe('Sees Shared only');
    expect(q(f, '[data-testid="member-row-m-casey"] .av.md.ext')).toBeTruthy();
    expect(q(f, '[data-testid="member-row-m-ada"] .av.ext')).toBeNull();
  });

  it('shows the job title and key-role chips, and the right column sections in the design order', () => {
    const f = people();
    expect(text(q(f, '[data-testid="member-row-m-casey"] .row-title .chip.brand'))).toBe('Client Key POC');
    expect(text(q(f, '[data-testid="member-row-m-casey"] .row-main .grow > .t-sm.muted'))).toBe('Procurement lead');
    const right = [...(f.nativeElement as HTMLElement).querySelectorAll('[data-testid="people-actions-col"] > section .sec-title')].map(text);
    expect(right).toEqual(['Waiting for a seat (1)', 'Invite with magic link', 'Sub-teams (1)', 'Invited (2)', 'No longer in this space (1)']);
    expect(text(q(f, '[data-testid="subteam-g1"]'))).toContain('2 people · 1 at Northwind');
  });

  it('gives editable rows on both Your team and Outside a role select and Remove, and leaves locked seats with a role chip', () => {
    const f = people();
    expect(q(f, '[data-testid="member-row-m-casey"] .row-side select.select[data-role]')).toBeTruthy();
    expect(q(f, '[data-testid="member-row-m-casey"] .row-side button.btn.sm.hide-narrow')).toBeTruthy();
    expect(q(f, '[data-testid="member-row-m-nora"] .row-side select.select[data-role]')).toBeTruthy();
    expect(q(f, '[data-testid="member-row-m-nora"] .row-side button.btn.sm.hide-narrow')).toBeTruthy();
    // Sole active owner (canChangeRole: false, canRemove: false) stays read-only with a role chip.
    expect(q(f, '[data-testid="member-row-m-ada"] .row-side')).toBeNull();
    expect(text(q(f, '[data-testid="member-row-m-ada"] .row-main > .chip'))).toBe('Owner');
  });

  it('leaves Sub-teams out until the host turns them on', () => {
    const f = people({ ShowSubTeams: false });
    expect(q(f, '[data-testid="people-subteams-section"]')).toBeNull();
    expect(q(f, '[data-testid="people-invited-section"]')).toBeTruthy();
  });
});

describe('People tab: contact privacy', () => {
  it('never renders a hidden email or phone, in rows, the invited list or search', () => {
    const f = people();
    const html = (f.nativeElement as HTMLElement).innerHTML;
    expect(html).not.toContain('lena-secret');
    expect(html).not.toContain('614-SECRET');
    expect(html).not.toContain('(312) 555-0199');
    expect(html).not.toContain('quinn-hidden');
    expect(text(q(f, '[data-testid="member-contact-hidden-m-lena"]'))).toBe('Contact details not shared');
    expect(q<HTMLAnchorElement>(f, '[data-testid="member-email-m-nora"]')?.getAttribute('href')).toBe('mailto:nora@meridian.example');
    expect(q(f, '[data-testid="member-phone-m-nora"]')).toBeNull();
    expect(q<HTMLAnchorElement>(f, '[data-testid="member-phone-m-casey"]')?.getAttribute('href')).toBe('tel:(614) 555-0100');
    expect(text(q(f, '[data-testid="people-invited-section"]'))).toContain('Quinn Quiet');

    type(q<HTMLInputElement>(f, '#people-q')!, 'lena-secret');
    f.detectChanges();
    expect(q(f, '[data-testid="member-row-m-lena"]')).toBeNull();
  });
});

describe('People tab (client viewer)', () => {
  it('puts the client team first and hides every staff-only part', () => {
    const f = people({ CanSeeTeamSide: false, CanManageSeats: false, CanInvite: false });
    const titles = [...(f.nativeElement as HTMLElement).querySelectorAll('[data-testid="people-lists-col"] .sec-title')].map(text);
    expect(titles).toEqual(['Your team · Northwind (2)', 'Meridian (2)']);
    for (const id of ['people-email-team', 'people-subteams-section', 'people-invite-card', 'people-waiting-section', 'people-invited-section', 'people-removed-section']) {
      expect(q(f, `[data-testid="${id}"]`)).toBeNull();
    }
    expect(q(f, '.av.ext')).toBeNull();
    expect(q(f, 'select[data-role]')).toBeNull();
    expect(q(f, '.sec-head .t-sm.muted')).toBeNull();
  });

  it('hides management, Message and Edit your details while previewing as a client', () => {
    const f = people({ IsPreview: true, CanSeeTeamSide: false });
    expect(q(f, '[data-testid="people-invite-card"]')).toBeNull();
    expect(q(f, '[data-testid^="member-message-"]')).toBeNull();
    expect(q(f, '[data-testid="people-edit-details"]')).toBeNull();
  });
});

describe('People tab: empty and sealed', () => {
  it('shows Nobody matches and the empty sub-teams card when there is nobody', () => {
    const f = people({ Members: [], SubTeams: [], ClientOrgName: '' });
    expect(text(q(f, '[data-testid="people-team-section"] p.t-sm.muted'))).toBe('Nobody matches.');
    expect(q(f, '[data-testid="people-outside-section"]')).toBeNull();
    expect(text(q(f, '[data-testid="people-subteams-section"] .card.pad'))).toBe('No sub-teams yet. Group people you email together often, such as Power Users or IT Admin.');
    expect(text(q(f, '.counts'))).toBe('0 people');
  });

  it('shows the sealed card instead of the outside team, and no invite', () => {
    const f = people({ IsSealed: true, Members: [ada, nora], CanAddExisting: true, ExistingUsers: [{ id: 'u-sam', name: 'Sam Rivera', email: 'sam@meridian.example' }] });
    expect([...(f.nativeElement as HTMLElement).querySelectorAll('[data-testid="people-sealed-card"] > p')].map(text)).toEqual(['Sealed space', 'Nobody from Northwind has a seat here.']);
    expect(q(f, '[data-testid="people-invite-card"]')).toBeNull();
    // Staff can still add existing MJ users directly on a sealed space.
    expect(q(f, '[data-testid="people-add-existing-card"]')).toBeTruthy();
  });

  it('separates Add someone in MJ from Invite with magic link and emits AddExistingMemberRequested', () => {
    const f = people({
      CanAddExisting: true,
      ExistingUsers: [
        { id: ada.userId, name: 'Ada Lovell', email: 'ada@meridian.example' },
        { id: 'u-sam', name: 'Sam Rivera', email: 'sam@meridian.example', personId: 'p-sam' },
        { id: remy.userId, name: 'Remy Gallo', email: 'remy@northwind.example' },
      ],
    });
    const added: Array<{ userId: string; name: string; email: string; personId?: string; role: string }> = [];
    f.componentInstance.AddExistingMemberRequested.subscribe((e) => added.push(e));

    expect(q(f, '[data-testid="people-add-existing-card"]')).toBeTruthy();
    expect(q(f, '[data-testid="people-invite-card"]')).toBeTruthy();
    const search = q<HTMLInputElement>(f, '[data-testid="add-existing-search"]')!;
    search.dispatchEvent(new Event('focus'));
    f.detectChanges();
    // Already-active Ada is excluded; Sam and previously-removed Remy appear.
    expect(q(f, `[data-testid="add-existing-option-${ada.userId}"]`)).toBeNull();
    expect(q(f, '[data-testid="add-existing-option-u-sam"]')).toBeTruthy();
    expect(text(q(f, `[data-testid="add-existing-option-${remy.userId}"]`))).toContain('Removed');

    q(f, '[data-testid="add-existing-option-u-sam"]')!.click();
    f.detectChanges();
    expect(text(q(f, '[data-testid="add-existing-selected"]'))).toContain('Sam Rivera');
    q(f, '[data-testid="add-existing-btn"]')!.click();
    expect(added).toEqual([{ userId: 'u-sam', name: 'Sam Rivera', email: 'sam@meridian.example', personId: 'p-sam', role: 'member' }]);
  });
});

describe('People tab: actions', () => {
  it('emits Message for others and Edit your details only on the viewer’s own row', () => {
    const f = people();
    const messaged: SpaceMemberModel[] = [];
    let profile = 0;
    f.componentInstance.MessageRequested.subscribe((m) => messaged.push(m));
    f.componentInstance.ProfileRequested.subscribe(() => profile++);
    expect(q(f, '[data-testid="member-message-m-ada"]')).toBeNull();
    q(f, '[data-testid="member-message-m-casey"]')!.click();
    expect(messaged.map((m) => m.id)).toEqual(['m-casey']);
    const edit = q(f, '[data-testid="people-edit-details"]')!;
    expect(edit.closest('[data-testid="member-row-m-ada"]')).toBeTruthy();
    edit.click();
    expect(profile).toBe(1);
  });

  it('changes a role at once with a toast, and removes only after the confirm modal', () => {
    const f = people({ RoleOptions: [{ code: 'client-member', label: 'Outside member' }, { code: 'guest', label: 'Guest' }] });
    const toasts = TestBed.inject(CollabToastService);
    const roles: Array<{ member: SpaceMemberModel; roleCode: string }> = [];
    const removed: SpaceMemberModel[] = [];
    f.componentInstance.ChangeRoleRequested.subscribe((r) => roles.push(r));
    f.componentInstance.RemoveMemberRequested.subscribe((m) => removed.push(m));

    choose(q<HTMLSelectElement>(f, '[data-testid="member-role-m-casey"]')!, 'guest');
    expect(roles).toEqual([{ member: casey, roleCode: 'guest' }]);
    expect(toasts.Current()?.Message).toBe('Role updated');

    q(f, '[data-testid="member-remove-m-casey"]')!.click();
    f.detectChanges();
    const modal = q(f, 'dialog.modal')!;
    expect(text(modal.querySelector('h1'))).toBe('Remove Casey Morgan?');
    expect(text(modal.querySelector('.dlg-body'))).toBe('Casey Morgan loses access to Discovery immediately. Past messages and files stay.');
    expect(removed).toEqual([]);
    q(f, '[data-testid="confirm-remove-btn"]')!.click();
    f.detectChanges();
    expect(removed.map((m) => m.id)).toEqual(['m-casey']);
    expect(toasts.Current()?.Message).toBe('Removed Casey Morgan');
    expect(q(f, 'dialog.modal')).toBeNull();
  });

  it('approves a waiting seat, cancels an invite, and checks the invite address first', () => {
    const f = people();
    const toasts = TestBed.inject(CollabToastService);
    const approved: SpaceMemberModel[] = [];
    const removed: SpaceMemberModel[] = [];
    const invited: Array<{ email: string; role: string }> = [];
    f.componentInstance.ApproveMemberRequested.subscribe((m) => approved.push(m));
    f.componentInstance.RemoveMemberRequested.subscribe((m) => removed.push(m));
    f.componentInstance.InviteMemberRequested.subscribe((i) => invited.push(i));

    expect(text(q(f, '[data-testid="approve-m-jordan"]'))).toBe('Approve (Shared only)');
    q(f, '[data-testid="approve-m-jordan"]')!.click();
    expect(approved.map((m) => m.id)).toEqual(['m-jordan']);
    expect(toasts.Current()?.Message).toBe('Approved Jordan Lee (Shared access only)');

    q(f, '[data-testid="uninvite-m-pat"]')!.click();
    expect(removed.map((m) => m.id)).toEqual(['m-pat']);
    expect(toasts.Current()?.Message).toBe('Invite cancelled');

    type(q<HTMLInputElement>(f, '#inv-email')!, 'not-an-address');
    q(f, '[data-testid="send-invite-btn"]')!.click();
    expect(invited).toEqual([]);
    expect(toasts.Current()?.Message).toBe('Enter a valid email address');
    type(q<HTMLInputElement>(f, '#inv-email')!, 'new@northwind.example');
    q(f, '[data-testid="send-invite-btn"]')!.click();
    expect(invited).toEqual([{ email: 'new@northwind.example', role: 'member' }]);
    f.componentRef.setInput('InviteOutcome', { ok: true, message: 'Invite sent to new@northwind.example' });
    expect(toasts.Current()?.Message).toBe('Invite sent to new@northwind.example');
  });

  it('creates a sub-team from the dialog and restores a deleted one with Undo', () => {
    const f = people();
    const toasts = TestBed.inject(CollabToastService);
    const saved: CollabPeopleSubTeamSave[] = [];
    const deleted: CollabPeopleSubTeam[] = [];
    f.componentInstance.SubTeamSaveRequested.subscribe((s) => saved.push(s));
    f.componentInstance.SubTeamDeleteRequested.subscribe((g) => deleted.push(g));

    q(f, '[data-testid="people-new-subteam"]')!.click();
    f.detectChanges();
    expect(text(q(f, 'dialog.modal h1'))).toBe('New sub-team');
    expect([...(f.nativeElement as HTMLElement).querySelectorAll('dialog.modal legend')].map(text)).toEqual(['Meridian', 'Northwind']);
    type(q<HTMLInputElement>(f, '#grp-n')!, 'IT Admin');
    q<HTMLInputElement>(f, '[data-testid="group-member-m-ada"]')!.click();
    q(f, '[data-testid="group-save"]')!.click();
    f.detectChanges();
    expect(saved).toEqual([{ id: null, name: 'IT Admin', memberUserIds: [ada.userId] }]);
    expect(toasts.Current()?.Message).toBe('Sub-team created');
    expect(q(f, 'dialog.modal')).toBeNull();

    q(f, '[data-testid="subteam-g1"]')!.click();
    f.detectChanges();
    expect(text(q(f, 'dialog.modal h1'))).toBe('Edit Power Users');
    expect(q<HTMLInputElement>(f, '[data-testid="group-member-m-casey"]')!.checked).toBe(true);
    q(f, '[data-testid="group-delete"]')!.click();
    expect(deleted).toEqual([GROUP]);
    expect(toasts.Current()?.Message).toBe('Deleted Power Users');
    toasts.Current()?.Undo?.();
    expect(saved[1]).toEqual({ id: null, name: 'Power Users', memberUserIds: GROUP.memberUserIds });
  });
});

describe('Email people dialog', () => {
  async function email(target = 'all'): Promise<ComponentFixture<CollabPeopleEmailDialogComponent>> {
    const f = TestBed.createComponent(CollabPeopleEmailDialogComponent);
    for (const [k, v] of Object.entries({ Target: target, Members: MEMBERS, SpaceName: 'Discovery', SubTeams: [GROUP], FirmName: 'Meridian', ClientOrgName: 'Northwind' })) f.componentRef.setInput(k, v);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return f;
  }

  it('starts on the firm team when there are outside people, in Bcc, Meridian only', async () => {
    const f = await email();
    expect(text(q(f, 'dialog.modal h1'))).toBe('Email people in Discovery');
    expect(f.componentInstance.target).toBe('staff');
    expect(q<HTMLAnchorElement>(f, '#em-open')!.getAttribute('href')).toBe(`mailto:?bcc=${encodeURIComponent('ada@meridian.example,nora@meridian.example')}&subject=${encodeURIComponent('Discovery: ')}`);
    expect(text(q(f, '[data-testid="email-audience"]'))).toBe('Meridian only. 2 recipients, nobody outside the firm.');
    expect(q(f, '[data-testid="email-audience"].ext')).toBeNull();
  });

  it('leaves out people who do not share an email and says so, with the outside-audience note', async () => {
    const f = await email('out');
    const href = q<HTMLAnchorElement>(f, '#em-open')!.getAttribute('href') ?? '';
    expect(href).toContain(encodeURIComponent('casey@northwind.example'));
    expect(href).not.toContain('lena-secret');
    expect(text(q(f, '[data-testid="email-left-out"]'))).toBe('Left out: Lena Fischer (does not share an email address).');
    expect(text(q(f, '[data-testid="email-audience"].ext'))).toBe('External audience. 1 of 1 recipient outside Meridian (Northwind).');
    expect(text(q(f, '#em-go'))).toBe('Open in mail app (1)');

    q<HTMLInputElement>(f, '#em-bcc')!.click();
    f.detectChanges();
    expect(q<HTMLAnchorElement>(f, '#em-open')!.getAttribute('href')).toBe(`mailto:${encodeURIComponent('casey@northwind.example')}?subject=${encodeURIComponent('Discovery: ')}`);
  });

  it('marks Open in mail app disabled when nobody in the audience shares an email', async () => {
    const f = await email(`p:${lena.id}`);
    expect(q(f, '#em-open')!.getAttribute('aria-disabled')).toBe('true');
    expect(text(q(f, '#em-go'))).toBe('Open in mail app (0)');
  });
});

describe('People drawer (who is in the space)', () => {
  function who(inputs: Record<string, unknown> = {}): ComponentFixture<CollabPeopleWhoDrawerComponent> {
    const f = TestBed.createComponent(CollabPeopleWhoDrawerComponent);
    for (const [k, v] of Object.entries({ Members: MEMBERS, SpaceName: 'Discovery', CanSeeTeamSide: true, CanMessage: true, ShowAssistant: true, CurrentUserId: ADA, FirmName: 'Meridian', ClientOrgName: 'Northwind', ...inputs })) f.componentRef.setInput(k, v);
    f.detectChanges();
    return f;
  }

  it('lists everyone with access, the Assistant first, and Message for everyone but the viewer', () => {
    const f = who();
    expect(text(q(f, 'dialog.drawer h1'))).toBe('People in Discovery (4)');
    expect(text(q(f, '[data-testid="who-scope"]'))).toBe('Everyone with access to Discovery.');
    expect(q(f, '[data-testid="who-list"] > li:first-child .ai-av.sm')).toBeTruthy();
    expect(q(f, '[data-testid="who-message-m-ada"]')).toBeNull();
    expect(q(f, '[data-testid="who-message-m-casey"]')!.getAttribute('aria-label')).toBe('Message Casey Morgan');
  });

  it('narrows to staff on a Team conversation and opens the People tab', () => {
    const f = who({ ConversationTitle: 'Pricing (internal)', ConversationBand: 'Team' });
    expect(text(q(f, 'dialog.drawer h1'))).toBe('Who is in Pricing (internal) (2)');
    expect(text(q(f, '[data-testid="who-scope"]'))).toBe('Meridian staff only. Northwind cannot read this conversation.');
    expect(q(f, '[data-testid="who-m-casey"]')).toBeNull();
    let opened = 0;
    let closed = 0;
    f.componentInstance.OpenPeopleRequested.subscribe(() => opened++);
    f.componentInstance.Closed.subscribe(() => closed++);
    q(f, '[data-testid="who-open-people"]')!.click();
    expect(opened).toBe(1);
    expect(closed).toBe(1);
  });
});

describe('Your settings drawer', () => {
  const profile: CollabUserProfileState = {
    displayName: 'Ada Lovell', email: 'ada@meridian.example', showEmail: true, showPhone: false, globalNotify: true, emailEnabled: true,
    emailCadence: 'instant', mobilePushEnabled: false, notificationScope: 'opted-in', outlookSyncEnabled: false, autoCreateTeamsLinks: false,
  };

  async function settings(): Promise<ComponentFixture<CollabUserProfileComponent>> {
    const f = TestBed.createComponent(CollabUserProfileComponent);
    f.componentRef.setInput('Profile', profile);
    f.componentRef.setInput('SpaceOptions', [{ spaceId: 's1', spaceName: 'Discovery', optedIn: true }, { spaceId: 's2', spaceName: 'Harbor', optedIn: false }]);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return f;
  }

  it('renders the drawer with its three sections and the saved choices', async () => {
    const f = await settings();
    expect(text(q(f, 'dialog.drawer h1 .ellipsis'))).toBe('Your settings');
    expect(text(q(f, 'dialog.drawer h1 .av.sm'))).toBe('AL');
    expect([...(f.nativeElement as HTMLElement).querySelectorAll('.dlg-body h3.sec-title')].map(text)).toEqual(['Notifications', 'Contact details', 'Display']);
    expect(q<HTMLSelectElement>(f, '#me-lvl')!.value).toBe('needs');
    expect(text(q(f, 'details.me-over summary'))).toBe('Set one space differently (1 set)');
    expect(q<HTMLSelectElement>(f, '#me-s-s2')!.value).toBe('mute');
    expect(q(f, '[data-testid="profile-calendar"]')).toBeNull();
    expect(q<HTMLInputElement>(f, '[data-testid="profile-width-center"]')!.checked).toBe(true);
  });

  it('saves everything at once: profile, space levels, page width; then closes', async () => {
    const f = await settings();
    const toasts = TestBed.inject(CollabToastService);
    const saved: CollabUserProfileState[] = [];
    const toggled: CollabSpaceNotifyToggleEvent[] = [];
    const levels: CollabSpaceNotifyLevelEvent[] = [];
    const widths: CollabPageWidth[] = [];
    let closed = 0;
    const c = f.componentInstance;
    c.ProfileChanged.subscribe((s) => saved.push(s));
    c.SpaceNotifyToggled.subscribe((e) => toggled.push(e));
    c.SpaceNotifyLevelChanged.subscribe((e) => levels.push(e));
    c.PageWidthChange.subscribe((w) => widths.push(w));
    c.CloseRequested.subscribe(() => closed++);

    choose(q<HTMLSelectElement>(f, '#me-lvl')!, 'all');
    type(q<HTMLInputElement>(f, '#me-name')!, '  Ada Lovelace  ');
    q<HTMLInputElement>(f, '#me-se')!.click();
    q<HTMLInputElement>(f, '#me-dg')!.click();
    type(q<HTMLInputElement>(f, '#me-ph')!, ' 555 0101 ');
    choose(q<HTMLSelectElement>(f, '#me-s-s1')!, 'mute');
    q<HTMLInputElement>(f, '[data-testid="profile-width-full"]')!.click();
    f.detectChanges();
    expect(saved).toEqual([]);

    q(f, '[data-testid="profile-save"]')!.click();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ displayName: 'Ada Lovelace', notificationScope: 'all', showEmail: false, emailCadence: 'daily', phone: '555 0101' });
    expect(levels).toEqual([{ spaceId: 's1', level: 'mute' }]);
    expect(toggled).toEqual([{ spaceId: 's1', optedIn: false }]);
    expect(widths).toEqual(['full']);
    expect(toasts.Current()?.Message).toBe('Your settings are saved');
    expect(closed).toBe(1);
  });

  it('keeps an unsaved edit when the host passes the same profile again, and Cancel saves nothing', async () => {
    const f = await settings();
    const saved: CollabUserProfileState[] = [];
    let closed = 0;
    f.componentInstance.ProfileChanged.subscribe((s) => saved.push(s));
    f.componentInstance.CloseRequested.subscribe(() => closed++);
    q<HTMLInputElement>(f, '#me-se')!.click();
    f.componentRef.setInput('Profile', { ...profile });
    f.detectChanges();
    expect(f.componentInstance.Draft.showEmail).toBe(false);
    q(f, '[data-testid="profile-cancel"]')!.click();
    expect(saved).toEqual([]);
    expect(closed).toBe(1);
  });

  it('does not render a disconnected Outlook calendar card in settings', async () => {
    const f = await settings();
    expect(q(f, '[data-testid="profile-calendar"]')).toBeNull();
    expect(q(f, '[data-testid="profile-cal-on"]')).toBeNull();
  });
});

describe('Welcome dialog (first visit of an outside person)', () => {
  async function welcome(): Promise<ComponentFixture<CollabPeopleWelcomeDialogComponent>> {
    const f = TestBed.createComponent(CollabPeopleWelcomeDialogComponent);
    for (const [k, v] of Object.entries({ SpaceName: 'Discovery', FirstName: 'Casey', DisplayName: 'Casey Morgan', OrgName: 'Northwind', Email: 'casey@northwind.example', InvitedBy: 'Ada Lovell' })) f.componentRef.setInput(k, v);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return f;
  }

  it('starts with both hidden, ticks Show my phone when a number is typed, and saves', async () => {
    const f = await welcome();
    const choices: CollabPeopleWelcomeChoice[] = [];
    f.componentInstance.ChoiceMade.subscribe((c) => choices.push(c));
    expect(text(q(f, 'dialog.modal h1'))).toBe('Welcome to Discovery, Casey');
    expect(q<HTMLInputElement>(f, '#wl-se')!.checked).toBe(false);
    expect(q<HTMLInputElement>(f, '#wl-sp')!.checked).toBe(false);
    type(q<HTMLInputElement>(f, '#wl-ph')!, '(614) 555-0100');
    f.detectChanges();
    q(f, '[data-testid="welcome-save"]')!.click();
    expect(choices).toEqual([{ showEmail: false, showPhone: true, phone: '(614) 555-0100' }]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Saved. Change it any time in Your settings.');
  });

  it('Skip for now keeps both hidden', async () => {
    const f = await welcome();
    const choices: CollabPeopleWelcomeChoice[] = [];
    f.componentInstance.ChoiceMade.subscribe((c) => choices.push(c));
    q<HTMLInputElement>(f, '#wl-se')!.click();
    q(f, '[data-testid="welcome-skip"]')!.click();
    expect(choices).toEqual([{ showEmail: false, showPhone: false }]);
    expect(TestBed.inject(CollabToastService).Current()?.Message).toBe('Skipped. Your email and phone stay hidden.');
  });
});

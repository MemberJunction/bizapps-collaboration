// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { installBrowserStandIns } from './browser-stand-ins.ts';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabDec11HomeComponent,
  type CollabDec11HomeFileItem,
  type CollabDec11HomeNeedsItem,
  type CollabDec11HomeSpace,
} from '../dec11-home.component.ts';
import {
  CollabDec11TasksComponent,
  type CollabDec11TaskItem,
} from '../dec11-tasks.component.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  installBrowserStandIns();
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

describe('CollabDec11HomeComponent', () => {
  const sampleSpaces: readonly CollabDec11HomeSpace[] = [
    {
      id: 'AA111111-1111-1111-1111-111111111111',
      parentId: null,
      name: 'Northwind',
      summary: 'Standing relationship space for Northwind.',
      typeLabel: 'Relationship',
      status: 'Active',
      isStarred: false,
      isSealed: false,
      unreadCount: 0,
      needsCount: 0,
      orgLabel: 'Northwind Co.',
      updatedLabel: 'Today',
    },
    {
      id: 'bb222222-2222-2222-2222-222222222222',
      // Uppercase parentId tests case-insensitive UUID tree matching
      parentId: 'aa111111-1111-1111-1111-111111111111',
      name: 'Discovery',
      summary: 'Supply-chain diagnostic ahead of Oct 9 readout.',
      typeLabel: 'Engagement',
      status: 'Active',
      isStarred: true,
      isSealed: false,
      unreadCount: 2,
      needsCount: 3,
      updatedLabel: 'Today',
    },
    {
      id: 'cc333333-3333-3333-3333-333333333333',
      parentId: null,
      name: 'Practice studio',
      summary: 'Internal practice operations.',
      typeLabel: 'Internal',
      status: 'Active',
      isStarred: true,
      isSealed: true,
      unreadCount: 0,
      needsCount: 0,
      updatedLabel: '2d ago',
    },
    {
      id: 'dd444444-4444-4444-4444-444444444444',
      parentId: null,
      name: 'Field notes',
      summary: 'Floor-walk observations.',
      typeLabel: 'Workstream',
      status: 'Paused',
      isStarred: false,
      isSealed: false,
      unreadCount: 0,
      needsCount: 0,
      updatedLabel: '5d ago',
    },
    {
      id: 'ee555555-5555-5555-5555-555555555555',
      parentId: null,
      name: 'Pricing study 2025',
      summary: 'Closed pricing study.',
      typeLabel: 'Engagement',
      status: 'Closed',
      isStarred: false,
      isSealed: false,
      unreadCount: 0,
      needsCount: 0,
      updatedLabel: 'Oct 3',
    },
  ];

  function buildNeedsItems(count: number): CollabDec11HomeNeedsItem[] {
    const kinds: CollabDec11HomeNeedsItem['kind'][] = ['seat', 'task', 'signoff', 'reply', 'draft'];
    return Array.from({ length: count }, (_, idx) => ({
      id: `need-${idx + 1}`,
      spaceId: 'bb222222-2222-2222-2222-222222222222',
      spaceName: 'Discovery',
      kind: kinds[idx % kinds.length],
      label: `Need item ${idx + 1}`,
      sub: `Context for item ${idx + 1}`,
      actionLabel: idx % kinds.length === 2 ? 'Review' : 'Open',
    }));
  }

  const sampleFiles: readonly CollabDec11HomeFileItem[] = [
    {
      id: 'hf-pinned',
      spaceId: 'bb222222-2222-2222-2222-222222222222',
      spaceName: 'Discovery',
      title: 'Executive readout v4.pptx',
      kind: 'ppt',
      folder: 'Deliverables',
      meta: 'Ada Lovell · Today',
      band: 'Shared',
      isPinned: true,
      isMine: true,
    },
    {
      id: 'hf-team',
      spaceId: 'bb222222-2222-2222-2222-222222222222',
      spaceName: 'Discovery',
      title: 'Internal fee benchmarks.xlsx',
      kind: 'xls',
      folder: 'Admin',
      meta: 'Sam Okafor · 1d ago',
      band: 'Team',
      isPinned: false,
      isMine: false,
    },
    {
      id: 'hf-mjdoc',
      spaceId: 'bb222222-2222-2222-2222-222222222222',
      spaceName: 'Discovery',
      title: 'Diagnostic working memo',
      kind: 'doc',
      isMjDoc: true,
      folder: 'Deliverables',
      meta: 'Ada Lovell · Today',
      band: 'Shared',
      isPinned: false,
      isMine: true,
    },
  ];

  it('renders left rail tree with case-insensitive parent expansion, starred spaces, status marks, and header actions', () => {
    const fixture = TestBed.createComponent(CollabDec11HomeComponent);
    const selectedSpaces: string[] = [];
    let newSpaceCount = 0;
    let jumpCount = 0;
    let assistantCount = 0;

    fixture.componentInstance.SpaceSelected.subscribe((id) => selectedSpaces.push(id));
    fixture.componentInstance.NewSpaceRequested.subscribe(() => {
      newSpaceCount += 1;
    });
    fixture.componentInstance.JumpRequested.subscribe(() => {
      jumpCount += 1;
    });
    fixture.componentInstance.AssistantRequested.subscribe(() => {
      assistantCount += 1;
    });

    fixture.componentRef.setInput('GreetingName', 'Ada');
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.componentRef.setInput('CanCreateSpace', true);
    fixture.componentRef.setInput('Spaces', sampleSpaces);
    fixture.componentRef.setInput('NeedsItems', buildNeedsItems(2));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="home-greeting"]')?.textContent?.trim()).toBe('Good afternoon, Ada');
    expect(host.querySelector('[data-testid="home-attention-summary"]')?.textContent?.trim()).toBe(
      '2 items need your attention across 5 spaces.',
    );

    // Child 'Discovery' is collapsed initially until parent twister is clicked
    expect(host.querySelector('[data-testid="home-rail-space-bb222222-2222-2222-2222-222222222222"]')).toBeNull();
    const twister = host.querySelector<HTMLButtonElement>(
      '[data-testid="home-tree-toggle-AA111111-1111-1111-1111-111111111111"]',
    )!;
    expect(twister.getAttribute('aria-expanded')).toBe('false');
    twister.click();
    fixture.detectChanges();
    expect(twister.getAttribute('aria-expanded')).toBe('true');
    const childBtn = host.querySelector<HTMLButtonElement>(
      '[data-testid="home-rail-space-bb222222-2222-2222-2222-222222222222"]',
    );
    expect(childBtn).not.toBeNull();

    // Paused & Closed status marks appear in tree
    expect(host.querySelector('[data-testid="home-space-tree"]')?.textContent).toContain('Paused');
    expect(host.querySelector('[data-testid="home-space-tree"]')?.textContent).toContain('Closed');

    // Sealed space shows the sealed mark when ShowStaffControls is true
    expect(
      host.querySelector('[data-testid="home-rail-space-cc333333-3333-3333-3333-333333333333"] .muted mjc-icon'),
    ).not.toBeNull();

    // Clicking rail controls emits expected events
    host.querySelector<HTMLButtonElement>('[data-testid="home-jump-btn"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="home-rail-new-space"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="home-assistant-btn"]')!.click();
    childBtn!.click();

    expect(jumpCount).toBe(1);
    expect(newSpaceCount).toBe(1);
    expect(assistantCount).toBe(1);
    expect(selectedSpaces).toEqual(['bb222222-2222-2222-2222-222222222222']);

    // When CanCreateSpace is false, '+' and 'New space' are hidden
    fixture.componentRef.setInput('CanCreateSpace', false);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="home-rail-new-space"]')).toBeNull();
    expect(host.querySelector('[data-testid="home-new-space-btn"]')).toBeNull();
  });

  it('handles Recent files tab filtering, mine toggle, pinned section, and Team-band stripping', () => {
    const fixture = TestBed.createComponent(CollabDec11HomeComponent);
    const openedFiles: CollabDec11HomeFileItem[] = [];
    fixture.componentInstance.FileOpened.subscribe((f) => openedFiles.push(f));

    fixture.componentRef.setInput('ShowStaffControls', false);
    fixture.componentRef.setInput('ActiveTab', 'files');
    fixture.componentRef.setInput('Spaces', sampleSpaces);
    fixture.componentRef.setInput('RecentFiles', sampleFiles);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="home-files-pinned-section"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="home-recent-file-hf-team"]')).toBeNull();
    expect(host.querySelector('[data-testid="home-recent-file-hf-mjdoc"]')?.textContent).toContain('Diagnostic working memo');

    // Enable staff controls -> Team file is shown with Team chip
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="home-recent-file-hf-team"]')?.textContent).toContain('Team');

    // Filter 'Only files I opened or added' hides hf-team (isMine: false)
    host.querySelector<HTMLInputElement>('[data-testid="home-files-mine-checkbox"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="home-recent-file-hf-team"]')).toBeNull();
    expect(host.querySelector('[data-testid="home-recent-file-hf-mjdoc"]')).not.toBeNull();

    // Text filter hides Pinned section and matches Recent
    const fileSearch = host.querySelector<HTMLInputElement>('[data-testid="home-files-filter-input"]')!;
    fileSearch.value = 'working memo';
    fileSearch.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="home-files-pinned-section"]')).toBeNull();
    host.querySelector<HTMLButtonElement>('[data-testid="home-recent-file-hf-mjdoc"]')!.click();
    expect(openedFiles.map((f) => f.id)).toEqual(['hf-mjdoc']);
  });
});

describe('CollabDec11TasksComponent', () => {
  const sampleTasks: readonly CollabDec11TaskItem[] = [
    {
      id: 'T1111111-1111-1111-1111-111111111111',
      parentId: null,
      outcomeId: 'prio-1',
      title: 'Discovery readout',
      kind: 'Deliverable',
      status: 'Open',
      priority: 'High',
      dueLabel: 'Thu Oct 9',
      dueOffsetDays: 2,
      lateLabel: null,
      assigneeName: 'Ada Lovell',
      assigneeInitials: 'AL',
      assigneeExternal: false,
      assignedByName: 'Ada Lovell',
      band: 'Shared',
      signoffLabel: 'Waiting for Casey Morgan to sign off',
      canToggle: true,
      isNotifyOn: true,
    },
    {
      id: 't2222222-2222-2222-2222-222222222222',
      // Lowercase parentId tests case-insensitive UUID subtask nesting
      parentId: 't1111111-1111-1111-1111-111111111111',
      outcomeId: 'prio-1',
      title: 'Review readout draft v4',
      status: 'Open',
      dueLabel: 'Today',
      dueOffsetDays: 0,
      assigneeName: 'Casey Morgan',
      assigneeInitials: 'CM',
      assigneeExternal: true,
      assignedByName: 'Ada Lovell',
      band: 'Shared',
      canToggle: true,
      isNotifyOn: false,
    },
    {
      id: 't3333333-3333-3333-3333-333333333333',
      parentId: null,
      outcomeId: 'prio-1',
      title: 'Upload Dayton Q2 extract',
      status: 'Blocked',
      priority: 'High',
      dueLabel: 'Sep 24',
      dueOffsetDays: -13,
      lateLabel: '13d late',
      assigneeName: 'Ben Torres',
      assigneeInitials: 'BT',
      assigneeExternal: true,
      assignedByName: 'Sam Okafor',
      band: 'Shared',
      canToggle: true,
      isNotifyOn: false,
    },
    {
      id: 't4444444-4444-4444-4444-444444444444',
      parentId: null,
      outcomeId: 'prio-team',
      title: 'Validate carrier margin assumptions',
      status: 'In progress',
      dueLabel: 'Oct 6',
      dueOffsetDays: -1,
      lateLabel: '1d late',
      assigneeName: 'Ada Lovell',
      assigneeInitials: 'AL',
      assignedByName: 'Sam Okafor',
      band: 'Team',
      canToggle: true,
      isNotifyOn: false,
    },
    {
      id: 't5555555-5555-5555-5555-555555555555',
      parentId: null,
      outcomeId: 'prio-1',
      title: 'Baseline warehouse extract',
      status: 'Done',
      dueLabel: 'Sep 20',
      dueOffsetDays: -17,
      assigneeName: 'Ada Lovell',
      assigneeInitials: 'AL',
      assignedByName: 'Ada Lovell',
      band: 'Shared',
      canToggle: true,
      isNotifyOn: false,
    },
  ];

  it('renders empty state when tasks, priorities, and metrics are all empty', () => {
    const fixture = TestBed.createComponent(CollabDec11TasksComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="tasks-empty-state"]')?.textContent).toContain('No tasks yet.');
  });

  it('nests a sub-task under its parent whatever the UUID case, and in Client Preview hides Team tasks and turns ticking off', () => {
    const fixture = TestBed.createComponent(CollabDec11TasksComponent);
    fixture.componentRef.setInput('Tasks', sampleTasks);
    fixture.componentRef.setInput('CanWrite', true);
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.componentRef.setInput('CurrentUserName', 'Ada Lovell');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    // Subtask t2 (lowercase parentId) renders nested under T1 (uppercase id)
    const twister = host.querySelector<HTMLButtonElement>('[data-testid="tasks-twist-T1111111-1111-1111-1111-111111111111"]')!;
    expect(twister.textContent?.trim()).toBe('0/1');
    expect(host.querySelector('[data-testid="tasks-subs-T1111111-1111-1111-1111-111111111111"]')?.textContent).toContain('Review readout draft v4');

    // Staff see the Team task and may tick
    expect(host.querySelector('[data-testid="tasks-row-t4444444-4444-4444-4444-444444444444"]')).not.toBeNull();
    expect(host.querySelector<HTMLInputElement>('[data-testid="tasks-check-T1111111-1111-1111-1111-111111111111"]')!.disabled).toBe(false);

    // Client preview hides Team task t4 and disables writing
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-row-t4444444-4444-4444-4444-444444444444"]')).toBeNull();
    expect(host.textContent).not.toContain('Validate carrier margin assumptions');
    expect(host.querySelector<HTMLInputElement>('[data-testid="tasks-check-T1111111-1111-1111-1111-111111111111"]')!.disabled).toBe(true);
  });

  it('filters by search query, Assigned to, Assigned by, and clears filters cleanly', () => {
    const fixture = TestBed.createComponent(CollabDec11TasksComponent);
    fixture.componentRef.setInput('Tasks', sampleTasks);
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.componentRef.setInput('CanWrite', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const search = host.querySelector<HTMLInputElement>('[data-testid="tasks-search-input"]')!;
    search.value = 'draft v4';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Matching subtask t2 surfaces directly in flat mode
    expect(host.querySelector('[data-testid="tasks-row-t2222222-2222-2222-2222-222222222222"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="tasks-row-T1111111-1111-1111-1111-111111111111"]')).toBeNull();

    host.querySelector<HTMLButtonElement>('[data-testid="tasks-clear-btn"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-row-T1111111-1111-1111-1111-111111111111"]')).not.toBeNull();

    const bySelect = host.querySelector<HTMLSelectElement>('[data-testid="tasks-filter-by"]')!;
    bySelect.value = 'Sam Okafor';
    bySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="tasks-row-t3333333-3333-3333-3333-333333333333"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="tasks-row-T1111111-1111-1111-1111-111111111111"]')).toBeNull();
  });
});

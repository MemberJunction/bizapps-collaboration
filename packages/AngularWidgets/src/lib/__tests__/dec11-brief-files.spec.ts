// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { installBrowserStandIns } from './browser-stand-ins.ts';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabDec11BriefComponent,
  type CollabDec11ActivityItem,
  type CollabDec11ChildSpace,
  type CollabDec11KeyContact,
  type CollabDec11KeyRole,
  type CollabDec11NeedsYouItem,
  type CollabDec11PinnedFile,
  type CollabDec11SinceItem,
} from '../dec11-brief.component.ts';
import {
  CollabDec11FilesComponent,
  type CollabDec11FileItem,
} from '../dec11-files.component.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  installBrowserStandIns();
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

describe('CollabDec11BriefComponent', () => {
  const sampleSince: CollabDec11SinceItem[] = [
    { id: 'doc-1', kind: 'mjdoc', label: 'Audit Brief v3' },
    { id: 'chat-1', kind: 'chat', label: 'New in Carrier Variance' },
  ];

  const sampleNeeds: CollabDec11NeedsYouItem[] = [
    {
      id: 'seat-1',
      kind: 'seat',
      label: 'Tomas Ortiz is waiting for a seat',
      sub: 'Scheduling lead · invited by Rosa Silva',
      actionLabel: 'Review seat',
    },
    {
      id: 'task-1',
      kind: 'task',
      label: 'Confirm July carrying-cost assumptions',
      sub: 'Your task · 2d late',
      actionLabel: 'Open',
    },
  ];

  const sampleActivity: CollabDec11ActivityItem[] = [
    { id: 'act-1', kind: 'doc', who: 'Ada Lovell', text: 'uploaded Rate Deck.xlsx', timeLabel: '2h ago' },
    { id: 'act-2', kind: 'task', who: 'Sam Okafor', text: 'completed "Warehouse walk"', timeLabel: 'Yesterday' },
  ];

  const samplePinned: CollabDec11PinnedFile[] = Array.from({ length: 7 }, (_, i) => ({
    id: `pin-${i + 1}`,
    title: i === 0 ? 'Executive Narrative' : `Shared Reference ${i + 1}.pdf`,
    kind: i === 0 ? 'doc' : 'pdf',
    isMjDoc: i === 0,
    folder: 'Deliverables',
    meta: 'Today · 1.2 MB',
    band: i === 6 ? 'Team' : 'Shared',
    flagCount: i === 0 ? 2 : 0,
  }));

  const sampleContacts: CollabDec11KeyContact[] = [
    {
      id: 'c-staff',
      name: 'Ada Lovell',
      initials: 'AL',
      role: 'Engagement Lead · Strategy',
      org: 'Advisory',
      isExternal: false,
      email: 'ada@advisory.example',
      phone: '+1 555-0101',
      contactHidden: false,
    },
    {
      id: 'c-hidden',
      name: 'Sam Okafor',
      initials: 'SO',
      role: 'Analyst',
      org: 'Advisory',
      isExternal: false,
      email: 'sam@advisory.example',
      phone: '+1 555-0102',
      contactHidden: true,
    },
    {
      id: 'c-ext',
      name: 'Casey Morgan',
      initials: 'CM',
      role: 'VP Operations',
      org: 'Northwind',
      isExternal: true,
      email: 'casey@northwind.example',
      phone: null,
      contactHidden: false,
    },
  ];

  const sampleChildren: CollabDec11ChildSpace[] = [
    {
      id: 'sub-1',
      name: 'Dayton Field Notes',
      summary: 'Shift interviews and site photos',
      status: 'Active',
      typeLabel: 'Workstream',
    },
    {
      id: 'sub-2',
      name: 'Legacy Pricing Review',
      summary: 'Paused pending Q4 baseline',
      status: 'Paused',
      typeLabel: 'Engagement',
    },
  ];

  it('renders summary, since-bar, needs-you, and emits corresponding click events', () => {
    const fixture = TestBed.createComponent(CollabDec11BriefComponent);
    const sinceClicks: CollabDec11SinceItem[] = [];
    const needsClicks: CollabDec11NeedsYouItem[] = [];
    let allTasksClicks = 0;

    fixture.componentInstance.SinceItemClicked.subscribe((item) => sinceClicks.push(item));
    fixture.componentInstance.NeedsActionClicked.subscribe((item) => needsClicks.push(item));
    fixture.componentInstance.ViewAllTasks.subscribe(() => {
      allTasksClicks += 1;
    });

    fixture.componentRef.setInput('Summary', 'Q4 fulfillment discovery and distribution network modeling.');
    fixture.componentRef.setInput('ProgressLabel', 'Phase 2 · Analysis');
    fixture.componentRef.setInput('ProgressPct', 68);
    fixture.componentRef.setInput('ProgressNext', 'Executive readout · Oct 28');
    fixture.componentRef.setInput('SinceItems', sampleSince);
    fixture.componentRef.setInput('SinceTimestampLabel', 'Yesterday · 5:00 PM');
    fixture.componentRef.setInput('NeedsYouItems', sampleNeeds);
    fixture.componentRef.setInput('HasTasks', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="brief-summary-text"]')?.textContent).toContain('Q4 fulfillment discovery');
    expect(host.querySelector('[data-testid="brief-progress-row"]')?.textContent).toContain('Phase 2 · Analysis');
    expect(host.querySelector('[data-testid="brief-since-ts"]')?.textContent).toContain('Yesterday · 5:00 PM');
    expect(host.querySelector('[data-testid="brief-needs-count"]')?.textContent?.trim()).toBe('Needs you (2)');

    // Seat item defaults to the primary button; task item does not
    const seatBtn = host.querySelector<HTMLButtonElement>('[data-testid="brief-needs-action-seat-1"]')!;
    const taskBtn = host.querySelector<HTMLButtonElement>('[data-testid="brief-needs-action-task-1"]')!;
    expect(seatBtn.classList.contains('primary')).toBe(true);
    expect(taskBtn.classList.contains('primary')).toBe(false);

    host.querySelector<HTMLButtonElement>('[data-testid="brief-since-doc-1"]')!.click();
    seatBtn.click();
    host.querySelector<HTMLButtonElement>('[data-testid="brief-all-tasks-btn"]')!.click();

    expect(sinceClicks).toEqual([sampleSince[0]]);
    expect(needsClicks).toEqual([sampleNeeds[0]]);
    expect(allTasksClicks).toBe(1);
  });

  it('lists every visible pinned file and emits OpenMjDoc for an MJ Doc vs OpenFile for a file', () => {
    const fixture = TestBed.createComponent(CollabDec11BriefComponent);
    const openedFiles: CollabDec11PinnedFile[] = [];
    const openedDocs: CollabDec11PinnedFile[] = [];
    fixture.componentInstance.OpenFile.subscribe((f) => openedFiles.push(f));
    fixture.componentInstance.OpenMjDoc.subscribe((f) => openedDocs.push(f));

    fixture.componentRef.setInput('PinnedFiles', samplePinned);
    fixture.componentRef.setInput('TotalFileCount', 14);
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('[data-testid^="brief-pinned-pin-"]:not([data-testid^="brief-pinned-flags-"])')).toHaveLength(7);
    expect(host.querySelector('[data-testid="brief-all-files-btn"]')?.textContent?.trim()).toBe('All 14');

    host.querySelector<HTMLButtonElement>('[data-testid="brief-pinned-pin-1"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="brief-pinned-pin-2"]')!.click();
    expect(openedDocs.map((d) => d.id)).toEqual(['pin-1']);
    expect(openedFiles.map((f) => f.id)).toEqual(['pin-2']);
  });

  it('never renders a hidden contact email or phone, and emits Activity, ChatThread and ChildSpace events', () => {
    const fixture = TestBed.createComponent(CollabDec11BriefComponent);
    const openedSpaces: string[] = [];
    const openedActivities: CollabDec11ActivityItem[] = [];
    const openedThreads: string[] = [];

    fixture.componentInstance.OpenChildSpace.subscribe((id) => openedSpaces.push(id));
    fixture.componentInstance.ActivityClicked.subscribe((act) => openedActivities.push(act));
    fixture.componentInstance.OpenChatThread.subscribe((id) => openedThreads.push(id));

    fixture.componentRef.setInput('SpaceName', 'Northwind Discovery');
    fixture.componentRef.setInput('KeyContacts', sampleContacts);
    // Contact details render in Key contacts: one role held by a person who shares them, one by the person who hid them
    const keyRoles: CollabDec11KeyRole[] = [
      { id: 'lead', label: 'Engagement lead', isClientRole: false, person: sampleContacts[0] },
      { id: 'analyst', label: 'Analyst', isClientRole: false, person: sampleContacts[1] },
    ];
    fixture.componentRef.setInput('KeyRoles', keyRoles);
    fixture.componentRef.setInput('TotalPeopleCount', 9);
    fixture.componentRef.setInput('StaffCount', 4);
    fixture.componentRef.setInput('ExternalCount', 5);
    fixture.componentRef.setInput('ExternalOrgLabel', 'Northwind');
    fixture.componentRef.setInput('ShowStaffControls', true);
    fixture.componentRef.setInput('RecentActivity', sampleActivity);
    fixture.componentRef.setInput('MainChat', { id: 'general', title: 'General', band: 'Shared', unread: true });
    fixture.componentRef.setInput('TotalChatCount', 3);
    fixture.componentRef.setInput('ChildSpaces', sampleChildren);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    // The People card draws these contacts; the one who hid their details never has them in the page
    expect(host.querySelector('[data-testid="brief-people-section"]')?.textContent).toContain('People (9)');
    expect(host.querySelector('[data-testid="brief-key-contact-email-lead"]')?.getAttribute('href')).toBe('mailto:ada@advisory.example');
    expect(host.querySelector('[data-testid="brief-key-contact-analyst"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="brief-key-contact-email-analyst"]')).toBeNull();
    expect(host.innerHTML).not.toContain('sam@advisory.example');
    expect(host.innerHTML).not.toContain('555-0102');

    host.querySelector<HTMLButtonElement>('[data-testid="brief-activity-act-1"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="brief-main-chat-btn"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="brief-child-space-sub-1"]')!.click();

    expect(openedActivities).toEqual([sampleActivity[0]]);
    expect(openedThreads).toEqual(['general']);
    expect(openedSpaces).toEqual(['sub-1']);
    expect(host.querySelector('[data-testid="brief-child-spaces-section"]')?.textContent).toContain('Inside Northwind Discovery (2)');
  });
});

describe('CollabDec11FilesComponent', () => {
  const sampleFiles: CollabDec11FileItem[] = [
    {
      id: 'AAAA1111-1111-1111-1111-111111111111',
      title: 'Alpha MJ Narrative',
      kind: 'doc',
      isMjDoc: true,
      versionLabel: 'v3',
      folder: 'Deliverables',
      band: 'Shared',
      addedBy: 'Ada Lovell',
      addedLabel: 'Today',
      addedSortMs: 3000,
      sizeLabel: '42 KB',
      sizeBytes: 42000,
      isPinned: true,
    },
    {
      id: 'BBBB2222-2222-2222-2222-222222222222',
      title: 'Beta Cost Model.xlsx',
      kind: 'xls',
      isMjDoc: false,
      folder: 'Models',
      band: 'Team',
      addedBy: 'Sam Okafor',
      addedLabel: 'Yesterday',
      addedSortMs: 2000,
      sizeLabel: '2.4 MB',
      sizeBytes: 2400000,
      isPinned: false,
      flagCount: 2,
    },
    {
      id: 'CCCC3333-3333-3333-3333-333333333333',
      title: 'Zeta Floor Plan.pdf',
      kind: 'pdf',
      isMjDoc: false,
      folder: 'Deliverables',
      band: 'Shared',
      addedBy: 'Casey Morgan',
      addedLabel: '3d ago',
      addedSortMs: 1000,
      sizeLabel: '800 KB',
      sizeBytes: 800000,
      isPinned: true,
    },
  ];

  it('filters by folder, pins, audience band, and search query, and clears filters from empty state', () => {
    const fixture = TestBed.createComponent(CollabDec11FilesComponent);
    fixture.componentRef.setInput('Files', sampleFiles);
    fixture.componentRef.setInput('CustomFolders', ['Archive']);
    fixture.componentRef.setInput('ShowBands', true);
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('ExternalOrgLabel', 'Northwind');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="files-count"]')?.textContent?.trim()).toBe('3 of 3 files');
    expect(host.querySelector('[data-testid="files-folder-Archive"]')?.textContent).toContain('0');
    expect(host.querySelector('[data-testid="files-band-shared"]')?.textContent).toContain('Shared (Northwind)');

    // Filter by Pinned
    host.querySelector<HTMLButtonElement>('[data-testid="files-folder-pins"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="files-count"]')?.textContent?.trim()).toBe('2 of 3 files');

    // Filter by Team band -> 0 pinned Team files -> empty state
    host.querySelector<HTMLButtonElement>('[data-testid="files-band-team"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="files-empty"]')).not.toBeNull();

    // Clear filters
    host.querySelector<HTMLButtonElement>('[data-testid="files-clear-filters-btn"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="files-count"]')?.textContent?.trim()).toBe('3 of 3 files');

    // Search by author
    const searchInput = host.querySelector<HTMLInputElement>('[data-testid="files-search-input"]')!;
    searchInput.value = 'okafor';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="files-count"]')?.textContent?.trim()).toBe('1 of 3 files');
    expect(host.querySelector('[data-testid="file-row-BBBB2222-2222-2222-2222-222222222222"]')).not.toBeNull();
  });

  it('sorts by column headers and sort select, toggles Table/Grid view, and opens every file, MJ Doc or not, with OpenFile', () => {
    const fixture = TestBed.createComponent(CollabDec11FilesComponent);
    const openedFiles: CollabDec11FileItem[] = [];
    const openedDocs: CollabDec11FileItem[] = [];
    fixture.componentInstance.OpenFile.subscribe((f) => openedFiles.push(f));
    fixture.componentInstance.OpenMjDoc.subscribe((f) => openedDocs.push(f));

    fixture.componentRef.setInput('Files', sampleFiles);
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('ShowBands', true);
    fixture.componentRef.setInput('CanWrite', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const rowOrder = (): string[] =>
      Array.from(host.querySelectorAll<HTMLElement>('tbody tr')).map((r) => r.dataset['testid'] ?? '');

    // Default sort is newest first (3000, 2000, 1000)
    expect(rowOrder()).toEqual([
      'file-row-AAAA1111-1111-1111-1111-111111111111',
      'file-row-BBBB2222-2222-2222-2222-222222222222',
      'file-row-CCCC3333-3333-3333-3333-333333333333',
    ]);

    // Click Size column header -> descending by sizeBytes (2.4MB, 800KB, 42KB)
    host.querySelector<HTMLButtonElement>('[data-testid="files-sort-size"]')!.click();
    fixture.detectChanges();
    expect(rowOrder()).toEqual([
      'file-row-BBBB2222-2222-2222-2222-222222222222',
      'file-row-CCCC3333-3333-3333-3333-333333333333',
      'file-row-AAAA1111-1111-1111-1111-111111111111',
    ]);

    // Click Size again -> ascending
    host.querySelector<HTMLButtonElement>('[data-testid="files-sort-size"]')!.click();
    fixture.detectChanges();
    expect(rowOrder()[0]).toBe('file-row-AAAA1111-1111-1111-1111-111111111111');

    // Change sort select to name -> ascending A-Z
    const sortSelect = host.querySelector<HTMLSelectElement>('[data-testid="files-sort-select"]')!;
    sortSelect.value = 'name';
    sortSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(rowOrder()).toEqual([
      'file-row-AAAA1111-1111-1111-1111-111111111111',
      'file-row-BBBB2222-2222-2222-2222-222222222222',
      'file-row-CCCC3333-3333-3333-3333-333333333333',
    ]);

    // Switch to Grid view
    host.querySelector<HTMLButtonElement>('[data-testid="files-view-grid"]')!.click();
    fixture.detectChanges();
    expect(host.querySelector('[data-testid="files-table-view"]')).toBeNull();
    expect(host.querySelector('[data-testid="files-grid-view"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="files-view-grid"]')?.getAttribute('aria-pressed')).toBe('true');

    host.querySelector<HTMLButtonElement>('[data-testid="file-card-AAAA1111-1111-1111-1111-111111111111"]')!.click();
    host.querySelector<HTMLButtonElement>('[data-testid="file-card-CCCC3333-3333-3333-3333-333333333333"]')!.click();
    expect(openedDocs).toEqual([]);
    expect(openedFiles.map((f) => f.id)).toEqual(['AAAA1111-1111-1111-1111-111111111111', 'CCCC3333-3333-3333-3333-333333333333']);
  });

  it('fails closed in IsClientPreview mode by hiding Team files, band controls, and write/share buttons', () => {
    const fixture = TestBed.createComponent(CollabDec11FilesComponent);
    fixture.componentRef.setInput('Files', sampleFiles);
    fixture.componentRef.setInput('IsStaff', true);
    fixture.componentRef.setInput('ShowBands', true);
    fixture.componentRef.setInput('CanWrite', true);
    fixture.componentRef.setInput('CanShare', true);
    fixture.componentRef.setInput('IsClientPreview', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="files-count"]')?.textContent?.trim()).toBe('2 of 2 files');
    expect(host.querySelector('[data-testid="file-row-BBBB2222-2222-2222-2222-222222222222"]')).toBeNull();
    expect(host.querySelector('[data-testid="files-band-rail"]')).toBeNull();
    expect(host.querySelector('[data-testid="files-new-doc-btn"]')).toBeNull();
    expect(host.querySelector('[data-testid="files-new-folder-btn"]')).toBeNull();
    expect(host.querySelector('[data-testid="files-select-all"]')).toBeNull();
    expect(host.querySelector('[data-testid="file-edit-AAAA1111-1111-1111-1111-111111111111"]')).toBeNull();
  });

  it('hides Team files when EffectiveIsStaff is false even when IsClientPreview is false (real external client)', () => {
    const fixture = TestBed.createComponent(CollabDec11FilesComponent);
    fixture.componentRef.setInput('Files', sampleFiles);
    fixture.componentRef.setInput('IsStaff', false);
    fixture.componentRef.setInput('IsClientPreview', false);
    fixture.componentRef.setInput('ShowBands', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="files-count"]')?.textContent?.trim()).toBe('2 of 2 files');
    expect(host.querySelector('[data-testid="file-row-BBBB2222-2222-2222-2222-222222222222"]')).toBeNull();
    expect(host.querySelector('[data-testid="file-row-AAAA1111-1111-1111-1111-111111111111"]')).not.toBeNull();
  });
});

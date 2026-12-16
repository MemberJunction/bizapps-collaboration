// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
  CollabDec11FilesComponent,
  type CollabDec11BulkMoveEvent,
  type CollabDec11FileItem,
  type CollabDec11FileVersionEvent,
  type CollabDec11FolderRenameEvent,
} from '../dec11-files.component.ts';
import { CollabDialogComponent } from '../dialog.component.ts';
import { CollabToastService } from '../toast.ts';

/**
 * Stands in for `mjc-dlg` in the tests: the real one opens a native `<dialog>` with `showModal()`, which jsdom lacks.
 * Same inputs, outputs and projection slots.
 */
@Component({
  selector: 'mjc-dlg',
  standalone: true,
  template: `<div class="stub-dlg" [attr.data-title]="Title"><form (submit)="onSubmit($event)"><div class="dlg-body"><ng-content /></div><div class="dlg-foot"><ng-content select="[dlgFoot]" /></div></form></div>`,
})
class StubDialogComponent {
  @Input() public Mode = 'drawer';
  @Input() public Wide = false;
  @Input() public Title = '';
  @Output() public Closed = new EventEmitter<void>();
  @Output() public Submitted = new EventEmitter<void>();
  public onSubmit(event: Event): void {
    event.preventDefault();
    this.Submitted.emit();
  }
}

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const ID_A = 'AAAAAAAA-0000-0000-0000-000000000001';
const ID_B = 'bbbbbbbb-0000-0000-0000-000000000002';
const ID_C = 'CCCCCCCC-0000-0000-0000-000000000003';

function files(): CollabDec11FileItem[] {
  return [
    {
      id: ID_A,
      title: 'Readout deck.pptx',
      kind: 'ppt',
      isMjDoc: false,
      folder: 'Deliverables',
      band: 'Team',
      addedBy: 'Priya Shah',
      addedLabel: 'Today',
      addedSortMs: 3000,
      sizeLabel: '4.2 MB',
      sizeBytes: 4_200_000,
      isPinned: true,
      flagCount: 2,
      versions: [
        { number: 3, by: 'Priya Shah', addedLabel: 'Today', sizeLabel: '4.2 MB' },
        { number: 2, by: 'Sam Okafor', addedLabel: 'Oct 2', sizeLabel: '4.0 MB', note: 'Client edits' },
        { number: 1, by: 'Priya Shah', addedLabel: 'Sep 28', sizeLabel: '3.9 MB' },
      ],
    },
    {
      id: ID_B,
      title: 'Warehouse extract.xlsx',
      kind: 'xls',
      isMjDoc: false,
      folder: 'Data',
      band: 'Shared',
      addedBy: 'Bea Tran',
      addedLabel: 'Yesterday',
      addedSortMs: 2000,
      sizeLabel: '1.1 MB',
      sizeBytes: 1_100_000,
      isPinned: false,
      addedByMe: true,
      versions: [
        { number: 2, by: 'Bea Tran', addedLabel: 'Yesterday', sizeLabel: '1.1 MB' },
        { number: 1, by: 'Bea Tran', addedLabel: 'Oct 1', sizeLabel: '1.0 MB' },
      ],
      activeVersion: 1,
    },
    {
      id: ID_C,
      title: 'Kickoff notes',
      kind: 'doc',
      isMjDoc: true,
      folder: 'Deliverables',
      band: 'Shared',
      addedBy: 'Priya Shah',
      addedLabel: 'Sep 30',
      addedSortMs: 1000,
      sizeLabel: 'Editable doc',
      sizeBytes: 0,
      isPinned: false,
    },
  ];
}

interface Setup {
  IsStaff?: boolean;
  ShowBands?: boolean;
  CanWrite?: boolean;
  CanShare?: boolean;
  IsClientPreview?: boolean;
  CustomFolders?: string[];
  Files?: CollabDec11FileItem[];
}

function mount(setup: Setup = {}): ComponentFixture<CollabDec11FilesComponent> {
  TestBed.overrideComponent(CollabDec11FilesComponent, {
    remove: { imports: [CollabDialogComponent] },
    add: { imports: [StubDialogComponent] },
  });
  const fixture = TestBed.createComponent(CollabDec11FilesComponent);
  fixture.componentRef.setInput('Files', setup.Files ?? files());
  fixture.componentRef.setInput('CustomFolders', setup.CustomFolders ?? ['Contracts']);
  fixture.componentRef.setInput('IsStaff', setup.IsStaff ?? true);
  fixture.componentRef.setInput('ShowBands', setup.ShowBands ?? true);
  fixture.componentRef.setInput('CanWrite', setup.CanWrite ?? true);
  fixture.componentRef.setInput('CanShare', setup.CanShare ?? true);
  fixture.componentRef.setInput('IsClientPreview', setup.IsClientPreview ?? false);
  fixture.componentRef.setInput('ExternalOrgLabel', 'Northwind');
  fixture.componentRef.setInput('FirmName', 'Acme Advisory');
  fixture.componentRef.setInput('SpaceName', 'Discovery');
  fixture.componentRef.setInput('OutsideCount', 4);
  fixture.detectChanges();
  return fixture;
}

function q<T extends Element = HTMLElement>(fixture: ComponentFixture<CollabDec11FilesComponent>, selector: string): T | null {
  return (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
}

function qa<T extends Element = HTMLElement>(fixture: ComponentFixture<CollabDec11FilesComponent>, selector: string): T[] {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<T>(selector));
}

function click(fixture: ComponentFixture<CollabDec11FilesComponent>, selector: string): void {
  const el = q(fixture, selector);
  if (!el) throw new Error(`No element for ${selector}`);
  el.click();
  fixture.detectChanges();
}

function tick(fixture: ComponentFixture<CollabDec11FilesComponent>, selector: string): void {
  const box = q<HTMLInputElement>(fixture, selector);
  if (!box) throw new Error(`No checkbox for ${selector}`);
  box.checked = !box.checked;
  box.dispatchEvent(new Event('change'));
  fixture.detectChanges();
}

function submitDialog(fixture: ComponentFixture<CollabDec11FilesComponent>): void {
  const form = q<HTMLFormElement>(fixture, '.stub-dlg form');
  if (!form) throw new Error('No dialog open');
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  fixture.detectChanges();
}

function text(el: Element | null): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function toastMessage(): string | undefined {
  return TestBed.inject(CollabToastService).Current()?.Message;
}

describe('CollabDec11FilesComponent (design markup)', () => {
  it('renders the rail and the main pane as sibling top-level parts with the design classes', () => {
    const fixture = mount();
    const root = fixture.nativeElement as HTMLElement;
    const top = Array.from(root.children).map((c) => c.tagName.toLowerCase() + '.' + c.className.split(' ').join('.'));
    expect(top[0]).toBe('aside.ctx-rail.narrow');
    expect(top[1]).toBe('main.main-pane');
    expect(q(fixture, 'main.main-pane > .container.wide > .toolbar.files-bar')).toBeTruthy();

    const railItems = qa(fixture, 'aside.ctx-rail .rail-item').map(text);
    expect(railItems).toEqual([
      'All files3',
      'Pinned by you1',
      'Contracts0',
      'Data1',
      'Deliverables2',
      'All files3',
      'Shared (Northwind)2',
      'Team only1',
    ]);
    expect(text(q(fixture, '.file-count'))).toBe('3 of 3 files');
    expect(q(fixture, '#file-q')?.getAttribute('placeholder')).toBe('Filter files, folders, or authors…');
  });

  it('renders the table columns with sortable headers and the design row cells', () => {
    const fixture = mount();
    const heads = qa(fixture, 'table.mjc-table thead th');
    expect(heads.every((th) => th.getAttribute('scope') === 'col')).toBe(true);
    expect(heads.map(text)).toEqual(['', 'File', 'Folder', 'Who can see', 'Added', 'Size', 'Actions']);
    expect(heads[4].getAttribute('aria-sort')).toBe('descending');

    click(fixture, '[data-testid="files-sort-name"]');
    expect(q(fixture, 'th:has([data-testid="files-sort-name"])')?.getAttribute('aria-sort')).toBe('ascending');
    expect(qa(fixture, 'tr.f-row .row-title').map(text)).toEqual(['Kickoff notes', 'Readout deck.pptx', 'Warehouse extract.xlsx']);

    const row = q(fixture, `[data-testid="file-row-${ID_A}"]`);
    expect(row?.querySelector('.f-cell .f-open .ftype.ft-ppt')?.textContent?.trim()).toBe('PPT');
    expect(row?.querySelector('.row-title [title="Pinned by you"]')).toBeTruthy();
    expect(text(row?.querySelector('.chip.team') ?? null)).toBe('Team only');
    expect(text(q(fixture, `[data-testid="file-band-${ID_B}"]`))).toBe('Shared with Northwind');
    expect(text(q(fixture, `[data-testid="file-flags-${ID_A}"]`))).toBe('2 flags');
    expect(q(fixture, `[data-testid="file-row-${ID_C}"] .ftype.ft-doc`)?.textContent?.trim()).toBe('DOC');
    // No MJ Doc chip or row Edit button: the design opens every file in its drawer.
    expect(q(fixture, '.doc-chip')).toBeNull();
    expect(q(fixture, `[data-testid="file-edit-${ID_C}"]`)).toBeNull();
  });

  it('hides staff-only parts from a client viewer', () => {
    const fixture = mount({ IsStaff: false, ShowBands: false, CanShare: false });
    expect(q(fixture, '[data-testid="files-band-rail"]')).toBeNull();
    expect(q(fixture, '[data-testid="files-rail-new-folder-btn"]')).toBeNull();
    expect(q(fixture, '[data-testid="files-new-folder-menu-btn"]')).toBeNull();
    expect(q(fixture, '[data-testid="files-folder-Contracts"]')).toBeNull();
    expect(q(fixture, `[data-testid="file-flags-${ID_A}"]`)).toBeNull();
    expect(q(fixture, `[data-testid="file-share-${ID_A}"]`)).toBeNull();
    expect(q(fixture, `[data-testid="file-unshare-${ID_B}"]`)).toBeNull();
    expect(qa(fixture, 'table.mjc-table thead th').map(text)).not.toContain('Who can see');
    // A client may change only their own files.
    expect(q(fixture, `[data-testid="file-select-${ID_B}"]`)).toBeTruthy();
    expect(q(fixture, `[data-testid="file-delete-${ID_B}"]`)).toBeTruthy();
    expect(q(fixture, `[data-testid="file-select-${ID_A}"]`)).toBeNull();
    expect(q(fixture, `[data-testid="file-delete-${ID_C}"]`)).toBeNull();
  });

  it('shows only shared files and no write controls in client preview', () => {
    const fixture = mount({ IsClientPreview: true });
    expect(q(fixture, `[data-testid="file-row-${ID_A}"]`)).toBeNull();
    expect(text(q(fixture, '.file-count'))).toBe('2 of 2 files');
    expect(q(fixture, '[data-testid="files-new-menu"]')).toBeNull();
    expect(q(fixture, '[data-testid="files-select-all"]')).toBeNull();
    expect(q(fixture, '[data-testid="files-band-rail"]')).toBeNull();
    expect(qa(fixture, '.row-del')).toHaveLength(0);
  });

  it('emits open, share, unshare, delete, new document and upload', () => {
    const fixture = mount();
    const c = fixture.componentInstance;
    const opened: string[] = [];
    const shared: string[] = [];
    const unshared: string[] = [];
    const deleted: string[] = [];
    let newDocs = 0;
    let uploads = 0;
    c.OpenFile.subscribe((f) => opened.push(f.id));
    c.ShareFile.subscribe((f) => shared.push(f.id));
    c.UnshareFile.subscribe((f) => unshared.push(f.id));
    c.DeleteFile.subscribe((f) => deleted.push(f.id));
    c.NewDocRequested.subscribe(() => newDocs++);
    c.UploadFileRequested.subscribe(() => uploads++);

    click(fixture, `[data-testid="file-open-${ID_C}"]`);
    click(fixture, `[data-testid="file-row-${ID_B}"] td.hide-narrow`);
    click(fixture, `[data-testid="file-share-${ID_A}"]`);
    click(fixture, `[data-testid="file-unshare-${ID_B}"]`);
    click(fixture, `[data-testid="file-delete-${ID_A}"]`);
    expect(opened).toEqual([ID_C, ID_B]);
    expect(shared).toEqual([ID_A]);
    expect(unshared).toEqual([ID_B]);
    expect(deleted).toEqual([ID_A]);

    const menu = q<HTMLDetailsElement>(fixture, 'details.new-menu');
    expect(text(menu?.querySelector('summary') ?? null)).toBe('New');
    expect(qa(fixture, '.new-pop .pop-item').map(text)).toEqual([
      'Blank documentWrite it here',
      'Upload a filePDF, Word, Excel, PowerPoint or image',
      'New folderGroup files together',
    ]);
    if (menu) menu.open = true;
    click(fixture, '[data-testid="files-new-doc-btn"]');
    expect(menu?.open).toBe(false);
    click(fixture, '[data-testid="files-upload-btn"]');
    expect(newDocs).toBe(1);
    expect(uploads).toBe(1);
  });

  it('creates, renames and deletes folders through the folder dialog', () => {
    const fixture = mount();
    const c = fixture.componentInstance;
    const created: string[] = [];
    const renamed: CollabDec11FolderRenameEvent[] = [];
    const removed: string[] = [];
    c.NewFolderRequested.subscribe((f) => created.push(f));
    c.FolderRenamed.subscribe((e) => renamed.push(e));
    c.FolderDeleted.subscribe((f) => removed.push(f));

    click(fixture, '[data-testid="files-rail-new-folder-btn"]');
    expect(q(fixture, '.stub-dlg')?.getAttribute('data-title')).toBe('New folder');
    expect(text(q(fixture, '.stub-dlg .dlg-body p'))).toBe('A folder is only a way to group files. It does not change who can see a file.');
    expect(text(q(fixture, '[data-testid="files-folder-submit"]'))).toBe('Create folder');
    const name = q<HTMLInputElement>(fixture, '#fo-n');
    if (name) name.value = '  Invoices ';
    submitDialog(fixture);
    expect(created).toEqual(['Invoices']);
    expect(c.ActiveFolder).toBe('Invoices');
    expect(toastMessage()).toBe('Folder "Invoices" created');
    expect(q(fixture, '.stub-dlg')).toBeNull();

    // An existing name selects that folder instead of making a second one.
    click(fixture, '[data-testid="files-rail-new-folder-btn"]');
    const again = q<HTMLInputElement>(fixture, '#fo-n');
    if (again) again.value = 'data';
    submitDialog(fixture);
    expect(created).toEqual(['Invoices']);
    expect(c.ActiveFolder).toBe('Data');
    expect(toastMessage()).toBe('"Data" already exists');

    // Folder header: a folder with files can be renamed, not deleted.
    expect(text(q(fixture, '[data-testid="files-folder-header"]'))).toBe('Data1 fileRenameTo delete this folder, move its files out first.');
    click(fixture, '[data-testid="files-folder-rename"]');
    expect(q(fixture, '.stub-dlg')?.getAttribute('data-title')).toBe('Rename folder');
    const rename = q<HTMLInputElement>(fixture, '#fo-n');
    expect(rename?.value).toBe('Data');
    if (rename) rename.value = 'Extracts';
    submitDialog(fixture);
    expect(renamed).toEqual([{ from: 'Data', to: 'Extracts' }]);
    expect(toastMessage()).toBe('Renamed to "Extracts"');

    // An empty folder is deleted, with Undo bringing it back.
    click(fixture, '[data-testid="files-folder-Contracts"]');
    expect(text(q(fixture, '[data-testid="files-empty-folder"] p'))).toBe('This folder is empty.');
    click(fixture, '[data-testid="files-folder-delete"]');
    expect(removed).toEqual(['Contracts']);
    expect(c.ActiveFolder).toBe('');
    expect(toastMessage()).toBe('Folder "Contracts" deleted');
    TestBed.inject(CollabToastService).Current()?.Undo?.();
    expect(created).toEqual(['Invoices', 'Contracts']);
    expect(c.ActiveFolder).toBe('Contracts');
  });

  it('moves one file through the move dialog, including into a new folder', () => {
    const fixture = mount();
    const c = fixture.componentInstance;
    const moves: CollabDec11BulkMoveEvent[] = [];
    c.BulkMove.subscribe((e) => moves.push(e));

    c.OpenMoveDialog(ID_A.toLowerCase());
    fixture.detectChanges();
    expect(q(fixture, '.stub-dlg')?.getAttribute('data-title')).toBe('Move Readout deck.pptx');
    expect(text(q(fixture, '.stub-dlg .secondary'))).toBe('Now in Deliverables.');
    const select = q<HTMLSelectElement>(fixture, '#mv-f');
    expect(Array.from(select?.options ?? []).map((o) => o.text)).toEqual(['Contracts', 'Data', 'New folder…']);
    expect(text(q(fixture, '.stub-dlg .dlg-body p.row'))).toBe('Moving does not change who can see it: Acme Advisory team only.');
    expect(q<HTMLElement>(fixture, '#mv-new')?.hidden).toBe(true);
    submitDialog(fixture);
    expect(moves).toEqual([{ ids: [ID_A], folder: 'Contracts' }]);
    expect(toastMessage()).toBe('Moved to "Contracts"');
    TestBed.inject(CollabToastService).Current()?.Undo?.();
    expect(moves[1]).toEqual({ ids: [ID_A], folder: 'Deliverables' });

    c.OpenMoveDialog(ID_B);
    fixture.detectChanges();
    const target = q<HTMLSelectElement>(fixture, '#mv-f');
    if (target) {
      target.value = '__new';
      target.dispatchEvent(new Event('change'));
    }
    fixture.detectChanges();
    expect(q<HTMLElement>(fixture, '#mv-new')?.hidden).toBe(false);
    const fresh = q<HTMLInputElement>(fixture, '#mv-n');
    if (fresh) fresh.value = 'Archive';
    submitDialog(fixture);
    expect(moves[2]).toEqual({ ids: [ID_B], folder: 'Archive' });
  });

  it('shows the bulk bar for picked files and runs bulk move, share and delete through their dialogs', () => {
    const fixture = mount();
    const c = fixture.componentInstance;
    const moves: CollabDec11BulkMoveEvent[] = [];
    const shares: string[][] = [];
    const unshares: string[][] = [];
    const deletes: string[][] = [];
    c.BulkMove.subscribe((e) => moves.push(e));
    c.BulkShare.subscribe((ids) => shares.push(ids));
    c.BulkUnshare.subscribe((ids) => unshares.push(ids));
    c.BulkDelete.subscribe((ids) => deletes.push(ids));

    expect(q(fixture, '[data-testid="files-bulk-bar"]')).toBeNull();
    tick(fixture, `[data-testid="file-select-${ID_A}"]`);
    tick(fixture, `[data-testid="file-select-${ID_B}"]`);
    expect(q(fixture, `[data-testid="file-row-${ID_A}"]`)?.classList.contains('is-sel')).toBe(true);
    expect(qa(fixture, '.bulk-bar > *').map(text)).toEqual(['2 selected', 'Move…', 'Share 1 with Northwind…', 'Delete…', 'Clear selection']);

    click(fixture, '[data-testid="files-bulk-move"]');
    expect(q(fixture, '.stub-dlg')?.getAttribute('data-title')).toBe('Move 2 files');
    const to = q<HTMLSelectElement>(fixture, '#bm-f');
    if (to) to.value = 'Contracts';
    submitDialog(fixture);
    expect(moves).toEqual([{ ids: [ID_A, ID_B], folder: 'Contracts' }]);
    expect(toastMessage()).toBe('Moved 2 files to "Contracts"');
    expect(q(fixture, '[data-testid="files-bulk-bar"]')).toBeNull();
    TestBed.inject(CollabToastService).Current()?.Undo?.();
    expect(moves.slice(1)).toEqual([
      { ids: [ID_A], folder: 'Deliverables' },
      { ids: [ID_B], folder: 'Data' },
    ]);

    tick(fixture, '[data-testid="files-select-all"]');
    click(fixture, '[data-testid="files-bulk-share"]');
    expect(q(fixture, '.stub-dlg')?.getAttribute('data-title')).toBe('Share 1 file outside Acme Advisory?');
    expect(text(q(fixture, '.stub-dlg .aud-note'))).toBe('4 people at Northwind will be able to open this file.');
    expect(text(q(fixture, '.stub-dlg .ver-list li'))).toBe('PPTReadout deck.pptx2 flags');
    submitDialog(fixture);
    expect(shares).toEqual([[ID_A]]);
    expect(toastMessage()).toBe('Shared 1 file with Northwind');
    TestBed.inject(CollabToastService).Current()?.Undo?.();
    expect(unshares).toEqual([[ID_A]]);

    tick(fixture, `[data-testid="file-select-${ID_B}"]`);
    tick(fixture, `[data-testid="file-select-${ID_C}"]`);
    click(fixture, '[data-testid="files-bulk-delete"]');
    expect(q(fixture, '.stub-dlg')?.getAttribute('data-title')).toBe('Delete 2 files?');
    expect(text(q(fixture, '.stub-dlg p.secondary'))).toBe('Every version of each file goes too. 2 of these are shared with Northwind, who will lose access.');
    expect(text(q(fixture, '[data-testid="files-bulk-delete-submit"]'))).toBe('Delete 2 files');
    submitDialog(fixture);
    expect(deletes).toEqual([[ID_B, ID_C]]);
    expect(toastMessage()).toBe('Deleted 2 files');
  });

  it('lists earlier versions under a file and emits open and use-this-version', () => {
    const fixture = mount();
    const c = fixture.componentInstance;
    const opened: CollabDec11FileVersionEvent[] = [];
    const used: CollabDec11FileVersionEvent[] = [];
    c.OpenFileVersion.subscribe((e) => opened.push(e));
    c.UseFileVersion.subscribe((e) => used.push(e));

    const toggleA = q(fixture, `[data-testid="file-versions-${ID_A}"]`);
    expect(text(toggleA)).toBe('3 versions');
    expect(toggleA?.getAttribute('aria-label')).toBe('3 versions');
    const toggleB = q(fixture, `[data-testid="file-versions-${ID_B}"]`);
    expect(text(toggleB)).toBe('Using v1 of 2');
    expect(toggleB?.getAttribute('aria-label')).toBe('2 versions, version 1 in use');
    expect(q(fixture, `[data-testid="file-versions-${ID_C}"]`)).toBeNull();

    click(fixture, `[data-testid="file-versions-${ID_A}"]`);
    expect(q(fixture, `[data-testid="file-versions-${ID_A}"]`)?.getAttribute('aria-expanded')).toBe('true');
    const verRow = q(fixture, `[data-testid="file-version-row-${ID_A}"]`);
    expect(verRow?.querySelector('td')?.getAttribute('colspan')).toBe('7');
    expect(Array.from(verRow?.querySelectorAll('li') ?? []).map(text)).toEqual([
      'v2Sam Okafor · Oct 2 · Client edits4.0 MBOpenUse this version',
      'v1Priya Shah · Sep 283.9 MBOpenUse this version',
    ]);
    click(fixture, `[data-testid="file-version-open-${ID_A}-2"]`);
    click(fixture, `[data-testid="file-version-use-${ID_A}-2"]`);
    expect(opened.map((e) => [e.file.id, e.version])).toEqual([[ID_A, 2]]);
    expect(used.map((e) => [e.file.id, e.version])).toEqual([[ID_A, 2]]);
    expect(toastMessage()).toBe('Everyone now opens version 2');
    TestBed.inject(CollabToastService).Current()?.Undo?.();
    expect(used.map((e) => e.version)).toEqual([2, 3]);

    click(fixture, `[data-testid="file-versions-${ID_B}"]`);
    const rowB = q(fixture, `[data-testid="file-version-row-${ID_B}"]`);
    expect(text(rowB?.querySelector('.chip.ok') ?? null)).toBe('In use');
  });

  it('shows the empty states and clears filters', () => {
    const fixture = mount();
    const c = fixture.componentInstance;
    const search = q<HTMLInputElement>(fixture, '#file-q');
    if (search) {
      search.value = 'nothing here';
      search.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
    expect(text(q(fixture, '[data-testid="files-empty"]'))).toBe('No files match.Clear filters');
    expect(text(q(fixture, '.file-count'))).toBe('0 of 3 files');
    click(fixture, '[data-testid="files-clear-filters-btn"]');
    expect(c.SearchQuery).toBe('');
    expect(qa(fixture, 'tr.f-row')).toHaveLength(3);

    let uploads = 0;
    c.UploadFileRequested.subscribe(() => uploads++);
    click(fixture, '[data-testid="files-folder-Contracts"]');
    expect(text(q(fixture, '[data-testid="files-empty-folder"]'))).toBe(
      'This folder is empty.Add a file here, or open any file and choose Move.Add file',
    );
    click(fixture, '[data-testid="files-empty-folder-upload"]');
    expect(uploads).toBe(1);
  });

  it('filters by band and pins, and switches to grid cards without selection', () => {
    const fixture = mount();
    click(fixture, '[data-testid="files-band-team"]');
    expect(qa(fixture, 'tr.f-row').map((r) => r.getAttribute('data-testid'))).toEqual([`file-row-${ID_A}`]);
    click(fixture, '[data-testid="files-band-all"]');
    click(fixture, '[data-testid="files-folder-pins"]');
    expect(qa(fixture, 'tr.f-row')).toHaveLength(1);
    click(fixture, '[data-testid="files-folder-all"]');

    click(fixture, '[data-testid="files-view-grid"]');
    const cards = qa(fixture, '.grid-cards.f-grid > button.card.pad.card-btn');
    expect(cards).toHaveLength(3);
    expect(q(fixture, 'input[type="checkbox"]')).toBeNull();
    const cardA = q(fixture, `[data-testid="file-card-${ID_A}"]`);
    expect(text(cardA?.querySelector('.f-grid-top') ?? null)).toBe('PPTPinned. 3 versions2 flags Team');
    expect(text(q(fixture, `[data-testid="file-card-${ID_B}"] .f-grid-top`))).toBe('XLSv1 of 2 versions');
    const opened: string[] = [];
    fixture.componentInstance.OpenFile.subscribe((f) => opened.push(f.id));
    click(fixture, `[data-testid="file-card-${ID_C}"]`);
    expect(opened).toEqual([ID_C]);
  });
});

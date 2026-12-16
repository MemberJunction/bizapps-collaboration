// @vitest-environment jsdom
import '@angular/compiler';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Type } from '@angular/core';
import { TestBed, getTestBed, type ComponentFixture } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { CollabItemPreviewComponent, type CollabFilePerson, type CollabFileVersion } from '../item-preview.component.ts';
import { CollabShareCheckDialogComponent } from '../share-check-dialog.component.ts';
import { CollabUploadDialogComponent, type CollabUploadSubmitPayload } from '../upload-dialog.component.ts';
import { CollabMjDocsEditorComponent, type CollabMjDocModel, type CollabMjDocSaveEvent } from '../mj-docs-editor.component.ts';
import { CollabFileDeleteDialogComponent } from '../file-delete-dialog.component.ts';
import { CollabFileUnshareDialogComponent } from '../file-unshare-dialog.component.ts';
import { CollabFileNewVersionDialogComponent, type CollabFileNewVersionSubmit } from '../file-new-version-dialog.component.ts';
import type { FindingModel } from '../types.ts';

beforeAll(() => {
  getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  // jsdom has no modal dialog. A browser opens it, and on close fires `close` as a later task.
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal: () => void; close: () => void };
  proto.showModal = function (this: HTMLDialogElement): void { this.setAttribute('open', ''); };
  proto.close = function (this: HTMLDialogElement): void {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    setTimeout(() => this.dispatchEvent(new Event('close')));
  };
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.innerHTML = '';
});

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

function mount<T>(type: Type<T>, inputs: Record<string, unknown> = {}): ComponentFixture<T> {
  const fixture = TestBed.createComponent(type);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return fixture;
}

function el(fixture: ComponentFixture<unknown>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function q(fixture: ComponentFixture<unknown>, selector: string): HTMLElement | null {
  return el(fixture).querySelector<HTMLElement>(selector);
}

function text(fixture: ComponentFixture<unknown>, selector: string): string {
  return (q(fixture, selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function submit(fixture: ComponentFixture<unknown>): void {
  q(fixture, 'dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  fixture.detectChanges();
}

function chooseFile(input: HTMLInputElement, file: File): void {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

const TEAM: CollabFilePerson[] = [{ Name: 'Ada Lovell', Role: 'Partner · Lead' }, { Name: 'Sam Okafor', Role: 'Manager' }];
const CLIENT: CollabFilePerson[] = [{ Name: 'Casey Morgan', Role: 'COO' }];
const VERSIONS: CollabFileVersion[] = [
  { Number: 3, By: 'Ada Lovell', When: 'Today', Note: 'Updated slide 9' },
  { Number: 2, By: 'Sam Okafor', When: 'Sep 20' },
  { Number: 1, By: 'Ada Lovell', When: 'Sep 12' },
];

describe('CollabItemPreviewComponent (file drawer)', () => {
  const staffInputs = {
    IsStaff: true, Title: 'Interview synthesis v3.docx', Kind: 'doc', Band: 'Team', SpaceName: 'Discovery',
    ClientOrgName: 'Northwind', TeamOrgName: 'Meridian', TeamPeople: TEAM, ClientPeople: CLIENT,
    Folder: 'Interviews', Meta: 'Sam Okafor · Today', Size: '1.1 MB', Paragraphs: ['Synthesis of <mark>18</mark> interviews.'],
  };

  it('renders the design drawer: badge title, facts, Team only chip and the firm names list', () => {
    const f = mount(CollabItemPreviewComponent, staffInputs);
    expect(q(f, 'dialog')!.className).toBe('drawer');
    expect(text(f, '.dlg-head h1 .ftype')).toBe('DOC');
    expect(text(f, '.dlg-head h1 .ellipsis')).toBe('Interview synthesis v3.docx');
    expect(q(f, '.dlg-head h1 .ftype.ft-doc.sm')).toBeTruthy();
    const facts = Array.from(el(f).querySelectorAll('dl.facts > dt')).map((d) => d.textContent?.trim());
    expect(facts).toEqual(['Who can see', 'Folder', 'Added', 'You']);
    expect(text(f, '.who-dd .chip.team')).toBe('Team only');
    expect(text(f, '.who-names summary')).toBe('2 people');
    expect(Array.from(el(f).querySelectorAll('.who-names li')).map((li) => li.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Ada Lovell (Partner)', 'Sam Okafor (Manager)']);
    expect(el(f).querySelector('.who-grp')).toBeNull();
    expect(text(f, 'dl.facts > dd.t-sm')).toBe('Sam Okafor · Today · 1.1 MB');
    expect(text(f, '[data-testid="preview-you"]')).toBe('Not opened yet');
    expect(text(f, '.doc-preview')).toBe('Synthesis of 18 interviews.');
    expect(text(f, '[data-testid="preview-assistant"]')).toBe('Space Assistant uses this file only in answers to Meridian staff.');
    expect(text(f, '[data-testid="preview-share"]')).toBe('Share…');
    expect(q(f, '[data-testid="preview-share"]')!.classList.contains('shared-cta')).toBe(true);
    // A seat that may not change the file gets no Move, Edit, Upload new version or Delete
    for (const id of ['preview-move', 'preview-edit', 'preview-new-version', 'preview-delete']) expect(q(f, `[data-testid="${id}"]`)).toBeNull();
  });

  it('shows a client viewer only "Everyone in {space}" with no audience chip or names', () => {
    const f = mount(CollabItemPreviewComponent, { ...staffInputs, IsStaff: false, Band: 'Shared', CanShare: false });
    expect(text(f, '[data-testid="preview-who-everyone"]')).toBe('Everyone in Discovery (3 people)');
    expect(q(f, '.who-dd')).toBeNull();
    expect(q(f, '.chip.team')).toBeNull();
    expect(q(f, '[data-testid="preview-share"]')).toBeNull();
    expect(text(f, '[data-testid="preview-assistant"]')).toBe('Space Assistant can cite this file for anyone in Discovery.');
  });

  it('groups both organisations for a Shared file and offers Unshare instead of Share', () => {
    const f = mount(CollabItemPreviewComponent, { ...staffInputs, Band: 'Shared', CanUnshare: true });
    expect(text(f, '.who-dd .chip.shared')).toBe('Shared with Northwind');
    expect(text(f, '.who-names summary')).toBe('3 people');
    expect(Array.from(el(f).querySelectorAll('.who-grp')).map((p) => p.textContent?.trim())).toEqual(['Meridian (2)', 'Northwind (1)']);
    expect(q(f, '[data-testid="preview-share"]')).toBeNull();
    expect(text(f, '[data-testid="preview-unshare"]')).toBe('Unshare…');
  });

  it('emits every action from its own control', () => {
    // Upload new version shows only when the host listens, so the outputs are subscribed before the first render
    const f = TestBed.createComponent(CollabItemPreviewComponent);
    for (const [name, value] of Object.entries({ ...staffInputs, CanChange: true, CanDiscuss: true, IsNative: true, IsPinned: false })) f.componentRef.setInput(name, value);
    const c = f.componentInstance;
    const fired: string[] = [];
    c.ShareRequested.subscribe(() => fired.push('share'));
    c.MoveRequested.subscribe(() => fired.push('move'));
    c.EditRequested.subscribe(() => fired.push('edit'));
    c.NewVersionRequested.subscribe(() => fired.push('newver'));
    c.DiscussRequested.subscribe(() => fired.push('discuss'));
    c.DeleteRequested.subscribe(() => fired.push('delete'));
    c.PinToggled.subscribe((pinned) => fired.push(`pin:${pinned}`));
    f.detectChanges();
    for (const id of ['preview-share', 'preview-move', 'preview-edit', 'preview-new-version', 'preview-discuss', 'preview-delete', 'preview-pin']) {
      q(f, `[data-testid="${id}"]`)!.click();
    }
    expect(fired).toEqual(['share', 'move', 'edit', 'newver', 'discuss', 'delete', 'pin:true']);
    expect(text(f, '[data-testid="preview-edit"]')).toBe('Edit');
    expect(text(f, '[data-testid="preview-pin"]')).toBe('Pin for me');
  });

  it('offers Edit for an uploaded file only when it has an app to open in', () => {
    const none = mount(CollabItemPreviewComponent, { ...staffInputs, CanChange: true });
    expect(q(none, '[data-testid="preview-edit"]')).toBeNull();
    TestBed.resetTestingModule();
    const word = mount(CollabItemPreviewComponent, { ...staffInputs, CanChange: true, EditApp: 'Word' });
    expect(text(word, '[data-testid="preview-edit"]')).toBe('Edit in Word');
  });

  it('lists versions, lets an editor pick the version in use, and warns when it is not the latest', () => {
    const f = mount(CollabItemPreviewComponent, { ...staffInputs, CanChange: true, Versions: VERSIONS, VersionInUse: 2 });
    expect(text(f, '[data-testid="preview-versions"] .sec-title')).toBe('Version history (3)');
    const options = Array.from(el(f).querySelectorAll<HTMLOptionElement>('#ver-use option'));
    expect(options.map((o) => o.textContent?.trim())).toEqual(['Version 3 (latest) · Ada Lovell', 'Version 2 · Sam Okafor', 'Version 1 · Ada Lovell']);
    expect(options.find((o) => o.selected)?.value).toBe('2');
    expect(text(f, '[data-testid="preview-pinned-back"]')).toBe('Version 2 is in use, not the latest (version 3).');
    const rows = Array.from(el(f).querySelectorAll('.ver-list.in-drawer > li'));
    expect(rows[0].querySelector('.chip')?.textContent).toBe('Latest');
    expect(rows[1].querySelector('.chip.ok')?.textContent).toBe('In use');
    expect(rows[0].textContent).toContain('Updated slide 9');
    let chosen = 0;
    f.componentInstance.VersionInUseChanged.subscribe((n) => (chosen = n));
    const select = q(f, '#ver-use') as HTMLSelectElement;
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    expect(chosen).toBe(1);
  });

  it('hides the version-in-use picker from a seat that may not change the file', () => {
    const f = mount(CollabItemPreviewComponent, { ...staffInputs, Versions: VERSIONS });
    expect(q(f, '#ver-use')).toBeNull();
    expect(q(f, '[data-testid="preview-pinned-back"]')).toBeNull();
  });

  it('says the Assistant is off when it is', () => {
    const f = mount(CollabItemPreviewComponent, { ...staffInputs, AssistantOff: true });
    expect(text(f, '[data-testid="preview-assistant"]')).toBe('Assistant is off in this space.');
  });

  it('reports Close', async () => {
    const f = mount(CollabItemPreviewComponent, staffInputs);
    let closed = false;
    f.componentInstance.CloseRequested.subscribe(() => (closed = true));
    q(f, '[data-testid="preview-close"]')!.click();
    await tick();
    expect(closed).toBe(true);
  });
});

describe('CollabShareCheckDialogComponent (dlgShare)', () => {
  const findings: FindingModel[] = [
    { id: 'f1', quotation: 'q1', originalPhrase: 'the second-shift supervisor at Dayton', suggestedPhrase: 'one site supervisor', status: 'Flagged' },
    { id: 'f2', quotation: 'q2', originalPhrase: 'who has run that dock for 19 years', suggestedPhrase: 'a long-tenured site lead', status: 'Flagged' },
  ];
  const inputs = { ItemName: 'Interview synthesis v3.docx', ClientOrgName: 'Northwind', RecipientCount: 4, AuthorName: 'Ada Lovell', ReviewCompleted: true };

  it('renders the flagged phrases as Says now / Becomes boxes, all ticked, and the consequences', () => {
    const f = mount(CollabShareCheckDialogComponent, { ...inputs, Findings: findings, ReviewSub: '2 items flagged before sharing' });
    expect(q(f, 'dialog')!.className).toBe('modal');
    expect(text(f, '.dlg-head h1')).toBe('Share with Northwind');
    expect(text(f, '.dlg-body > p')).toBe('Interview synthesis v3.docx moves from Team only to Shared.');
    expect(text(f, '.warn-card .fw7')).toBe('Assistant found 2 phrases to fix first');
    const boxes = Array.from(el(f).querySelectorAll('.fix-box'));
    expect(boxes.map((b) => [b.querySelector('del')?.textContent, b.querySelector('ins')?.textContent])).toEqual([
      ['the second-shift supervisor at Dayton', 'one site supervisor'],
      ['who has run that dock for 19 years', 'a long-tenured site lead'],
    ]);
    expect(Array.from(el(f).querySelectorAll<HTMLInputElement>('input[data-fix]')).every((c) => c.checked)).toBe(true);
    expect(Array.from(el(f).querySelectorAll('ul.secondary > li')).map((li) => li.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '4 Northwind people will be able to open this file.',
      'Space Assistant may cite it in shared conversations.',
      'Recorded in the audit log under Ada Lovell.',
    ]);
    expect(text(f, '[data-testid="share-check-submit"]')).toBe('Share with Northwind');
    expect(q(f, '[data-testid="share-check-submit"]')!.classList.contains('shared-cta')).toBe(true);
  });

  it('applies only the ticked phrases, then shares with fixes', () => {
    const f = mount(CollabShareCheckDialogComponent, { ...inputs, Findings: findings });
    const applied: string[] = [];
    let shared: { applyFixes: boolean; notify: boolean } | null = null;
    f.componentInstance.ApplyFixRequested.subscribe((fix) => applied.push(fix.id));
    f.componentInstance.ShareRequested.subscribe((r) => (shared = r));
    const second = el(f).querySelectorAll<HTMLInputElement>('input[data-fix]')[1];
    second.checked = false;
    second.dispatchEvent(new Event('change'));
    submit(f);
    expect(applied).toEqual(['f1']);
    expect(shared).toEqual({ applyFixes: true, notify: true });
  });

  it('shares as is when every phrase is unticked', () => {
    const f = mount(CollabShareCheckDialogComponent, { ...inputs, Findings: findings });
    const applied: string[] = [];
    let shared: { applyFixes: boolean; notify: boolean } | null = null;
    f.componentInstance.ApplyFixRequested.subscribe((fix) => applied.push(fix.id));
    f.componentInstance.ShareRequested.subscribe((r) => (shared = r));
    for (const box of Array.from(el(f).querySelectorAll<HTMLInputElement>('input[data-fix]'))) {
      box.checked = false;
      box.dispatchEvent(new Event('change'));
    }
    submit(f);
    expect(applied).toEqual([]);
    expect(shared).toEqual({ applyFixes: false, notify: true });
  });

  it('says nothing was flagged after a clean check, and shows the check state while it runs', () => {
    const clean = mount(CollabShareCheckDialogComponent, { ...inputs, Findings: [] });
    expect(text(clean, '[data-testid="share-check-clear"]')).toBe('No internal-only language flagged in this file.');
    expect(q(clean, '.fix-box')).toBeNull();
    TestBed.resetTestingModule();
    const running = mount(CollabShareCheckDialogComponent, { ...inputs, Findings: [], ReviewCompleted: false, ReviewSub: 'Scanning document…' });
    expect(text(running, '[data-testid="share-check-pending"]')).toBe('Scanning document…');
    expect(q(running, '[data-testid="share-check-clear"]')).toBeNull();
  });

  it('reports Cancel', async () => {
    const f = mount(CollabShareCheckDialogComponent, inputs);
    let cancelled = false;
    f.componentInstance.CancelRequested.subscribe(() => (cancelled = true));
    q(f, '.dlg-foot [data-act="dlg-close"]')!.click();
    await tick();
    expect(cancelled).toBe(true);
  });
});

describe('CollabUploadDialogComponent (dlgUpload + dlgConfirmExternal)', () => {
  const staff = { SpaceName: 'Discovery', ClientOrgName: 'Northwind', TeamOrgName: 'Meridian', AllowedBands: ['Shared', 'Team'], StartBand: 'Team', FolderSuggestions: ['Interviews', 'Deliverables'], ClientPeopleNames: ['Casey Morgan', 'Blake Tan', 'Rae Kim', 'Lee Fox'] };

  function pick(f: ComponentFixture<CollabUploadDialogComponent>, name = 'Carrier SLA benchmark.pdf', size = 2048): void {
    chooseFile(q(f, '#up-file') as HTMLInputElement, new File([new Uint8Array(size)], name, { type: 'application/pdf' }));
    f.detectChanges();
  }

  it('renders the design form for a staff seat in a space with a client', () => {
    const f = mount(CollabUploadDialogComponent, staff);
    expect(text(f, '.dlg-head h1')).toBe('Add file to Discovery');
    expect(Array.from(el(f).querySelectorAll('.form-field > label')).map((l) => l.textContent?.trim())).toEqual(['File', 'File name', 'Folder']);
    expect(Array.from(el(f).querySelectorAll<HTMLOptionElement>('#up-f option')).map((o) => o.value)).toEqual(['Deliverables', 'General', 'Interviews']);
    expect(Array.from(el(f).querySelectorAll('[data-testid="upload-band-choice"] label')).map((l) => l.textContent?.trim())).toEqual([
      'Meridian team only. You can share it later.',
      'Everyone in Discovery, including Northwind',
    ]);
    expect(text(f, '[data-testid="upload-assistant-note"]')).toBe('The Space Assistant uses this file only in answers to people who can see it.');
    expect(text(f, '.dlg-foot [type="submit"]')).toBe('Upload');
  });

  it('uploads a Team file straight away with the chosen name and folder', () => {
    const f = mount(CollabUploadDialogComponent, staff);
    let payload: CollabUploadSubmitPayload | null = null;
    f.componentInstance.SubmitRequested.subscribe((p) => (payload = p));
    pick(f);
    expect((q(f, '#up-t') as HTMLInputElement).value).toBe('Carrier SLA benchmark.pdf');
    const folder = q(f, '#up-f') as HTMLSelectElement;
    folder.value = 'Interviews';
    folder.dispatchEvent(new Event('change'));
    submit(f);
    expect(payload).toMatchObject({ mode: 'upload', band: 'Team', folder: 'Interviews', fileName: 'Carrier SLA benchmark.pdf', kind: 'pdf', fileSize: 2048 });
  });

  it('asks once more before a file goes to the client; Keep Team only uploads it as Team', () => {
    const f = mount(CollabUploadDialogComponent, staff);
    const payloads: CollabUploadSubmitPayload[] = [];
    f.componentInstance.SubmitRequested.subscribe((p) => payloads.push(p));
    pick(f);
    const shared = el(f).querySelector<HTMLInputElement>('input[name="up-b"][value="Shared"]')!;
    shared.checked = true;
    shared.dispatchEvent(new Event('change'));
    submit(f);
    expect(payloads).toEqual([]);
    expect(text(f, '.dlg-head h1')).toBe('Share outside Meridian?');
    expect(q(f, '.dlg-head h1 mjc-icon')).toBeTruthy();
    expect(text(f, 'ul.secondary li')).toBe('4 Northwind people can open it as soon as it uploads: Casey Morgan, Blake Tan, Rae Kim, and 1 more.');
    q(f, '[data-testid="file-confirm-external-team"]')!.click();
    f.detectChanges();
    expect(payloads.map((p) => p.band)).toEqual(['Team']);
  });

  it('shares with the client once confirmed', () => {
    const f = mount(CollabUploadDialogComponent, { ...staff, StartBand: 'Shared' });
    const payloads: CollabUploadSubmitPayload[] = [];
    f.componentInstance.SubmitRequested.subscribe((p) => payloads.push(p));
    pick(f);
    submit(f);
    expect(payloads).toEqual([]);
    submit(f);
    expect(payloads.map((p) => p.band)).toEqual(['Shared']);
  });

  it('gives a client seat no band choice: everyone in the space can open it', () => {
    const f = mount(CollabUploadDialogComponent, { ...staff, AllowedBands: ['Shared'], StartBand: 'Shared' });
    expect(q(f, '[data-testid="upload-band-choice"]')).toBeNull();
    expect(text(f, '[data-testid="upload-band-note"]')).toBe('Everyone in Discovery will be able to open this file.');
    const payloads: CollabUploadSubmitPayload[] = [];
    f.componentInstance.SubmitRequested.subscribe((p) => payloads.push(p));
    pick(f);
    submit(f);
    expect(payloads.map((p) => p.band)).toEqual(['Shared']);
  });

  it('refuses a file over the limit and says so', () => {
    const f = mount(CollabUploadDialogComponent, { ...staff, MaxBytes: 1024 });
    const payloads: CollabUploadSubmitPayload[] = [];
    f.componentInstance.SubmitRequested.subscribe((p) => payloads.push(p));
    expect(text(f, '.form-field .t-xs.muted')).toBe('PDF, DOCX, XLSX, PPTX, PNG, or JPG up to 1 KB.');
    pick(f, 'big.pdf', 4096);
    expect(text(f, '[data-testid="upload-file-error"]')).toBe('That file is 4 KB. Files can be up to 1 KB.');
    submit(f);
    expect(payloads).toEqual([]);
  });

  it('says the Assistant is off when the space excludes its files', () => {
    const f = mount(CollabUploadDialogComponent, { ...staff, AgentRetrieval: 'ExcludedEntirely' });
    expect(text(f, '[data-testid="upload-assistant-note"]')).toBe('Assistant is off in this space.');
  });
});

describe('file decision dialogs', () => {
  it('delete: names what is lost, counting the client when the file is Shared', () => {
    const f = mount(CollabFileDeleteDialogComponent, { ItemName: 'Readout v4.pdf', SpaceName: 'Discovery', VersionCount: 4, Band: 'Shared', TeamCount: 5, ClientCount: 3, ClientOrgName: 'Northwind', TeamOrgName: 'Meridian' });
    expect(text(f, '.dlg-head h1')).toBe('Delete this file?');
    expect(text(f, '.dlg-body > p')).toBe('Readout v4.pdf and all 4 of its versions will be removed from Discovery.');
    expect(text(f, '[data-testid="file-delete-access"]')).toBe('8 people lose access, including 3 at Northwind.');
    expect(q(f, '.dlg-foot .btn.danger')?.textContent?.trim()).toBe('Delete file');
    let confirmed = false;
    f.componentInstance.Confirmed.subscribe(() => (confirmed = true));
    submit(f);
    expect(confirmed).toBe(true);
  });

  it('delete: a Team file counts the firm only', () => {
    const f = mount(CollabFileDeleteDialogComponent, { ItemName: 'Model.xlsx', SpaceName: 'Discovery', Band: 'Team', TeamCount: 5, ClientCount: 3, TeamOrgName: 'Meridian' });
    expect(text(f, '.dlg-body > p')).toBe('Model.xlsx will be removed from Discovery.');
    expect(text(f, '[data-testid="file-delete-access"]')).toBe('5 Meridian people lose access.');
  });

  it('unshare: titles the client and counts who loses access', () => {
    const f = mount(CollabFileUnshareDialogComponent, { ItemName: 'Readout v4.pdf', ClientOrgName: 'Northwind', ClientCount: 3 });
    expect(text(f, '.dlg-head h1')).toBe('Stop sharing with Northwind?');
    expect(text(f, 'ul.secondary li')).toBe('3 Northwind people lose access right away.');
    let confirmed = false;
    f.componentInstance.Confirmed.subscribe(() => (confirmed = true));
    submit(f);
    expect(confirmed).toBe(true);
  });

  it('new version: emits the chosen file and the note', () => {
    const f = mount(CollabFileNewVersionDialogComponent, { ItemName: 'Steering update.pptx', NextVersion: 3, Band: 'Team', TeamOrgName: 'Meridian' });
    expect(text(f, '.dlg-head h1')).toBe('Upload version 3');
    expect(text(f, '.dlg-body > p.t-sm')).toBe('Steering update.pptx stays one row in Files. Version 3 becomes the current one, and the earlier 2 versions stay in its history.');
    expect(text(f, '.dlg-body > p.t-xs')).toBe('Keeps the same audience: Meridian team only.');
    let sent: CollabFileNewVersionSubmit | null = null;
    f.componentInstance.Submitted.subscribe((s) => (sent = s));
    submit(f);
    expect(sent).toBeNull();
    const file = new File(['x'], 'Steering update.pptx');
    chooseFile(q(f, '#nv-f') as HTMLInputElement, file);
    const note = q(f, '#nv-n') as HTMLInputElement;
    note.value = ' New slide 9 ';
    note.dispatchEvent(new Event('input'));
    submit(f);
    expect(sent).toEqual({ File: file, Note: 'New slide 9' });
  });
});

describe('CollabMjDocsEditorComponent (dlgEditDoc)', () => {
  const doc: CollabMjDocModel = {
    id: 'D1', title: 'Kickoff brief', folder: 'Documents', band: 'Team', clientOrgName: 'Northwind',
    content: '## Goals\n\nShip it.', lastSavedBy: 'Ada Lovell', lastSavedWhen: 'Today', activeAiVersionNumber: 2,
    versions: [
      { versionNumber: 2, authorName: 'Ada Lovell', timestamp: 'Today', changeNote: '', content: '## Goals\n\nShip it.' },
      { versionNumber: 1, authorName: 'Ada Lovell', timestamp: 'Sep 2', changeNote: '', content: '' },
    ],
  };

  it('opens as the wide modal with the design toolbar, page, Title and note fields', () => {
    const f = mount(CollabMjDocsEditorComponent, { Document: doc, SpaceName: 'Discovery', TeamOrgName: 'Meridian' });
    expect(q(f, 'dialog')!.className).toBe('modal wide');
    expect(text(f, '.dlg-head h1 .ftype.ft-doc.sm')).toBe('DOC');
    expect(text(f, '.dlg-head h1 .ellipsis')).toBe('Kickoff brief');
    expect(Array.from(el(f).querySelectorAll('.ed-wrap > .ed-tools > button')).map((b) => b.getAttribute('aria-label'))).toEqual(['Bold', 'Italic', 'Heading', 'Bulleted list']);
    expect(q(f, '.ed-wrap > textarea.ed-page')).toBeTruthy();
    expect(Array.from(el(f).querySelectorAll('.form-field > label')).map((l) => l.textContent?.trim())).toEqual(['Title', 'What changed (optional)']);
    expect(text(f, '#ed-state')).toBe('Version 2 · no changes');
    expect(text(f, '[data-testid="docs-audience"]')).toBe('Meridian team only. Northwind cannot see this until you share it.');
    expect(text(f, '[data-testid="docs-save-btn"]')).toBe('Save as version 3');
    expect(text(f, '[data-testid="docs-close-btn"]')).toBe('Close without saving');
  });

  it('marks unsaved changes and saves the Markdown as the next version', async () => {
    const f = mount(CollabMjDocsEditorComponent, { Document: doc });
    await f.whenStable();
    let saved: CollabMjDocSaveEvent | null = null;
    f.componentInstance.SaveNewVersion.subscribe((e) => (saved = e));
    const page = q(f, 'textarea.ed-page') as HTMLTextAreaElement;
    page.value = '## Goals\n\nShip it this week.';
    page.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(text(f, '#ed-state')).toBe('Unsaved changes');
    const note = q(f, '#ed-n') as HTMLInputElement;
    note.value = 'Tightened the goal';
    note.dispatchEvent(new Event('input'));
    submit(f);
    expect(saved).toEqual({ docId: 'D1', title: 'Kickoff brief', content: '## Goals\n\nShip it this week.', changeNote: 'Tightened the goal' });
  });

  it('Bold wraps the selection in Markdown', async () => {
    const f = mount(CollabMjDocsEditorComponent, { Document: doc });
    await f.whenStable();
    const page = q(f, 'textarea.ed-page') as HTMLTextAreaElement;
    page.setSelectionRange(10, 14);
    q(f, '[data-testid="fmt-bold"]')!.click();
    expect(f.componentInstance.DraftContent).toBe('## Goals\n\n**Ship** it.');
  });

  it('a new document offers Save document and Discard', () => {
    const f = mount(CollabMjDocsEditorComponent, { Document: doc, IsNew: true });
    expect(text(f, '.dlg-head h1 .ellipsis')).toBe('New document');
    expect(text(f, '#ed-state')).toBe('Not saved yet');
    expect(q(f, '#ed-n')).toBeNull();
    expect(text(f, '[data-testid="docs-save-btn"]')).toBe('Save document');
    let discarded = false;
    f.componentInstance.DiscardRequested.subscribe(() => (discarded = true));
    q(f, '[data-testid="docs-discard-btn"]')!.click();
    expect(discarded).toBe(true);
  });

  it('a seat that may not edit sees the document rendered with Close only', () => {
    const f = mount(CollabMjDocsEditorComponent, { Document: { ...doc, band: 'Shared' }, CanEdit: false, SpaceName: 'Discovery' });
    expect(q(f, '.ed-tools')).toBeNull();
    expect(q(f, 'textarea')).toBeNull();
    expect(q(f, '#ed-t')).toBeNull();
    expect(text(f, '.ed-page h2')).toBe('Goals');
    expect(text(f, '.ed-page p')).toBe('Ship it.');
    expect(q(f, '[type="submit"]')).toBeNull();
    expect(text(f, '[data-testid="docs-close-btn"]')).toBe('Close');
    expect(text(f, '[data-testid="docs-audience"]')).toBe('Everyone in Discovery can open this.');
  });
});

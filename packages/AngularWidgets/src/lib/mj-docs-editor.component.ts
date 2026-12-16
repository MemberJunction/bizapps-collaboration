import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { AvatarTintOf, InitialsOf } from './ui-helpers';

/** One immutable version snapshot of an MJ Docs artifact. */
export interface CollabMjDocVersion {
  versionNumber: number;
  authorName: string;
  timestamp: string;
  changeNote: string;
  content: string;
  isLatest?: boolean;
}

/** Full in-app MJ Docs artifact document model. */
export interface CollabMjDocModel {
  id: string;
  artifactId?: string;
  activeVersionId?: string;
  title: string;
  folder: string;
  band: 'Shared' | 'Team';
  clientOrgName?: string;
  content: string;
  lastSavedBy: string;
  lastSavedWhen: string;
  activeAiVersionNumber: number;
  versions: readonly CollabMjDocVersion[];
}

/** Emitted when the author saves a new document version. */
export interface CollabMjDocSaveEvent {
  docId: string;
  title: string;
  content: string;
  changeNote: string;
}

/** Formatting command supported by the MJ Docs toolbar. */
export type CollabMjDocFormatCommand = 'h2' | 'bold' | 'italic' | 'list' | 'quote';

/** Inline formatting run inside a read-only MJ Docs block. */
export interface CollabMjDocInlineSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
}

interface ReadOnlyBlock {
  kind: 'h1' | 'h2' | 'h3' | 'quote' | 'list' | 'paragraph';
  segments: CollabMjDocInlineSegment[];
  itemSegments?: CollabMjDocInlineSegment[][];
}

function findClosingStarRun(text: string, fromIndex: number, targetCount: number): number {
  let j = fromIndex;
  while (j < text.length) {
    if (text[j] === '*') {
      let runLen = 0;
      while (j + runLen < text.length && text[j + runLen] === '*') {
        runLen += 1;
      }
      if (runLen === targetCount && j > fromIndex) {
        return j;
      }
      j += runLen;
      continue;
    }
    j += 1;
  }
  return -1;
}

/** Parses `**bold**`, `*italic*`, and inline `` `code` `` safely in linear time without innerHTML. */
export function parseMjDocInlineSegments(text: string): CollabMjDocInlineSegment[] {
  if (!text) {
    return [];
  }
  const segments: CollabMjDocInlineSegment[] = [];
  let plain = '';
  let i = 0;

  const flushPlain = (): void => {
    if (plain.length > 0) {
      segments.push({ text: plain });
      plain = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    if (ch === '`') {
      const close = text.indexOf('`', i + 1);
      if (close > i + 1) {
        flushPlain();
        segments.push({ text: text.slice(i + 1, close), code: true });
        i = close + 1;
        continue;
      }
    }

    if (ch === '*') {
      let starCount = 0;
      while (i + starCount < text.length && text[i + starCount] === '*') {
        starCount += 1;
      }
      if (starCount >= 1 && starCount <= 3) {
        const close = findClosingStarRun(text, i + starCount, starCount);
        if (close > i + starCount) {
          flushPlain();
          const inner = text.slice(i + starCount, close);
          if (starCount === 3) {
            segments.push({ text: inner, bold: true, italic: true });
          } else if (starCount === 2) {
            segments.push({ text: inner, bold: true });
          } else {
            segments.push({ text: inner, italic: true });
          }
          i = close + starCount;
          continue;
        }
      }
      plain += text.slice(i, i + starCount);
      i += starCount;
      continue;
    }

    plain += ch;
    i += 1;
  }

  flushPlain();
  return segments;
}

/**
 * The document editor, as a wide modal: the title, a formatting toolbar (Bold, Italic, Heading, List) over the page, a note
 * for the version history, and who can open it. Saving makes the next version. The page is the document's Markdown, edited
 * as text; the toolbar wraps the selection in Markdown. Someone who may not edit sees the document rendered, read-only.
 * Render it while the editor is open.
 */
@Component({
  selector: 'mjc-mj-docs-editor',
  standalone: true,
  imports: [NgTemplateOutlet, FormsModule, CollabDialogComponent, CollabIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (Document; as doc) {
      <mjc-dlg #dlg Mode="modal" [Wide]="true" [Locked]="IsSaving" [Title]="IsNew ? 'New document' : doc.title" (Closed)="CloseRequested.emit()" (Submitted)="OnSaveNewVersion()" data-testid="mj-docs-editor">
        <ng-container ngProjectAs="[dlgMark]"><span class="ftype ft-doc sm">DOC</span></ng-container>
        @if (IsEditable) {
          <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1-5) var(--mj-space-3-5);justify-content:space-between">
            <span class="row t-sm muted" role="status" id="ed-state" data-testid="docs-state">
              @if (IsDirty) {<mjc-icon Name="edit" /><span>Unsaved changes</span>} @else {<mjc-icon Name="check" /><span>{{ IsNew ? 'Not saved yet' : 'Version ' + LatestVersionNumber + ' · no changes' }}</span>}
            </span>
            @if (AlsoEditingName) {
              <span class="row t-sm muted" data-testid="docs-also-editing"><span class="av {{ alsoEditingTint }} xs {{ AlsoEditingIsOutside ? 'ext' : '' }}" aria-hidden="true">{{ alsoEditingInitials }}</span><span>{{ AlsoEditingName }} is also editing</span></span>
            }
          </div>
          <div class="form-field"><label for="ed-t">Title</label><input class="input" id="ed-t" required maxlength="120" [(ngModel)]="DraftTitle" data-testid="docs-title-input"></div>
        }
        <div class="ed-wrap">
          @if (IsEditable) {
            <div class="ed-tools" role="toolbar" aria-label="Formatting" data-testid="docs-format-toolbar">
              <button type="button" class="btn ghost sm" data-act="ed-cmd" (mousedown)="$event.preventDefault()" aria-label="Bold" title="Bold" (click)="ApplyFormat('bold')" data-testid="fmt-bold"><strong>B</strong></button>
              <button type="button" class="btn ghost sm" data-act="ed-cmd" (mousedown)="$event.preventDefault()" aria-label="Italic" title="Italic" (click)="ApplyFormat('italic')" data-testid="fmt-italic"><em>I</em></button>
              <button type="button" class="btn ghost sm" data-act="ed-cmd" (mousedown)="$event.preventDefault()" aria-label="Heading" title="Heading" (click)="ApplyFormat('h2')" data-testid="fmt-h2"><span>Heading</span></button>
              <button type="button" class="btn ghost sm" data-act="ed-cmd" (mousedown)="$event.preventDefault()" aria-label="Bulleted list" title="Bulleted list" (click)="ApplyFormat('list')" data-testid="fmt-list"><span>List</span></button>
            </div>
            <textarea #bodyTextarea class="ed-page" id="ed-b" aria-label="Document contents" [(ngModel)]="DraftContent" data-testid="docs-body-editor"></textarea>
          } @else {
            <ng-template #inlineRuns let-segments="segments">
              @for (seg of segments; track $index) {
                @if (seg.code) {
                  <code>{{ seg.text }}</code>
                } @else if (seg.bold && seg.italic) {
                  <strong><em>{{ seg.text }}</em></strong>
                } @else if (seg.bold) {
                  <strong>{{ seg.text }}</strong>
                } @else if (seg.italic) {
                  <em>{{ seg.text }}</em>
                } @else {
                  {{ seg.text }}
                }
              }
            </ng-template>
            <div class="ed-page" id="ed-b" role="document" aria-label="Document contents" data-testid="docs-body-readonly">
              @for (block of ReadOnlyBlocks; track $index) {
                @switch (block.kind) {
                  @case ('h1') {
                    <h1><ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" /></h1>
                  }
                  @case ('h2') {
                    <h2><ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" /></h2>
                  }
                  @case ('h3') {
                    <h3><ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" /></h3>
                  }
                  @case ('quote') {
                    <blockquote><ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" /></blockquote>
                  }
                  @case ('list') {
                    <ul>
                      @for (itemSegs of block.itemSegments || []; track $index) {
                        <li><ng-container *ngTemplateOutlet="inlineRuns; context: { segments: itemSegs }" /></li>
                      }
                    </ul>
                  }
                  @default {
                    <p><ng-container *ngTemplateOutlet="inlineRuns; context: { segments: block.segments }" /></p>
                  }
                }
              }
            </div>
          }
        </div>
        @if (IsEditable && !IsNew) {
          <div class="form-field"><label for="ed-n">What changed (optional)</label><input class="input" id="ed-n" placeholder="A note for the version history" [(ngModel)]="DraftChangeNote" data-testid="docs-change-note-input"></div>
        }
        <p class="t-xs muted row" data-testid="docs-audience">@if (IsTeamOnlyInMixedSpace) {<mjc-icon Name="lock" />} @else {<mjc-icon Name="eye" />}<span>{{ AudienceText }}</span></p>
        <ng-container ngProjectAs="[dlgFoot]">
          @if (IsEditable) {
            <button type="submit" class="btn primary sm" [disabled]="IsSaving" [attr.aria-busy]="IsSaving" data-testid="docs-save-btn">{{ IsNew ? 'Save document' : 'Save as version ' + (LatestVersionNumber + 1) }}</button>
            @if (IsNew) {
              <button type="button" class="btn sm" data-act="ed-discard" [disabled]="IsSaving" (click)="DiscardRequested.emit()" data-testid="docs-discard-btn">Discard</button>
            } @else {
              <button type="button" class="btn sm" data-act="dlg-close" [disabled]="IsSaving" (click)="dlg.Close()" data-testid="docs-close-btn">Close without saving</button>
            }
          } @else {
            <button type="button" class="btn sm" data-act="dlg-close" (click)="dlg.Close()" data-testid="docs-close-btn">Close</button>
          }
        </ng-container>
      </mjc-dlg>
    }
  `,
  // The page is a textarea wearing the design's .ed-page; these two lines take off the textarea's own frame and grip,
  // which the shared sheet (written for a contenteditable page) does not.
  styles: [':host { display: contents; }', 'textarea.ed-page { border: 0; resize: none; }'],
})
export class CollabMjDocsEditorComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private documentModel: CollabMjDocModel | null = null;

  @ViewChild('bodyTextarea') public BodyTextareaRef?: ElementRef<HTMLTextAreaElement>;

  public DraftTitle = '';
  public DraftContent = '';
  public DraftChangeNote = '';

  @Input()
  public set Document(value: CollabMjDocModel | null) {
    const prev = this.documentModel;
    this.documentModel = value;
    if (!value) {
      this.DraftTitle = '';
      this.DraftContent = '';
      this.DraftChangeNote = '';
    } else {
      const latestVersion = (doc: CollabMjDocModel): number =>
        doc.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0);
      const identityOrVersionChanged =
        !prev ||
        prev.id !== value.id ||
        prev.activeVersionId !== value.activeVersionId ||
        prev.versions.length !== value.versions.length ||
        latestVersion(prev) !== latestVersion(value);
      if (identityOrVersionChanged) {
        this.DraftTitle = value.title;
        this.DraftContent = value.content;
        this.DraftChangeNote = '';
      } else {
        if (value.title !== prev.title && this.DraftTitle === prev.title) {
          this.DraftTitle = value.title;
        }
        if (value.content !== prev.content && this.DraftContent === prev.content) {
          this.DraftContent = value.content;
        }
      }
    }
    this.cdr.markForCheck();
  }

  public get Document(): CollabMjDocModel | null {
    return this.documentModel;
  }

  @Input() public CanEdit = true;
  @Input() public IsClientPreview = false;
  @Input() public CanShare = true;
  @Input() public IsSaving = false;
  /** A document just made and not saved yet: the editor offers Save document and Discard. */
  @Input() public IsNew = false;
  /** The space's name, for "Everyone in {space} can open this." */
  @Input() public SpaceName = '';
  /** The firm's name, for "Meridian team only." */
  @Input() public TeamOrgName = '';
  /** Someone else editing the document at the same time; empty when nobody is. */
  @Input() public AlsoEditingName = '';
  /** That person is outside the firm. */
  @Input() public AlsoEditingIsOutside = false;

  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public ActiveAiVersionChanged = new EventEmitter<number>();
  @Output() public ShareRequested = new EventEmitter<void>();
  @Output() public UnshareRequested = new EventEmitter<void>();
  @Output() public SaveNewVersion = new EventEmitter<CollabMjDocSaveEvent>();
  @Output() public RollbackRequested = new EventEmitter<number>();
  /** Discard on a new document: the owner removes the draft. */
  @Output() public DiscardRequested = new EventEmitter<void>();

  public get IsEditable(): boolean {
    return this.CanEdit && !this.IsClientPreview;
  }

  public get IsDirty(): boolean {
    const doc = this.documentModel;
    return !!doc && (this.DraftContent !== doc.content || this.DraftTitle !== doc.title);
  }

  public get LatestVersionNumber(): number {
    return (this.documentModel?.versions ?? []).reduce((max, v) => Math.max(max, v.versionNumber), 0);
  }

  /** Team only in a space with a client: the client can't see it until it is shared. */
  public get IsTeamOnlyInMixedSpace(): boolean {
    return this.documentModel?.band === 'Team' && !!this.documentModel.clientOrgName?.trim();
  }

  public get AudienceText(): string {
    if (this.IsTeamOnlyInMixedSpace) {
      const team = this.TeamOrgName.trim();
      return `${team ? `${team} team only` : 'Team only'}. ${this.documentModel?.clientOrgName?.trim()} cannot see this until you share it.`;
    }
    return `Everyone in ${this.SpaceName.trim() || 'this space'} can open this.`;
  }

  public get alsoEditingInitials(): string {
    return InitialsOf(this.AlsoEditingName);
  }

  public get alsoEditingTint(): string {
    return AvatarTintOf(this.AlsoEditingName);
  }

  public get ReadOnlyBlocks(): ReadOnlyBlock[] {
    const lines = this.DraftContent.split('\n');
    const blocks: ReadOnlyBlock[] = [];
    let pendingList: CollabMjDocInlineSegment[][] = [];

    const flushList = (): void => {
      if (pendingList.length > 0) {
        blocks.push({ kind: 'list', segments: [], itemSegments: [...pendingList] });
        pendingList = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        continue;
      }
      if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
        pendingList.push(parseMjDocInlineSegments(line.slice(2).trim()));
        continue;
      }
      flushList();
      if (line.startsWith('### ')) {
        blocks.push({ kind: 'h3', segments: parseMjDocInlineSegments(line.slice(4).trim()) });
      } else if (line.startsWith('## ')) {
        blocks.push({ kind: 'h2', segments: parseMjDocInlineSegments(line.slice(3).trim()) });
      } else if (line.startsWith('# ')) {
        blocks.push({ kind: 'h1', segments: parseMjDocInlineSegments(line.slice(2).trim()) });
      } else if (line.startsWith('> ')) {
        blocks.push({ kind: 'quote', segments: parseMjDocInlineSegments(line.slice(2).trim()) });
      } else {
        blocks.push({ kind: 'paragraph', segments: parseMjDocInlineSegments(line) });
      }
    }
    flushList();
    return blocks;
  }

  public ApplyFormat(command: CollabMjDocFormatCommand): void {
    if (!this.IsEditable) {
      return;
    }
    const textarea = this.BodyTextareaRef?.nativeElement;
    const start = textarea ? textarea.selectionStart : this.DraftContent.length;
    const end = textarea ? textarea.selectionEnd : this.DraftContent.length;
    const selected = this.DraftContent.slice(start, end);
    const before = this.DraftContent.slice(0, start);
    const after = this.DraftContent.slice(end);
    const prefixNewline = before.length > 0 && !before.endsWith('\n') ? '\n' : '';

    let insertion = '';
    let newStart = start;
    let newEnd = end;
    switch (command) {
      case 'h2': {
        const inner = selected || 'Section heading';
        const prefix = `${prefixNewline}## `;
        insertion = `${prefix}${inner}`;
        newStart = before.length + prefix.length;
        newEnd = newStart + inner.length;
        break;
      }
      case 'bold': {
        const inner = selected || 'bold text';
        insertion = `**${inner}**`;
        newStart = before.length + 2;
        newEnd = newStart + inner.length;
        break;
      }
      case 'italic': {
        const inner = selected || 'italic text';
        insertion = `*${inner}*`;
        newStart = before.length + 1;
        newEnd = newStart + inner.length;
        break;
      }
      case 'list': {
        const inner = selected || 'List item';
        const prefix = `${prefixNewline}- `;
        insertion = `${prefix}${inner}`;
        newStart = before.length + prefix.length;
        newEnd = newStart + inner.length;
        break;
      }
      case 'quote': {
        const inner = selected || 'Quoted excerpt';
        const prefix = `${prefixNewline}> `;
        insertion = `${prefix}${inner}`;
        newStart = before.length + prefix.length;
        newEnd = newStart + inner.length;
        break;
      }
    }

    this.DraftContent = `${before}${insertion}${after}`;
    this.cdr.detectChanges();
    if (textarea) {
      Promise.resolve().then(() => {
        if (textarea.value !== this.DraftContent) {
          textarea.value = this.DraftContent;
        }
        textarea.focus();
        textarea.setSelectionRange(newStart, newEnd);
      });
    }
  }

  public OnActiveAiVersionSelected(versionNumber: number): void {
    if (!this.IsEditable || typeof versionNumber !== 'number' || Number.isNaN(versionNumber)) {
      return;
    }
    this.ActiveAiVersionChanged.emit(versionNumber);
  }

  public OnSaveNewVersion(): void {
    if (!this.IsEditable || !this.documentModel || this.IsSaving) {
      return;
    }
    this.SaveNewVersion.emit({
      docId: this.documentModel.id,
      title: this.DraftTitle.trim() || this.documentModel.title,
      content: this.DraftContent,
      changeNote: this.DraftChangeNote.trim(),
    });
  }

  public OnRollback(versionNumber: number): void {
    if (!this.IsEditable) {
      return;
    }
    this.RollbackRequested.emit(versionNumber);
  }
}

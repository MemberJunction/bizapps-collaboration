import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { FileBadgeOf } from './ui-helpers';
import type { FileKind, SpaceBand } from './types';

export interface CollabScopedFileItem {
  Id: string;
  Name: string;
  Kind: FileKind;
  Band: SpaceBand;
  SpaceName?: string;
  UpdatedLabel?: string;
  FileId?: string | null;
  /** The folder the file sits in, shown under its name. The space's name stands in when there is none. */
  Folder?: string;
}

export type CollabChatReadonlyState = 'preview' | 'paused' | 'closed' | 'viewer';

/**
 * Fail-closed file scope filter for a chat thread.
 * A Shared thread (or any non-staff / client-preview viewer) sees ONLY Shared files.
 * A Team thread viewed by entitled staff sees both Team and Shared files.
 */
export function filterScopedFilesForThread(
  files: readonly CollabScopedFileItem[],
  threadBand: SpaceBand,
  canSeeTeam: boolean,
): CollabScopedFileItem[] {
  if (threadBand === 'Team' && canSeeTeam) {
    return [...files];
  }
  return files.filter((file) => file.Band === 'Shared');
}

/** The people named in the read-only wording: who is previewed, who is previewing, and who can post for a viewer. */
export interface CollabChatReadonlyTextOptions {
  /** The person a preview shows the space as. */
  ViewerName?: string;
  /** The person previewing, who can post again after leaving the preview. */
  SelfName?: string;
  /** People who can post for someone with view access. */
  PosterNames?: readonly string[];
  /** The space's status in words ("closed", "paused", "archived"); the state stands in when empty. */
  SpaceStatus?: string;
}

/** "A", "A or B", "A, B or C". */
function joinWithOr(names: readonly string[]): string {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length <= 1) return clean[0] ?? '';
  return `${clean.slice(0, -1).join(', ')} or ${clean[clean.length - 1]}`;
}

/** The design's words for why the composer is off: a preview, a closed or paused space, or view access. */
export function ChatReadonlyText(state: CollabChatReadonlyState, options: CollabChatReadonlyTextOptions = {}): string {
  switch (state) {
    case 'preview': {
      const viewer = (options.ViewerName ?? '').trim();
      const self = (options.SelfName ?? '').trim();
      const lead = viewer ? `Viewing as ${viewer} (read-only preview).` : 'Read-only preview.';
      return `${lead} Exit preview to post or edit${self ? ` as ${self}` : ''}.`;
    }
    case 'paused':
    case 'closed': {
      const status = (options.SpaceStatus ?? '').trim() || state;
      return `Posting is off because this space is ${status.toLowerCase()}.`;
    }
    case 'viewer': {
      const posters = joinWithOr(options.PosterNames ?? []);
      return `You have view access, so you can read but not post.${posters ? ` ${posters} can post for you.` : ''}`;
    }
  }
}

/** The icon the design puts at the start of each read-only bar. */
export function ChatReadonlyIcon(state: CollabChatReadonlyState): CollabIconName {
  switch (state) {
    case 'preview':
      return 'eye';
    case 'paused':
    case 'closed':
      return 'lock';
    case 'viewer':
      return 'info';
  }
}

/**
 * The "Files in scope" panel beside a conversation: the files the Space Assistant can cite here, each opening the file.
 * A Shared conversation lists Shared files only; a Team room lists Team and Shared files to staff.
 */
@Component({
  selector: 'mjc-chat-files-scope-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabIconComponent],
  template: `
    @if (!IsCollapsed) {
      <aside class="scope-panel" aria-label="Files in assistant scope" data-testid="chat-files-scope-panel">
        <div class="row" style="justify-content:space-between">
          <span class="fw7" data-testid="fsp-title">Files in scope ({{ scopedFiles.length }})</span>
          <button type="button" class="icon-btn" aria-label="Close files in scope" data-testid="fsp-collapse-toggle" (click)="toggleCollapsed()"><mjc-icon Name="x" /></button>
        </div>
        <p class="t-sm muted" data-testid="fsp-scope-label">{{ showsTeamFiles ? 'Team and Shared files the assistant can cite in this Team room.' : 'Shared files the assistant can cite here. Team files are never accessible.' }}</p>
        <div class="col" style="gap:var(--mj-space-2)">
          @for (file of scopedFiles; track file.Id) {
            <button type="button" class="card pad" style="padding:var(--mj-space-2-5) var(--mj-space-2-5);text-align:left;box-shadow:none" [attr.data-testid]="'fsp-file-' + file.Id" [attr.data-band]="file.Band" (click)="FileSelected.emit(file)">
              <div class="row" style="gap:var(--mj-space-2)"><span [class]="'ftype ' + badgeOf(file).Class + ' sm'">{{ badgeOf(file).Label }}</span><div class="grow" style="min-width:0"><div class="fw6 t-sm ellipsis">{{ file.Name }}</div><div class="t-xs muted">{{ folderOf(file) }}{{ canSeeTeam && file.Band === 'Team' ? ' · Team only' : '' }}</div></div></div>
            </button>
          }
        </div>
      </aside>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabChatFilesScopePanelComponent {
  @Input() public Files: readonly CollabScopedFileItem[] = [];
  @Input() public ThreadBand: SpaceBand = 'Shared';
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  /** True hides the panel; the close button sets it and emits `CollapsedChanged(true)`. */
  @Input() public IsCollapsed = false;

  @Output() public FileSelected = new EventEmitter<CollabScopedFileItem>();
  @Output() public CollapsedChanged = new EventEmitter<boolean>();

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get showsTeamFiles(): boolean {
    return this.ThreadBand === 'Team' && this.canSeeTeam;
  }

  public get scopeLabel(): string {
    return this.showsTeamFiles ? 'Team + Shared files' : 'Shared files only';
  }

  public get scopedFiles(): CollabScopedFileItem[] {
    return filterScopedFilesForThread(this.Files ?? [], this.ThreadBand, this.canSeeTeam);
  }

  public badgeOf(file: CollabScopedFileItem): { Label: string; Class: string } {
    return FileBadgeOf(file.Kind || file.Name);
  }

  public folderOf(file: CollabScopedFileItem): string {
    return (file.Folder ?? '').trim() || (file.SpaceName ?? '').trim();
  }

  public toggleCollapsed(): void {
    this.IsCollapsed = !this.IsCollapsed;
    this.CollapsedChanged.emit(this.IsCollapsed);
  }
}

/**
 * The read-only bar that takes the composer's place: a preview, a closed or paused space, or view access.
 * `CustomMessage`, when set, replaces the design's wording.
 */
@Component({
  selector: 'mjc-chat-readonly-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabIconComponent],
  template: `<div class="readonly-bar" data-testid="chat-readonly-bar" [attr.data-state]="State"><mjc-icon [Name]="Icon" /><span>{{ resolvedMessage }}</span></div>`,
  styles: [':host { display: contents; }'],
})
export class CollabChatReadonlyBarComponent {
  @Input() public State: CollabChatReadonlyState = 'viewer';
  @Input() public CustomMessage = '';
  @Input() public SpaceName = '';
  /** Kept for callers; the design's bar has no action button, so nothing renders for it. */
  @Input() public ActionLabel = '';
  /** The person a preview shows the space as ("Viewing as <name>"). */
  @Input() public ViewerName = '';
  /** The person previewing ("Exit preview to post or edit as <name>"). */
  @Input() public SelfName = '';
  /** People who can post for a viewer ("<A> or <B> can post for you"). */
  @Input() public PosterNames: readonly string[] = [];
  /** The space's status in words, for "Posting is off because this space is <status>". */
  @Input() public SpaceStatus = '';

  /** Kept for callers; the design's bar has no action button, so this never fires. */
  @Output() public ActionClicked = new EventEmitter<void>();

  public get Icon(): CollabIconName {
    return ChatReadonlyIcon(this.State);
  }

  public get resolvedMessage(): string {
    if (this.CustomMessage.trim()) {
      return this.CustomMessage.trim();
    }
    return ChatReadonlyText(this.State, {
      ViewerName: this.ViewerName,
      SelfName: this.SelfName,
      PosterNames: this.PosterNames,
      SpaceStatus: this.SpaceStatus,
    });
  }
}

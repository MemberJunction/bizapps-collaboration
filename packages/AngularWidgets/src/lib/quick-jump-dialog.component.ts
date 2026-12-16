import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, inject } from '@angular/core';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { FileBadgeOf, TileIconOf, TileTintOf, type TileTint } from './ui-helpers';

/** Entity category searchable in the Global Quick Jump modal. */
export type CollabQuickJumpCategory = 'space' | 'file' | 'conversation';

/** One search result offered by Global Quick Jump. */
export interface CollabQuickJumpResult {
  id: string;
  category: CollabQuickJumpCategory;
  title: string;
  subtitle?: string;
  spaceId: string;
  spaceName?: string;
  iconClass?: string;
  band?: 'Shared' | 'Team';
  isSealed?: boolean;
  updatedLabel?: string;
  /** For a space: its type's name (the tile, the right-hand text, and what the search matches). Falls back to `subtitle`. */
  typeName?: string;
  /** For a sub-space: its parent's name, shown on the right instead of the type. */
  parentName?: string;
}

/** The design shows at most this many spaces while searching. */
const MAX_SPACE_HITS = 6;
/** The design shows at most this many files, and as many conversations. */
const MAX_ITEM_HITS = 5;

/**
 * Quick jump & search (Cmd/Ctrl+K): one search box over the viewer's spaces, the files across them and the conversations
 * across them, each group with its own heading and "no match" line. Enter opens the first result.
 */
@Component({
  selector: 'mjc-quick-jump-dialog',
  standalone: true,
  imports: [CollabDialogComponent, CollabIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (Visible) {
      <mjc-dlg Mode="modal" Title="Quick jump &amp; search" data-testid="quick-jump-dialog" (Closed)="OnClose()">
        <input
          #searchInput
          class="input"
          id="gs-input"
          autofocus
          data-testid="quick-jump-input"
          aria-label="Search spaces, files, and conversations"
          [placeholder]="Placeholder"
          [value]="Query"
          (input)="OnQueryChange(searchInput.value)"
          (keydown.enter)="OnEnter($event)"
        />
        <div id="gs-res" class="col" style="gap:var(--mj-space-1)" data-testid="quick-jump-results">
          <div class="rail-head" style="padding-left:0"><span>Spaces ({{ SpaceCount }})</span></div>
          <div class="col" style="gap:var(--mj-space-0-5)">
            @for (item of SpaceHits; track item.id) {
              <button type="button" class="rail-item" [attr.data-testid]="'quick-jump-result-' + item.id" (click)="SelectResult(item)">
                <span class="rail-l">
                  <span [class]="'tile ' + TintOf(item) + ' sm'" aria-hidden="true"><mjc-icon [Name]="IconOf(item)" /></span>
                  <span class="rail-lbl">{{ item.title }}</span>
                </span>
                <span class="t-xs muted">{{ item.parentName || TypeOf(item) }}</span>
              </button>
            } @empty {
              <p class="t-sm muted" data-testid="quick-jump-empty-spaces">No matching spaces</p>
            }
          </div>
          <div class="rail-head" style="padding-left:0;margin-top:var(--mj-space-2)"><span>Files across your spaces</span></div>
          <div class="col" style="gap:var(--mj-space-0-5)">
            @for (item of FileHits; track item.id) {
              <button type="button" class="rail-item" [attr.data-testid]="'quick-jump-result-' + item.id" (click)="SelectResult(item)">
                <span class="rail-l">
                  <span [class]="'ftype ' + BadgeOf(item).Class + ' sm'">{{ BadgeOf(item).Label }}</span>
                  <span class="rail-lbl">{{ item.title }}</span>
                </span>
                <span class="t-xs muted">{{ item.spaceName }}</span>
              </button>
            } @empty {
              <p class="t-sm muted" data-testid="quick-jump-empty-files">No matching files</p>
            }
          </div>
          <div class="rail-head" style="padding-left:0;margin-top:var(--mj-space-2)"><span>Conversations across your spaces</span></div>
          <div class="col" style="gap:var(--mj-space-0-5)">
            @for (item of ConversationHits; track item.id) {
              <button type="button" class="rail-item" [attr.data-testid]="'quick-jump-result-' + item.id" (click)="SelectResult(item)">
                <span class="rail-l">
                  <mjc-icon [Name]="item.band === 'Team' ? 'lock' : 'hash'" />
                  <span class="rail-lbl">{{ item.title }}</span>
                </span>
                <span class="t-xs muted">{{ item.spaceName }}</span>
              </button>
            } @empty {
              <p class="t-sm muted" data-testid="quick-jump-empty-conversations">No matching conversations</p>
            }
          </div>
        </div>
      </mjc-dlg>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabQuickJumpDialogComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private visible = false;

  @ViewChild('searchInput') private searchInputRef?: ElementRef<HTMLInputElement>;

  @Input()
  public set Visible(value: boolean) {
    if (value && !this.visible) this.Query = '';
    this.visible = value;
    this.cdr.markForCheck();
  }

  public get Visible(): boolean {
    return this.visible;
  }

  @Input() public Items: readonly CollabQuickJumpResult[] = [];
  @Input() public Placeholder = 'Search spaces, files, and conversations…';
  @Input() public EnableGlobalShortcut = true;

  @Output() public ResultSelected = new EventEmitter<CollabQuickJumpResult>();
  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public OpenRequested = new EventEmitter<void>();

  public Query = '';

  private get normalizedQuery(): string {
    return this.Query.trim().toLowerCase();
  }

  /** Every space the viewer has, for the "Spaces (N)" heading. */
  public get SpaceCount(): number {
    return this.Items.filter((item) => item.category === 'space').length;
  }

  public get SpaceHits(): CollabQuickJumpResult[] {
    return this.hits('space', (item) => [item.title, this.TypeOf(item)], MAX_SPACE_HITS);
  }

  public get FileHits(): CollabQuickJumpResult[] {
    return this.hits('file', (item) => [item.title, item.subtitle, item.spaceName], MAX_ITEM_HITS);
  }

  public get ConversationHits(): CollabQuickJumpResult[] {
    return this.hits('conversation', (item) => [item.title, item.spaceName], MAX_ITEM_HITS);
  }

  public TypeOf(item: CollabQuickJumpResult): string {
    return item.typeName || item.subtitle || '';
  }

  public TintOf(item: CollabQuickJumpResult): TileTint {
    return TileTintOf(this.TypeOf(item));
  }

  public IconOf(item: CollabQuickJumpResult): CollabIconName {
    return TileIconOf(this.TypeOf(item));
  }

  public BadgeOf(item: CollabQuickJumpResult): { Label: string; Class: string } {
    return FileBadgeOf(item.title);
  }

  public OnQueryChange(query: string): void {
    this.Query = query;
    this.cdr.markForCheck();
  }

  /** Enter opens the first result shown, as the design does. */
  public OnEnter(event: Event): void {
    if ('isComposing' in event && event.isComposing) return;
    event.preventDefault();
    const first = this.SpaceHits[0] ?? this.FileHits[0] ?? this.ConversationHits[0];
    if (first) this.SelectResult(first);
  }

  public SelectResult(item: CollabQuickJumpResult): void {
    this.ResultSelected.emit(item);
    this.CloseRequested.emit();
  }

  public OnClose(): void {
    this.CloseRequested.emit();
  }

  /** Cmd/Ctrl+K opens the search; pressed while it is open, it starts the search over. */
  @HostListener('document:keydown', ['$event'])
  public OnDocumentKeyDown(event: KeyboardEvent): void {
    if (!this.EnableGlobalShortcut || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') {
      return;
    }
    event.preventDefault();
    if (!this.Visible) {
      this.OpenRequested.emit();
      return;
    }
    this.OnQueryChange('');
    this.searchInputRef?.nativeElement.focus();
  }

  private hits(
    category: CollabQuickJumpCategory,
    fieldsOf: (item: CollabQuickJumpResult) => readonly (string | undefined)[],
    max: number,
  ): CollabQuickJumpResult[] {
    const query = this.normalizedQuery;
    return this.Items.filter(
      (item) => item.category === category && (!query || fieldsOf(item).some((text) => (text ?? '').toLowerCase().includes(query))),
    ).slice(0, max);
  }
}

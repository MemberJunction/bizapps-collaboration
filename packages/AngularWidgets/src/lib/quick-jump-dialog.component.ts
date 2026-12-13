import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MJDialogComponent } from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

/** Entity category searchable in the Global Quick Jump modal. */
export type CollabQuickJumpCategory = 'space' | 'file' | 'conversation';

/** One ranked search result returned by Global Quick Jump. */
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
}

interface RankedQuickJumpEntry {
  item: CollabQuickJumpResult;
  score: number;
}

const CATEGORY_ORDER: Record<CollabQuickJumpCategory, number> = {
  space: 0,
  conversation: 1,
  file: 2,
};

@Component({
  selector: 'mjc-quick-jump-dialog',
  standalone: true,
  imports: [FormsModule, MJDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (Visible) {
      <mj-dialog
        [Visible]="true"
        AriaLabel="Quick jump and search"
        [Width]="'min(580px, calc(100vw - 24px))'"
        [Closeable]="true"
        (Close)="OnClose()"
      >
        <div class="qj-body" data-testid="quick-jump-dialog">
          <div class="qj-search-row">
            <i class="fa-solid fa-magnifying-glass qj-search-ic" aria-hidden="true"></i>
            <input
              #searchInput
              type="text"
              class="qj-input"
              data-autofocus
              data-testid="quick-jump-input"
              aria-label="Search spaces, files, and conversations"
              [attr.aria-controls]="'mjc-quick-jump-listbox'"
              [attr.aria-activedescendant]="ActiveOptionId"
              [placeholder]="Placeholder"
              [ngModel]="Query"
              (ngModelChange)="OnQueryChange($event)"
              (keydown)="OnInputKeyDown($event)"
            />
            <span class="kbd-hint" aria-hidden="true">⌘K</span>
          </div>

          <div
            id="mjc-quick-jump-listbox"
            class="qj-results"
            role="listbox"
            aria-label="Quick jump results"
            data-testid="quick-jump-results"
          >
            @if (RankedResults.length === 0) {
              <div class="qj-empty" data-testid="quick-jump-empty">
                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                <span>No spaces, files, or conversations match "{{ Query.trim() }}".</span>
              </div>
            } @else {
              @for (item of RankedResults; track item.id; let i = $index) {
                <button
                  type="button"
                  role="option"
                  id="mjc-qj-opt-{{ i }}"
                  class="qj-row"
                  [class.active]="i === ActiveIndex"
                  [attr.aria-selected]="i === ActiveIndex"
                  [attr.data-testid]="'quick-jump-result-' + item.id"
                  (mouseenter)="SetActiveIndex(i)"
                  (click)="SelectResult(item)"
                >
                  <span class="qj-ic" [class]="item.category" aria-hidden="true">
                    <i [class]="ResolveIcon(item)"></i>
                  </span>
                  <span class="qj-copy">
                    <span class="qj-title-row">
                      <span class="qj-title">{{ item.title }}</span>
                      @if (item.isSealed) {
                        <span class="qj-tag sealed">Sealed</span>
                      } @else if (item.band === 'Team') {
                        <span class="qj-tag team">Team</span>
                      }
                    </span>
                    <span class="qj-meta">
                      <span class="qj-cat-label">{{ CategoryLabel(item.category) }}</span>
                      @if (item.spaceName && item.category !== 'space') {
                        <span class="dotsep" aria-hidden="true"></span>
                        <span>{{ item.spaceName }}</span>
                      }
                      @if (item.subtitle) {
                        <span class="dotsep" aria-hidden="true"></span>
                        <span>{{ item.subtitle }}</span>
                      }
                    </span>
                  </span>
                  @if (item.updatedLabel) {
                    <span class="qj-time">{{ item.updatedLabel }}</span>
                  }
                </button>
              }
            }
          </div>

          <div class="qj-footer">
            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
            <span><kbd>↵</kbd> Open</span>
            <span><kbd>Esc</kbd> Close</span>
          </div>
        </div>
      </mj-dialog>
    }
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: contents;
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
        line-height: var(--mjc-line-height);
      }

      .qj-body {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .qj-search-row {
        position: relative;
        display: flex;
        align-items: center;
      }

      .qj-search-ic {
        position: absolute;
        left: 12px;
        font-size: 14px;
        color: var(--mj-text-muted);
        pointer-events: none;
      }

      .qj-input {
        width: 100%;
        height: 40px;
        padding: 0 54px 0 36px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
        font-family: inherit;
        font-size: 14px;
        box-sizing: border-box;
      }

      .qj-input:focus {
        outline: none;
        border-color: var(--mj-border-focus);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--mj-brand-primary) 15%, transparent);
      }

      .kbd-hint {
        position: absolute;
        right: 10px;
        padding: 2px 6px;
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-muted);
        font-family: var(--mj-font-family-mono);
        font-size: 11px;
        font-weight: 600;
      }

      .qj-results {
        max-height: 360px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }

      .qj-row {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 10px;
        border-radius: var(--mj-radius-md);
        border: 1px solid transparent;
        background: transparent;
        color: var(--mj-text-primary);
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        box-sizing: border-box;
      }

      .qj-row:hover,
      .qj-row.active {
        background: color-mix(in srgb, var(--mj-brand-primary) 9%, transparent);
        border-color: color-mix(in srgb, var(--mj-brand-primary) 24%, transparent);
      }

      .qj-ic {
        width: 30px;
        height: 30px;
        border-radius: var(--mj-radius-md);
        display: grid;
        place-items: center;
        font-size: 12.5px;
        flex: none;
      }

      .qj-ic.space {
        background: color-mix(in srgb, var(--mj-brand-primary) 12%, transparent);
        color: var(--mj-brand-primary);
      }

      .qj-ic.file {
        background: var(--mjc-shared-bg);
        color: var(--mjc-shared-strong);
      }

      .qj-ic.conversation {
        background: var(--mjc-private-bg);
        color: var(--mjc-private-strong);
      }

      .qj-copy {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .qj-title-row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }

      .qj-title {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--mj-text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .qj-tag {
        display: inline-flex;
        align-items: center;
        height: 18px;
        padding: 0 6px;
        border-radius: var(--mj-radius-full);
        font-size: 10.5px;
        font-weight: 700;
        flex: none;
      }

      .qj-tag.sealed {
        background: var(--mjc-private-bg);
        border: 1px solid var(--mjc-private-border);
        color: var(--mjc-private-strong);
      }

      .qj-tag.team {
        background: var(--mjc-team-bg);
        border: 1px solid var(--mjc-team-border);
        color: var(--mjc-team-strong);
      }

      .qj-meta {
        font-size: 11.5px;
        color: var(--mj-text-muted);
        display: flex;
        align-items: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .qj-cat-label {
        font-weight: 600;
        color: var(--mj-text-secondary);
      }

      .dotsep {
        width: 3px;
        height: 3px;
        border-radius: var(--mj-radius-full);
        background: var(--mj-text-disabled);
        display: inline-block;
        margin: 0 6px;
      }

      .qj-time {
        font-size: 11px;
        color: var(--mj-text-muted);
        flex: none;
      }

      .qj-empty {
        padding: 28px 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        color: var(--mj-text-muted);
        font-size: 13px;
        text-align: center;
      }

      .qj-footer {
        display: flex;
        align-items: center;
        gap: 14px;
        padding-top: 8px;
        border-top: 1px solid var(--mj-border-subtle);
        font-size: 11.5px;
        color: var(--mj-text-muted);
      }

      .qj-footer kbd {
        display: inline-block;
        padding: 1px 5px;
        margin-right: 3px;
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
        font-family: var(--mj-font-family-mono);
        font-size: 10.5px;
        color: var(--mj-text-secondary);
      }
    `,
  ],
})
export class CollabQuickJumpDialogComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private visible = false;

  @ViewChild('searchInput') public SearchInputRef?: ElementRef<HTMLInputElement>;

  @Input()
  public set Visible(value: boolean) {
    const changed = this.visible !== value;
    this.visible = value;
    if (changed && value) {
      this.Query = '';
      this.ActiveIndex = 0;
      Promise.resolve().then(() => {
        this.SearchInputRef?.nativeElement.focus();
      });
    }
    this.cdr.markForCheck();
  }

  public get Visible(): boolean {
    return this.visible;
  }

  @Input() public Items: readonly CollabQuickJumpResult[] = [];
  @Input() public Placeholder = 'Jump to a space, file, or conversation…';
  @Input() public EnableGlobalShortcut = true;

  @Output() public ResultSelected = new EventEmitter<CollabQuickJumpResult>();
  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public OpenRequested = new EventEmitter<void>();

  public Query = '';
  public ActiveIndex = 0;

  public get ActiveOptionId(): string | null {
    const results = this.RankedResults;
    if (results.length === 0 || this.ActiveIndex < 0 || this.ActiveIndex >= results.length) {
      return null;
    }
    return `mjc-qj-opt-${this.ActiveIndex}`;
  }

  public get RankedResults(): CollabQuickJumpResult[] {
    const normalized = this.Query.trim().toLowerCase();
    if (!normalized) {
      return [...this.Items].sort((a, b) => {
        const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
        if (catDiff !== 0) {
          return catDiff;
        }
        return a.title.localeCompare(b.title);
      });
    }

    const scored: RankedQuickJumpEntry[] = [];
    for (const item of this.Items) {
      const score = this.ScoreItem(item, normalized);
      if (score > 0) {
        scored.push({ item, score });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      const catDiff = CATEGORY_ORDER[a.item.category] - CATEGORY_ORDER[b.item.category];
      if (catDiff !== 0) {
        return catDiff;
      }
      return a.item.title.localeCompare(b.item.title);
    });

    return scored.map((entry) => entry.item);
  }

  public ResolveIcon(item: CollabQuickJumpResult): string {
    if (item.iconClass) {
      return item.iconClass;
    }
    switch (item.category) {
      case 'space':
        return 'fa-solid fa-layer-group';
      case 'file':
        return 'fa-regular fa-file-lines';
      case 'conversation':
        return 'fa-regular fa-comments';
    }
  }

  public CategoryLabel(category: CollabQuickJumpCategory): string {
    switch (category) {
      case 'space':
        return 'Space';
      case 'file':
        return 'File';
      case 'conversation':
        return 'Conversation';
    }
  }

  public OnQueryChange(query: string): void {
    this.Query = query;
    this.ActiveIndex = 0;
    this.cdr.markForCheck();
  }

  public SetActiveIndex(index: number): void {
    this.ActiveIndex = index;
    this.cdr.markForCheck();
  }

  public OnInputKeyDown(event: KeyboardEvent): void {
    const results = this.RankedResults;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length > 0) {
        this.ActiveIndex = (this.ActiveIndex + 1) % results.length;
        this.cdr.markForCheck();
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        this.ActiveIndex = (this.ActiveIndex - 1 + results.length) % results.length;
        this.cdr.markForCheck();
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[this.ActiveIndex] ?? results[0];
      if (target) {
        this.SelectResult(target);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.OnClose();
    }
  }

  public SelectResult(item: CollabQuickJumpResult): void {
    this.ResultSelected.emit(item);
    this.CloseRequested.emit();
  }

  public OnClose(): void {
    this.CloseRequested.emit();
  }

  @HostListener('document:keydown', ['$event'])
  public onDocumentKeyDown(event: KeyboardEvent): void {
    if (!this.EnableGlobalShortcut) {
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (this.Visible) {
        this.CloseRequested.emit();
      } else {
        this.OpenRequested.emit();
      }
    }
  }

  private ScoreItem(item: CollabQuickJumpResult, query: string): number {
    const title = item.title.toLowerCase();
    const spaceName = (item.spaceName ?? '').toLowerCase();
    const subtitle = (item.subtitle ?? '').toLowerCase();

    if (title === query) {
      return 100;
    }
    if (title.startsWith(query)) {
      return 80;
    }
    if (title.includes(query)) {
      return 60;
    }
    if (spaceName.includes(query)) {
      return 40;
    }
    if (subtitle.includes(query)) {
      return 25;
    }
    return 0;
  }
}

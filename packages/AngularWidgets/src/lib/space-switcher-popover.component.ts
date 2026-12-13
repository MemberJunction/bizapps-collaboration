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
import { UUIDsEqual } from '@memberjunction/global';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

/** One space entry rendered inside the Space Switcher popover. */
export interface CollabSpaceSwitcherItem {
  id: string;
  name: string;
  parentId?: string | null;
  level?: 0 | 1 | 2;
  iconClass?: string;
  color?: string;
  imageUrl?: string | null;
  isStarred?: boolean;
  hasActivity?: boolean;
  unreadCount?: number;
  isSealed?: boolean;
  status?: 'Active' | 'Paused' | 'Closed' | string;
  spaceType?: string;
}

@Component({
  selector: 'mjc-space-switcher-popover',
  standalone: true,
  imports: [FormsModule, MJButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="switcher-wrap">
      <button
        type="button"
        class="switcher-trigger"
        data-testid="space-switcher-trigger"
        aria-haspopup="dialog"
        [attr.aria-expanded]="IsOpen"
        aria-label="Switch space"
        (click)="TogglePopover($event)"
      >
        <i class="fa-solid fa-layer-group trigger-ic" aria-hidden="true"></i>
        <span class="trigger-name">{{ ResolvedCurrentSpaceName }}</span>
        <i class="fa-solid fa-chevron-down trigger-chev" aria-hidden="true"></i>
      </button>

      @if (IsOpen) {
        <div
          class="switcher-popover"
          role="dialog"
          aria-label="Switch space"
          data-testid="space-switcher-popover"
        >
          @if (ShowNeedsShortcut) {
            <div class="needs-shortcut-wrap">
              <button
                type="button"
                class="needs-pill"
                data-testid="switcher-needs-shortcut"
                (click)="OnNeedsShortcut()"
              >
                <span class="needs-pill-left">
                  <i class="fa-solid fa-bolt" aria-hidden="true"></i>
                  <span>Needs you across spaces</span>
                </span>
                <span class="needs-count" data-testid="switcher-needs-count">{{ NeedsCount }}</span>
              </button>
            </div>
          }

          <div class="filter-wrap">
            <i class="fa-solid fa-magnifying-glass filter-ic" aria-hidden="true"></i>
            <input
              #filterInput
              type="text"
              class="filter-input"
              data-testid="switcher-filter-input"
              aria-label="Find a space"
              [placeholder]="FilterPlaceholder"
              [ngModel]="FilterQuery"
              (ngModelChange)="OnFilterQueryChange($event)"
            />
          </div>

          <div class="popover-scroll">
            @if (FilteredStarredSpaces.length > 0) {
              <div class="section-block" data-testid="switcher-starred-section">
                <div class="section-label">Starred</div>
                <ul class="space-list" role="list">
                  @for (space of FilteredStarredSpaces; track space.id) {
                    <li>
                      <button
                        type="button"
                        class="space-row"
                        [class.active]="IsCurrentSpace(space.id)"
                        [attr.data-testid]="'switcher-starred-' + space.id"
                        (click)="OnSelectSpace(space.id)"
                      >
                        <i class="fa-solid fa-star star-ic" aria-hidden="true"></i>
                        <span class="space-name">{{ space.name }}</span>
                        @if (space.isSealed) {
                          <span class="badge sealed" title="Sealed space">
                            <i class="fa-solid fa-eye-slash" aria-hidden="true"></i>
                          </span>
                        }
                        @if (space.status === 'Paused') {
                          <span class="badge paused">Paused</span>
                        } @else if (space.status === 'Closed') {
                          <span class="badge closed">Closed</span>
                        }
                        @if (HasActivityDot(space)) {
                          <span class="activity-dot" aria-label="Unread activity"></span>
                        }
                      </button>
                    </li>
                  }
                </ul>
              </div>
            }

            <div class="section-block" data-testid="switcher-all-section">
              <div class="section-label" data-testid="switcher-all-label">
                All spaces ({{ FilteredAllSpaces.length }})
              </div>

              @if (FilteredAllSpaces.length === 0) {
                <div class="empty-msg" data-testid="switcher-empty">
                  No spaces match "{{ FilterQuery.trim() }}".
                </div>
              } @else {
                <ul class="space-list" role="list">
                  @for (space of FilteredAllSpaces; track space.id) {
                    <li>
                      <button
                        type="button"
                        class="space-row"
                        [class.active]="IsCurrentSpace(space.id)"
                        [class.level-1]="space.level === 1"
                        [class.level-2]="space.level === 2"
                        [attr.data-testid]="'switcher-space-' + space.id"
                        (click)="OnSelectSpace(space.id)"
                      >
                        <i [class]="space.iconClass || 'fa-solid fa-compass'" class="space-ic" aria-hidden="true"></i>
                        <span class="space-name">{{ space.name }}</span>
                        @if (space.isSealed) {
                          <span class="badge sealed" [attr.data-testid]="'switcher-sealed-' + space.id" title="Sealed space">
                            <i class="fa-solid fa-eye-slash" aria-hidden="true"></i>
                            <span>Sealed</span>
                          </span>
                        }
                        @if (space.status === 'Paused') {
                          <span class="badge paused" [attr.data-testid]="'switcher-status-' + space.id">Paused</span>
                        } @else if (space.status === 'Closed') {
                          <span class="badge closed" [attr.data-testid]="'switcher-status-' + space.id">Closed</span>
                        }
                        @if (HasActivityDot(space)) {
                          <span class="activity-dot" [attr.data-testid]="'switcher-activity-' + space.id" aria-label="Unread activity"></span>
                        }
                      </button>
                    </li>
                  }
                </ul>
              }
            </div>
          </div>

          <div class="popover-footer">
            @if (HasHome) {
              <button
                type="button"
                mjButton
                Variant="flat"
                Size="sm"
                data-testid="switcher-home-btn"
                (click)="OnHome()"
              >
                <i class="fa-solid fa-house" aria-hidden="true"></i>
                <span>Home</span>
              </button>
            }
            @if (CanCreateSpace) {
              <button
                type="button"
                mjButton
                Variant="outline"
                Size="sm"
                data-testid="switcher-new-space-btn"
                (click)="OnNewSpace()"
              >
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
                <span>New space</span>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: inline-block;
        position: relative;
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
        line-height: var(--mjc-line-height);
      }

      .switcher-wrap {
        position: relative;
        display: inline-flex;
      }

      .switcher-trigger {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 32px;
        max-width: 240px;
        padding: 0 11px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 0.14s ease, border-color 0.14s ease;
      }

      .switcher-trigger:hover {
        background: var(--mj-bg-surface-hover);
        border-color: var(--mj-border-strong);
      }

      .trigger-ic {
        font-size: 12px;
        color: var(--mj-brand-primary);
        flex: none;
      }

      .trigger-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .trigger-chev {
        font-size: 10px;
        color: var(--mj-text-muted);
        flex: none;
      }

      .switcher-popover {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        width: min(340px, calc(100vw - 24px));
        max-width: 340px;
        background: var(--mj-bg-surface-elevated);
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-lg);
        box-shadow: var(--mj-shadow-lg);
        z-index: 60;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }

      .needs-shortcut-wrap {
        padding: 10px 10px 6px;
      }

      .needs-pill {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 11px;
        border-radius: var(--mj-radius-md);
        border: 1px solid color-mix(in srgb, var(--mj-brand-primary) 30%, transparent);
        background: color-mix(in srgb, var(--mj-brand-primary) 11%, transparent);
        color: var(--mj-brand-primary);
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        transition: background-color 0.14s ease;
      }

      .needs-pill:hover {
        background: color-mix(in srgb, var(--mj-brand-primary) 17%, transparent);
      }

      .needs-pill-left {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }

      .needs-count {
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        border-radius: var(--mj-radius-full);
        background: var(--mj-brand-primary);
        color: var(--mj-brand-on-primary);
        font-size: 11px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .filter-wrap {
        position: relative;
        padding: 8px 10px;
        border-bottom: 1px solid var(--mj-border-subtle);
      }

      .filter-ic {
        position: absolute;
        left: 20px;
        top: 50%;
        transform: translateY(-50%);
        font-size: 12px;
        color: var(--mj-text-muted);
        pointer-events: none;
      }

      .filter-input {
        width: 100%;
        height: 32px;
        padding: 0 10px 0 30px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
        font-family: inherit;
        font-size: 12.5px;
        box-sizing: border-box;
      }

      .filter-input:focus {
        outline: none;
        border-color: var(--mj-border-focus);
      }

      .popover-scroll {
        max-height: 340px;
        overflow-y: auto;
        padding: 6px 8px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .section-block {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .section-label {
        padding: 2px 6px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--mj-text-muted);
      }

      .space-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .space-row {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 8px;
        border-radius: var(--mj-radius-md);
        border: 1px solid transparent;
        background: transparent;
        color: var(--mj-text-primary);
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        box-sizing: border-box;
      }

      .space-row:hover {
        background: var(--mj-bg-surface-hover);
      }

      .space-row.active {
        background: color-mix(in srgb, var(--mj-brand-primary) 10%, transparent);
        border-color: color-mix(in srgb, var(--mj-brand-primary) 26%, transparent);
        font-weight: 700;
      }

      .space-row.level-1 {
        padding-left: 22px;
      }

      .space-row.level-2 {
        padding-left: 36px;
      }

      .space-ic {
        font-size: 12px;
        color: var(--mj-text-muted);
        width: 14px;
        text-align: center;
        flex: none;
      }

      .star-ic {
        font-size: 11.5px;
        color: var(--mj-status-warning);
        flex: none;
      }

      .space-name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 18px;
        padding: 0 6px;
        border-radius: var(--mj-radius-full);
        font-size: 10.5px;
        font-weight: 700;
        flex: none;
      }

      .badge.sealed {
        background: var(--mjc-private-bg);
        border: 1px solid var(--mjc-private-border);
        color: var(--mjc-private-strong);
      }

      .badge.paused {
        background: var(--mj-status-warning-bg);
        border: 1px solid var(--mj-status-warning-border);
        color: var(--mj-status-warning-text);
      }

      .badge.closed {
        background: var(--mj-bg-surface-sunken);
        border: 1px solid var(--mj-border-default);
        color: var(--mj-text-muted);
      }

      .activity-dot {
        width: 7px;
        height: 7px;
        border-radius: var(--mj-radius-full);
        background: var(--mj-brand-primary);
        flex: none;
      }

      .empty-msg {
        padding: 16px 8px;
        text-align: center;
        font-size: 12.5px;
        color: var(--mj-text-muted);
      }

      .popover-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-top: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
      }
    `,
  ],
})
export class CollabSpaceSwitcherPopoverComponent {
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly cdr = inject(ChangeDetectorRef);

  @ViewChild('filterInput') public FilterInputRef?: ElementRef<HTMLInputElement>;

  @Input() public Spaces: readonly CollabSpaceSwitcherItem[] = [];
  @Input() public CurrentSpaceId: string | null = null;
  @Input() public CurrentSpaceName = 'Spaces';
  @Input() public HasHome = true;
  @Input() public NeedsCount = 0;
  @Input() public CanCreateSpace = false;
  @Input() public IsOpen = false;

  @Output() public SpaceSelected = new EventEmitter<string>();
  @Output() public HomeRequested = new EventEmitter<void>();
  @Output() public NeedsRequested = new EventEmitter<void>();
  @Output() public NewSpaceRequested = new EventEmitter<void>();
  @Output() public OpenChanged = new EventEmitter<boolean>();

  public FilterQuery = '';

  public get ShowNeedsShortcut(): boolean {
    return this.HasHome && this.NeedsCount > 0;
  }

  public get FilterPlaceholder(): string {
    return `Find a space (${this.Spaces.length})…`;
  }

  public get ResolvedCurrentSpaceName(): string {
    if (this.CurrentSpaceId) {
      const match = this.Spaces.find((s) => UUIDsEqual(s.id, this.CurrentSpaceId));
      if (match) {
        return match.name;
      }
    }
    return this.CurrentSpaceName || 'Spaces';
  }

  public get FilteredAllSpaces(): CollabSpaceSwitcherItem[] {
    const query = this.FilterQuery.trim().toLowerCase();
    if (!query) {
      return [...this.Spaces];
    }
    return this.Spaces.filter(
      (s) =>
        s.name.toLowerCase().includes(query) ||
        (s.spaceType ? s.spaceType.toLowerCase().includes(query) : false),
    );
  }

  public get FilteredStarredSpaces(): CollabSpaceSwitcherItem[] {
    return this.FilteredAllSpaces.filter((s) => Boolean(s.isStarred));
  }

  public IsCurrentSpace(spaceId: string): boolean {
    return Boolean(this.CurrentSpaceId && UUIDsEqual(spaceId, this.CurrentSpaceId));
  }

  public HasActivityDot(space: CollabSpaceSwitcherItem): boolean {
    return Boolean(space.hasActivity || (space.unreadCount ?? 0) > 0);
  }

  public TogglePopover(event?: Event): void {
    event?.stopPropagation();
    const next = !this.IsOpen;
    this.SetOpen(next);
    if (next) {
      this.FilterQuery = '';
      Promise.resolve().then(() => {
        this.FilterInputRef?.nativeElement.focus();
      });
    }
  }

  public ClosePopover(): void {
    if (this.IsOpen) {
      this.SetOpen(false);
    }
  }

  public OnSelectSpace(spaceId: string): void {
    this.SpaceSelected.emit(spaceId);
    this.ClosePopover();
  }

  public OnFilterQueryChange(query: string): void {
    this.FilterQuery = query;
    this.cdr.markForCheck();
  }

  public OnNeedsShortcut(): void {
    this.NeedsRequested.emit();
    this.ClosePopover();
  }

  public OnHome(): void {
    this.HomeRequested.emit();
    this.ClosePopover();
  }

  public OnNewSpace(): void {
    this.NewSpaceRequested.emit();
    this.ClosePopover();
  }

  @HostListener('document:click', ['$event'])
  public onDocumentClick(event: MouseEvent): void {
    if (!this.IsOpen) {
      return;
    }
    const target = event.target as Node | null;
    if (target && !this.hostRef.nativeElement.contains(target)) {
      this.SetOpen(false);
    }
  }

  @HostListener('document:keydown.escape')
  public onEscapeKey(): void {
    this.ClosePopover();
  }

  private SetOpen(next: boolean): void {
    this.IsOpen = next;
    this.OpenChanged.emit(next);
    this.cdr.markForCheck();
  }
}

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  inject,
} from '@angular/core';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

/** Supported email notification cadence options displayed in the bell status bar. */
export type CollabBellEmailCadence = 'instant' | 'daily' | 'weekly' | 'off';

/** One cross-space Needs You item shown inside the Notifications bell popover. */
export interface CollabBellNotificationItem {
  id: string;
  spaceId: string;
  spaceName: string;
  view: string;
  itemId: string;
  title: string;
  subtitle: string;
  timestamp?: string;
  variant?: 'blue' | 'warn' | 'red';
  iconClass?: string;
  isUnread?: boolean;
  /** Optional explicit ranking ordinal (lower numbers appear first). */
  rank?: number;
}

/** Summary of active notification cadence and per-space/per-task opt-in counts. */
export interface CollabBellStatusSummary {
  emailEnabled: boolean;
  emailCadence: CollabBellEmailCadence;
  optedInSpaceCount: number;
  optedInTaskCount: number;
}

/** Emitted when the user clicks a ranked item inside the Notifications bell popover. */
export interface CollabBellItemSelection {
  spaceId: string;
  view: string;
  itemId: string;
}

// Dec 11 UX spec caps the bell popover preview at the top 7 ranked cross-space Needs You items.
const MAX_VISIBLE_BELL_ITEMS = 7;

@Component({
  selector: 'mjc-notifications-bell-popover',
  standalone: true,
  imports: [MJButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bell-wrap">
      <button
        type="button"
        mjButton
        Variant="icon"
        Size="sm"
        class="bell-trigger"
        data-testid="bell-trigger"
        AriaLabel="Notifications"
        aria-haspopup="dialog"
        [attr.aria-expanded]="IsOpen"
        [title]="ShowUnreadDot ? 'Notifications (' + EffectiveUnreadCount + ' unread)' : 'Notifications'"
        (click)="TogglePopover($event)"
      >
        <i class="fa-regular fa-bell" aria-hidden="true"></i>
        @if (ShowUnreadDot) {
          <span class="unread-dot" data-testid="bell-unread-dot" aria-hidden="true"></span>
        }
      </button>

      @if (IsOpen) {
        <div
          class="bell-popover"
          role="dialog"
          aria-label="Notifications"
          data-testid="bell-popover"
        >
          <div class="pop-header">
            <div class="pop-title-group">
              <span class="pop-title">Notifications</span>
              @if (EffectiveUnreadCount > 0) {
                <span class="unread-pill" data-testid="bell-unread-pill">{{ EffectiveUnreadCount }}</span>
              }
            </div>
            <button
              type="button"
              mjButton
              Variant="flat"
              Size="sm"
              data-testid="bell-mark-all-read"
              [Disabled]="!GlobalNotify || EffectiveUnreadCount === 0"
              (click)="OnMarkAllRead()"
            >
              Mark all read
            </button>
          </div>

          <div class="status-bar" data-testid="bell-status-bar">
            <span class="status-cadence">
              <i
                [class]="GlobalNotify ? (IsEmailActive ? 'fa-regular fa-envelope' : 'fa-regular fa-bell') : 'fa-regular fa-bell-slash'"
                aria-hidden="true"
              ></i>
              <span>{{ StatusBarLabel }}</span>
            </span>
            @if (GlobalNotify) {
              <span class="status-counts" data-testid="bell-status-counts">
                {{ StatusSummary.optedInSpaceCount }} {{ StatusSummary.optedInSpaceCount === 1 ? 'space' : 'spaces' }}
                · {{ StatusSummary.optedInTaskCount }} {{ StatusSummary.optedInTaskCount === 1 ? 'task' : 'tasks' }}
              </span>
            }
          </div>

          <div class="pop-body">
            @if (!GlobalNotify) {
              <div class="state-box paused" data-testid="bell-paused-state">
                <i class="fa-regular fa-bell-slash state-ic" aria-hidden="true"></i>
                <div class="state-title">Notifications are paused</div>
                <div class="state-sub">
                  Turn Collaboration notifications back on to receive Needs you alerts and email summaries.
                </div>
              </div>
            } @else if (VisibleItems.length === 0) {
              <div class="state-box empty" data-testid="bell-empty-state">
                <i class="fa-regular fa-circle-check state-ic ok" aria-hidden="true"></i>
                <div class="state-title">All caught up</div>
                <div class="state-sub">No cross-space Needs you items right now.</div>
              </div>
            } @else {
              <ul class="item-list" role="list" data-testid="bell-item-list">
                @for (item of VisibleItems; track item.id) {
                  <li>
                    <button
                      type="button"
                      class="notif-row"
                      [class.unread]="item.isUnread && !AllMarkedRead"
                      data-testid="bell-item"
                      (click)="OnSelectItem(item)"
                    >
                      <span class="item-ic" [class]="item.variant || 'blue'" aria-hidden="true">
                        <i [class]="item.iconClass || 'fa-solid fa-bell'"></i>
                      </span>
                      <span class="item-copy">
                        <span class="item-top">
                          <span class="item-title">{{ item.title }}</span>
                          @if (item.timestamp) {
                            <span class="item-time">{{ item.timestamp }}</span>
                          }
                        </span>
                        <span class="item-sub">{{ item.subtitle }}</span>
                        <span class="item-space">{{ item.spaceName }}</span>
                      </span>
                    </button>
                  </li>
                }
              </ul>
            }
          </div>

          <div class="pop-footer">
            <button
              type="button"
              class="footer-link"
              data-testid="bell-open-all-needs"
              (click)="OnOpenAllNeeds()"
            >
              All Needs you
            </button>
            <button
              type="button"
              class="footer-link"
              data-testid="bell-open-email-settings"
              (click)="OnOpenEmailSettings()"
            >
              Email &amp; alert settings…
            </button>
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

      .bell-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
      }

      .bell-trigger {
        position: relative;
      }

      .unread-dot {
        position: absolute;
        top: 5px;
        right: 5px;
        width: 8px;
        height: 8px;
        border-radius: var(--mj-radius-full);
        background: var(--mjc-danger);
        border: 1.5px solid var(--mj-bg-surface);
        pointer-events: none;
      }

      .bell-popover {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;
        width: min(370px, calc(100vw - 24px));
        max-width: 370px;
        background: var(--mj-bg-surface-elevated);
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-lg);
        box-shadow: var(--mj-shadow-lg);
        z-index: 60;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }

      .pop-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 12px 14px 10px;
        border-bottom: 1px solid var(--mj-border-subtle);
      }

      .pop-title-group {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      .pop-title {
        font-size: 14px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .unread-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        border-radius: var(--mj-radius-full);
        background: var(--mjc-danger-bg);
        border: 1px solid var(--mjc-danger-border);
        color: var(--mj-status-error-text);
        font-size: 11px;
        font-weight: 700;
      }

      .status-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 8px 14px;
        background: var(--mj-bg-surface-sunken);
        border-bottom: 1px solid var(--mj-border-subtle);
        font-size: 11.5px;
        color: var(--mj-text-secondary);
      }

      .status-cadence {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-weight: 600;
        color: var(--mj-text-primary);
      }

      .status-counts {
        color: var(--mj-text-muted);
        white-space: nowrap;
      }

      .pop-body {
        max-height: 360px;
        overflow-y: auto;
      }

      .item-list {
        list-style: none;
        margin: 0;
        padding: 6px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .notif-row {
        width: 100%;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 9px 10px;
        border: 1px solid transparent;
        border-radius: var(--mj-radius-md);
        background: transparent;
        text-align: left;
        cursor: pointer;
        font-family: inherit;
        color: var(--mj-text-primary);
        transition: background-color 0.14s ease, border-color 0.14s ease;
      }

      .notif-row:hover {
        background: var(--mj-bg-surface-hover);
      }

      .notif-row.unread {
        background: color-mix(in srgb, var(--mj-brand-primary) 6%, transparent);
        border-color: color-mix(in srgb, var(--mj-brand-primary) 18%, transparent);
      }

      .item-ic {
        width: 28px;
        height: 28px;
        border-radius: var(--mj-radius-md);
        display: grid;
        place-items: center;
        font-size: 12px;
        flex: none;
        margin-top: 1px;
      }

      .item-ic.blue {
        background: color-mix(in srgb, var(--mj-brand-primary) 12%, transparent);
        color: var(--mj-brand-primary);
      }

      .item-ic.warn {
        background: var(--mj-status-warning-bg);
        color: var(--mj-status-warning-text);
      }

      .item-ic.red {
        background: var(--mjc-danger-bg);
        color: var(--mj-status-error-text);
      }

      .item-copy {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .item-top {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }

      .item-title {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--mj-text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .item-time {
        font-size: 11px;
        color: var(--mj-text-muted);
        flex: none;
      }

      .item-sub {
        font-size: 12px;
        color: var(--mj-text-secondary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .item-space {
        font-size: 11px;
        color: var(--mj-text-muted);
        font-weight: 500;
      }

      .state-box {
        padding: 28px 20px;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
      }

      .state-ic {
        font-size: 22px;
        color: var(--mj-text-muted);
        margin-bottom: 2px;
      }

      .state-ic.ok {
        color: var(--mjc-ok);
      }

      .state-title {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--mj-text-primary);
      }

      .state-sub {
        font-size: 12px;
        color: var(--mj-text-muted);
        max-width: 280px;
      }

      .pop-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 14px;
        border-top: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
      }

      .footer-link {
        border: 0;
        background: transparent;
        padding: 2px 4px;
        border-radius: var(--mj-radius-sm);
        color: var(--mj-text-link);
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      .footer-link:hover {
        color: var(--mj-text-link-hover);
        text-decoration: underline;
      }
    `,
  ],
})
export class CollabNotificationsBellPopoverComponent {
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  private readonly cdr = inject(ChangeDetectorRef);

  @Input() public GlobalNotify = true;
  @Input() public UnreadCount = 0;
  @Input() public AllMarkedRead = false;
  @Input() public Items: readonly CollabBellNotificationItem[] = [];
  @Input() public StatusSummary: CollabBellStatusSummary = {
    emailEnabled: true,
    emailCadence: 'daily',
    optedInSpaceCount: 0,
    optedInTaskCount: 0,
  };
  @Input() public IsOpen = false;

  @Output() public ItemSelected = new EventEmitter<CollabBellItemSelection>();
  @Output() public MarkAllReadRequested = new EventEmitter<void>();
  @Output() public OpenAllNeeds = new EventEmitter<void>();
  @Output() public OpenEmailSettings = new EventEmitter<void>();
  @Output() public OpenChanged = new EventEmitter<boolean>();

  public get EffectiveUnreadCount(): number {
    if (!this.GlobalNotify || this.AllMarkedRead) {
      return 0;
    }
    return Math.max(0, this.UnreadCount);
  }

  public get ShowUnreadDot(): boolean {
    return this.GlobalNotify && this.UnreadCount > 0 && !this.AllMarkedRead;
  }

  public get IsEmailActive(): boolean {
    return this.GlobalNotify && this.StatusSummary.emailEnabled && this.StatusSummary.emailCadence !== 'off';
  }

  public get StatusBarLabel(): string {
    if (!this.GlobalNotify) {
      return 'Notifications paused';
    }
    if (!this.StatusSummary.emailEnabled || this.StatusSummary.emailCadence === 'off') {
      return 'In-app only (email off)';
    }
    switch (this.StatusSummary.emailCadence) {
      case 'instant':
        return 'Email alerts: Instant';
      case 'daily':
        return 'Email alerts: Daily digest';
      case 'weekly':
        return 'Email alerts: Weekly';
      default:
        return 'In-app only (email off)';
    }
  }

  public get VisibleItems(): CollabBellNotificationItem[] {
    if (!this.GlobalNotify || !this.Items.length) {
      return [];
    }
    const indexed = this.Items.map((item, idx) => ({ item, idx }));
    indexed.sort((a, b) => {
      const rankA = a.item.rank ?? Number.MAX_SAFE_INTEGER;
      const rankB = b.item.rank ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return a.idx - b.idx;
    });
    return indexed.slice(0, MAX_VISIBLE_BELL_ITEMS).map((entry) => entry.item);
  }

  public TogglePopover(event?: Event): void {
    event?.stopPropagation();
    this.SetOpen(!this.IsOpen);
  }

  public ClosePopover(): void {
    if (this.IsOpen) {
      this.SetOpen(false);
    }
  }

  public OnMarkAllRead(): void {
    if (!this.GlobalNotify || this.EffectiveUnreadCount === 0) {
      return;
    }
    this.MarkAllReadRequested.emit();
  }

  public OnSelectItem(item: CollabBellNotificationItem): void {
    this.ItemSelected.emit({
      spaceId: item.spaceId,
      view: item.view,
      itemId: item.itemId,
    });
    this.ClosePopover();
  }

  public OnOpenAllNeeds(): void {
    this.OpenAllNeeds.emit();
    this.ClosePopover();
  }

  public OnOpenEmailSettings(): void {
    this.OpenEmailSettings.emit();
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

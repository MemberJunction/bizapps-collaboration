import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

/** Canonical Unified Inbox URL filtered to Collaboration notifications. */
export const COLLABORATION_UNIFIED_INBOX_URL = '/app/inbox?view=notifications&app=Collaboration';

/** Canonical Unified Inbox query parameters for Collaboration notifications. */
export const COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS = {
  view: 'notifications',
  app: 'Collaboration',
} as const;

/** Emitted when the retired bell shim redirects the user to MJ's Unified Inbox. */
export interface CollabUnifiedInboxRedirectEvent {
  url: string;
  view: 'notifications';
  app: 'Collaboration';
}

/** Supported email notification cadence options (retained for backwards compatibility). */
export type CollabBellEmailCadence = 'instant' | 'daily' | 'weekly' | 'off';

/** One cross-space Needs You item shape (retained for backwards compatibility). */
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

/** Summary of active notification cadence and per-space/per-task opt-in counts (retained for backwards compatibility). */
export interface CollabBellStatusSummary {
  emailEnabled: boolean;
  emailCadence: CollabBellEmailCadence;
  optedInSpaceCount: number;
  optedInTaskCount: number;
}

/** Emitted when a ranked item is selected (retained for backwards compatibility). */
export interface CollabBellItemSelection {
  spaceId: string;
  view: string;
  itemId: string;
}

const MAX_VISIBLE_BELL_ITEMS = 7;

/**
 * @deprecated Use MJ Explorer's Unified Inbox (`/app/inbox?view=notifications&app=Collaboration`)
 * instead of an embedded per-app notifications bell popover. Retained as a backwards-compatible
 * redirect shim: clicking the bell emits {@link OpenUnifiedInbox} and {@link OpenAllNeeds}
 * and renders no embedded popover dropdown.
 */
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
        [attr.data-unified-inbox-url]="UnifiedInboxUrl"
        AriaLabel="Notifications"
        [title]="ShowUnreadDot ? 'Open Collaboration notifications in Unified Inbox (' + EffectiveUnreadCount + ' unread)' : 'Open Collaboration notifications in Unified Inbox'"
        (click)="TogglePopover($event)"
      >
        <i class="fa-regular fa-bell" aria-hidden="true"></i>
        @if (ShowUnreadDot) {
          <span class="unread-dot" data-testid="bell-unread-dot" aria-hidden="true"></span>
        }
      </button>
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
    `,
  ],
})
export class CollabNotificationsBellPopoverComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  public readonly UnifiedInboxUrl = COLLABORATION_UNIFIED_INBOX_URL;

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
  /** Redirect straight to MJ Unified Inbox (`?view=notifications&app=Collaboration`) without opening an embedded popover. */
  @Input() public RedirectToUnifiedInbox = true;

  @Output() public OpenUnifiedInbox = new EventEmitter<CollabUnifiedInboxRedirectEvent>();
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
    if (this.RedirectToUnifiedInbox) {
      this.IsOpen = false;
      this.OpenUnifiedInbox.emit({
        url: COLLABORATION_UNIFIED_INBOX_URL,
        view: COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS.view,
        app: COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS.app,
      });
      this.OpenAllNeeds.emit();
      this.cdr.markForCheck();
      return;
    }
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
    this.OpenUnifiedInbox.emit({
      url: COLLABORATION_UNIFIED_INBOX_URL,
      view: COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS.view,
      app: COLLABORATION_UNIFIED_INBOX_QUERY_PARAMS.app,
    });
    this.OpenAllNeeds.emit();
    this.ClosePopover();
  }

  public OnOpenEmailSettings(): void {
    this.OpenEmailSettings.emit();
    this.ClosePopover();
  }

  private SetOpen(next: boolean): void {
    this.IsOpen = next;
    this.OpenChanged.emit(next);
    this.cdr.markForCheck();
  }
}

import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { type ContactPrivacyMode } from '@mj-biz-apps/collaboration-core';
import {
  MJButtonDirective,
  MJDialogActionsComponent,
  MJDialogComponent,
  MJDropdownComponent,
  MJSwitchComponent,
} from '@memberjunction/ng-ui-components';
import { COLLAB_TOKENS_CSS } from './tokens';

/** Active tab identifier for the full-screen Collaboration User Profile. */
export type CollabProfileTab = 'privacy' | 'notifications' | 'integrations';

/** Email digest / instant cadence setting. */
export type CollabProfileEmailCadence = 'instant' | 'daily' | 'weekly' | 'off';

/** Scope controlling which space events trigger alerts. */
export type CollabProfileNotificationScope = 'opted-in' | 'all';

/** Full user profile, privacy, notification, and calendar sync state. */
export interface CollabUserProfileState {
  displayName: string;
  initials?: string;
  roleLabel?: string;
  email: string;
  phone?: string;
  showEmail: boolean;
  showPhone: boolean;
  hideContactOnMagicLink?: boolean;
  contactPrivacyMode?: ContactPrivacyMode;
  globalNotify: boolean;
  emailEnabled: boolean;
  emailCadence: CollabProfileEmailCadence;
  mobilePushEnabled: boolean;
  notificationScope: CollabProfileNotificationScope;
  outlookSyncEnabled: boolean;
  autoCreateTeamsLinks: boolean;
  connectedAccountEmail?: string;
}

/** One space available for per-space notification opt-in. */
export interface CollabSpaceNotifyOption {
  spaceId: string;
  spaceName: string;
  spaceType?: string;
  iconClass?: string;
  optedIn: boolean;
}

/** One opted-in task that can be muted individually. */
export interface CollabTaskNotifyOption {
  taskId: string;
  taskTitle: string;
  spaceId: string;
  spaceName: string;
  dueLabel?: string;
}

/** Event payload emitted when a space notification opt-in checkbox changes. */
export interface CollabSpaceNotifyToggleEvent {
  spaceId: string;
  optedIn: boolean;
}

/** Event payload emitted when Outlook / Teams calendar sync preferences change. */
export interface CollabCalendarPrefsChangeEvent {
  outlookSyncEnabled: boolean;
  autoCreateTeamsLinks: boolean;
}

interface CadenceDropdownItem {
  value: CollabProfileEmailCadence;
  label: string;
}

interface PrivacyModeDropdownItem {
  value: ContactPrivacyMode;
  label: string;
}

const DEFAULT_PROFILE_STATE: CollabUserProfileState = {
  displayName: '',
  email: '',
  showEmail: true,
  showPhone: true,
  hideContactOnMagicLink: true,
  contactPrivacyMode: 'Inherit',
  globalNotify: true,
  emailEnabled: true,
  emailCadence: 'daily',
  mobilePushEnabled: false,
  notificationScope: 'opted-in',
  outlookSyncEnabled: false,
  autoCreateTeamsLinks: false,
};

const PRIVACY_MODE_OPTIONS: readonly PrivacyModeDropdownItem[] = [
  { value: 'Inherit', label: 'Space default (Inherit)' },
  { value: 'Team Only', label: 'Team members only' },
  { value: 'Private', label: 'Private (hidden from others)' },
];

const CADENCE_OPTIONS: readonly CadenceDropdownItem[] = [
  { value: 'instant', label: 'Instant (as events happen)' },
  { value: 'daily', label: 'Daily digest (8:00 AM)' },
  { value: 'weekly', label: 'Weekly summary (Monday 8:00 AM)' },
  { value: 'off', label: 'Off' },
];

@Component({
  selector: 'mjc-user-profile',
  standalone: true,
  imports: [
    FormsModule,
    MJButtonDirective,
    MJDialogComponent,
    MJDialogActionsComponent,
    MJDropdownComponent,
    MJSwitchComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="profile-shell" data-testid="user-profile-root">
      <header class="profile-header">
        <div class="profile-identity">
          <div class="avatar-badge" aria-hidden="true">{{ DisplayInitials }}</div>
          <div class="identity-copy">
            <h1 class="profile-title">{{ Draft.displayName || 'Your Collaboration Profile' }}</h1>
            <div class="profile-sub">
              <span>{{ Draft.roleLabel || 'Collaboration participant' }}</span>
              @if (Draft.email) {
                <span class="dotsep" aria-hidden="true"></span>
                <span>{{ Draft.email }}</span>
              }
            </div>
          </div>
        </div>
        @if (ShowCloseButton) {
          <button
            type="button"
            mjButton
            Variant="outline"
            Size="sm"
            data-testid="profile-close-btn"
            (click)="CloseRequested.emit()"
          >
            <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>
            <span>Back</span>
          </button>
        }
      </header>

      <nav class="tab-bar" role="tablist" aria-label="Profile settings sections">
        <button
          type="button"
          role="tab"
          class="tab-btn"
          data-testid="profile-tab-privacy"
          [class.active]="ActiveTab === 'privacy'"
          [attr.aria-selected]="ActiveTab === 'privacy'"
          (click)="SelectTab('privacy')"
        >
          <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
          <span>Profile &amp; Privacy</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tab-btn"
          data-testid="profile-tab-notifications"
          [class.active]="ActiveTab === 'notifications'"
          [attr.aria-selected]="ActiveTab === 'notifications'"
          (click)="SelectTab('notifications')"
        >
          <i class="fa-regular fa-bell" aria-hidden="true"></i>
          <span>Notifications &amp; Email</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tab-btn"
          data-testid="profile-tab-integrations"
          [class.active]="ActiveTab === 'integrations'"
          [attr.aria-selected]="ActiveTab === 'integrations'"
          (click)="SelectTab('integrations')"
        >
          <i class="fa-regular fa-calendar-check" aria-hidden="true"></i>
          <span>Teams &amp; Outlook</span>
        </button>
      </nav>

      <div class="profile-body">
        @switch (ActiveTab) {
          @case ('privacy') {
            <section class="panel-card" role="tabpanel" aria-label="Profile and Privacy" data-testid="profile-panel-privacy">
              <div class="panel-head">
                <div>
                  <h2 class="panel-title">Contact visibility &amp; privacy</h2>
                  <p class="panel-sub">Choose what contact details other space participants can see.</p>
                </div>
              </div>

              <div class="field-block">
                <label class="field-label" for="mjc-profile-email">Email address</label>
                <div class="email-edit-row">
                  <input
                    id="mjc-profile-email"
                    type="email"
                    class="mj-input email-input"
                    data-testid="profile-email-input"
                    [ngModel]="DraftEmail"
                    (ngModelChange)="OnEmailChange($event)"
                    (blur)="CommitEmailIfChanged()"
                    (keydown.enter)="CommitEmailIfChanged()"
                    placeholder="name@company.com"
                  />
                  <button
                    type="button"
                    mjButton
                    Variant="secondary"
                    Size="sm"
                    data-testid="profile-email-save-btn"
                    [Disabled]="!IsEmailDirty"
                    (click)="CommitEmailIfChanged()"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div class="toggle-list">
                <div class="toggle-row">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-show-email-label">Show my email address</div>
                    <div class="toggle-hint">Turn off to keep all messages inside Collaboration chat</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-show-email-label"
                    data-testid="toggle-show-email"
                    [ngModel]="Draft.showEmail"
                    (ngModelChange)="OnShowEmailChange($event)"
                  />
                </div>

                <div class="toggle-row">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-show-phone-label">Show my phone number</div>
                    <div class="toggle-hint">Opted-out users appear with a disabled phone button</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-show-phone-label"
                    data-testid="toggle-show-phone"
                    [ngModel]="Draft.showPhone"
                    (ngModelChange)="OnShowPhoneChange($event)"
                  />
                </div>

                <div class="toggle-row">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-magic-link-hide-label">Hide contact details on magic-link sign-in</div>
                    <div class="toggle-hint">Keep email and phone hidden when viewing via client magic link</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-magic-link-hide-label"
                    data-testid="toggle-hide-magic-link"
                    [ngModel]="Draft.hideContactOnMagicLink !== false"
                    (ngModelChange)="OnHideContactOnMagicLinkChange($event)"
                  />
                </div>

                <div class="field-row">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-contact-privacy-mode-label">Contact privacy mode</div>
                    <div class="toggle-hint">Controls whether contact details follow space defaults, remain Team-only, or stay private</div>
                  </div>
                  <div class="cadence-control">
                    <mj-dropdown
                      AriaLabelledBy="mjc-contact-privacy-mode-label"
                      data-testid="contact-privacy-mode-dropdown"
                      [Data]="PrivacyModeOptions"
                      TextField="label"
                      ValueField="value"
                      [ValuePrimitive]="true"
                      [ngModel]="Draft.contactPrivacyMode || 'Inherit'"
                      (ngModelChange)="OnContactPrivacyModeChange($event)"
                    />
                  </div>
                </div>
              </div>

              <div class="preview-strip">
                <div class="preview-copy">
                  <div class="preview-title">External participant sign-in experience</div>
                  <div class="preview-sub">
                    See how invited clients can opt out of sharing their email and phone on first magic-link sign-in.
                  </div>
                </div>
                <button
                  type="button"
                  mjButton
                  Variant="outline"
                  Size="sm"
                  data-testid="preview-magic-link-btn"
                  (click)="OpenMagicLinkPreview()"
                >
                  Preview client magic-link opt-out…
                </button>
              </div>
            </section>
          }

          @case ('notifications') {
            <section class="panel-card" role="tabpanel" aria-label="Notifications and Email" data-testid="profile-panel-notifications">
              <div class="panel-head">
                <div>
                  <h2 class="panel-title">Notifications &amp; Email</h2>
                  <p class="panel-sub">Control in-app alerts, email cadence, push notifications, and opt-ins.</p>
                </div>
                <span
                  class="status-chip"
                  [class.on]="IsEmailOn"
                  [class.off]="!IsEmailOn"
                  data-testid="email-status-chip"
                >
                  {{ IsEmailOn ? 'Email ON' : 'Email off' }}
                </span>
              </div>

              <div class="toggle-list">
                <div class="toggle-row master-row">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-global-notify-label">Enable Collaboration notifications</div>
                    <div class="toggle-hint">Master switch for Needs you badges, email alerts, and mobile push</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-global-notify-label"
                    data-testid="toggle-global-notify"
                    [ngModel]="Draft.globalNotify"
                    (ngModelChange)="OnGlobalNotifyChange($event)"
                  />
                </div>

                <div class="toggle-row" [class.disabled-row]="!Draft.globalNotify">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-email-notify-label">Email notifications</div>
                    <div class="toggle-hint">Receive email summaries when items need your review or reply</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-email-notify-label"
                    data-testid="toggle-email-enabled"
                    [Disabled]="!Draft.globalNotify"
                    [ngModel]="Draft.emailEnabled"
                    (ngModelChange)="OnEmailEnabledChange($event)"
                  />
                </div>

                <div class="field-row" [class.disabled-row]="!Draft.globalNotify || !Draft.emailEnabled">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-cadence-label">Email cadence</div>
                    <div class="toggle-hint">Choose how frequently Collaboration delivers email alerts</div>
                  </div>
                  <div class="cadence-control">
                    <mj-dropdown
                      AriaLabelledBy="mjc-cadence-label"
                      data-testid="cadence-dropdown"
                      [Data]="CadenceOptions"
                      TextField="label"
                      ValueField="value"
                      [ValuePrimitive]="true"
                      [Disabled]="!Draft.globalNotify || !Draft.emailEnabled"
                      [ngModel]="Draft.emailCadence"
                      (ngModelChange)="OnCadenceChange($event)"
                    />
                  </div>
                </div>

                <div class="toggle-row" [class.disabled-row]="!Draft.globalNotify">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-push-notify-label">Mobile / phone push alerts</div>
                    <div class="toggle-hint">Send push notifications for mentions and urgent approvals</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-push-notify-label"
                    data-testid="toggle-mobile-push"
                    [Disabled]="!Draft.globalNotify"
                    [ngModel]="Draft.mobilePushEnabled"
                    (ngModelChange)="OnMobilePushChange($event)"
                  />
                </div>
              </div>

              <div class="scope-section" [class.disabled-row]="!Draft.globalNotify">
                <div class="section-heading" id="mjc-scope-heading">Notification scope</div>
                <div class="radio-stack" role="radiogroup" aria-labelledby="mjc-scope-heading">
                  <label class="radio-card" [class.selected]="Draft.notificationScope === 'opted-in'">
                    <input
                      type="radio"
                      name="collabNotificationScope"
                      value="opted-in"
                      data-testid="scope-opted-in"
                      [disabled]="!Draft.globalNotify"
                      [checked]="Draft.notificationScope === 'opted-in'"
                      (change)="OnScopeChange('opted-in')"
                    />
                    <span>Only items needing me + spaces &amp; tasks I opt into</span>
                  </label>
                  <label class="radio-card" [class.selected]="Draft.notificationScope === 'all'">
                    <input
                      type="radio"
                      name="collabNotificationScope"
                      value="all"
                      data-testid="scope-all"
                      [disabled]="!Draft.globalNotify"
                      [checked]="Draft.notificationScope === 'all'"
                      (change)="OnScopeChange('all')"
                    />
                    <span>All activity across my spaces</span>
                  </label>
                </div>
              </div>

              <div class="optin-section">
                <div class="section-heading">Per-Space &amp; Per-Task Opt-In</div>

                <div class="optin-group">
                  <div class="sub-heading">Spaces</div>
                  @if (SpaceOptions.length === 0) {
                    <div class="empty-note">No spaces available for per-space opt-in.</div>
                  } @else {
                    <div class="check-list" data-testid="space-optin-list">
                      @for (space of SpaceOptions; track space.spaceId) {
                        <label class="check-row">
                          <input
                            type="checkbox"
                            class="mj-checkbox"
                            [checked]="space.optedIn"
                            [disabled]="!Draft.globalNotify"
                            [attr.data-testid]="'space-optin-' + space.spaceId"
                            (change)="OnSpaceNotifyToggle(space.spaceId, $event)"
                          />
                          <span class="check-main">
                            <i [class]="space.iconClass || 'fa-solid fa-layer-group'" aria-hidden="true"></i>
                            <span class="check-name">{{ space.spaceName }}</span>
                          </span>
                          @if (space.spaceType) {
                            <span class="meta-pill">{{ space.spaceType }}</span>
                          }
                        </label>
                      }
                    </div>
                  }
                </div>

                <div class="optin-group">
                  <div class="sub-heading">Opted-in tasks</div>
                  @if (OptedInTasks.length === 0) {
                    <div class="empty-note" data-testid="task-optin-empty">No individual tasks opted in.</div>
                  } @else {
                    <div class="task-list" data-testid="task-optin-list">
                      @for (task of OptedInTasks; track task.taskId) {
                        <div class="task-row" [attr.data-testid]="'task-optin-' + task.taskId">
                          <div class="task-copy">
                            <div class="task-title">{{ task.taskTitle }}</div>
                            <div class="task-meta">
                              <span>{{ task.spaceName }}</span>
                              @if (task.dueLabel) {
                                <span class="dotsep" aria-hidden="true"></span>
                                <span>{{ task.dueLabel }}</span>
                              }
                            </div>
                          </div>
                          <button
                            type="button"
                            mjButton
                            Variant="outline"
                            Size="sm"
                            [attr.data-testid]="'mute-task-' + task.taskId"
                            (click)="OnMuteTask(task.taskId)"
                          >
                            <i class="fa-regular fa-bell-slash" aria-hidden="true"></i>
                            <span>Mute</span>
                          </button>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            </section>
          }

          @case ('integrations') {
            <section class="panel-card" role="tabpanel" aria-label="Teams and Outlook" data-testid="profile-panel-integrations">
              <div class="panel-head">
                <div>
                  <h2 class="panel-title">Teams &amp; Outlook</h2>
                  <p class="panel-sub">Sync Collaboration meetings with Microsoft 365 and generate Teams links automatically.</p>
                </div>
                <span
                  class="status-chip"
                  [class.on]="Draft.outlookSyncEnabled"
                  [class.off]="!Draft.outlookSyncEnabled"
                  data-testid="outlook-status-chip"
                >
                  {{ Draft.outlookSyncEnabled ? 'Connected' : 'Not connected' }}
                </span>
              </div>

              <div class="toggle-list">
                <div class="toggle-row">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-outlook-sync-label">Outlook Calendar two-way sync</div>
                    <div class="toggle-hint">Meetings scheduled in Collaboration appear on your Outlook calendar</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-outlook-sync-label"
                    data-testid="toggle-outlook-sync"
                    [ngModel]="Draft.outlookSyncEnabled"
                    (ngModelChange)="OnOutlookSyncChange($event)"
                  />
                </div>

                <div class="toggle-row" [class.disabled-row]="!Draft.outlookSyncEnabled">
                  <div class="toggle-copy">
                    <div class="toggle-label" id="mjc-teams-links-label">Auto-create Microsoft Teams links</div>
                    <div class="toggle-hint">Attach a Teams join link automatically when creating Collaboration meetings</div>
                  </div>
                  <mj-switch
                    AriaLabelledBy="mjc-teams-links-label"
                    data-testid="toggle-teams-links"
                    [Disabled]="!Draft.outlookSyncEnabled"
                    [ngModel]="Draft.autoCreateTeamsLinks"
                    (ngModelChange)="OnAutoTeamsChange($event)"
                  />
                </div>
              </div>

              <div class="facts-card" data-testid="connected-account-facts">
                <div class="facts-title">Connected Account Facts</div>
                <dl class="facts-grid">
                  <div class="fact-row">
                    <dt>Account</dt>
                    <dd data-testid="fact-account">{{ ConnectedAccountDisplay }}</dd>
                  </div>
                  <div class="fact-row">
                    <dt>Calendar</dt>
                    <dd data-testid="fact-calendar">{{ CalendarFactDisplay }}</dd>
                  </div>
                  <div class="fact-row">
                    <dt>Meetings</dt>
                    <dd data-testid="fact-meetings">{{ MeetingsFactDisplay }}</dd>
                  </div>
                </dl>
              </div>
            </section>
          }
        }
      </div>

      @if (MagicLinkPreviewOpen) {
        <mj-dialog
          [Visible]="true"
          Title="Client first sign-in privacy opt-out"
          [Width]="480"
          (Close)="CloseMagicLinkPreview()"
        >
          <div class="magic-preview-body" data-testid="magic-link-preview-dialog">
            <p class="magic-lead">
              When an invited client clicks their magic link for the first time, they can choose to keep their contact details hidden:
            </p>
            <label class="magic-optout-box">
              <input
                type="checkbox"
                class="mj-checkbox"
                data-testid="magic-link-optout-checkbox"
                [(ngModel)]="MagicLinkHideContact"
              />
              <span>Hide my email and phone from other space participants (use Collaboration chat only)</span>
            </label>
          </div>
          <mj-dialog-actions>
            <button
              type="button"
              mjButton
              Variant="primary"
              data-testid="magic-link-apply-btn"
              (click)="ApplyMagicLinkPreview()"
            >
              Apply preference
            </button>
            <button
              type="button"
              mjButton
              Variant="flat"
              data-testid="magic-link-cancel-btn"
              (click)="CloseMagicLinkPreview()"
            >
              Cancel
            </button>
          </mj-dialog-actions>
        </mj-dialog>
      }
    </div>
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
        line-height: var(--mjc-line-height);
      }

      .profile-shell {
        max-width: 860px;
        margin: 0 auto;
        padding: 20px 24px 36px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        box-sizing: border-box;
      }

      .profile-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }

      .profile-identity {
        display: flex;
        align-items: center;
        gap: 14px;
        min-width: 0;
      }

      .avatar-badge {
        width: 48px;
        height: 48px;
        border-radius: var(--mj-radius-full);
        background: color-mix(in srgb, var(--mj-brand-primary) 14%, transparent);
        border: 1px solid color-mix(in srgb, var(--mj-brand-primary) 30%, transparent);
        color: var(--mj-brand-primary);
        font-size: 16px;
        font-weight: 700;
        display: grid;
        place-items: center;
        flex: none;
      }

      .identity-copy {
        min-width: 0;
      }

      .profile-title {
        margin: 0;
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--mj-text-primary);
      }

      .profile-sub {
        margin-top: 2px;
        font-size: 13px;
        color: var(--mj-text-secondary);
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0;
      }

      .dotsep {
        width: 3px;
        height: 3px;
        border-radius: var(--mj-radius-full);
        background: var(--mj-text-disabled);
        display: inline-block;
        margin: 0 7px;
      }

      .tab-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        border-bottom: 1px solid var(--mj-border-default);
        overflow-x: auto;
      }

      .tab-btn {
        border: 0;
        border-bottom: 2px solid transparent;
        background: transparent;
        padding: 10px 14px;
        margin-bottom: -1px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 600;
        color: var(--mj-text-secondary);
        cursor: pointer;
        white-space: nowrap;
        transition: color 0.14s ease, border-color 0.14s ease;
      }

      .tab-btn:hover {
        color: var(--mj-text-primary);
      }

      .tab-btn.active {
        color: var(--mj-brand-primary);
        border-bottom-color: var(--mj-brand-primary);
      }

      .panel-card {
        background: var(--mj-bg-surface);
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-lg);
        padding: 20px 22px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        box-shadow: var(--mj-shadow-sm);
      }

      .panel-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      .panel-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .panel-sub {
        margin: 3px 0 0;
        font-size: 13px;
        color: var(--mj-text-secondary);
      }

      .status-chip {
        display: inline-flex;
        align-items: center;
        height: 24px;
        padding: 0 10px;
        border-radius: var(--mj-radius-full);
        font-size: 12px;
        font-weight: 700;
        border: 1px solid var(--mj-border-default);
        white-space: nowrap;
      }

      .status-chip.on {
        background: var(--mjc-ok-bg);
        border-color: var(--mjc-ok-border);
        color: var(--mj-status-success-text);
      }

      .status-chip.off {
        background: var(--mj-bg-surface-sunken);
        border-color: var(--mj-border-default);
        color: var(--mj-text-muted);
      }

      .field-block {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .field-label {
        font-size: 12.5px;
        font-weight: 600;
        color: var(--mj-text-secondary);
      }

      .email-edit-row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .email-input {
        flex: 1 1 260px;
        max-width: 420px;
      }

      .toggle-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .toggle-row,
      .field-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 14px;
        border: 1px solid var(--mj-border-subtle);
        border-radius: var(--mj-radius-md);
        background: var(--mj-bg-surface-card);
      }

      .master-row {
        border-color: color-mix(in srgb, var(--mj-brand-primary) 26%, transparent);
        background: color-mix(in srgb, var(--mj-brand-primary) 5%, var(--mj-bg-surface));
      }

      .disabled-row {
        opacity: 0.6;
      }

      .toggle-copy {
        min-width: 0;
        flex: 1;
      }

      .toggle-label {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--mj-text-primary);
      }

      .toggle-hint {
        margin-top: 2px;
        font-size: 12px;
        color: var(--mj-text-muted);
      }

      .cadence-control {
        min-width: 240px;
      }

      .preview-strip {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        flex-wrap: wrap;
        padding: 14px 16px;
        border-radius: var(--mj-radius-md);
        background: var(--mjc-surface-quote);
        border: 1px solid var(--mj-border-subtle);
      }

      .preview-copy {
        flex: 1;
        min-width: 220px;
      }

      .preview-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--mj-text-primary);
      }

      .preview-sub {
        margin-top: 2px;
        font-size: 12px;
        color: var(--mj-text-secondary);
      }

      .scope-section,
      .optin-section {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding-top: 4px;
      }

      .section-heading {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--mj-text-primary);
      }

      .sub-heading {
        font-size: 12px;
        font-weight: 600;
        color: var(--mj-text-muted);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .radio-stack {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .radio-card {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        font-size: 13px;
        color: var(--mj-text-primary);
        cursor: pointer;
      }

      .radio-card.selected {
        border-color: color-mix(in srgb, var(--mj-brand-primary) 42%, transparent);
        background: color-mix(in srgb, var(--mj-brand-primary) 6%, var(--mj-bg-surface));
      }

      .optin-group {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .check-list,
      .task-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .check-row,
      .task-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 12px;
        border: 1px solid var(--mj-border-subtle);
        border-radius: var(--mj-radius-md);
        background: var(--mj-bg-surface);
      }

      .check-row {
        cursor: pointer;
      }

      .check-main {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex: 1;
        min-width: 0;
        font-size: 13px;
        color: var(--mj-text-primary);
      }

      .check-name {
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .meta-pill {
        font-size: 11px;
        font-weight: 600;
        color: var(--mj-text-muted);
        background: var(--mj-bg-surface-sunken);
        padding: 2px 8px;
        border-radius: var(--mj-radius-full);
      }

      .task-copy {
        min-width: 0;
        flex: 1;
      }

      .task-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--mj-text-primary);
      }

      .task-meta {
        font-size: 11.5px;
        color: var(--mj-text-muted);
        display: flex;
        align-items: center;
      }

      .empty-note {
        font-size: 12.5px;
        color: var(--mj-text-muted);
        padding: 8px 12px;
        border-radius: var(--mj-radius-md);
        background: var(--mj-bg-surface-sunken);
      }

      .facts-card {
        border: 1px solid var(--mj-border-default);
        border-radius: var(--mj-radius-md);
        background: var(--mjc-surface-quote);
        padding: 14px 16px;
      }

      .facts-title {
        font-size: 12.5px;
        font-weight: 700;
        color: var(--mj-text-secondary);
        margin-bottom: 10px;
      }

      .facts-grid {
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .fact-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        font-size: 13px;
      }

      .fact-row dt {
        color: var(--mj-text-muted);
        font-weight: 600;
      }

      .fact-row dd {
        margin: 0;
        color: var(--mj-text-primary);
        font-weight: 600;
        text-align: right;
      }

      .magic-preview-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
        font-size: 13.5px;
        color: var(--mj-text-primary);
      }

      .magic-lead {
        margin: 0;
        color: var(--mj-text-secondary);
      }

      .magic-optout-box {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px 14px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mjc-surface-quote);
        cursor: pointer;
        font-size: 13px;
        font-weight: 500;
      }

      @media (max-width: 640px) {
        .profile-shell {
          padding: 16px;
        }
        .field-row {
          flex-direction: column;
          align-items: stretch;
        }
        .cadence-control {
          min-width: 0;
        }
      }
    `,
  ],
})
export class CollabUserProfileComponent {
  private readonly cdr = inject(ChangeDetectorRef);

  public readonly CadenceOptions: readonly CadenceDropdownItem[] = CADENCE_OPTIONS;
  public readonly PrivacyModeOptions: readonly PrivacyModeDropdownItem[] = PRIVACY_MODE_OPTIONS;

  public Draft: CollabUserProfileState = { ...DEFAULT_PROFILE_STATE };
  public DraftEmail = '';
  private savedEmail = '';
  public MagicLinkPreviewOpen = false;
  public MagicLinkHideContact = false;

  @Input()
  public set Profile(value: CollabUserProfileState | null | undefined) {
    this.Draft = value ? { ...DEFAULT_PROFILE_STATE, ...value } : { ...DEFAULT_PROFILE_STATE };
    this.savedEmail = (this.Draft.email ?? '').trim();
    this.DraftEmail = this.Draft.email ?? '';
    this.cdr.markForCheck();
  }

  public get Profile(): CollabUserProfileState {
    return this.Draft;
  }

  public get IsEmailDirty(): boolean {
    return this.DraftEmail.trim() !== this.savedEmail;
  }

  @Input() public ActiveTab: CollabProfileTab = 'privacy';
  @Input() public SpaceOptions: readonly CollabSpaceNotifyOption[] = [];
  @Input() public OptedInTasks: readonly CollabTaskNotifyOption[] = [];
  @Input() public ShowCloseButton = false;

  @Output() public ActiveTabChange = new EventEmitter<CollabProfileTab>();
  @Output() public ProfileChanged = new EventEmitter<CollabUserProfileState>();
  @Output() public SpaceNotifyToggled = new EventEmitter<CollabSpaceNotifyToggleEvent>();
  @Output() public TaskNotifyMuted = new EventEmitter<string>();
  @Output() public CalendarPrefsChanged = new EventEmitter<CollabCalendarPrefsChangeEvent>();
  @Output() public CloseRequested = new EventEmitter<void>();

  public get DisplayInitials(): string {
    if (this.Draft.initials && this.Draft.initials.trim()) {
      return this.Draft.initials.trim().slice(0, 2).toUpperCase();
    }
    const parts = this.Draft.displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return 'ME';
  }

  public get IsEmailOn(): boolean {
    return this.Draft.globalNotify && this.Draft.emailEnabled && this.Draft.emailCadence !== 'off';
  }

  public get ConnectedAccountDisplay(): string {
    return this.Draft.connectedAccountEmail || this.Draft.email || 'Not configured';
  }

  public get CalendarFactDisplay(): string {
    return this.Draft.outlookSyncEnabled ? 'Microsoft 365 · Syncing every 5 min' : 'Disconnected';
  }

  public get MeetingsFactDisplay(): string {
    return this.Draft.outlookSyncEnabled && this.Draft.autoCreateTeamsLinks
      ? 'Microsoft Teams links enabled'
      : 'Manual link entry';
  }

  public SelectTab(tab: CollabProfileTab): void {
    if (this.ActiveTab === tab) {
      return;
    }
    this.ActiveTab = tab;
    this.ActiveTabChange.emit(tab);
    this.cdr.markForCheck();
  }

  public OnEmailChange(email: string): void {
    this.DraftEmail = email;
    this.cdr.markForCheck();
  }

  public CommitEmailIfChanged(): void {
    const normalized = this.DraftEmail.trim();
    if (normalized === this.savedEmail) {
      return;
    }
    this.savedEmail = normalized;
    this.DraftEmail = normalized;
    this.Draft = { ...this.Draft, email: normalized };
    this.EmitProfileChanged();
  }

  public OnShowEmailChange(showEmail: boolean): void {
    this.Draft = { ...this.Draft, showEmail };
    this.EmitProfileChanged();
  }

  public OnShowPhoneChange(showPhone: boolean): void {
    this.Draft = { ...this.Draft, showPhone };
    this.EmitProfileChanged();
  }

  public OnHideContactOnMagicLinkChange(hideContactOnMagicLink: boolean): void {
    this.Draft = { ...this.Draft, hideContactOnMagicLink };
    this.EmitProfileChanged();
  }

  public OnContactPrivacyModeChange(contactPrivacyMode: ContactPrivacyMode): void {
    this.Draft = { ...this.Draft, contactPrivacyMode };
    this.EmitProfileChanged();
  }

  public OpenMagicLinkPreview(): void {
    this.MagicLinkHideContact = !this.Draft.showEmail && !this.Draft.showPhone;
    this.MagicLinkPreviewOpen = true;
    this.cdr.markForCheck();
  }

  public CloseMagicLinkPreview(): void {
    this.MagicLinkPreviewOpen = false;
    this.cdr.markForCheck();
  }

  public ApplyMagicLinkPreview(): void {
    const visible = !this.MagicLinkHideContact;
    this.Draft = {
      ...this.Draft,
      showEmail: visible,
      showPhone: visible,
      hideContactOnMagicLink: this.MagicLinkHideContact,
    };
    this.MagicLinkPreviewOpen = false;
    this.EmitProfileChanged();
    this.cdr.markForCheck();
  }

  public OnGlobalNotifyChange(globalNotify: boolean): void {
    this.Draft = { ...this.Draft, globalNotify };
    this.EmitProfileChanged();
  }

  public OnEmailEnabledChange(emailEnabled: boolean): void {
    this.Draft = { ...this.Draft, emailEnabled };
    this.EmitProfileChanged();
  }

  public OnCadenceChange(cadence: CollabProfileEmailCadence): void {
    this.Draft = { ...this.Draft, emailCadence: cadence };
    this.EmitProfileChanged();
  }

  public OnMobilePushChange(mobilePushEnabled: boolean): void {
    this.Draft = { ...this.Draft, mobilePushEnabled };
    this.EmitProfileChanged();
  }

  public OnScopeChange(notificationScope: CollabProfileNotificationScope): void {
    if (!this.Draft.globalNotify) {
      return;
    }
    this.Draft = { ...this.Draft, notificationScope };
    this.EmitProfileChanged();
  }

  public OnSpaceNotifyToggle(spaceId: string, event: Event): void {
    const checkbox = event.target as HTMLInputElement | null;
    if (!checkbox) {
      return;
    }
    this.SpaceNotifyToggled.emit({ spaceId, optedIn: checkbox.checked });
  }

  public OnMuteTask(taskId: string): void {
    this.TaskNotifyMuted.emit(taskId);
  }

  public OnOutlookSyncChange(outlookSyncEnabled: boolean): void {
    const autoCreateTeamsLinks = outlookSyncEnabled ? this.Draft.autoCreateTeamsLinks : false;
    this.Draft = { ...this.Draft, outlookSyncEnabled, autoCreateTeamsLinks };
    this.CalendarPrefsChanged.emit({ outlookSyncEnabled, autoCreateTeamsLinks });
    this.cdr.markForCheck();
  }

  public OnAutoTeamsChange(autoCreateTeamsLinks: boolean): void {
    if (!this.Draft.outlookSyncEnabled) {
      return;
    }
    this.Draft = { ...this.Draft, autoCreateTeamsLinks };
    this.CalendarPrefsChanged.emit({
      outlookSyncEnabled: this.Draft.outlookSyncEnabled,
      autoCreateTeamsLinks,
    });
    this.cdr.markForCheck();
  }

  private EmitProfileChanged(): void {
    this.ProfileChanged.emit({
      ...this.Draft,
      hideContactOnMagicLink: this.Draft.hideContactOnMagicLink ?? true,
      contactPrivacyMode: this.Draft.contactPrivacyMode ?? 'Inherit',
    });
    this.cdr.markForCheck();
  }
}

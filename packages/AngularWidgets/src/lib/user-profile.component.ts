import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { type ContactPrivacyMode } from '@mj-biz-apps/collaboration-core';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { CollabToastService } from './toast';
import { AvatarTintOf, InitialsOf } from './ui-helpers';

/** Which part of the settings the host asked for. The settings drawer shows every part at once. */
export type CollabProfileTab = 'privacy' | 'notifications' | 'integrations';

/** Email digest / instant cadence setting. */
export type CollabProfileEmailCadence = 'instant' | 'daily' | 'weekly' | 'off';

/** Scope controlling which space events trigger alerts. */
export type CollabProfileNotificationScope = 'opted-in' | 'all';

/** How much one space notifies the person: everything, only what needs them, or nothing. */
export type CollabNotifyLevel = 'all' | 'needs' | 'mute';

/** Page width on large screens: a centred column, or the full window. */
export type CollabPageWidth = 'center' | 'full';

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
  /** Put meetings scheduled in a space on the person's own calendar (when the calendar is connected). */
  addMeetingsToCalendar?: boolean;
}

/** One space the person can set to notify differently. */
export interface CollabSpaceNotifyOption {
  spaceId: string;
  spaceName: string;
  spaceType?: string;
  iconClass?: string;
  /** False when the space is muted. */
  optedIn: boolean;
  /** The space's own level, when it differs from the person's default. Without it a muted space reads as Muted. */
  level?: CollabNotifyLevel;
}

/** One opted-in task that can be muted individually. */
export interface CollabTaskNotifyOption {
  taskId: string;
  taskTitle: string;
  spaceId: string;
  spaceName: string;
  dueLabel?: string;
}

/** Event payload emitted when a space is muted or unmuted. */
export interface CollabSpaceNotifyToggleEvent {
  spaceId: string;
  optedIn: boolean;
}

/** A space's own notification level changed. An empty level means "Same as above". */
export interface CollabSpaceNotifyLevelEvent {
  spaceId: string;
  level: CollabNotifyLevel | '';
}

/** Event payload emitted when Outlook / Teams calendar sync preferences change. */
export interface CollabCalendarPrefsChangeEvent {
  outlookSyncEnabled: boolean;
  autoCreateTeamsLinks: boolean;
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
  addMeetingsToCalendar: true,
};

/** The design lists the person's first eight spaces under "Set one space differently". */
const OVERRIDE_SPACE_LIMIT = 8;

/** The levels a single space can take, in the order the design lists them. */
const SPACE_LEVELS: ReadonlyArray<{ value: CollabNotifyLevel; label: string }> = [
  { value: 'all', label: 'All activity' },
  { value: 'needs', label: 'Only what needs me' },
  { value: 'mute', label: 'Muted' },
];

/**
 * "Your settings": a drawer of the person's own settings, the same in every space. Notifications (level, email,
 * morning summary, per-space overrides), the contact details others may see, the Outlook calendar, and page width.
 * Render it while it should be open; it emits `CloseRequested` when dismissed and after Save.
 */
@Component({
  selector: 'mjc-user-profile',
  standalone: true,
  imports: [FormsModule, CollabDialogComponent, CollabIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mjc-dlg Mode="drawer" Title="Your settings" (Closed)="CloseRequested.emit()" (Submitted)="Save()">
      <ng-container ngProjectAs="[dlgMark]"><span class="av {{ AvatarTint }} sm" aria-hidden="true">{{ DisplayInitials }}</span></ng-container>
      <p class="t-sm muted" data-testid="user-profile-root">These apply to you in every space. Space owners cannot change them.</p>
      <section class="col" style="gap:var(--mj-space-2-5)" data-testid="profile-notifications">
        <h3 class="sec-title"><mjc-icon Name="bell" /><span>Notifications</span></h3>
        <div class="form-field"><label for="me-lvl">Notify me about</label><select class="select" id="me-lvl" data-testid="profile-level" [(ngModel)]="Level">@for (l of DefaultLevels; track l.value) {<option [value]="l.value">{{ l.label }}</option>}</select><span class="t-xs muted">"Needs me" means a question to you, a task or sign-off assigned to you, a mention, or a direct message.</span></div>
        <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="me-em" data-testid="profile-email-enabled" [(ngModel)]="Draft.emailEnabled"> Also send these by email</label>
        <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="me-dg" data-testid="profile-digest" [(ngModel)]="Digest"> One summary each morning instead of separate emails</label>
        <details class="me-over" [open]="SavedOverrideCount > 0"><summary class="t-sm fw6">Set one space differently{{ SavedOverrideCount ? ' (' + SavedOverrideCount + ' set)' : '' }}</summary>
          <ul class="ver-list in-drawer">@for (s of OverrideSpaces; track s.spaceId) {<li><label class="grow t-sm" [attr.for]="'me-s-' + s.spaceId">{{ s.spaceName }}</label><select class="select" style="width:auto;min-height:30px" [id]="'me-s-' + s.spaceId" [attr.data-me-space]="s.spaceId" [attr.data-testid]="'profile-space-' + s.spaceId" [(ngModel)]="SpaceLevels[s.spaceId]"><option value="">Same as above</option>@for (l of AllLevels; track l.value) {<option [value]="l.value">{{ l.label }}</option>}</select></li>}</ul>
        </details>
      </section>
      <section class="col" style="gap:var(--mj-space-2-5)" data-testid="profile-contact">
        <h3 class="sec-title"><mjc-icon Name="mail" /><span>Contact details</span></h3>
        <p class="t-sm muted">People in your spaces see these on the People tab. You choose what is shown.</p>
        <div class="form-field"><label for="me-name">Display name</label><input class="input" id="me-name" data-testid="profile-display-name" type="text" maxlength="100" autocomplete="name" placeholder="Your full name" [(ngModel)]="Draft.displayName"></div>
        <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="me-se" data-testid="toggle-show-email" [(ngModel)]="Draft.showEmail"> Show my email ({{ Draft.email }})</label>
        <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="me-sp" data-testid="toggle-show-phone" [(ngModel)]="Draft.showPhone"> Show my phone number</label>
        <div class="form-field"><label for="me-ph">Phone number</label><input class="input" id="me-ph" data-testid="profile-phone" type="tel" autocomplete="tel" [(ngModel)]="Draft.phone"></div>
      </section>
      <section class="col" style="gap:var(--mj-space-2-5)" data-testid="profile-display">
        <h3 class="sec-title"><mjc-icon Name="layFull" /><span>Display</span></h3>
        <fieldset class="col" style="gap:var(--mj-space-2);border:0;padding:0;margin:0"><legend class="fw6 t-sm" style="padding:0;margin-bottom:var(--mj-space-1-5)">Page width on large screens</legend>
          <label class="row t-sm" style="cursor:pointer;align-items:flex-start"><input type="radio" name="me-wd" value="center" data-testid="profile-width-center" style="margin-top:var(--mj-space-1)" [(ngModel)]="Width"><span><span class="fw6" style="display:block">Centered</span><span class="muted">Brief, People, Meetings, Settings and Home stay in a column that is easier to scan.</span></span></label>
          <label class="row t-sm" style="cursor:pointer;align-items:flex-start"><input type="radio" name="me-wd" value="full" data-testid="profile-width-full" style="margin-top:var(--mj-space-1)" [(ngModel)]="Width"><span><span class="fw6" style="display:block">Full width</span><span class="muted">Every page fills the window.</span></span></label>
        </fieldset>
        <p class="t-xs muted">Files, Tasks and Chat always use the full width. You can also switch this with the button at the end of the tab row.</p>
      </section>
      <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="profile-save">Save</button><button type="button" class="btn sm" data-testid="profile-cancel" (click)="Cancel()">Cancel</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabUserProfileComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly toasts = inject(CollabToastService);

  @ViewChild(CollabDialogComponent) private dialog?: CollabDialogComponent;

  public readonly DefaultLevels = SPACE_LEVELS.filter((l) => l.value !== 'mute');
  public readonly AllLevels = SPACE_LEVELS;

  /** The form as the person is editing it. Saved with Save, thrown away with Cancel. */
  public Draft: CollabUserProfileState = { ...DEFAULT_PROFILE_STATE };
  private saved: CollabUserProfileState = { ...DEFAULT_PROFILE_STATE };
  /** Each listed space's level in the form ('' = same as above), by space id. */
  public SpaceLevels: Record<string, CollabNotifyLevel | ''> = {};
  /** The page width chosen in the form. */
  public Width: CollabPageWidth = 'center';

  // The host rebuilds its profile object on every check: only fields whose saved value really changed replace what
  // the person is editing, so a refresh never wipes an unsaved edit.
  @Input()
  public set Profile(value: CollabUserProfileState | null | undefined) {
    const next: CollabUserProfileState = { ...DEFAULT_PROFILE_STATE, ...(value ?? {}) };
    const prev = this.saved;
    const changed = (Object.keys(next) as Array<keyof CollabUserProfileState>).filter((key) => next[key] !== prev[key]);
    if (!changed.length) return;
    this.saved = next;
    const patch: Partial<CollabUserProfileState> = {};
    for (const key of changed) Object.assign(patch, { [key]: next[key] });
    this.Draft = { ...this.Draft, ...patch };
    this.cdr.markForCheck();
  }

  public get Profile(): CollabUserProfileState {
    return this.Draft;
  }

  /** Kept for hosts that still pass it: the drawer shows every part at once. */
  @Input() public ActiveTab: CollabProfileTab = 'privacy';

  /** The person's spaces, for "Set one space differently". */
  @Input()
  public set SpaceOptions(value: readonly CollabSpaceNotifyOption[]) {
    if (JSON.stringify(value) === JSON.stringify(this._spaceOptions)) return;
    this._spaceOptions = value;
    this.SpaceLevels = Object.fromEntries(value.map((s) => [s.spaceId, this.savedLevelOf(s)]));
    this.cdr.markForCheck();
  }

  public get SpaceOptions(): readonly CollabSpaceNotifyOption[] {
    return this._spaceOptions;
  }

  private _spaceOptions: readonly CollabSpaceNotifyOption[] = [];

  /** Kept for hosts that still pass it: per-task muting is not part of the settings drawer. */
  @Input() public OptedInTasks: readonly CollabTaskNotifyOption[] = [];
  /** Kept for hosts that still pass it: the drawer always has its close button. */
  @Input() public ShowCloseButton = false;

  /** Page width on large screens. */
  @Input()
  public set PageWidth(value: CollabPageWidth) {
    this._pageWidth = value;
    this.Width = value;
    this.cdr.markForCheck();
  }

  public get PageWidth(): CollabPageWidth {
    return this._pageWidth;
  }

  private _pageWidth: CollabPageWidth = 'center';

  @Output() public ActiveTabChange = new EventEmitter<CollabProfileTab>();
  /** Save: the whole profile as the person left it. */
  @Output() public ProfileChanged = new EventEmitter<CollabUserProfileState>();
  /** Save: a space was muted or unmuted. */
  @Output() public SpaceNotifyToggled = new EventEmitter<CollabSpaceNotifyToggleEvent>();
  @Output() public TaskNotifyMuted = new EventEmitter<string>();
  /** Connect Outlook calendar / Disconnect (these apply at once, as the design does). */
  @Output() public CalendarPrefsChanged = new EventEmitter<CollabCalendarPrefsChangeEvent>();
  /** The drawer was dismissed (close button, Escape, Cancel) or saved. The host stops rendering it. */
  @Output() public CloseRequested = new EventEmitter<void>();
  /** Save: the page width changed. */
  @Output() public PageWidthChange = new EventEmitter<CollabPageWidth>();
  /** Save: a space's own level changed. */
  @Output() public SpaceNotifyLevelChanged = new EventEmitter<CollabSpaceNotifyLevelEvent>();

  public get DisplayInitials(): string {
    const nameChanged = (this.Draft.displayName ?? '').trim() !== (this.saved.displayName ?? '').trim();
    if (!nameChanged && this.Draft.initials?.trim()) {
      return this.Draft.initials.trim().slice(0, 2).toUpperCase();
    }
    return InitialsOf(this.Draft.displayName);
  }

  public get AvatarTint(): string {
    return AvatarTintOf(this.Draft.displayName);
  }

  public get ConnectedAccountDisplay(): string {
    return this.Draft.connectedAccountEmail || this.Draft.email;
  }

  /** "Notify me about": All activity, or Only what needs me. */
  public get Level(): CollabNotifyLevel {
    return this.Draft.notificationScope === 'all' ? 'all' : 'needs';
  }

  public set Level(value: CollabNotifyLevel) {
    this.Draft = { ...this.Draft, notificationScope: value === 'all' ? 'all' : 'opted-in' };
  }

  /** One summary each morning instead of separate emails. A weekly summary reads as a summary too, and is kept. */
  public get Digest(): boolean {
    return this.Draft.emailCadence === 'daily' || this.Draft.emailCadence === 'weekly';
  }

  public set Digest(on: boolean) {
    const cadence = this.Draft.emailCadence;
    this.Draft = { ...this.Draft, emailCadence: on ? (cadence === 'weekly' ? 'weekly' : 'daily') : 'instant' };
  }

  /** The spaces listed under "Set one space differently". */
  public get OverrideSpaces(): readonly CollabSpaceNotifyOption[] {
    return this._spaceOptions.slice(0, OVERRIDE_SPACE_LIMIT);
  }

  /** How many spaces are already set differently (saved). */
  public get SavedOverrideCount(): number {
    return this._spaceOptions.filter((s) => this.savedLevelOf(s) !== '').length;
  }

  private savedLevelOf(space: CollabSpaceNotifyOption): CollabNotifyLevel | '' {
    return space.level ?? (space.optedIn ? '' : 'mute');
  }

  public CalendarOn(): void {
    this.setCalendar(true);
    this.toasts.Show('Outlook calendar connected');
  }

  public CalendarOff(): void {
    this.setCalendar(false);
    this.toasts.Show('Calendar disconnected');
  }

  private setCalendar(on: boolean): void {
    // Connecting brings Teams links with it ("with a Teams link"); disconnecting turns them off.
    this.Draft = { ...this.Draft, outlookSyncEnabled: on, autoCreateTeamsLinks: on };
    this.CalendarPrefsChanged.emit({ outlookSyncEnabled: on, autoCreateTeamsLinks: on });
    this.cdr.markForCheck();
  }

  public Cancel(): void {
    this.dialog?.Close();
  }

  public Save(): void {
    let emailCadence = this.Draft.emailCadence;
    if (this.Draft.emailEnabled && emailCadence === 'off') emailCadence = 'instant';
    const trimmedName = (this.Draft.displayName ?? '').trim();
    this.Draft = {
      ...this.Draft,
      displayName: trimmedName || this.saved.displayName,
      emailCadence,
      phone: (this.Draft.phone ?? '').trim(),
    };
    this.ProfileChanged.emit({
      ...this.Draft,
      hideContactOnMagicLink: this.Draft.hideContactOnMagicLink ?? true,
      contactPrivacyMode: this.Draft.contactPrivacyMode ?? 'Inherit',
    });
    for (const space of this.OverrideSpaces) {
      const level = this.SpaceLevels[space.spaceId] ?? '';
      if (level === this.savedLevelOf(space)) continue;
      this.SpaceNotifyLevelChanged.emit({ spaceId: space.spaceId, level });
      const optedIn = level !== 'mute';
      if (optedIn !== space.optedIn) this.SpaceNotifyToggled.emit({ spaceId: space.spaceId, optedIn });
    }
    if (this.Width !== this._pageWidth) this.PageWidthChange.emit(this.Width);
    this.toasts.Show('Your settings are saved');
    this.dialog?.Close();
  }
}

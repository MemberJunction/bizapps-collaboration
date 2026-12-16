import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import type { SpaceSettingsSectionDescriptor } from './base-space-type-ui-driver';
import type { SpaceSettingsModel } from './types';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { TileTintOf, type TileTint } from './ui-helpers';

/** An icon shape the space icon picker offers, with the icon class a space stores for it. */
export interface CollabSpaceIconChoice {
  Icon: CollabIconName;
  Label: string;
  IconClass: string;
}

/** The icon shapes of the design's space icon picker, in its order. */
export const SPACE_ICON_CHOICES: readonly CollabSpaceIconChoice[] = [
  { Icon: 'brief', Label: 'Briefcase', IconClass: 'fa-solid fa-briefcase' },
  { Icon: 'building', Label: 'Building', IconClass: 'fa-solid fa-building' },
  { Icon: 'layers', Label: 'Layers', IconClass: 'fa-solid fa-layer-group' },
  { Icon: 'gavel', Label: 'Gavel', IconClass: 'fa-solid fa-gavel' },
  { Icon: 'cap', Label: 'Graduation cap', IconClass: 'fa-solid fa-graduation-cap' },
  { Icon: 'folder', Label: 'Folder', IconClass: 'fa-solid fa-folder' },
  { Icon: 'chat', Label: 'Chat', IconClass: 'fa-solid fa-comments' },
  { Icon: 'cal', Label: 'Calendar', IconClass: 'fa-solid fa-calendar' },
  { Icon: 'users', Label: 'People', IconClass: 'fa-solid fa-users' },
];

/** The soft tints of the design's space icon picker, in its order. */
export const SPACE_TINT_CHOICES: readonly { Tint: TileTint; Label: string }[] = [
  { Tint: 'rel', Label: 'Slate' },
  { Tint: 'eng', Label: 'Blue' },
  { Tint: 'wks', Label: 'Violet' },
  { Tint: 'com', Label: 'Clay' },
  { Tint: 'coh', Label: 'Teal' },
];

/** What the icon picker applied: the shape (and the icon class saved for it) and the tint. */
export interface CollabSpaceIconTintEvent {
  Icon: CollabIconName;
  IconClass: string;
  Tint: TileTint;
}

/** The design icon for a stored icon class; any other class shows the design's fallback, layers. */
export function SpaceIconFor(iconClass: string | null | undefined): CollabIconName {
  return SPACE_ICON_CHOICES.find((c) => c.IconClass === (iconClass ?? '').trim())?.Icon ?? 'layers';
}

@Component({
  selector: 'mjc-space-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgComponentOutlet, NgTemplateOutlet, CollabDialogComponent, CollabIconComponent],
  template: `
    <main class="main-pane" data-testid="space-settings-pane"><div class="container">
      @if (CanEdit) {
        <form class="cols even" data-form="settings" id="settings-form" data-testid="settings-form" (submit)="onSubmit($event)">
          <div>
            <section class="card pad col" data-testid="settings-details-card">
              <h2 class="sec-title">Space details</h2>
              <div class="form-field"><label for="st-n">Name</label><input class="input" id="st-n" [value]="formData.name" (input)="setName($event)"></div>
              <div class="form-field"><label for="st-d">Description</label><textarea class="textarea" id="st-d" [value]="formData.description" (input)="setDescription($event)"></textarea></div>
              <div class="row" style="justify-content:space-between;padding-top:var(--mj-space-1)">
                <div class="row"><span class="tile {{ tileTint }} lg" aria-hidden="true" data-testid="settings-tile"><mjc-icon [Name]="tileIcon" /></span><div><div class="fw6">Space icon &amp; tint</div><div class="t-sm muted">Soft palette backs up the icon shape.</div></div></div>
                <button type="button" class="btn sm" data-act="icon-picker" data-testid="settings-change-icon-btn" (click)="openIconPicker()">Change…</button>
              </div>
              <div class="col" style="gap:var(--mj-space-1-5);padding-top:var(--mj-space-1-5);border-top:1px solid var(--mj-border-subtle)">
                <span class="fw6 t-sm">Status</span>
                <label class="row t-sm" style="cursor:pointer"><input type="radio" name="st-status" value="Active" [checked]="formData.status === 'Active'" [disabled]="!CanChangeLifecycle || IsBusy" (change)="onStatusOptionSelected('Active')"> Active</label>
                <label class="row t-sm" style="cursor:pointer"><input type="radio" name="st-status" value="Paused" [checked]="formData.status === 'Paused'" [disabled]="!CanChangeLifecycle || IsBusy" (change)="onStatusOptionSelected('Paused')"> Paused (read-only until resumed)</label>
              </div>
            </section>
            <ng-container *ngTemplateOutlet="detailsCard" />
            <section class="card pad col set-actions" data-testid="settings-action-bar">
              <div class="row" style="justify-content:space-between;gap:var(--mj-space-3)"><div><div class="fw6">Save your changes</div><div class="t-sm muted">Applies to everything on this page.</div></div><button type="submit" class="btn primary" data-testid="settings-save-btn" [disabled]="isSaving" [attr.aria-busy]="isSaving">Save settings</button></div>
              @if (CanChangeLifecycle) {
                <div class="row set-danger" style="justify-content:space-between;gap:var(--mj-space-3)"><div><div class="fw6">Close this space</div><div class="t-sm muted">Closing is permanent. To stop work for a while, set Status to Paused.</div></div><button type="button" class="btn danger-outline" data-act="close-space" data-testid="settings-lifecycle-btn" [disabled]="IsBusy" (click)="confirmingLifecycle = true">Close space…</button></div>
              }
            </section>
            <ng-content select="[mjcSettingsAfterActions]"></ng-content>
          </div>
          <div>
            @if (!IsRootSpace) {
              <section class="card pad col" data-testid="settings-access-card">
                <h2 class="sec-title">Who gets in</h2>
                <label class="opt"><input type="radio" name="st-acc" value="inherit" [checked]="formData.inheritsMembership" (change)="setInherits(true)"><span><span class="fw6" style="display:block">Everyone in {{ parentName }}</span><span class="t-sm muted">Inherits seats from {{ parentName }}@if (!ParentIsSealed && ClientPeopleCount) {, including {{ clientPeopleText }}}.</span></span></label>
                <label class="opt"><input type="radio" name="st-acc" value="sealed" [checked]="!formData.inheritsMembership" (change)="setInherits(false)"><span><span class="fw6" style="display:block">Only people you add (Sealed)</span><span class="t-sm muted">Nobody enters via {{ parentName }}. People without a seat cannot see this space exists.</span></span></label>
                <p class="t-xs muted">Changing access asks for confirmation and names who gains or loses access.</p>
              </section>
            }

            <section class="card pad col" data-testid="settings-assistant-card">
              <h2 class="sec-title">What the Assistant can use</h2>
              @if (!CanAdminister) {
                <p class="t-xs muted" id="settings-retrieval-note">Only someone with the Administer Spaces authorization can change this.</p>
              }
              <label class="opt"><input type="radio" name="st-sg" value="in" [checked]="formData.agentRetrieval === 'Included'" [disabled]="!CanAdminister" [attr.aria-describedby]="CanAdminister ? null : 'settings-retrieval-note'" (change)="setRetrieval('Included')"><span><span class="fw6" style="display:block">{{ IsRootSpace ? 'Answers in this space' : 'Answers here and in ' + parentName }}</span><span class="t-sm muted">{{ IsRootSpace ? 'Space Assistant indexes files and conversations here.' : 'Questions in ' + parentName + ' with sub-spaces can draw on files here.' }}</span></span></label>
              @if (!IsRootSpace) {
                <label class="opt"><input type="radio" name="st-sg" value="self" [checked]="formData.agentRetrieval === 'ExcludedFromParentScope'" [disabled]="!CanAdminister" [attr.aria-describedby]="CanAdminister ? null : 'settings-retrieval-note'" (change)="setRetrieval('ExcludedFromParentScope')"><span><span class="fw6" style="display:block">Answers here only</span><span class="t-sm muted">Questions from {{ parentName }} leave this space out and explain why.</span></span></label>
              }
              <label class="opt"><input type="radio" name="st-sg" value="off" [checked]="formData.agentRetrieval === 'ExcludedEntirely'" [disabled]="!CanAdminister" [attr.aria-describedby]="CanAdminister ? null : 'settings-retrieval-note'" (change)="setRetrieval('ExcludedEntirely')"><span><span class="fw6" style="display:block">Assistant is off for this space</span><span class="t-sm muted">Nothing is indexed; Ask Assistant is disabled with the reason shown.</span></span></label>
            </section>

            <section class="card pad col" data-testid="settings-email-card">
              <h2 class="sec-title">Email delivery</h2>
              <p class="t-sm muted">Choose an MJ communication provider to email member invites from this space. When set to None, invites create a copyable sign-in link instead.</p>
              <div class="form-field">
                <label for="st-email-provider">Email provider</label>
                <select class="select" id="st-email-provider" data-testid="settings-email-provider" (change)="setEmailProvider($event)">
                  <option value="" [selected]="!(formData.emailProviderName || '')">None (copyable invite link only)</option>
                  @for (opt of emailProviderChoices; track opt) {
                    <option [value]="opt" [selected]="(formData.emailProviderName || '') === opt">{{ opt }}</option>
                  }
                </select>
              </div>
              @if (formData.emailProviderName) {
                <div class="form-field">
                  <label for="st-email-from">From address</label>
                  <input class="input" id="st-email-from" type="email" data-testid="settings-email-from" placeholder="invites@yourdomain.com" [value]="formData.emailFromAddress || ''" (input)="setEmailFromAddress($event)">
                </div>
                @if (emailFromAddressError) {
                  <p class="t-xs late" role="alert" data-testid="settings-email-error">{{ emailFromAddressError }}</p>
                } @else if (emailNeedsFromAddressHint) {
                  <p class="t-xs muted" data-testid="settings-email-from-hint">Enter a verified From address so invites can send via {{ formData.emailProviderName }}.</p>
                }
              }
              <p class="t-xs muted">Provider API keys and OAuth credentials stay in MJ Credentials or server environment variables—never in space settings.</p>
            </section>

            @for (section of ContributedSections; track section.key) {
              <section class="card pad col" [attr.data-section-key]="section.key">
                @if (section.title) {
                  <h2 class="sec-title">{{ section.title }}</h2>
                }
                @if (section.component) {
                  <ng-container *ngComponentOutlet="section.component; inputs: { SpaceId: SpaceId, SpaceTypeCode: SpaceTypeCode, Sequence: section.sortKey ?? 0 }" />
                } @else if (section.description) {
                  <p class="t-sm muted">{{ section.description }}</p>
                }
              </section>
            }
          </div>
        </form>
      } @else {
        <div class="card pad" data-testid="settings-readonly-card"><p class="fw6">{{ isClosedState ? 'This space is closed.' : (ReadOnlyNote || 'You can close this space, but cannot edit its other settings.') }}</p><p class="t-sm muted" style="margin-top:var(--mj-space-1)">{{ readOnlySubline }}</p></div>
        <ng-container *ngTemplateOutlet="detailsCard" />
      }

      @if (!isTerminalStatus && !CanEdit && CanChangeLifecycle) {
        <section class="card pad row" style="justify-content:space-between;flex-wrap:wrap;gap:var(--mj-space-3)" data-testid="settings-action-bar">
          @if (isReopenLifecycleAction) {
            <div class="row" style="gap:var(--mj-space-3);flex-wrap:wrap"><button type="button" class="btn" data-testid="settings-lifecycle-btn" [disabled]="IsBusy" (click)="confirmingLifecycle = true">Reopen…</button><span class="t-sm muted">Reopen this space so people can add and change things again.</span></div>
          } @else {
            <div class="row" style="gap:var(--mj-space-3);flex-wrap:wrap"><button type="button" class="btn danger-outline" data-act="close-space" data-testid="settings-lifecycle-btn" [disabled]="IsBusy" (click)="confirmingLifecycle = true">Close space…</button><span class="t-sm muted">Closing is permanent. To stop work for a while, set Status to Paused.</span></div>
          }
        </section>
      }
    </div></main>

    <ng-template #detailsCard>
      @if (HasDetails) {
        <section class="card pad col" aria-labelledby="settings-details-title" data-testid="settings-subtype-details">
          <h2 class="sec-title" id="settings-details-title">{{ DetailsTitle || 'Details' }}</h2>
          <div><ng-content select="[mjcSettingsDetails]"></ng-content></div>
          @if (DetailsMessage) {
            <p class="t-sm muted" role="status">{{ DetailsMessage }}</p>
          }
          @if (DetailsError) {
            <p class="t-sm late" role="alert">{{ DetailsError }}</p>
          }
          @if (DetailsEditable) {
            <div class="row">
              <button type="button" class="btn primary sm" [disabled]="!DetailsDirty || DetailsIncomplete || IsSavingDetails" [attr.aria-busy]="IsSavingDetails" (click)="SaveDetailsRequested.emit()">{{ IsSavingDetails ? 'Saving…' : 'Save details' }}</button>
              <button type="button" class="btn sm" [disabled]="!DetailsDirty || IsSavingDetails" (click)="DiscardDetailsRequested.emit()">Discard changes</button>
            </div>
          }
        </section>
      }
    </ng-template>

    @if (confirmingLifecycle && !isTerminalStatus) {
      @if (isReopenLifecycleAction) {
        <mjc-dlg Mode="modal" Title="Reopen space" (Closed)="confirmingLifecycle = false" (Submitted)="confirmLifecycle()">
          <p class="t-sm" data-testid="settings-reopen-dialog">Reopen this space? People can add and change things again.</p>
          <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" [disabled]="IsBusy">Reopen space</button><button type="button" class="btn sm" autofocus (click)="confirmingLifecycle = false">Cancel</button></ng-container>
        </mjc-dlg>
      } @else {
        <mjc-dlg Mode="modal" [Title]="'Close ' + Settings.name + '?'" (Closed)="confirmingLifecycle = false" (Submitted)="confirmLifecycle()">
          <ul style="list-style:disc;padding-left:var(--mj-space-5);font-size:var(--mj-text-sm);line-height:1.65" data-testid="settings-close-dialog">
            <li>{{ CloseConsequence }}</li>
            <li>Nobody can post, upload files, or change tasks.</li>
          </ul>
          <label class="row fw6 t-sm" style="cursor:pointer"><input type="checkbox" required data-testid="settings-close-confirm"> I understand closing a space cannot be undone.</label>
          <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn danger sm" [disabled]="IsBusy">Close space</button><button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="confirmingLifecycle = false">Cancel</button></ng-container>
        </mjc-dlg>
      }
    }

    @if (pendingAccess; as pending) {
      <mjc-dlg Mode="modal" [Title]="pending.inheritsMembership ? 'Open ' + Settings.name + ' to ' + parentName + '?' : 'Seal ' + Settings.name + '?'" (Closed)="pendingAccess = null" (Submitted)="confirmAccessChange()">
        <ul style="list-style:disc;padding-left:var(--mj-space-5);font-size:var(--mj-text-sm);line-height:1.65" data-testid="settings-access-dialog">
          @if (!pending.inheritsMembership) {
            <li><strong>{{ clientPeopleText }} lose access</strong> and will no longer see this space.</li><li>Nothing is deleted; Shared items remain marked Shared if reopened later.</li>
          } @else if (clientGains) {
            <li><strong>{{ clientPeopleText }} gain access:</strong> {{ clientGainNames }}.</li><li>They will see Shared items only.</li>
          } @else {
            <li>Only {{ StaffOrgName ? StaffOrgName + ' ' : '' }}staff in {{ parentName }} gain access.</li>
          }
        </ul>
        @if (pending.inheritsMembership && clientGains) {
          <label class="row fw6 t-sm" style="cursor:pointer"><input type="checkbox" required data-testid="settings-access-confirm"> I have verified what is marked Shared in this space.</label>
        }
        <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn sm" [class.primary]="!pending.inheritsMembership" [class.shared-cta]="pending.inheritsMembership">{{ pending.inheritsMembership ? 'Confirm access change' : 'Seal space' }}</button><button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="pendingAccess = null">Cancel</button></ng-container>
      </mjc-dlg>
    }

    @if (iconPickerOpen) {
      <mjc-dlg Mode="modal" Title="Space icon & tint" (Closed)="iconPickerOpen = false" (Submitted)="applyIconPicker()">
        <div class="col" style="gap:var(--mj-space-2)" data-testid="settings-icon-dialog"><span class="fw6 t-sm">Icon shape</span><div class="pick-grid">@for (choice of iconChoices; track choice.Icon) {<label><input type="radio" name="pic-ic" [value]="choice.Icon" [checked]="pickedIcon === choice.Icon" [attr.aria-label]="choice.Label" (change)="pickedIcon = choice.Icon"><mjc-icon [Name]="choice.Icon" /></label>}</div></div>
        <div class="col" style="gap:var(--mj-space-2)"><span class="fw6 t-sm">Soft tint</span><div class="pick-grid">@for (hue of tintChoices; track hue.Tint) {<label [title]="hue.Label"><input type="radio" name="pic-tl" [value]="hue.Tint" [checked]="pickedTint === hue.Tint" [attr.aria-label]="hue.Label" (change)="pickedTint = hue.Tint"><span class="tile {{ hue.Tint }} sm"><mjc-icon [Name]="tileIcon" /></span></label>}</div></div>
        <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm">Apply</button><button type="button" class="btn sm" data-act="dlg-close" (click)="iconPickerOpen = false">Cancel</button></ng-container>
      </mjc-dlg>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabSpaceSettingsComponent implements OnInit {
  private settingsValue!: SpaceSettingsModel;

  @Input()
  public get Settings(): SpaceSettingsModel {
    return this.settingsValue;
  }
  public set Settings(value: SpaceSettingsModel) {
    this.settingsValue = value;
    if (!value) return;
    // The same space's settings arriving again (after a close or reopen) must not throw away what is being typed
    const sameSpace = !!this.formData && this.formData.id === value.id;
    if (sameSpace && this.isFormDirty()) {
      // The fresh row, with only what the person changed laid over it: another owner's change to a field they left alone stays
      this.formData = { ...value, ...this.changedFields() };
    } else {
      this.initFormData();
      this.appliedTint = null;
    }
    this.baselineJson = JSON.stringify(value);
    this.confirmingLifecycle = false;
    this.pendingAccess = null;
  }
  @Input() isSaving = false;
  /** Kept for the host's binding. The design confirms a save with a toast, which the host shows. */
  @Input() saveSuccessMessage = '';
  /** Kept for the host's binding. The design confirms a save with a toast, which the host shows. */
  @Input() saveInfoMessage = '';
  /** A root space has no parent, so the sub-space options aren't offered. */
  @Input() IsRootSpace = false;
  /** Optional parent space display name for access inheritance copy. */
  @Input() ParentSpaceName = '';
  /** The parent space is sealed: inheriting its seats brings no client people in. */
  @Input() ParentIsSealed = false;
  /** The client (outside) organization's display name, as "Inherits seats from X, including 4 {ClientLabel} people" names it. */
  @Input() ClientLabel = '';
  /** How many client people inheriting the parent's seats lets in, or sealing shuts out. */
  @Input() ClientPeopleCount = 0;
  /** The names of those client people, for the access confirmation (it names the first four). */
  @Input() ClientPeopleNames: readonly string[] = [];
  /** The staff organization's display name, as "Only {StaffOrgName} staff in X gain access." names it. */
  @Input() StaffOrgName = '';
  /** The space's stored tint, when it keeps one. Empty: the tint follows the space type. */
  @Input() Tint: TileTint | '' = '';

  /** The space's type keeps details of its own (a subtype): the host draws them in the `[mjcSettingsDetails]` slot. */
  @Input() HasDetails = false;
  @Input() DetailsTitle = '';
  /** The person may change them: Save and Discard are offered. False shows them read-only. */
  @Input() DetailsEditable = false;
  @Input() DetailsDirty = false;
  /** A required detail is empty: Save waits. */
  @Input() DetailsIncomplete = false;
  @Input() IsSavingDetails = false;
  @Input() DetailsMessage = '';
  @Input() DetailsError = '';
  @Output() SaveDetailsRequested = new EventEmitter<void>();
  @Output() DiscardDetailsRequested = new EventEmitter<void>();

  @Output() CloseSpaceRequested = new EventEmitter<void>();
  @Output() ReopenSpaceRequested = new EventEmitter<void>();
  @Output() PauseSpaceRequested = new EventEmitter<void>();
  /** The icon picker's Apply: the icon class is also saved with the settings; the tint has no column of its own yet. */
  @Output() IconTintApplied = new EventEmitter<CollabSpaceIconTintEvent>();

  /** True while a close or reopen is with the server: both buttons are off. */
  @Input() IsBusy = false;
  /** False when the person may reopen the space but not change its settings: the form is not shown, and there is nothing to save. */
  @Input() CanEdit = true;
  /** Whether the person may close (or, on a closed space, reopen) it: the button is offered only then. */
  @Input() CanChangeLifecycle = true;
  /** Whether the person holds 'Administer Spaces': the settings only that authorization may change (agent retrieval) are offered only then. */
  @Input() CanAdminister = false;
  /** Said in the read-only view: what the person may do instead. */
  @Input() ReadOnlyNote = '';
  /** What closing does under this space's post-close access, shown where the close is confirmed. */
  @Input() CloseConsequence = 'It becomes read-only for everyone.';
  /** Display name of the configured space assistant agent. */
  @Input() AgentName = '';
  /** Current space ID passed to contributed settings section components. */
  @Input() SpaceId = '';
  /** Current space type code passed to contributed settings section components. */
  @Input() SpaceTypeCode = '';
  /** Settings sections contributed by space-type UI drivers or BaseSpaceSettingsSection plugins. */
  @Input() ContributedSections: SpaceSettingsSectionDescriptor[] = [];
  /** Active sending MJ Communication Providers offered for per-space invite email overrides. */
  @Input() EmailProviderOptions: readonly string[] = [];

  @Output() SaveSettingsRequested = new EventEmitter<SpaceSettingsModel>();

  public formData!: SpaceSettingsModel;
  public confirmingLifecycle = false;
  /** The edited settings waiting on the access confirmation. */
  public pendingAccess: SpaceSettingsModel | null = null;
  public iconPickerOpen = false;
  public pickedIcon: CollabIconName = 'layers';
  public pickedTint: TileTint = 'rel';
  /** The tint the picker applied, shown until the host stores one. */
  private appliedTint: TileTint | null = null;
  public readonly iconChoices = SPACE_ICON_CHOICES;
  public readonly tintChoices = SPACE_TINT_CHOICES;
  private baselineJson = '';

  public ngOnInit(): void {
    if (!this.formData && this.Settings) {
      this.initFormData();
      this.baselineJson = JSON.stringify(this.Settings);
    }
  }

  public get parentName(): string {
    return this.ParentSpaceName.trim() || 'the parent space';
  }

  public get tileIcon(): CollabIconName {
    return SpaceIconFor(this.formData?.iconClass);
  }

  public get tileTint(): TileTint {
    return this.appliedTint ?? (this.Tint || TileTintOf(this.formData?.spaceType));
  }

  public get isTerminalStatus(): boolean {
    return !!this.formData?.isTerminal;
  }

  /** Closed for the read-only view's wording: a terminal status, or the status named Closed. */
  public get isClosedState(): boolean {
    return this.isTerminalStatus || this.formData?.status === 'Closed';
  }

  public get readOnlySubline(): string {
    if (this.isTerminalStatus) return 'Everyone keeps read access. Closed spaces cannot be changed.';
    if (this.isClosedState) return this.ReadOnlyNote || 'Everyone keeps read access. Closed spaces cannot be changed.';
    const type = (this.formData?.spaceType ?? '').trim();
    return `A space administrator manages configuration for ${type ? type + ' ' : ''}spaces.`;
  }

  public get isReopenLifecycleAction(): boolean {
    return !this.isTerminalStatus && (this.formData?.status === 'Paused' || this.formData?.status === 'Closed' || !!this.formData?.isReadOnly);
  }

  /** Opening a sealed space to the parent lets client people in, so the confirmation asks the person to check what is Shared. */
  public get clientGains(): boolean {
    return !this.ParentIsSealed && this.ClientPeopleCount > 0;
  }

  public get clientGainNames(): string {
    const shown = this.ClientPeopleNames.slice(0, 4);
    const more = this.ClientPeopleCount - shown.length;
    return `${shown.join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
  }

  /** "4 Northwind people", or "4 people" when the client has no name. */
  public get clientPeopleText(): string {
    const label = this.ClientLabel.trim();
    return `${this.ClientPeopleCount} ${label ? label + ' ' : ''}people`;
  }

  public setName(event: Event): void {
    this.formData = { ...this.formData, name: (event.target as HTMLInputElement).value };
  }

  public setDescription(event: Event): void {
    this.formData = { ...this.formData, description: (event.target as HTMLTextAreaElement).value };
  }

  public setInherits(inherits: boolean): void {
    this.formData = { ...this.formData, inheritsMembership: inherits };
  }

  public setRetrieval(value: SpaceSettingsModel['agentRetrieval']): void {
    if (!this.CanAdminister) return;
    this.formData = { ...this.formData, agentRetrieval: value };
  }

  public get emailProviderChoices(): string[] {
    const set = new Set<string>();
    for (const opt of this.EmailProviderOptions) {
      const trimmed = (opt ?? '').trim();
      if (trimmed) set.add(trimmed);
    }
    const current = (this.formData?.emailProviderName ?? '').trim();
    if (current) set.add(current);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  public get emailFromAddressError(): string {
    const raw = (this.formData?.emailFromAddress ?? '').trim();
    if (!raw) return '';
    return isValidEmailSender(raw) ? '' : 'Enter a valid email address (for example, invites@yourdomain.com).';
  }

  public get emailNeedsFromAddressHint(): boolean {
    return !!(this.formData?.emailProviderName ?? '').trim() && !(this.formData?.emailFromAddress ?? '').trim();
  }

  public setEmailProvider(event: Event): void {
    const value = (event.target as HTMLSelectElement).value.trim();
    this.formData = {
      ...this.formData,
      emailProviderName: value,
      emailFromAddress: value ? (this.formData.emailFromAddress ?? '') : '',
    };
  }

  public setEmailFromAddress(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.formData = { ...this.formData, emailFromAddress: value };
  }

  /** The Status radios take effect with Save settings, as the rest of the form does. */
  public onStatusOptionSelected(nextStatus: 'Active' | 'Paused'): void {
    if (!this.CanChangeLifecycle || this.IsBusy || this.isTerminalStatus) return;
    this.formData = { ...this.formData, status: nextStatus };
  }

  public onSubmit(event: Event): void {
    event.preventDefault();
    // A form inside a projected section submits through this one too; only this form's own submit saves the settings
    if (event.target !== event.currentTarget) return;
    this.saveChanges();
  }

  /** Save settings: a change to who gets in is confirmed first; everything else is saved at once. */
  public saveChanges(): void {
    if (this.isSaving) return;
    if (!this.formData.name.trim()) return;
    if (this.emailFromAddressError) return;
    const baseline = this.baseline();
    if (!this.IsRootSpace && baseline && this.formData.inheritsMembership !== baseline.inheritsMembership) {
      this.pendingAccess = { ...this.formData };
      return;
    }
    this.emitSave(this.formData);
  }

  public confirmAccessChange(): void {
    const pending = this.pendingAccess;
    this.pendingAccess = null;
    if (pending) this.emitSave(pending);
  }

  public confirmLifecycle(): void {
    this.confirmingLifecycle = false;
    if (this.isTerminalStatus) return;
    if (this.isReopenLifecycleAction) this.ReopenSpaceRequested.emit();
    else this.CloseSpaceRequested.emit();
  }

  public openIconPicker(): void {
    this.pickedIcon = this.tileIcon;
    this.pickedTint = this.tileTint;
    this.iconPickerOpen = true;
  }

  public applyIconPicker(): void {
    const choice = SPACE_ICON_CHOICES.find((c) => c.Icon === this.pickedIcon);
    this.iconPickerOpen = false;
    if (!choice) return;
    this.appliedTint = this.pickedTint;
    this.formData = { ...this.formData, iconClass: choice.IconClass };
    this.IconTintApplied.emit({ Icon: choice.Icon, IconClass: choice.IconClass, Tint: this.pickedTint });
    // The design applies the icon at once: only the icon is saved, other edits on the page wait for Save settings
    const baseline = this.baseline();
    if (baseline && baseline.iconClass !== choice.IconClass) this.SaveSettingsRequested.emit({ ...baseline, iconClass: choice.IconClass });
  }

  /** The fields go to the host's save; a Status change goes as a pause or a reopen, which the host saves on their own. */
  private emitSave(edited: SpaceSettingsModel): void {
    const baseline = this.baseline();
    const statusChanged = !!baseline && edited.status !== baseline.status;
    if (!statusChanged || Object.keys(this.changedFields(edited)).length > 0) this.SaveSettingsRequested.emit(edited);
    if (statusChanged && edited.status === 'Paused') this.PauseSpaceRequested.emit();
    else if (statusChanged && edited.status === 'Active') this.ReopenSpaceRequested.emit();
  }

  private baseline(): SpaceSettingsModel | null {
    return this.baselineJson ? (JSON.parse(this.baselineJson) as SpaceSettingsModel) : null;
  }

  /** The fields the person changed from what the form was built from. Status is the space's own, not a field they edit. */
  private changedFields(edited: SpaceSettingsModel = this.formData): Partial<SpaceSettingsModel> {
    const baseline = this.baseline();
    if (!edited || !baseline) return {};
    const changed: Partial<SpaceSettingsModel> = {};
    const keys = Object.keys(edited) as Array<keyof SpaceSettingsModel>;
    for (const key of keys) {
      if (key === 'status') continue;
      if (JSON.stringify(edited[key]) !== JSON.stringify(baseline[key])) {
        copySettingsField(changed, edited, key);
      }
    }
    return changed;
  }

  private isFormDirty(): boolean {
    return Object.keys(this.changedFields()).length > 0;
  }

  private initFormData(): void {
    this.formData = { ...this.Settings };
  }
}

function copySettingsField<K extends keyof SpaceSettingsModel>(
  target: Partial<SpaceSettingsModel>,
  source: SpaceSettingsModel,
  key: K,
): void {
  target[key] = source[key];
}

function isValidEmailSender(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return false;
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) return false;
  }
  const at = trimmed.indexOf('@');
  if (at <= 0 || at !== trimmed.lastIndexOf('@') || at === trimmed.length - 1) return false;
  const domain = trimmed.slice(at + 1);
  const dot = domain.indexOf('.');
  return dot > 0 && dot < domain.length - 1 && !domain.includes('..');
}

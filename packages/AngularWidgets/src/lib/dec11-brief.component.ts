import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { CollabDialogComponent } from './dialog.component';
import { CollabToastService } from './toast';
import { AvatarTintOf, FileBadgeOf, InitialsOf, TileTintOf } from './ui-helpers';

export type CollabDec11SinceKind = 'doc' | 'mjdoc' | 'chat' | 'seat';

export interface CollabDec11SinceItem {
  id: string;
  kind: CollabDec11SinceKind;
  label: string;
}

export type CollabDec11NeedsYouKind = 'task' | 'signoff' | 'seat' | 'reply' | 'draft';

export interface CollabDec11NeedsYouItem {
  id: string;
  kind: CollabDec11NeedsYouKind;
  label: string;
  sub: string;
  actionLabel: string;
  primary?: boolean;
}

/** The earlier priority / KPI row. Still rendered as an outcome row when `AgreedOutcomes` is not given. */
export interface CollabDec11OutcomeItem {
  id: string;
  title: string;
  group?: string;
  pct: number;
  tone: 'ok' | 'warn' | 'err';
  detail: string;
  target?: string;
  band?: 'Team' | 'Shared';
}

/** Where an agreed outcome stands. Set by staff in a check-in; never worked out from the number. */
export type CollabDec11OutcomeStatus = 'Not started' | 'On track' | 'At risk' | 'Achieved';
/** How an outcome is known to be achieved: a measured number, tasks in the space, or a done / not done milestone. */
export type CollabDec11OutcomeKind = 'metric' | 'tasks' | 'milestone';
/** The unit of a measured outcome: plain number, percent, dollars, or millions of dollars. */
export type CollabDec11OutcomeUnit = '' | '%' | '$' | '$M';

export interface CollabDec11OutcomeCheckin {
  id: string;
  /** Day label, for example "Today", "Yesterday", "Oct 3". */
  whenLabel: string;
  by: string;
  value?: number | null;
  status: CollabDec11OutcomeStatus;
  note: string;
}

export interface CollabDec11OutcomeTask {
  id: string;
  title: string;
  due?: string | null;
  done: boolean;
  band?: 'Team' | 'Shared';
}

export interface CollabDec11AgreedOutcome {
  id: string;
  title: string;
  status: CollabDec11OutcomeStatus;
  kind: CollabDec11OutcomeKind;
  ownerId?: string | null;
  ownerName?: string | null;
  /** What is measured (metric outcomes). */
  metric?: string;
  unit?: CollabDec11OutcomeUnit;
  base?: number;
  target?: number;
  current?: number;
  /** Due date label (milestone outcomes). */
  due?: string | null;
  done?: boolean;
  /** Newest first. */
  checkins?: ReadonlyArray<CollabDec11OutcomeCheckin>;
  /** The tasks that count (tasks outcomes) or the supporting tasks (other kinds). */
  tasks?: ReadonlyArray<CollabDec11OutcomeTask>;
  /** Files linked as evidence. */
  evidence?: ReadonlyArray<CollabDec11PinnedFile>;
}

export interface CollabDec11OutcomeSaveEvent {
  /** Null for a new outcome. */
  id: string | null;
  title: string;
  ownerId: string | null;
  ownerName: string;
  kind: CollabDec11OutcomeKind;
  metric?: string;
  unit?: CollabDec11OutcomeUnit;
  base?: number;
  target?: number;
  due?: string;
  taskIds: string[];
}

export interface CollabDec11OutcomeCheckinEvent {
  outcomeId: string;
  status: CollabDec11OutcomeStatus;
  note: string;
  /** The new value (metric), the counted tasks done (tasks), or null (milestone). */
  value: number | null;
  /** Whether the milestone is complete; null for other kinds. */
  done: boolean | null;
}

export type CollabDec11ActivityKind = 'doc' | 'chat' | 'task' | 'meeting' | 'notice';

export interface CollabDec11ActivityItem {
  id: string;
  kind: CollabDec11ActivityKind;
  who: string;
  text: string;
  timeLabel: string;
}

export interface CollabDec11MainChat {
  id: string;
  title: string;
  band?: 'Team' | 'Shared';
  lastAuthor?: string;
  lastText?: string;
  unread?: boolean;
}

export type CollabDec11PinnedFileKind = 'pdf' | 'doc' | 'xls' | 'ppt' | 'img' | 'other';

export interface CollabDec11PinnedFile {
  id: string;
  title: string;
  kind: CollabDec11PinnedFileKind;
  isMjDoc?: boolean;
  folder: string;
  meta: string;
  band?: 'Team' | 'Shared';
  flagCount?: number;
}

export interface CollabDec11KeyContact {
  id: string;
  name: string;
  initials: string;
  role: string;
  org: string;
  isExternal: boolean;
  email?: string | null;
  phone?: string | null;
  contactHidden: boolean;
}

/** One key engagement role (Account Director, Client Key POC, ...) and who holds it. */
export interface CollabDec11KeyRole {
  id: string;
  label: string;
  /** A role held by someone from the client side. */
  isClientRole: boolean;
  person: CollabDec11KeyContact | null;
}

export interface CollabDec11KeyRoleAssignment {
  roleId: string;
  personId: string | null;
  label?: string;
  isClientRole?: boolean;
}

interface KeyRoleDraftRow {
  id: string;
  label: string;
  personId: string;
  isClientRole: boolean;
}

export interface CollabDec11ChildSpace {
  id: string;
  name: string;
  summary: string;
  status: 'Active' | 'Paused' | 'Closed';
  typeLabel?: string;
}

export interface CollabDec11ContactActionEvent {
  contactId: string;
  channel: 'email' | 'phone' | 'chat';
  value?: string;
}

/** One row of the Agreed outcomes list, from either outcome model. */
interface OutcomeRowView {
  id: string;
  title: string;
  measure: string;
  note: string;
  pct: number;
  status: CollabDec11OutcomeStatus | null;
  chipClass: string;
  barClass: string;
  barLabel: string;
}

/** The numbers behind one agreed outcome, as the design works them out. */
interface OutcomeFigures {
  pct: number;
  base: number;
  target: number;
  current: number;
  baseLabel: string;
  targetLabel: string;
  currentLabel: string;
  measure: string;
  met: boolean;
  barClass: string;
  chipClass: string;
  barLabel: string;
  tasks: ReadonlyArray<CollabDec11OutcomeTask>;
  last: CollabDec11OutcomeCheckin | null;
}

interface OutcomeFormDraft {
  id: string | null;
  title: string;
  ownerId: string;
  kind: CollabDec11OutcomeKind;
  metric: string;
  unit: CollabDec11OutcomeUnit;
  base: string;
  target: string;
  due: string;
  taskIds: string[];
}

interface CheckinDraft {
  value: string;
  done: boolean;
  status: CollabDec11OutcomeStatus;
  note: string;
}

type BriefDialog =
  | { kind: 'outcome'; id: string }
  | { kind: 'outcomes' }
  | { kind: 'outcome-form' }
  | { kind: 'checkin'; id: string }
  | { kind: 'key-roles' };

type BriefDialogKind = BriefDialog['kind'];

/** The order outcomes are listed in: the ones that need attention first. */
const OUTCOME_ORDER: readonly CollabDec11OutcomeStatus[] = ['At risk', 'On track', 'Not started', 'Achieved'];
/** The design lists four outcomes on the Brief; the rest sit behind "View all". */
const OUTCOME_MAX = 4;
/** The design shows the six newest activity rows. */
const RECENT_MAX = 6;
/** The since-your-last-visit bar holds at most three pills. */
const SINCE_MAX = 3;
/** The People card shows ten avatars, then "+N more". */
const PEOPLE_AVATAR_MAX = 10;

/** The statuses as the check-in dialog lists them. */
const OUTCOME_STATUSES: readonly CollabDec11OutcomeStatus[] = ['Not started', 'On track', 'At risk', 'Achieved'];
const STATUS_CHIP: Record<CollabDec11OutcomeStatus, string> = {
  'Not started': '',
  'On track': 'brand',
  'At risk': 'warn',
  Achieved: 'ok',
};
const STATUS_BAR: Record<CollabDec11OutcomeStatus, string> = {
  'Not started': 'idle',
  'On track': '',
  'At risk': 'warn',
  Achieved: 'ok',
};
const UNIT_OPTIONS: ReadonlyArray<{ value: CollabDec11OutcomeUnit; label: string }> = [
  { value: '', label: 'Number' },
  { value: '%', label: 'Percent' },
  { value: '$', label: 'Dollars' },
  { value: '$M', label: 'Dollars (millions)' },
];
const TYPE_ICONS: ReadonlyArray<[string, CollabIconName]> = [
  ['relationship', 'building'],
  ['engagement', 'brief'],
  ['workstream', 'layers'],
  ['committee', 'gavel'],
  ['cohort', 'cap'],
];

function formatOutcomeValue(unit: CollabDec11OutcomeUnit, value: number): string {
  if (unit === '%') return `${value}%`;
  if (unit === '$') return `$${Number(value).toLocaleString()}`;
  if (unit === '$M') return `$${value}M`;
  return String(value);
}

function clampPercent(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
}

@Component({
  selector: 'mjc-dec11-brief',
  standalone: true,
  imports: [CollabIconComponent, CollabDialogComponent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="main-pane" data-testid="dec11-brief"><div class="container">
      <section class="card pad" data-testid="brief-summary-card">
        <p class="secondary" style="max-width:75ch" data-testid="brief-summary-text">{{ Summary }}</p>
        @if (ProgressPct != null) {
          <div class="row" style="margin-top:var(--mj-space-2-5);flex-wrap:wrap;gap:var(--mj-space-3)" data-testid="brief-progress-row">
            <span class="fw6 t-sm">{{ ProgressLabel }}</span>
            <div style="flex:0 1 220px;min-width:140px;height:7px;border-radius:var(--mj-radius-full);background:var(--mj-bg-surface-sunken);border:1px solid var(--mj-border-default);overflow:hidden"><div style="height:100%;background:var(--mj-brand-primary)" [style.width.%]="ClampedProgressPct"></div></div>
            @if (ProgressNext) {
              <span class="t-sm muted"><mjc-icon Name="cal" /> {{ ProgressNext }}</span>
            }
          </div>
        }
      </section>

      @if (NeedsOnTop) {
        <ng-container *ngTemplateOutlet="needsBlock" />
      }

      @if (ShowOutcomes) {
        <section data-testid="brief-outcomes-section">
          <div class="sec-head">
            <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1) var(--mj-space-3)"><h2 class="sec-title"><mjc-icon Name="target" /><span>Agreed outcomes ({{ OutcomeRows.length }})</span></h2>@if (OutcomeRows.length > 1 && OutcomeTally) {<span class="t-sm muted" data-testid="brief-outcomes-tally">{{ OutcomeTally }}</span>}</div>
            <div class="row">@if (MoreOutcomes > 0) {<button type="button" class="btn ghost sm" data-testid="brief-outcomes-all-btn" (click)="OnViewOutcomes(null)">View all {{ OutcomeRows.length }}</button>}@if (CanEdit) {<button type="button" class="btn sm" data-testid="brief-outcomes-add-btn" (click)="OpenOutcomeForm(null)"><mjc-icon Name="plus" /><span>Add outcome</span></button>}</div>
          </div>
          @if (OutcomeRows.length) {
            <ul class="card list">
              @for (row of ShownOutcomeRows; track row.id) {
                <li><button type="button" class="row-main" title="Open outcome" [attr.data-testid]="'brief-outcome-' + row.id" (click)="OnViewOutcomes(row.id)">
                  <span class="grow" style="min-width:0"><span class="row-title" style="display:block">{{ row.title }}</span><span class="t-sm clamp2"><span class="fw6 secondary">{{ row.measure }}</span>@if (row.note) {<span class="muted"> · {{ row.note }}</span>}</span></span>
                  <span class="t-sm fw6 o-pct" [attr.data-testid]="'brief-outcome-pct-' + row.id">{{ row.pct }}%</span><span class="o-bar hide-narrow" [class]="row.barClass" role="img" [attr.aria-label]="row.barLabel"><span [style.width.%]="row.pct"></span></span>@if (row.status) {<span class="chip" [class]="row.chipClass">{{ row.status }}</span>}
                </button></li>
              }
              @if (MoreOutcomes > 0) {
                <li><button type="button" class="row-main t-sm fw6" style="color:var(--mj-text-link)" data-testid="brief-outcomes-more" (click)="OnViewOutcomes(null)">{{ MoreOutcomesLabel }}</button></li>
              }
            </ul>
          } @else {
            <div class="card pad" data-testid="brief-outcomes-empty">
              <p class="t-sm muted">No outcomes agreed yet. Add the results this engagement is meant to deliver, each with a measure, so they stay in view for both teams.</p>
              @if (CanEdit) {
                <div class="row" style="margin-top:var(--mj-space-2-5)">
                  <button type="button" class="btn primary sm" data-testid="brief-outcomes-empty-add-btn" (click)="OpenOutcomeForm(null)"><mjc-icon Name="plus" /><span>Add outcome</span></button>
                </div>
              }
            </div>
          }
        </section>
      }

      @if (ShownSinceItems.length) {
        <div class="since-bar" role="region" aria-label="Since your last visit" data-testid="brief-since-bar">
          <div class="since-links">
            <strong>Since your last visit:</strong>
            @for (item of ShownSinceItems; track item.id) {
              <button type="button" class="since-pill" [attr.data-testid]="'brief-since-' + item.id" (click)="SinceItemClicked.emit(item)"><mjc-icon [Name]="SinceIcon(item.kind)" /><span>{{ item.label }}</span></button>
            }
          </div>
          @if (SinceTimestampLabel) {
            <span class="t-xs muted" data-testid="brief-since-ts">{{ SinceTimestampLabel }}</span>
          }
        </div>
      }

      <div class="cols" [style.grid-template-columns]="ShowLeftColumn ? null : 'minmax(0, 1fr)'" data-testid="brief-cols">
        @if (ShowLeftColumn) {
          <div class="brief-main" data-testid="brief-main">
            @if (ShowWelcome) {
              <section class="card action-card pad" data-testid="brief-welcome">
                <h2 class="sec-title">{{ WelcomeTitle }}</h2>
                <ul class="col" style="gap:var(--mj-space-2);margin:var(--mj-space-3) 0">
                  <li class="row"><mjc-icon Name="file" /><span><button type="button" class="fw6" style="text-decoration:underline" data-testid="brief-welcome-files" (click)="ViewAllFiles.emit()">Read what {{ StaffOrgName || 'the team' }} has shared</button> so far.</span></li>
                  <li class="row"><mjc-icon Name="chat" /><span><button type="button" class="fw6" style="text-decoration:underline" data-testid="brief-welcome-chat" (click)="OnWelcomeAsk()">Ask the team a question</button>. Everyone in the space reads it.</span></li>
                  <li class="row"><mjc-icon Name="spark" /><span><button type="button" class="fw6" style="text-decoration:underline" data-testid="brief-welcome-assistant" (click)="OpenAssistant.emit()">Ask Space Assistant privately</button>. Only you see that conversation.</span></li>
                </ul>
                <button type="button" class="btn sm" data-testid="brief-first-run-done" (click)="OnFirstRunDone()">Got it</button>
              </section>
            }

            @if (ShowNeeds && !NeedsOnTop) {
              <ng-container *ngTemplateOutlet="needsBlock" />
            }

            @if (RecentItems.length) {
              <section data-testid="brief-activity-section">
                <div class="sec-head"><h2 class="sec-title">Recent activity</h2></div>
                <ul class="card quiet list">
                  @for (act of RecentItems; track act.id) {
                    <li><button type="button" class="row-main" [attr.data-testid]="'brief-activity-' + act.id" (click)="ActivityClicked.emit(act)"><mjc-icon [Name]="ActivityIcon(act.kind)" /><span class="grow"><span>@if (act.who) {<strong>{{ act.who }}</strong>}{{ act.who ? ' ' : '' }}{{ act.text }}</span><span class="t-sm muted" style="display:block">{{ act.timeLabel }}</span></span></button></li>
                  }
                </ul>
              </section>
            }

            @if (ChildSpaces.length) {
              <section data-testid="brief-child-spaces-section">
                <div class="sec-head"><h2 class="sec-title">Inside {{ SpaceName || 'this space' }} ({{ ChildSpaces.length }})</h2></div>
                <div class="grid-cards">
                  @for (child of ChildSpaces; track child.id) {
                    <button type="button" class="card pad card-btn" [attr.data-testid]="'brief-child-space-' + child.id" (click)="OpenChildSpace.emit(child.id)">
                      <span class="row" style="width:100%;justify-content:space-between"><span class="tile sm" [class]="TileTint(child.typeLabel)" aria-hidden="true"><mjc-icon [Name]="TileIcon(child.typeLabel)" /></span><span class="chip" [class.warn]="child.status === 'Paused'">{{ child.status }}</span></span>
                      <span class="fw6">{{ child.name }}</span>
                      <span class="t-sm muted">{{ child.summary }}</span>
                    </button>
                  }
                </div>
              </section>
            }

            <ng-content />
          </div>
        }

        <div class="brief-side" data-testid="brief-side">
          @if (VisibleMainChat; as chat) {
            <section data-testid="brief-chat-section">
              <div class="sec-head"><h2 class="sec-title">Chat</h2><button type="button" class="btn ghost sm" data-testid="brief-all-chat-btn" (click)="ViewAllChat.emit()">All {{ TotalChatCount || 1 }}</button></div>
              <ul class="card list">
                <li><button type="button" class="row-main" data-testid="brief-main-chat-btn" (click)="OpenChatThread.emit(chat.id)">
                  <mjc-icon Name="chat" />
                  <span class="grow" style="min-width:0"><span class="row-title" style="display:block">@if (IsLocked(chat.band)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ chat.title }}</span><span class="t-sm muted ellipsis" style="display:block">{{ ChatPreview(chat) }}</span></span>
                  @if (chat.unread) {<span class="chip brand" data-testid="brief-chat-unread">New</span>}
                </button></li>
              </ul>
            </section>
          }

          @if (HasFiles && VisiblePinnedFiles.length) {
            <section data-testid="brief-pinned-section">
              <div class="sec-head"><h2 class="sec-title"><mjc-icon Name="pin" /><span>Pinned by you ({{ VisiblePinnedFiles.length }})</span></h2><button type="button" class="btn ghost sm" data-testid="brief-all-files-btn" (click)="ViewAllFiles.emit()">All {{ TotalFileCount || VisiblePinnedFiles.length }}</button></div>
              <ul class="card list">
                @for (file of VisiblePinnedFiles; track file.id) {
                  <li>
                    <button type="button" class="row-main" [attr.data-testid]="'brief-pinned-' + file.id" (click)="OnPinnedFileClick(file)">
                      <span class="ftype" [class]="Badge(file.kind).Class">{{ Badge(file.kind).Label }}</span>
                      <span class="grow"><span class="row-title" style="display:block"><span style="color:var(--mj-brand-primary);margin-right:var(--mj-space-1)" aria-hidden="true"><mjc-icon Name="pin" /></span>@if (IsLocked(file.band)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ file.title }}</span><span class="t-sm muted">{{ file.folder }} · {{ file.meta }}</span></span>
                      @if (ShowStaffControls && file.flagCount) {<span class="chip warn" [attr.data-testid]="'brief-pinned-flags-' + file.id">{{ file.flagCount }} {{ file.flagCount === 1 ? 'flag' : 'flags' }}</span>}
                    </button>
                  </li>
                }
              </ul>
            </section>
          }

          @if (ShowKeyContacts) {
            <section data-testid="brief-key-contacts-section">
              <div class="sec-head"><h2 class="sec-title"><mjc-icon Name="star" /><span>Key contacts</span></h2>@if (CanEdit) {<button type="button" class="btn ghost sm" data-testid="brief-key-roles-edit" (click)="OpenKeyRoles()">{{ KeyRoleRows.length ? 'Edit' : 'Choose' }}</button>}</div>
              @if (KeyRoleRows.length) {
                <ul class="card list">
                  @for (role of KeyRoleRows; track role.id) {
                    <li [attr.data-testid]="'brief-key-contact-' + role.id">
                      <span class="row-main">@if (role.person; as p) {<span class="av sm" [class]="Tint(p.id || p.name)" [class.ext]="(p.isExternal || role.isClientRole) && ShowStaffControls" aria-hidden="true">{{ p.initials || Initials(p.name) }}</span>} @else {<span class="av c7 sm" aria-hidden="true">?</span>}<span class="grow"><span class="t-xs fw6 muted" style="display:block">{{ role.label }}</span><span class="row-title" [class.muted]="!role.person">{{ role.person ? role.person.name : 'Not assigned' }}</span></span></span>
                      @if (role.person; as p) {
                        <span class="row-side">@if (ShownEmail(p); as email) {<a class="icon-btn" [href]="'mailto:' + email" [title]="email" [attr.aria-label]="'Email ' + p.name" [attr.data-testid]="'brief-key-contact-email-' + role.id"><mjc-icon Name="mail" /></a>}@if (ShownPhone(p); as phone) {<a class="icon-btn" [href]="'tel:' + phone" [title]="phone" [attr.aria-label]="'Call ' + p.name" [attr.data-testid]="'brief-key-contact-phone-' + role.id"><mjc-icon Name="phone" /></a>}</span>
                      }
                    </li>
                  }
                </ul>
              } @else {
                <div class="card pad">
                  <p class="t-sm muted">No key contacts chosen yet. Pick the go-to people for this space and label each person's role.</p>
                </div>
              }
            </section>
          }

          <section data-testid="brief-people-section">
            <div class="sec-head"><h2 class="sec-title"><mjc-icon Name="users" /><span>People ({{ ResolvedPeopleCount }})</span></h2><button type="button" class="btn ghost sm" data-testid="brief-all-people-btn" (click)="ViewAllPeople.emit()">View all</button></div>
            <div class="card pad">
              <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1-5)" data-testid="brief-people-avatars">
                @for (p of PeopleAvatars; track p.id) {<span class="av md" [class]="Tint(p.id || p.name)" [class.ext]="p.isExternal && ShowStaffControls" aria-hidden="true">{{ p.initials || Initials(p.name) }}</span>}
                @if (ResolvedPeopleCount > PeopleAvatarMax) {<span class="t-sm muted">+{{ ResolvedPeopleCount - PeopleAvatarMax }} more</span>}
              </div>
              <p class="t-sm muted" style="margin-top:var(--mj-space-2)" data-testid="brief-people-footer">
                @if (IsMixed) {
                  @if (ShowStaffControls) {<strong>{{ StaffCount }} Your team{{ StaffOrgName ? ' (' + StaffOrgName + ')' : '' }}</strong> · {{ ExternalCount }} Outside ({{ ExternalOrgLabel }})}
                  @else {<strong>{{ ExternalCount }} Your team ({{ ExternalOrgLabel }})</strong> · {{ StaffCount }} {{ StaffOrgName || 'staff' }}}
                } @else { {{ StaffCount }} {{ StaffOrgName ? StaffOrgName + ' ' : '' }}staff · Sealed }
              </p>
            </div>
          </section>
        </div>
      </div>
    </div></main>

    <ng-template #needsBlock>
      <section [class.needs-top]="NeedsOnTop" data-testid="brief-needs-section">
        <div class="sec-head"><h2 class="sec-title"><span class="needs-pill" data-testid="brief-needs-count">Needs you ({{ NeedsYouItems.length }})</span></h2>@if (HasTasks) {<button type="button" class="btn ghost sm" data-testid="brief-all-tasks-btn" (click)="ViewAllTasks.emit()">All tasks</button>}</div>
        <ul class="card action-card list">
          @for (item of NeedsYouItems; track item.id) {
            <li [attr.data-testid]="'brief-needs-item-' + item.id">
              <span class="row-main"><mjc-icon [Name]="NeedsIcon(item.kind)" /><span class="grow"><span class="row-title" style="display:block">{{ item.label }}</span><span class="t-sm muted">{{ item.sub }}</span></span></span>
              <span class="row-side"><button type="button" class="btn sm" [class.primary]="IsNeedsPrimary(item)" [attr.data-testid]="'brief-needs-action-' + item.id" (click)="NeedsActionClicked.emit(item)">{{ item.actionLabel }}</button></span>
            </li>
          }
        </ul>
      </section>
    </ng-template>

    @switch (Dialog?.kind) {
      @case ('outcome') {
        @if (DrawerOutcome; as o) {
          @if (FiguresOf(o); as f) {
            <mjc-dlg Mode="drawer" [Title]="o.title" (Closed)="OnDialogClosed('outcome')">
              <dl class="facts" data-testid="brief-outcome-drawer">
                <dt>Status</dt><dd><span class="chip" [class]="f.chipClass">{{ o.status }}</span>@if (f.last; as last) {<span class="t-sm muted">set {{ last.whenLabel === 'Today' ? 'today' : last.whenLabel }} by {{ last.by }}</span>}</dd>
                @if (o.ownerName) {<dt>Owner</dt><dd><span class="av sm" [class]="Tint(o.ownerId || o.ownerName)" aria-hidden="true">{{ Initials(o.ownerName) }}</span><span class="fw6">{{ o.ownerName }}</span></dd>}
              </dl>
              @if (o.kind === 'milestone') {
                <div class="o-measure">
                  <span class="t-xs fw6 muted">Milestone</span>
                  <div class="row"><mjc-icon [Name]="o.done ? 'check' : 'cal'" /><span class="o-val">{{ f.measure }}</span><span class="fw6" style="margin-left:auto">{{ f.pct }}%</span></div>
                  <span class="o-bar big" [class]="f.barClass" role="img" [attr.aria-label]="f.barLabel"><span [style.width.%]="f.pct"></span></span>
                  <span class="t-xs muted">This outcome is either done or not done, so it has no number to track.</span>
                </div>
              } @else {
                <div class="o-measure">
                  <span class="t-xs fw6 muted">{{ o.kind === 'tasks' ? 'Tasks done' : (o.metric || 'Measure') }}</span>
                  <div class="row" style="align-items:baseline;flex-wrap:wrap"><span class="o-val">{{ o.kind === 'tasks' ? f.current + ' of ' + f.target : f.currentLabel }}</span><span class="t-sm muted">{{ o.kind === 'tasks' ? 'counted from the tasks below' : 'now' }}</span>@if (f.met) {<span class="chip ok">Target met</span>}<span class="fw6" style="margin-left:auto">{{ f.pct }}%</span></div>
                  <span class="o-bar big" [class]="f.barClass" role="img" [attr.aria-label]="f.barLabel"><span [style.width.%]="f.pct"></span></span>
                  @if (o.kind === 'tasks') {
                    @if (f.tasks.length) {
                      <ul class="ver-list">
                        @for (x of f.tasks; track x.id) {
                          <li><button type="button" class="row grow t-sm" style="text-align:left;min-width:0" [attr.data-testid]="'brief-outcome-task-' + x.id" (click)="OnOutcomeTaskClick(x.id)"><span class="o-tick" [class.on]="x.done" aria-hidden="true">@if (x.done) {<mjc-icon Name="check" />}</span><span class="grow" [class.done-text]="x.done">@if (IsLocked(x.band)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ x.title }}@if (x.band === 'Team' && IsMixed) {<span class="muted"> · not counted</span>}<span class="sr">{{ x.done ? ' (done)' : ' (not done)' }}</span></span><span class="muted">{{ x.due || '' }}</span></button></li>
                        }
                      </ul>
                    } @else {
                      <span class="t-sm muted">No tasks chosen yet. Edit the outcome to pick them.</span>
                    }
                  } @else {
                    <div class="row t-sm muted" style="justify-content:space-between"><span>Started at {{ f.baseLabel }}</span><span>Target {{ f.targetLabel }}</span></div>
                    @if (f.last; as last) {<span class="t-xs muted">Last updated {{ last.whenLabel }} by {{ last.by }}</span>}
                  }
                </div>
              }
              <section class="col" style="gap:var(--mj-space-1-5)">
                <h3 class="sec-title"><mjc-icon Name="history" /><span>Check-ins ({{ o.checkins?.length ?? 0 }})</span></h3>
                @if (o.checkins?.length) {
                  <ul class="ver-list in-drawer">
                    @for (c of o.checkins ?? []; track c.id) {
                      <li style="align-items:flex-start"><span class="grow t-sm"><span class="fw6">{{ c.whenLabel }}{{ CheckinValueLabel(o, c) }}</span><span class="muted"> · {{ c.by }}</span>@if (c.note) {<span class="secondary" style="display:block">{{ c.note }}</span>}</span><span class="chip" [class]="ChipClass(c.status)">{{ c.status }}</span></li>
                    }
                  </ul>
                } @else {
                  <p class="t-sm muted">No check-ins yet.</p>
                }
              </section>
              @if (o.kind !== 'tasks' && f.tasks.length) {
                <section class="col" style="gap:var(--mj-space-1-5)">
                  <h3 class="sec-title"><mjc-icon Name="tasks" /><span>Supporting tasks ({{ f.tasks.length }})</span></h3>
                  <ul class="ver-list in-drawer">
                    @for (x of f.tasks; track x.id) {
                      <li><button type="button" class="row grow t-sm" style="text-align:left;min-width:0" [attr.data-testid]="'brief-outcome-task-' + x.id" (click)="OnOutcomeTaskClick(x.id)"><span class="o-tick" [class.on]="x.done" aria-hidden="true">@if (x.done) {<mjc-icon Name="check" />}</span><span class="grow" [class.done-text]="x.done">@if (IsLocked(x.band)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ x.title }}<span class="sr">{{ x.done ? ' (done)' : ' (not done)' }}</span></span><span class="muted">{{ x.due || '' }}</span></button></li>
                    }
                  </ul>
                  <span class="t-xs muted">These do not change the progress above.</span>
                </section>
              }
              <section class="col" style="gap:var(--mj-space-1-5)">
                <h3 class="sec-title"><mjc-icon Name="file" /><span>Evidence ({{ EvidenceOf(o).length }})</span></h3>
                @if (EvidenceOf(o).length) {
                  <ul class="ver-list in-drawer">
                    @for (d of EvidenceOf(o); track d.id) {
                      <li><button type="button" class="row grow t-sm" style="text-align:left;min-width:0" [attr.data-testid]="'brief-outcome-file-' + d.id" (click)="OnEvidenceClick(d)"><span class="ftype" [class]="Badge(d.kind).Class">{{ Badge(d.kind).Label }}</span><span class="grow" style="min-width:0"><span class="fw6" style="display:block">@if (IsLocked(d.band)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ d.title }}</span><span class="muted">{{ d.meta }}</span></span></button></li>
                    }
                  </ul>
                } @else {
                  <p class="t-sm muted">No files linked to this outcome.</p>
                }
              </section>
              <ng-container ngProjectAs="[dlgFoot]">
                @if (CanEdit) {<button type="button" class="btn primary sm" data-testid="brief-outcome-checkin-btn" (click)="OpenCheckin(o.id)"><mjc-icon Name="plus" /><span>Add check-in</span></button><button type="button" class="btn sm" data-testid="brief-outcome-add-task-btn" (click)="OnAddTaskForOutcome(o.id)"><mjc-icon Name="plus" /><span>Add task</span></button><button type="button" class="btn sm" data-testid="brief-outcome-edit-btn" (click)="OpenOutcomeForm(o.id)"><mjc-icon Name="edit" /><span>Edit</span></button>}<button type="button" class="btn sm" style="margin-left:auto" (click)="CloseDialog()">Close</button>
              </ng-container>
            </mjc-dlg>
          }
        }
      }
      @case ('outcomes') {
        <mjc-dlg Mode="drawer" [Title]="'Agreed outcomes (' + OutcomeRows.length + ')'" (Closed)="OnDialogClosed('outcomes')">
          <p class="t-sm muted" data-testid="brief-outcomes-drawer">{{ OutcomeTally }}</p>
          @for (group of OutcomeGroups; track group.status) {
            <section class="col" style="gap:var(--mj-space-1-5)"><h3 class="sec-title">{{ group.status }} ({{ group.rows.length }})</h3><ul class="card list" style="box-shadow:none">
              @for (row of group.rows; track row.id) {
                <li><button type="button" class="row-main" title="Open outcome" (click)="OnViewOutcomes(row.id)">
                  <span class="grow" style="min-width:0"><span class="row-title" style="display:block">{{ row.title }}</span><span class="t-sm clamp2"><span class="fw6 secondary">{{ row.measure }}</span>@if (row.note) {<span class="muted"> · {{ row.note }}</span>}</span></span>
                  <span class="t-sm fw6 o-pct">{{ row.pct }}%</span><span class="o-bar hide-narrow" [class]="row.barClass" role="img" [attr.aria-label]="row.barLabel"><span [style.width.%]="row.pct"></span></span><span class="chip" [class]="row.chipClass">{{ row.status }}</span>
                </button></li>
              }
            </ul></section>
          }
          <ng-container ngProjectAs="[dlgFoot]">
            @if (CanEdit) {<button type="button" class="btn sm" (click)="OpenOutcomeForm(null)"><mjc-icon Name="plus" /><span>Add outcome</span></button>}<button type="button" class="btn primary sm" style="margin-left:auto" (click)="CloseDialog()">Done</button>
          </ng-container>
        </mjc-dlg>
      }
      @case ('outcome-form') {
        @if (OutcomeForm; as form) {
          <mjc-dlg Mode="modal" [Title]="form.id ? 'Edit outcome' : 'Add outcome'" (Closed)="OnDialogClosed('outcome-form')" (Submitted)="SubmitOutcomeForm()">
            <div class="form-field" data-testid="brief-outcome-form"><label for="oc-t">Outcome</label><input #ocTitle class="input" id="oc-t" required maxlength="120" [value]="form.title" (input)="form.title = ocTitle.value" placeholder="e.g., Cut inventory holding cost by 10%" autofocus><span class="t-xs muted">One short line that both teams agreed to.</span></div>
            <div class="form-field"><label for="oc-o">Owner</label><select #ocOwner class="select" id="oc-o" (change)="form.ownerId = ocOwner.value">@for (p of StaffPeople; track p.id) {<option [value]="p.id" [selected]="IdsEqual(p.id, form.ownerId)">{{ p.name }}</option>}</select></div>
            <div class="form-field"><label for="oc-k">How will you know it is achieved?</label><select #ocKind class="select" id="oc-k" (change)="SetFormKind(ocKind.value)"><option value="metric" [selected]="form.kind === 'metric'">A number we can measure</option><option value="tasks" [selected]="form.kind === 'tasks'">Tasks in this space that must be done</option><option value="milestone" [selected]="form.kind === 'milestone'">A milestone that is done or not done</option></select></div>
            <div id="oc-metric" class="col" style="gap:var(--mj-space-3)" [hidden]="form.kind !== 'metric'">
              <div class="form-field"><label for="oc-m">What is measured</label><input #ocMetric class="input" id="oc-m" maxlength="80" [value]="form.metric" (input)="form.metric = ocMetric.value" [required]="form.kind === 'metric'" placeholder="e.g., Annual inventory holding cost"></div>
              <div class="o-grid">
                <div class="form-field"><label for="oc-u">Unit</label><select #ocUnit class="select" id="oc-u" (change)="SetFormUnit(ocUnit.value)">@for (u of UnitOptions; track u.value) {<option [value]="u.value" [selected]="form.unit === u.value">{{ u.label }}</option>}</select></div>
                <div class="form-field"><label for="oc-b">Starting value</label><input #ocBase class="input" id="oc-b" type="number" step="any" [value]="form.base" (input)="form.base = ocBase.value"></div>
                <div class="form-field"><label for="oc-g">Target</label><input #ocTarget class="input" id="oc-g" type="number" step="any" [value]="form.target" (input)="form.target = ocTarget.value" [required]="form.kind === 'metric'"></div>
              </div>
            </div>
            <div id="oc-mile" class="form-field" [hidden]="form.kind !== 'milestone'"><label for="oc-d">Due date</label><input #ocDue class="input" id="oc-d" [value]="form.due" (input)="form.due = ocDue.value" placeholder="e.g., Oct 9"></div>
            <fieldset id="oc-tasks" class="col" style="gap:var(--mj-space-1-5);border:0;padding:0;margin:0"><legend class="fw6 t-sm" style="padding:0;margin-bottom:var(--mj-space-1)" id="oc-tk-l">{{ form.kind === 'tasks' ? 'Tasks that count' : 'Supporting tasks (optional)' }}</legend>
              <div class="col o-pick" style="gap:var(--mj-space-1-5)">@for (x of PickableTasks; track x.id) {<label class="row t-sm" style="cursor:pointer"><input #ocTask type="checkbox" name="oc-tk" [value]="x.id" [checked]="IsFormTask(x.id)" (change)="ToggleFormTask(x.id, ocTask.checked)"><span>@if (IsLocked(x.band)) {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ x.title }} <span class="muted">· {{ x.due || 'No date' }}</span></span></label>}</div>
              <span class="t-xs muted" id="oc-tk-h">{{ FormTasksHint }}</span>
            </fieldset>
            <p class="t-xs muted">{{ form.id ? 'To update progress or status, add a check-in.' : 'It starts as Not started. Add a check-in when there is progress to report.' }}</p>
            @if (IsMixed) {<p class="t-xs muted row"><mjc-icon Name="eye" /><span>Outcomes and their check-ins are visible to everyone in {{ SpaceName }}, including {{ ExternalOrgLabel }}.</span></p>}
            <ng-container ngProjectAs="[dlgFoot]">
              <button type="submit" class="btn primary sm" data-testid="brief-outcome-save">Save outcome</button>@if (form.id; as id) {<button type="button" class="btn danger-outline sm" data-testid="brief-outcome-remove" (click)="RemoveOutcome(id)">Remove</button>}<button type="button" class="btn sm" style="margin-left:auto" (click)="CloseDialog()">Cancel</button>
            </ng-container>
          </mjc-dlg>
        }
      }
      @case ('checkin') {
        @if (CheckinOutcome; as o) {
          @if (FiguresOf(o); as f) {
            <mjc-dlg Mode="modal" Title="Add check-in" (Closed)="OnDialogClosed('checkin')" (Submitted)="SubmitCheckin(o, f)">
              <p class="t-sm secondary" data-testid="brief-checkin-form"><strong>{{ o.title }}</strong></p>
              @if (o.kind === 'metric') {
                <div class="form-field"><label for="ci-v">{{ o.metric || 'Current value' }}</label><input #ciValue class="input" id="ci-v" type="number" step="any" required [value]="Checkin.value" (input)="Checkin.value = ciValue.value" autofocus><span class="t-xs muted">Started at {{ f.baseLabel }}. Target {{ f.targetLabel }}.</span></div>
              } @else if (o.kind === 'tasks') {
                <p class="t-sm muted row"><mjc-icon Name="tasks" /><span>{{ f.current }} of {{ f.target }} tasks done. This is counted for you.</span></p>
              } @else {
                <label class="row t-sm" style="cursor:pointer"><input #ciDone type="checkbox" id="ci-done" [checked]="Checkin.done" (change)="Checkin.done = ciDone.checked"><span>This milestone is complete</span></label>
              }
              <div class="form-field"><label for="ci-s">Status</label><select #ciStatus class="select" id="ci-s" (change)="SetCheckinStatus(ciStatus.value)">@for (s of StatusOptions; track s) {<option [selected]="Checkin.status === s">{{ s }}</option>}</select><span class="t-xs muted">Your call. It is not worked out from the number or from tasks.</span></div>
              <div class="form-field"><label for="ci-n">What changed</label><textarea #ciNote class="textarea" id="ci-n" rows="3" required placeholder="One or two sentences the client can read." (input)="Checkin.note = ciNote.value"></textarea></div>
              <ng-container ngProjectAs="[dlgFoot]">
                <button type="submit" class="btn primary sm" data-testid="brief-checkin-save">Save check-in</button><button type="button" class="btn sm" (click)="CloseDialog()">Cancel</button>
              </ng-container>
            </mjc-dlg>
          }
        }
      }
      @case ('key-roles') {
        <mjc-dlg Mode="modal" [Title]="'Key contacts for ' + SpaceName" (Closed)="OnDialogClosed('key-roles')" (Submitted)="SubmitKeyRoles()">
          <p class="t-sm muted" data-testid="brief-key-roles-form">Choose the key contacts for this space and customize each person's role. They appear on the Brief and beside each person on the People tab.</p>
          @if (KeyRoleSuggestions.length) {
            <datalist id="kr-role-suggestions">
              @for (s of KeyRoleSuggestions; track s) {<option [value]="s"></option>}
            </datalist>
          }
          @if (KeyRoleDraftRows.length === 0) {
            <p class="t-sm muted">No key contacts added yet.</p>
          }
          @for (row of KeyRoleDraftRows; track row.id) {
            <div class="row" style="gap:var(--mj-space-2);align-items:flex-end" [attr.data-testid]="'brief-key-role-row-' + row.id">
              <div class="form-field grow" style="margin:0">
                <label [for]="'kr-lbl-' + row.id">Role</label>
                <input
                  #krLabel
                  class="input"
                  type="text"
                  [id]="'kr-lbl-' + row.id"
                  [attr.list]="KeyRoleSuggestions.length ? 'kr-role-suggestions' : null"
                  [attr.data-testid]="'brief-key-role-label-' + row.id"
                  placeholder="e.g. Project Lead, Client POC"
                  [value]="row.label"
                  (input)="OnKeyRoleLabelChange(row.id, krLabel.value)"
                />
              </div>
              <div class="form-field grow" style="margin:0">
                <label [for]="'kr-' + row.id">Contact</label>
                <select #krSelect class="select" [id]="'kr-' + row.id" [attr.data-testid]="'brief-key-role-person-' + row.id" (change)="OnKeyRolePersonChange(row.id, krSelect.value)">
                  <option value="">Not assigned</option>
                  @if (StaffPeople.length && ClientPeople.length) {
                    <optgroup [label]="StaffOrgName || 'Team'">
                      @for (p of StaffPeople; track p.id) {<option [value]="p.id" [selected]="IdsEqual(p.id, row.personId)">{{ p.name }}</option>}
                    </optgroup>
                    <optgroup [label]="ExternalOrgLabel || 'Outside'">
                      @for (p of ClientPeople; track p.id) {<option [value]="p.id" [selected]="IdsEqual(p.id, row.personId)">{{ p.name }}</option>}
                    </optgroup>
                  } @else {
                    @for (p of AllPeople; track p.id) {<option [value]="p.id" [selected]="IdsEqual(p.id, row.personId)">{{ p.name }}</option>}
                  }
                </select>
              </div>
              <button type="button" class="icon-btn" [attr.aria-label]="'Remove ' + (row.label || 'key contact')" [attr.data-testid]="'brief-key-role-remove-' + row.id" title="Remove" (click)="RemoveKeyRoleDraftRow(row.id)"><mjc-icon Name="trash" /></button>
            </div>
          }
          <div>
            <button type="button" class="btn ghost sm" data-testid="brief-key-roles-add" (click)="AddKeyRoleDraftRow()"><mjc-icon Name="plus" /><span>Add key contact</span></button>
          </div>
          <ng-container ngProjectAs="[dlgFoot]">
            <button type="submit" class="btn primary sm" data-testid="brief-key-roles-save">Save</button><button type="button" class="btn sm" (click)="CloseDialog()">Cancel</button>
          </ng-container>
        </mjc-dlg>
      }
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabDec11BriefComponent {
  @Input() public Summary: string = '';
  @Input() public ProgressLabel: string | null = null;
  @Input() public ProgressPct: number | null = null;
  @Input() public ProgressNext: string | null = null;
  @Input() public SinceItems: ReadonlyArray<CollabDec11SinceItem> = [];
  @Input() public SinceTimestampLabel: string = '';
  @Input() public NeedsYouItems: ReadonlyArray<CollabDec11NeedsYouItem> = [];
  /** Earlier priority rows; shown as outcome rows only when `AgreedOutcomes` is null. */
  @Input() public Outcomes: ReadonlyArray<CollabDec11OutcomeItem> = [];
  @Input() public RecentActivity: ReadonlyArray<CollabDec11ActivityItem> = [];
  @Input() public MainChat: CollabDec11MainChat | null = null;
  @Input() public TotalChatCount: number = 0;
  @Input() public PinnedFiles: ReadonlyArray<CollabDec11PinnedFile> = [];
  @Input() public TotalFileCount: number = 0;
  /** People in the space. Used for the People avatars when `People` is empty. */
  @Input() public KeyContacts: ReadonlyArray<CollabDec11KeyContact> = [];
  @Input() public TotalPeopleCount: number = 0;
  @Input() public StaffCount: number = 0;
  @Input() public ExternalCount: number = 0;
  @Input() public ExternalOrgLabel: string = 'External';
  @Input() public IsSealed: boolean = false;
  @Input() public ChildSpaces: ReadonlyArray<CollabDec11ChildSpace> = [];
  @Input() public SpaceName: string = '';
  @Input() public ShowStaffControls: boolean = false;
  @Input() public HasTasks: boolean = true;
  @Input() public HasFiles: boolean = true;
  @Input() public HasChat: boolean = true;

  /** The space's agreed outcomes, in the design's model. Null falls back to `Outcomes`. */
  @Input() public AgreedOutcomes: ReadonlyArray<CollabDec11AgreedOutcome> | null = null;
  /** The space type tracks agreed outcomes, so an editor sees the empty state and "Add outcome" when there are none. */
  @Input() public HasOutcomes: boolean = false;
  /** The space is paused or closed: nothing on the Brief can be edited. */
  @Input() public IsReadOnly: boolean = false;
  /** The viewer's first visit: the welcome card shows and the history sections stay hidden. */
  @Input() public IsFresh: boolean = false;
  /** The viewer's full name (the welcome greeting and the default outcome owner). */
  @Input() public ViewerName: string = '';
  /** The staff organisation's name, for example in "Your team (name)". */
  @Input() public StaffOrgName: string = '';
  /** Key contacts and their configured roles. Empty shows a Choose prompt when CanEdit. */
  @Input() public KeyRoles: ReadonlyArray<CollabDec11KeyRole> = [];
  /** Optional role label suggestions (e.g. configured on the Space Type) offered in the role input datalist. */
  @Input() public KeyRoleSuggestions: ReadonlyArray<string> = [];
  /** Everyone seated in the space, staff and outside: the People avatars and the choices in the edit dialogs. */
  @Input() public People: ReadonlyArray<CollabDec11KeyContact> = [];
  /** Tasks in the space an outcome can count or list. */
  @Input() public SpaceTasks: ReadonlyArray<CollabDec11OutcomeTask> = [];
  /** The host projects cards into the Brief's left column. */
  @Input() public HasCustomCards: boolean = false;

  @Output() public SinceItemClicked = new EventEmitter<CollabDec11SinceItem>();
  @Output() public NeedsActionClicked = new EventEmitter<CollabDec11NeedsYouItem>();
  @Output() public ViewAllTasks = new EventEmitter<void>();
  /** An outcome id to show in Tasks > Outcomes, or null for the whole list. */
  @Output() public ViewOutcomes = new EventEmitter<string | null>();
  @Output() public ActivityClicked = new EventEmitter<CollabDec11ActivityItem>();
  @Output() public ViewAllChat = new EventEmitter<void>();
  @Output() public OpenChatThread = new EventEmitter<string>();
  @Output() public ViewAllFiles = new EventEmitter<void>();
  @Output() public OpenFile = new EventEmitter<CollabDec11PinnedFile>();
  @Output() public OpenMjDoc = new EventEmitter<CollabDec11PinnedFile>();
  @Output() public ViewAllPeople = new EventEmitter<void>();
  /** No longer emitted: Key contacts link email and phone directly. Kept so existing bindings compile. */
  @Output() public ContactAction = new EventEmitter<CollabDec11ContactActionEvent>();
  @Output() public OpenChildSpace = new EventEmitter<string>();

  @Output() public OpenTask = new EventEmitter<string>();
  @Output() public AddTaskForOutcome = new EventEmitter<string>();
  @Output() public OpenAssistant = new EventEmitter<void>();
  @Output() public FirstRunDismissed = new EventEmitter<void>();
  @Output() public OutcomeSaved = new EventEmitter<CollabDec11OutcomeSaveEvent>();
  @Output() public OutcomeCheckinAdded = new EventEmitter<CollabDec11OutcomeCheckinEvent>();
  @Output() public OutcomeRemoved = new EventEmitter<string>();
  @Output() public OutcomeRemoveUndone = new EventEmitter<string>();
  @Output() public KeyRolesSaved = new EventEmitter<ReadonlyArray<CollabDec11KeyRoleAssignment>>();

  public readonly UnitOptions = UNIT_OPTIONS;
  public readonly StatusOptions = OUTCOME_STATUSES;
  public readonly PeopleAvatarMax = PEOPLE_AVATAR_MAX;

  public Dialog: BriefDialog | null = null;
  public OutcomeForm: OutcomeFormDraft | null = null;
  public Checkin: CheckinDraft = { value: '', done: false, status: 'Not started', note: '' };
  public KeyRoleDraft = new Map<string, string>();
  public KeyRoleDraftRows: KeyRoleDraftRow[] = [];
  private keyRoleNextSeq = 1;

  private firstRunDone = false;
  private readonly toasts = inject(CollabToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  // ---- Visibility -------------------------------------------------------

  /** Optional explicit override for Outcome/Key Roles editability (e.g., requires CanPromoteBand). */
  @Input() public CanEditOutcomes: boolean | null = null;

  public get CanEdit(): boolean {
    return (this.CanEditOutcomes ?? this.ShowStaffControls) && !this.IsReadOnly;
  }

  /** Staff and outside people share the space, so Team-only items carry a lock. */
  public get IsMixed(): boolean {
    return this.ExternalCount > 0 && !this.IsSealed;
  }

  public get ShowWelcome(): boolean {
    return this.IsFresh && !this.firstRunDone;
  }

  public get ShowNeeds(): boolean {
    return !this.IsFresh && this.NeedsYouItems.length > 0;
  }

  public get ShowOutcomes(): boolean {
    return !this.IsFresh && (this.OutcomeRows.length > 0 || (this.HasOutcomes && this.CanEdit));
  }

  /** With both Needs you and Agreed outcomes on the page, Needs you moves above the outcomes. */
  public get NeedsOnTop(): boolean {
    return this.ShowNeeds && this.ShowOutcomes;
  }

  /** The left column goes when moving Needs you up empties it. */
  public get ShowLeftColumn(): boolean {
    return !this.NeedsOnTop || this.ShowWelcome || this.RecentItems.length > 0 || this.ChildSpaces.length > 0 || this.HasCustomCards;
  }

  public get ShownSinceItems(): ReadonlyArray<CollabDec11SinceItem> {
    return this.IsFresh ? [] : this.SinceItems.slice(0, SINCE_MAX);
  }

  public get RecentItems(): ReadonlyArray<CollabDec11ActivityItem> {
    return this.IsFresh ? [] : this.RecentActivity.slice(0, RECENT_MAX);
  }

  public get WelcomeTitle(): string {
    const first = this.ViewerName.trim().split(/\s+/)[0] ?? '';
    return `Welcome${first ? `, ${first}` : ''}. Three things you can do here`;
  }

  public get ClampedProgressPct(): number {
    return clampPercent(this.ProgressPct ?? 0);
  }

  public get VisibleMainChat(): CollabDec11MainChat | null {
    if (!this.HasChat || !this.MainChat || !this.sees(this.MainChat.band)) {
      return null;
    }
    return this.MainChat;
  }

  public get VisiblePinnedFiles(): ReadonlyArray<CollabDec11PinnedFile> {
    return this.PinnedFiles.filter((f) => this.sees(f.band));
  }

  public get VisibleOutcomes(): ReadonlyArray<CollabDec11OutcomeItem> {
    return this.Outcomes.filter((o) => this.sees(o.band));
  }

  public get ResolvedPeopleCount(): number {
    if (this.TotalPeopleCount > 0) {
      return this.TotalPeopleCount;
    }
    if (this.StaffCount + this.ExternalCount > 0) {
      return this.StaffCount + this.ExternalCount;
    }
    return this.peopleSource.length;
  }

  public get PeopleAvatars(): ReadonlyArray<CollabDec11KeyContact> {
    const staff = this.peopleSource.filter((p) => !p.isExternal);
    const outside = this.peopleSource.filter((p) => p.isExternal);
    return [...staff, ...outside].slice(0, PEOPLE_AVATAR_MAX);
  }

  public get AllPeople(): ReadonlyArray<CollabDec11KeyContact> {
    return this.peopleSource;
  }

  public get StaffPeople(): ReadonlyArray<CollabDec11KeyContact> {
    return this.peopleSource.filter((p) => !p.isExternal);
  }

  public get ClientPeople(): ReadonlyArray<CollabDec11KeyContact> {
    return this.peopleSource.filter((p) => p.isExternal);
  }

  public get KeyRoleRows(): ReadonlyArray<CollabDec11KeyRole> {
    return this.IsFresh ? [] : this.KeyRoles.filter((r) => r.person != null || this.CanEdit);
  }

  public get ShowKeyContacts(): boolean {
    if (this.IsFresh) return false;
    return this.KeyRoleRows.length > 0 || (this.CanEdit && this.peopleSource.length > 0);
  }

  public get TeamOnlyTitle(): string {
    return this.StaffOrgName ? `${this.StaffOrgName} team only` : 'Team only';
  }

  // ---- Outcomes ---------------------------------------------------------

  public get OutcomeRows(): ReadonlyArray<OutcomeRowView> {
    if (this.AgreedOutcomes) {
      return [...this.AgreedOutcomes]
        .sort((a, b) => OUTCOME_ORDER.indexOf(a.status) - OUTCOME_ORDER.indexOf(b.status))
        .map((o) => this.rowOf(o));
    }
    return this.VisibleOutcomes.map((o) => this.legacyRowOf(o));
  }

  public get ShownOutcomeRows(): ReadonlyArray<OutcomeRowView> {
    return this.OutcomeRows.slice(0, OUTCOME_MAX);
  }

  public get MoreOutcomes(): number {
    return this.OutcomeRows.length - OUTCOME_MAX;
  }

  public get MoreOutcomesLabel(): string {
    const rest = this.OutcomeRows.slice(OUTCOME_MAX);
    const more = rest.length;
    const head = `${more} more ${more === 1 ? 'outcome' : 'outcomes'}`;
    if (rest.some((r) => r.status == null)) {
      return head;
    }
    const atRisk = rest.filter((r) => r.status === 'At risk').length;
    const tail = atRisk ? `${atRisk} at risk` : rest.every((r) => r.status === 'Achieved') ? 'all achieved' : 'none at risk';
    return `${head}, ${tail}`;
  }

  public get OutcomeTally(): string {
    return this.OutcomeGroups.map((g) => `${g.rows.length} ${g.status.toLowerCase()}`).join(' · ');
  }

  public get OutcomeGroups(): ReadonlyArray<{ status: CollabDec11OutcomeStatus; rows: ReadonlyArray<OutcomeRowView> }> {
    const rows = this.OutcomeRows;
    return OUTCOME_ORDER.map((status) => ({ status, rows: rows.filter((r) => r.status === status) })).filter((g) => g.rows.length > 0);
  }

  public get DrawerOutcome(): CollabDec11AgreedOutcome | null {
    return this.Dialog?.kind === 'outcome' ? this.findOutcome(this.Dialog.id) : null;
  }

  public get CheckinOutcome(): CollabDec11AgreedOutcome | null {
    return this.Dialog?.kind === 'checkin' ? this.findOutcome(this.Dialog.id) : null;
  }

  public get PickableTasks(): ReadonlyArray<CollabDec11OutcomeTask> {
    return this.SpaceTasks.filter((t) => this.sees(t.band));
  }

  public get FormTasksHint(): string {
    if (this.OutcomeForm?.kind !== 'tasks') {
      return 'These show under the outcome in Tasks. They do not change its progress.';
    }
    const mixedNote = this.IsMixed
      ? ` Team-only tasks can sit under the outcome, but they are not counted and ${this.ExternalOrgLabel} cannot see them, so both teams see the same number.`
      : '';
    return `Progress is counted for you as these are ticked off.${mixedNote}`;
  }

  public FiguresOf(o: CollabDec11AgreedOutcome): OutcomeFigures {
    const tasks = (o.tasks ?? []).filter((t) => this.sees(t.band));
    let unit: CollabDec11OutcomeUnit = o.unit ?? '';
    let base = o.base ?? 0;
    let target = o.target ?? 0;
    let current = o.current ?? base;
    if (o.kind === 'tasks') {
      const counted = tasks.filter((t) => t.band !== 'Team' || !this.IsMixed);
      unit = '';
      base = 0;
      target = counted.length;
      current = counted.filter((t) => t.done).length;
    }
    const span = target - base;
    const pct = o.kind === 'milestone' ? (o.done ? 100 : 0) : span ? clampPercent(((current - base) / span) * 100) : 0;
    const fmt = (v: number): string => formatOutcomeValue(unit, v);
    let measure: string;
    if (o.kind === 'milestone') {
      measure = o.done ? `Completed ${o.due ?? ''}`.trim() : o.due ? `Due ${o.due}` : 'No date set';
    } else if (o.kind === 'tasks') {
      measure = `${current} of ${target} tasks done`;
    } else {
      measure = `${fmt(current)} · target ${fmt(target)}`;
    }
    return {
      pct,
      base,
      target,
      current,
      baseLabel: fmt(base),
      targetLabel: fmt(target),
      currentLabel: fmt(current),
      measure,
      met: o.kind !== 'milestone' && pct === 100 && target > 0,
      barClass: STATUS_BAR[o.status],
      chipClass: STATUS_CHIP[o.status],
      barLabel: o.kind === 'milestone' ? `${pct}% complete` : `${pct}% of the way from ${fmt(base)} to ${fmt(target)}`,
      tasks,
      last: o.checkins?.[0] ?? null,
    };
  }

  public EvidenceOf(o: CollabDec11AgreedOutcome): ReadonlyArray<CollabDec11PinnedFile> {
    return (o.evidence ?? []).filter((d) => this.sees(d.band));
  }

  public CheckinValueLabel(o: CollabDec11AgreedOutcome, c: CollabDec11OutcomeCheckin): string {
    if (c.value == null || o.kind === 'milestone') {
      return '';
    }
    const unit = o.kind === 'tasks' ? '' : (o.unit ?? '');
    return ` · ${formatOutcomeValue(unit, c.value)}${o.kind === 'tasks' ? ' done' : ''}`;
  }

  public ChipClass(status: CollabDec11OutcomeStatus): string {
    return STATUS_CHIP[status];
  }

  // ---- Dialogs (public so the host can open them, for example from Tasks > Outcomes) ----

  /** Opens one outcome's drawer: status, measure, check-ins, tasks and evidence. */
  public OpenOutcome(id: string): void {
    this.Dialog = { kind: 'outcome', id };
    this.cdr.markForCheck();
  }

  /** Opens the drawer that lists every outcome grouped by status. */
  public OpenAllOutcomes(): void {
    this.Dialog = { kind: 'outcomes' };
    this.cdr.markForCheck();
  }

  public OpenOutcomeForm(id: string | null): void {
    const o = id ? this.findOutcome(id) : null;
    const ownerName = o?.ownerName || this.ViewerName;
    const owner = this.StaffPeople.find((p) => (o?.ownerId ? UUIDsEqual(p.id, o.ownerId) : p.name === ownerName)) ?? this.StaffPeople[0];
    this.OutcomeForm = {
      id: o?.id ?? null,
      title: o?.title ?? '',
      ownerId: owner?.id ?? '',
      kind: o?.kind ?? 'metric',
      metric: o?.metric ?? '',
      unit: o?.unit ?? '',
      base: String(o?.base ?? 0),
      target: o?.target != null ? String(o.target) : '',
      due: o?.due ?? '',
      taskIds: (o?.tasks ?? []).map((t) => t.id),
    };
    this.Dialog = { kind: 'outcome-form' };
    this.cdr.markForCheck();
  }

  public OpenCheckin(id: string): void {
    const o = this.findOutcome(id);
    if (!o) {
      return;
    }
    this.Checkin = { value: String(o.current ?? o.base ?? 0), done: o.done ?? false, status: o.status, note: '' };
    this.Dialog = { kind: 'checkin', id };
    this.cdr.markForCheck();
  }

  public OpenKeyRoles(): void {
    this.KeyRoleDraft = new Map(this.KeyRoles.map((r) => [r.id, r.person?.id ?? '']));
    this.KeyRoleDraftRows = this.KeyRoles.length > 0
      ? this.KeyRoles.map((r) => ({
          id: r.id,
          label: r.label,
          personId: r.person?.id ?? '',
          isClientRole: r.person ? r.person.isExternal : r.isClientRole,
        }))
      : [this.createBlankKeyRoleDraftRow()];
    this.Dialog = { kind: 'key-roles' };
    this.cdr.markForCheck();
  }

  private createBlankKeyRoleDraftRow(): KeyRoleDraftRow {
    const id = `role-${Date.now().toString(36)}-${this.keyRoleNextSeq++}`;
    return { id, label: '', personId: '', isClientRole: false };
  }

  public AddKeyRoleDraftRow(): void {
    this.KeyRoleDraftRows = [...this.KeyRoleDraftRows, this.createBlankKeyRoleDraftRow()];
    this.cdr.markForCheck();
  }

  public RemoveKeyRoleDraftRow(id: string): void {
    this.KeyRoleDraftRows = this.KeyRoleDraftRows.filter((r) => r.id !== id);
    this.KeyRoleDraft.delete(id);
    this.cdr.markForCheck();
  }

  public OnKeyRoleLabelChange(id: string, value: string): void {
    const row = this.KeyRoleDraftRows.find((r) => r.id === id);
    if (row) row.label = value;
  }

  public OnKeyRolePersonChange(id: string, personId: string): void {
    this.KeyRoleDraft.set(id, personId);
    const row = this.KeyRoleDraftRows.find((r) => r.id === id);
    if (row) {
      row.personId = personId;
      const picked = personId ? this.peopleSource.find((p) => UUIDsEqual(p.id, personId)) : undefined;
      if (picked) {
        row.isClientRole = picked.isExternal;
      }
    }
  }

  public CloseDialog(): void {
    this.Dialog = null;
    this.cdr.markForCheck();
  }

  public OnDialogClosed(kind: BriefDialogKind): void {
    if (this.Dialog?.kind === kind) {
      this.Dialog = null;
      this.cdr.markForCheck();
    }
  }

  public SetFormKind(value: string): void {
    if (this.OutcomeForm && (value === 'metric' || value === 'tasks' || value === 'milestone')) {
      this.OutcomeForm.kind = value;
    }
  }

  public SetFormUnit(value: string): void {
    const option = UNIT_OPTIONS.find((u) => u.value === value);
    if (this.OutcomeForm && option) {
      this.OutcomeForm.unit = option.value;
    }
  }

  public IsFormTask(id: string): boolean {
    return (this.OutcomeForm?.taskIds ?? []).some((t) => UUIDsEqual(t, id));
  }

  public ToggleFormTask(id: string, checked: boolean): void {
    if (!this.OutcomeForm) {
      return;
    }
    const rest = this.OutcomeForm.taskIds.filter((t) => !UUIDsEqual(t, id));
    this.OutcomeForm.taskIds = checked ? [...rest, id] : rest;
  }

  public SubmitOutcomeForm(): void {
    const form = this.OutcomeForm;
    if (!form) {
      return;
    }
    const title = form.title.trim();
    if (!title || (form.kind === 'metric' && (!form.metric.trim() || form.target.trim() === ''))) {
      return;
    }
    const owner = this.StaffPeople.find((p) => UUIDsEqual(p.id, form.ownerId));
    const event: CollabDec11OutcomeSaveEvent = {
      id: form.id,
      title,
      ownerId: owner?.id ?? null,
      ownerName: owner?.name ?? '',
      kind: form.kind,
      taskIds: [...form.taskIds],
      ...(form.kind === 'metric'
        ? { metric: form.metric.trim(), unit: form.unit, base: Number(form.base) || 0, target: Number(form.target) || 0 }
        : {}),
      ...(form.kind === 'milestone' ? { due: form.due.trim() } : {}),
    };
    this.OutcomeSaved.emit(event);
    this.Dialog = form.id ? { kind: 'outcome', id: form.id } : null;
    this.OutcomeForm = null;
    this.toasts.Show(form.id ? 'Outcome updated' : 'Outcome added');
  }

  public RemoveOutcome(id: string): void {
    this.OutcomeRemoved.emit(id);
    this.Dialog = null;
    this.OutcomeForm = null;
    this.toasts.Show('Outcome removed', () => this.OutcomeRemoveUndone.emit(id));
  }

  public SetCheckinStatus(value: string): void {
    const status = this.StatusOptions.find((s) => s === value);
    if (status) {
      this.Checkin.status = status;
    }
  }

  public SubmitCheckin(o: CollabDec11AgreedOutcome, f: OutcomeFigures): void {
    const note = this.Checkin.note.trim();
    const value = o.kind === 'metric' ? Number(this.Checkin.value) : o.kind === 'tasks' ? f.current : null;
    if (!note || (o.kind === 'metric' && (this.Checkin.value.trim() === '' || !Number.isFinite(value)))) {
      return;
    }
    this.OutcomeCheckinAdded.emit({
      outcomeId: o.id,
      status: this.Checkin.status,
      note,
      value,
      done: o.kind === 'milestone' ? this.Checkin.done : null,
    });
    this.Dialog = { kind: 'outcome', id: o.id };
    this.toasts.Show('Check-in added');
  }

  public SubmitKeyRoles(): void {
    const assignments: CollabDec11KeyRoleAssignment[] = [];
    for (const row of this.KeyRoleDraftRows) {
      const label = row.label.trim();
      const personId = row.personId.trim() || null;
      if (!label && !personId) continue;
      const picked = personId ? this.peopleSource.find((p) => UUIDsEqual(p.id, personId)) : undefined;
      const resolvedLabel = label || picked?.role || 'Key contact';
      const isClientRole = picked ? picked.isExternal : row.isClientRole;
      assignments.push({
        roleId: row.id,
        personId,
        label: resolvedLabel,
        isClientRole,
      });
    }
    this.KeyRolesSaved.emit(assignments);
    this.Dialog = null;
    this.toasts.Show('Key contacts updated');
  }

  // ---- Actions ----------------------------------------------------------

  /** An outcome row: show it in Tasks > Outcomes (the whole list for null). */
  public OnViewOutcomes(id: string | null): void {
    this.Dialog = null;
    this.ViewOutcomes.emit(id);
  }

  public OnOutcomeTaskClick(id: string): void {
    this.Dialog = null;
    this.OpenTask.emit(id);
  }

  public OnAddTaskForOutcome(outcomeId: string): void {
    this.Dialog = null;
    this.AddTaskForOutcome.emit(outcomeId);
  }

  public OnEvidenceClick(file: CollabDec11PinnedFile): void {
    this.Dialog = null;
    this.OnPinnedFileClick(file);
  }

  public OnWelcomeAsk(): void {
    const safeMainChat = this.VisibleMainChat;
    if (safeMainChat) {
      this.OpenChatThread.emit(safeMainChat.id);
    } else {
      this.ViewAllChat.emit();
    }
  }

  public OnFirstRunDone(): void {
    this.firstRunDone = true;
    this.FirstRunDismissed.emit();
  }

  public OnPinnedFileClick(file: CollabDec11PinnedFile): void {
    if (file.isMjDoc) {
      this.OpenMjDoc.emit(file);
    } else {
      this.OpenFile.emit(file);
    }
  }

  // ---- Template helpers -------------------------------------------------

  public ClampPercent(value: number): number {
    return clampPercent(value);
  }

  public IsLocked(band?: 'Team' | 'Shared'): boolean {
    return this.ShowStaffControls && band === 'Team' && this.IsMixed;
  }

  public IsNeedsPrimary(item: CollabDec11NeedsYouItem): boolean {
    return item.primary ?? (item.kind === 'signoff' || item.kind === 'seat');
  }

  public ChatPreview(chat: CollabDec11MainChat): string {
    if (chat.lastAuthor && chat.lastText) return `${chat.lastAuthor}: ${chat.lastText}`;
    return chat.lastText || 'Start the conversation';
  }

  /** An email the person chose to show; never one they hid. */
  public ShownEmail(p: CollabDec11KeyContact): string | null {
    return p.contactHidden ? null : p.email || null;
  }

  /** A phone number the person chose to show; never one they hid. */
  public ShownPhone(p: CollabDec11KeyContact): string | null {
    return p.contactHidden ? null : p.phone || null;
  }

  public IdsEqual(a: string | null | undefined, b: string | null | undefined): boolean {
    return UUIDsEqual(a, b);
  }

  public Tint(key: string | null | undefined): string {
    return AvatarTintOf(key);
  }

  public Initials(name: string | null | undefined): string {
    return InitialsOf(name);
  }

  public TileTint(typeLabel?: string): string {
    return TileTintOf(typeLabel);
  }

  public TileIcon(typeLabel?: string): CollabIconName {
    const name = (typeLabel ?? '').toLowerCase();
    return TYPE_ICONS.find(([key]) => name.includes(key))?.[1] ?? 'layers';
  }

  /** The design's file badge; anything it does not know is FILE. */
  public Badge(kind: CollabDec11PinnedFileKind): { Label: string; Class: string } {
    return kind === 'other' ? { Label: 'FILE', Class: 'ft-doc' } : FileBadgeOf(kind);
  }

  public SinceIcon(kind: CollabDec11SinceKind): CollabIconName {
    return kind === 'chat' ? 'chat' : kind === 'seat' ? 'users' : 'file';
  }

  public NeedsIcon(kind: CollabDec11NeedsYouKind): CollabIconName {
    switch (kind) {
      case 'seat':
        return 'users';
      case 'signoff':
        return 'check';
      case 'reply':
        return 'chat';
      case 'draft':
        return 'warn';
      default:
        return 'tasks';
    }
  }

  public ActivityIcon(kind: CollabDec11ActivityKind): CollabIconName {
    switch (kind) {
      case 'chat':
        return 'chat';
      case 'task':
        return 'check';
      case 'meeting':
        return 'cal';
      case 'notice':
        return 'bell';
      default:
        return 'file';
    }
  }

  // ---- Private ----------------------------------------------------------

  private get peopleSource(): ReadonlyArray<CollabDec11KeyContact> {
    return this.People.length > 0 ? this.People : this.KeyContacts;
  }

  /** What the viewer may see: staff see both bands, everyone else only Shared. */
  private sees(band?: 'Team' | 'Shared'): boolean {
    return this.ShowStaffControls || band !== 'Team';
  }

  private findOutcome(id: string): CollabDec11AgreedOutcome | null {
    return (this.AgreedOutcomes ?? []).find((o) => UUIDsEqual(o.id, id)) ?? null;
  }

  private rowOf(o: CollabDec11AgreedOutcome): OutcomeRowView {
    const f = this.FiguresOf(o);
    return {
      id: o.id,
      title: o.title,
      measure: f.measure,
      note: f.last?.note ?? '',
      pct: f.pct,
      status: o.status,
      chipClass: f.chipClass,
      barClass: f.barClass,
      barLabel: f.barLabel,
    };
  }

  private legacyRowOf(o: CollabDec11OutcomeItem): OutcomeRowView {
    const pct = clampPercent(o.pct);
    return {
      id: o.id,
      title: o.title,
      measure: o.target ? `${o.detail} · Due ${o.target}` : o.detail,
      note: o.group ?? '',
      pct,
      status: null,
      chipClass: '',
      barClass: o.tone === 'ok' ? 'ok' : 'warn',
      barLabel: `${pct}% complete`,
    };
  }
}

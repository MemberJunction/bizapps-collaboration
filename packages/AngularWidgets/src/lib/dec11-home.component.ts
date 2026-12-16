import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { UUIDMap, UUIDSet, UUIDsEqual } from '@memberjunction/global';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { CollabDialogComponent } from './dialog.component';
import { CollabToastService } from './toast';
import { FileBadgeOf, TileTintOf, type TileTint } from './ui-helpers';

/** Active tab inside the cross-space Home view. */
export type CollabDec11HomeTab = 'brief' | 'tasks' | 'files';

/** Kind of cross-space action item shown in Needs you. */
export type CollabDec11NeedsKind = 'seat' | 'task' | 'signoff' | 'reply' | 'draft';

/** Due-date bucket used to group tasks on the Home -> My tasks tab. */
export type CollabDec11TaskDueBucket = 'Overdue' | 'Today' | 'This week' | 'Later';

/** File badge category shown on Home -> Recent files. */
export type CollabDec11FileKind = 'pdf' | 'doc' | 'xls' | 'ppt' | 'img' | 'other';

/** Space node displayed in the Home left rail tree, Recently active grid, and Starred list. */
export interface CollabDec11HomeSpace {
  id: string;
  parentId: string | null;
  name: string;
  summary: string;
  typeLabel: string;
  status: 'Active' | 'Paused' | 'Closed';
  isStarred: boolean;
  isSealed: boolean;
  unreadCount: number;
  needsCount: number;
  orgLabel?: string;
  updatedLabel?: string;
  /** Days since the space's latest file or chat activity (0 = today). Orders Recently active spaces, freshest first. */
  freshnessDays?: number | null;
}

/** Cross-space action item surfaced in Brief -> Needs you. */
export interface CollabDec11HomeNeedsItem {
  id: string;
  spaceId: string;
  spaceName: string;
  kind: CollabDec11NeedsKind;
  label: string;
  sub: string;
  actionLabel: string;
  primary?: boolean;
  /**
   * Urgency, lowest first: 0 a waiting seat, 1 a late task, 2 a reply or sign-off, 3 a task due today, 4 a draft to fix.
   * When absent the kind decides (a task counts as due today).
   */
  rank?: number;
}

/** Task waiting on another participant to sign off. */
export interface CollabDec11HomeWaitingItem {
  id: string;
  spaceId: string;
  spaceName: string;
  title: string;
  waitingFor: string;
  dueLabel: string;
}

/** Upcoming meeting surfaced in Brief -> Coming up. */
export interface CollabDec11HomeMeetingItem {
  id: string;
  spaceId: string;
  spaceName: string;
  title: string;
  whenLabel: string;
  whereLabel: string;
  band?: 'Team' | 'Shared';
}

/** Cross-space task row shown in Home -> My tasks. */
export interface CollabDec11HomeTaskItem {
  id: string;
  spaceId: string;
  spaceName: string;
  title: string;
  dueLabel: string;
  dueBucket: CollabDec11TaskDueBucket;
  lateLabel?: string | null;
  isDone: boolean;
  isBlocked: boolean;
  signoffLabel?: string | null;
  canToggle: boolean;
}

/** Cross-space file row shown in Home -> Recent files. */
export interface CollabDec11HomeFileItem {
  id: string;
  spaceId: string;
  spaceName: string;
  title: string;
  kind: CollabDec11FileKind;
  isMjDoc?: boolean;
  folder: string;
  meta: string;
  /** Set only for a file in a space that has outside members; drives the Team / Shared chip and the lock mark. */
  band?: 'Team' | 'Shared';
  isPinned: boolean;
  isMine: boolean;
}

/** Highlight pill rendered inside the "Since your last visit" strip. */
export interface CollabDec11HomeSinceItem {
  id: string;
  spaceId: string;
  kind: 'doc' | 'chat';
  label: string;
}

/** Page width choice the Home tab row toggles. */
export type CollabDec11HomePageWidth = 'center' | 'full';

type HomeDrawer = '' | 'starred' | 'needs' | 'wait' | 'coming';

interface NeedsKindOption {
  kind: CollabDec11NeedsKind;
  label: string;
}

interface TaskBucketGroup {
  bucket: CollabDec11TaskDueBucket;
  items: CollabDec11HomeTaskItem[];
}

interface PhoneNavItem {
  id: CollabDec11HomeTab | 'spaces';
  label: string;
  icon: CollabIconName;
  count: number;
}

const NEEDS_KIND_OPTIONS: readonly NeedsKindOption[] = [
  { kind: 'seat', label: 'Seats' },
  { kind: 'task', label: 'Tasks' },
  { kind: 'signoff', label: 'Sign-offs' },
  { kind: 'reply', label: 'Replies' },
  { kind: 'draft', label: 'Drafts' },
];

/** Urgency of a Needs you item when the host gives no rank: the design's order for each kind. */
const NEEDS_KIND_RANK: Record<CollabDec11NeedsKind, number> = { seat: 0, reply: 2, signoff: 2, task: 3, draft: 4 };

const TASK_DUE_BUCKETS: readonly CollabDec11TaskDueBucket[] = ['Overdue', 'Today', 'This week', 'Later'];

// The design's list sizes: Needs you and Waiting on others show 8 before "Show all N", Coming up keeps 4,
// Starred spaces keeps 3, Recently active spaces shows 6, the since bar 3, Done tasks 15, Recent files 20.
const BRIEF_LIST_LIMIT = 8;
const BRIEF_COMING_UP_LIMIT = 4;
const BRIEF_STARRED_LIMIT = 3;
const BRIEF_ACTIVE_SPACES_LIMIT = 6;
const BRIEF_SINCE_LIMIT = 3;
const HOME_DONE_TASKS_LIMIT = 15;
const HOME_RECENT_FILES_LIMIT = 20;

/**
 * The cross-space Home view: the spaces rail, then the main pane with the greeting, the Brief / My tasks /
 * Recent files tabs and their "see all" drawers, then the phone bottom bar. A widget: it takes state through inputs
 * and reports through outputs. Team-band content is withheld when `ShowStaffControls` is false.
 */
@Component({
  selector: 'mjc-dec11-home',
  standalone: true,
  imports: [NgTemplateOutlet, CollabIconComponent, CollabDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="ctx-rail" aria-label="All spaces" data-testid="home-ctx-rail">
      <button type="button" class="btn sm" style="justify-content:flex-start;color:var(--mj-text-muted);font-weight:500" data-testid="home-jump-btn" (click)="JumpRequested.emit()"><mjc-icon Name="search" /><span>Jump to a space…</span></button>
      @if (StarredSpaces.length) {
        <div>
          <div class="rail-head"><span>Starred</span></div>
          @for (space of StarredSpaces; track space.id) {
            <button type="button" class="rail-item" [attr.data-testid]="'home-rail-starred-' + space.id" (click)="SpaceSelected.emit(space.id)"><span class="rail-l"><ng-container *ngTemplateOutlet="tileTpl; context: { $implicit: space, size: 'sm' }" /><span class="rail-lbl">{{ space.name }}</span></span>@if (space.unreadCount > 0) {<span class="unread-dot"></span>}</button>
          }
        </div>
      }
      <div>
        <div class="rail-head"><span>Spaces ({{ Spaces.length }})</span>@if (CanCreateSpace) {<button type="button" class="icon-btn" style="width:24px;height:24px" title="New space" aria-label="New space" data-testid="home-rail-new-space" (click)="NewSpaceRequested.emit()"><mjc-icon Name="plus" /></button>}</div>
        <ul data-testid="home-space-tree">
          @for (root of RootSpaces; track root.id) {
            <ng-container *ngTemplateOutlet="treeNodeTpl; context: { $implicit: root, depth: 0 }" />
          }
        </ul>
      </div>
    </aside>

    <main class="main-pane">
      <div class="container" [class.wide]="ActiveTab !== 'brief'">
        <div class="sec-head" style="margin-bottom:0">
          <div>
            <h1 class="page-title" data-testid="home-greeting">{{ GreetingHeadline }}</h1>
            <p class="secondary" style="margin-top:var(--mj-space-1)" data-testid="home-attention-summary">@if (NeedsItems.length) { {{ NeedsItems.length }} {{ NeedsItems.length === 1 ? 'item needs' : 'items need' }} your attention across {{ Spaces.length }} spaces.} @else {All caught up across {{ Spaces.length }} spaces.}</p>
          </div>
          <div class="row">
            <button type="button" class="ask-pill" data-testid="home-assistant-btn" (click)="AssistantRequested.emit()"><mjc-icon Name="spark" /><span>Space Assistant</span><span class="only-you">Only you</span></button>
            @if (CanCreateSpace) {
              <button type="button" class="btn primary sm" data-testid="home-new-space-btn" (click)="NewSpaceRequested.emit()"><mjc-icon Name="plus" /><span>New space</span></button>
            }
          </div>
        </div>
        <nav class="tabs home-tabs" style="border-bottom:1px solid var(--mj-border-default);margin-top:-6px" aria-label="Home sections" data-testid="home-tabs">
          <button type="button" class="tab" data-testid="home-tab-brief" [attr.aria-current]="ActiveTab === 'brief' ? 'page' : null" (click)="SelectTab('brief')"><mjc-icon Name="home" /><span>Brief</span>@if (NeedsItems.length) {<span class="tab-cnt" data-testid="home-tab-brief-count">{{ NeedsItems.length }}</span>}</button>
          <button type="button" class="tab" data-testid="home-tab-tasks" [attr.aria-current]="ActiveTab === 'tasks' ? 'page' : null" (click)="SelectTab('tasks')"><mjc-icon Name="tasks" /><span>My tasks</span>@if (OpenTasksCount) {<span class="tab-cnt" data-testid="home-tab-tasks-count">{{ OpenTasksCount }}</span>}</button>
          <button type="button" class="tab" data-testid="home-tab-files" [attr.aria-current]="ActiveTab === 'files' ? 'page' : null" (click)="SelectTab('files')"><mjc-icon Name="folder" /><span>Recent files</span></button>
          <button type="button" class="tab-opt lay-btn" data-testid="home-lay-btn" [title]="PageWidth === 'full' ? 'Page is full width. Switch to centered' : 'Page is centered. Switch to full width'" (click)="PageWidthToggled.emit()"><mjc-icon [Name]="PageWidth === 'full' ? 'layCenter' : 'layFull'" /><span>{{ PageWidth === 'full' ? 'Centered' : 'Full width' }}</span></button>
        </nav>

        @switch (ActiveTab) {
          @case ('tasks') {
            <div class="toolbar"><div class="toolbar-l">
              <input class="input" id="home-tq" style="min-width:240px" placeholder="Filter by task or space…" aria-label="Filter by task or space" data-testid="home-tasks-filter-input" [value]="TaskFilterQuery" (input)="OnTaskFilterInput($event)">
              <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="home-tdone" data-testid="home-tasks-show-done" [checked]="ShowDoneTasks" (change)="OnShowDoneChange($event)"> Show done ({{ DoneTasks.length }})</label>
            </div></div>
            @for (group of GroupedOpenTasks; track group.bucket) {
              <section [attr.data-testid]="'home-tasks-group-' + group.bucket"><div class="sec-head"><h2 class="sec-title">{{ group.bucket }} ({{ group.items.length }})</h2></div><ul class="card list">
                @for (task of group.items; track task.id) {
                  <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task }" />
                }
              </ul></section>
            }
            @if (ShowDoneTasks && DoneTasks.length) {
              <section data-testid="home-tasks-group-Done"><div class="sec-head"><h2 class="sec-title">Done ({{ DoneTasks.length }})</h2></div><ul class="card list">
                @for (task of VisibleDoneTasks; track task.id) {
                  <ng-container *ngTemplateOutlet="taskRowTpl; context: { $implicit: task }" />
                }
              </ul></section>
            }
          }

          @case ('files') {
            <div class="toolbar"><div class="toolbar-l">
              <input class="input" id="home-fq" style="min-width:240px" placeholder="Filter by file or space…" aria-label="Filter by file or space" data-testid="home-files-filter-input" [value]="FileFilterQuery" (input)="OnFileFilterInput($event)">
              <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="home-fmine" data-testid="home-files-mine-checkbox" [checked]="OnlyMyFiles" (change)="OnOnlyMyFilesChange($event)"> Only files I opened or added</label>
            </div></div>
            @if (PinnedFiles.length && !FileFilterQuery.trim()) {
              <section data-testid="home-files-pinned-section"><div class="sec-head"><h2 class="sec-title"><mjc-icon Name="pin" /><span>Pinned by you ({{ PinnedFiles.length }})</span></h2><span class="t-sm muted">Only you see your pins</span></div><ul class="card list" data-testid="home-files-pinned-list">
                @for (file of PinnedFiles; track file.id) {
                  <ng-container *ngTemplateOutlet="fileRowTpl; context: { $implicit: file, testId: 'home-pinned-file-' + file.id }" />
                }
              </ul></section>
            }
            <section data-testid="home-files-recent-section"><div class="sec-head"><h2 class="sec-title">Recent for you ({{ FilteredRecentFiles.length }})</h2></div><ul class="card list" data-testid="home-files-recent-list">
              @for (file of FilteredRecentFiles; track file.id) {
                <ng-container *ngTemplateOutlet="fileRowTpl; context: { $implicit: file, testId: 'home-recent-file-' + file.id }" />
              }
            </ul></section>
          }

          @default {
            @if (VisibleSinceItems.length) {
              <div class="since-bar" role="region" aria-label="Since your last visit" data-testid="home-since-bar">
                <div class="since-links">
                  <strong>Since your last visit:</strong>
                  @for (item of VisibleSinceItems; track item.id) {
                    <button type="button" class="since-pill" [attr.data-testid]="'home-since-pill-' + item.id" (click)="SinceItemClicked.emit(item)"><mjc-icon [Name]="item.kind === 'doc' ? 'file' : 'chat'" /><span>{{ item.label }}</span></button>
                  }
                </div>
                <span class="t-xs muted" data-testid="home-since-when">{{ SinceTimestampLabel }}</span>
              </div>
            }
            <div class="cols">
              <div>
                @if (NeedsItems.length || WaitingItems.length) {
                  <section class="home-main" data-testid="home-needs-section">
                    <div class="sec-head">
                      <h2 class="sec-title home-switch">@if (WaitingItems.length) {<button type="button" class="needs-pill" data-testid="home-needs-pill-needs" [attr.aria-pressed]="!ShowWaiting" (click)="SelectHomeList('needs')">Needs you ({{ NeedsItems.length }})</button><button type="button" class="needs-pill" data-testid="home-needs-pill-wait" [attr.aria-pressed]="ShowWaiting" (click)="SelectHomeList('wait')">Waiting on others ({{ WaitingItems.length }})</button>} @else {<span class="needs-pill" data-testid="home-needs-count">Needs you ({{ NeedsItems.length }})</span>}</h2>
                      @if (ShowWaiting) {<span class="t-sm muted">Nothing for you to do yet</span>}
                      @if (!ShowWaiting && AvailableNeedsKinds.length > 1) {
                        <div class="seg" role="group" aria-label="Filter Needs you" data-testid="home-needs-filter">
                          <button type="button" class="seg-btn" data-testid="home-needs-kind-all" [attr.aria-pressed]="SelectedNeedsKind === ''" (click)="SelectNeedsKind('')">All</button>
                          @for (opt of AvailableNeedsKinds; track opt.kind) {
                            <button type="button" class="seg-btn" [attr.data-testid]="'home-needs-kind-' + opt.kind" [attr.aria-pressed]="SelectedNeedsKind === opt.kind" (click)="SelectNeedsKind(opt.kind)">{{ opt.label }}</button>
                          }
                        </div>
                      }
                    </div>
                    @if (ShowWaiting) {
                      <ul class="card quiet list home-slot" data-testid="home-waiting-list">
                        @for (item of VisibleWaitingItems; track item.id) {
                          <ng-container *ngTemplateOutlet="waitRowTpl; context: { $implicit: item }" />
                        }
                        @if (WaitingItems.length > listLimit) {
                          <li><button type="button" class="row-main" style="justify-content:center;color:var(--mj-text-link);font-weight:600;padding:var(--mj-space-2-5)" data-testid="home-waiting-show-all" (click)="OpenDrawer('wait')">Show all {{ WaitingItems.length }}</button></li>
                        }
                      </ul>
                    }
                    <ul class="card action-card list home-slot" data-testid="home-needs-list" [hidden]="ShowWaiting">
                      @if (!NeedsItems.length) {
                        <li style="padding:var(--mj-space-3-5) var(--mj-space-4)" data-testid="home-needs-caught-up"><span class="fw6">You are all caught up.</span>&ngsp;<span class="t-sm muted">Nothing needs your action across your spaces.</span></li>
                      }
                      @for (item of VisibleNeedsItems; track item.id) {
                        <ng-container *ngTemplateOutlet="needsRowTpl; context: { $implicit: item }" />
                      }
                      @if (FilteredNeedsItems.length > listLimit) {
                        <li><button type="button" class="row-main" style="justify-content:center;color:var(--mj-text-link);font-weight:600;padding:var(--mj-space-2-5)" data-testid="home-needs-show-all" (click)="OpenDrawer('needs')">Show all {{ FilteredNeedsItems.length }}</button></li>
                      }
                    </ul>
                  </section>
                } @else {
                  <section class="card pad" data-testid="home-needs-empty"><p class="fw6">You are all caught up.</p><p class="t-sm muted" style="margin-top:var(--mj-space-1)">Nothing needs your action across your spaces.</p></section>
                }
              </div>

              <div>
                <section data-testid="home-coming-up-section">
                  <div class="sec-head"><h2 class="sec-title"><mjc-icon Name="cal" /><span>Coming up</span></h2>@if (AudienceMeetings.length > comingLimit) {<button type="button" class="btn ghost sm" data-testid="home-coming-view-all" (click)="OpenDrawer('coming')">View all {{ AudienceMeetings.length }}</button>}</div>
                  <ul class="card list home-keep-4" data-testid="home-coming-up-list">@for (meeting of VisibleComingMeetings; track meeting.id) {<ng-container *ngTemplateOutlet="meetingRowTpl; context: { $implicit: meeting }" />}</ul>
                </section>
                @if (StarredSpaces.length) {
                  <section data-testid="home-starred-section">
                    <div class="sec-head"><h2 class="sec-title" style="color:var(--mj-text-primary)"><span style="color:var(--mj-status-warning)"><mjc-icon Name="starFill" /></span><span>Starred spaces ({{ StarredSpaces.length }})</span></h2>@if (StarredSpaces.length > starredLimit) {<button type="button" class="btn ghost sm" data-testid="home-starred-view-all" (click)="OpenDrawer('starred')">View all {{ StarredSpaces.length }}</button>}</div>
                    <ul class="card list home-keep-3" data-testid="home-starred-list">
                      @for (space of VisibleStarredSpaces; track space.id) {
                        <ng-container *ngTemplateOutlet="starredRowTpl; context: { $implicit: space, testId: 'home-starred-card-' + space.id }" />
                      }
                    </ul>
                  </section>
                }
              </div>
            </div>
            <section class="home-recent" data-testid="home-recent-spaces-section">
              <div class="sec-head"><h2 class="sec-title">Recently active spaces</h2><button type="button" class="btn ghost sm" data-testid="home-browse-all-btn" (click)="JumpRequested.emit()">Browse all {{ Spaces.length }}</button></div>
              <div class="grid-cards" data-testid="home-recent-spaces">
                @for (space of RecentlyActiveSpaces; track space.id) {
                  <button type="button" class="card pad card-btn" [attr.data-testid]="'home-recent-space-' + space.id" (click)="SpaceSelected.emit(space.id)">
                    <span class="row" style="width:100%;justify-content:space-between"><ng-container *ngTemplateOutlet="tileTpl; context: { $implicit: space, size: 'md' }" /><span class="chip">{{ space.typeLabel }}</span></span>
                    <span><span class="fw7" style="display:block">@if (space.isSealed && ShowStaffControls) {<mjc-icon Name="eyeOff" />} {{ space.name }}</span><span class="t-sm muted" style="display:block;margin-top:var(--mj-space-1)">{{ space.summary }}</span></span>
                    <span class="row" style="width:100%;justify-content:space-between;margin-top:auto;padding-top:var(--mj-space-1)">
                      <span class="t-xs muted">{{ SpaceCardSubtitle(space) }}</span>
                      @if (space.unreadCount > 0) {<span class="chip brand">{{ space.unreadCount }} unread</span>} @else {<span class="t-xs muted">{{ space.updatedLabel ?? '' }}</span>}
                    </span>
                  </button>
                }
              </div>
            </section>
          }
        }
      </div>
    </main>

    <nav class="phone-nav" aria-label="Home sections" style="grid-template-columns:repeat(4, 1fr)" data-testid="home-phone-nav">
      @for (item of PhoneNavItems; track item.id) {
        @if (item.id === 'spaces') {
          <button type="button" aria-haspopup="dialog" data-testid="home-phone-nav-spaces" (click)="SpacesRequested.emit()"><span class="nav-ic"><mjc-icon [Name]="item.icon" /><span class="nav-cnt" hidden></span></span><span>{{ item.label }}</span></button>
        } @else {
          <button type="button" [attr.data-testid]="'home-phone-nav-' + item.id" [attr.aria-current]="ActiveTab === item.id ? 'page' : null" [attr.aria-label]="item.count ? item.label + ', ' + item.count : null" (click)="SelectTab(item.id)"><span class="nav-ic"><mjc-icon [Name]="item.icon" /><span class="nav-cnt" [hidden]="!item.count">{{ item.count || '' }}</span></span><span>{{ item.label }}</span></button>
        }
      }
    </nav>

    @switch (OpenDrawerName) {
      @case ('starred') {
        <mjc-dlg Mode="drawer" [Title]="'Starred spaces (' + StarredSpaces.length + ')'" data-testid="home-drawer-starred" (Closed)="CloseDrawer()">
          <ul class="card list" style="box-shadow:none">
            @for (space of StarredSpaces; track space.id) {
              <ng-container *ngTemplateOutlet="starredRowTpl; context: { $implicit: space, testId: 'home-drawer-starred-' + space.id, closeFirst: true }" />
            }
          </ul>
          <ng-container ngProjectAs="[dlgFoot]"><button type="button" class="btn sm" style="margin-left:auto" (click)="CloseDrawer()">Close</button></ng-container>
        </mjc-dlg>
      }
      @case ('needs') {
        <mjc-dlg Mode="drawer" [Title]="'Needs you (' + FilteredNeedsItems.length + ')'" data-testid="home-drawer-needs" (Closed)="CloseDrawer()">
          <p class="t-sm muted">@if (SelectedNeedsKindLabel) {Showing {{ SelectedNeedsKindLabel.toLowerCase() }} only. }Everything waiting on you across your spaces, most urgent first.</p>
          <ul class="card list" style="box-shadow:none">
            @for (item of FilteredNeedsItems; track item.id) {
              <ng-container *ngTemplateOutlet="needsRowTpl; context: { $implicit: item, closeFirst: true }" />
            }
          </ul>
          <ng-container ngProjectAs="[dlgFoot]"><button type="button" class="btn sm" style="margin-left:auto" (click)="CloseDrawer()">Close</button></ng-container>
        </mjc-dlg>
      }
      @case ('wait') {
        <mjc-dlg Mode="drawer" [Title]="'Waiting on others (' + WaitingItems.length + ')'" data-testid="home-drawer-wait" (Closed)="CloseDrawer()">
          <p class="t-sm muted">Nothing for you to do yet. These are with someone else.</p>
          <ul class="card list" style="box-shadow:none">
            @for (item of WaitingItems; track item.id) {
              <ng-container *ngTemplateOutlet="waitRowTpl; context: { $implicit: item, closeFirst: true }" />
            }
          </ul>
          <ng-container ngProjectAs="[dlgFoot]"><button type="button" class="btn sm" style="margin-left:auto" (click)="CloseDrawer()">Close</button></ng-container>
        </mjc-dlg>
      }
      @case ('coming') {
        <mjc-dlg Mode="drawer" [Title]="'Coming up (' + AudienceMeetings.length + ')'" data-testid="home-drawer-coming" (Closed)="CloseDrawer()">
          <ng-container ngProjectAs="[dlgMark]"><mjc-icon Name="cal" /></ng-container>
          <p class="t-sm muted">Every upcoming meeting across your spaces, soonest first.</p>
          <ul class="card list" style="box-shadow:none">
            @for (meeting of AudienceMeetings; track meeting.id) {
              <ng-container *ngTemplateOutlet="meetingRowTpl; context: { $implicit: meeting, closeFirst: true }" />
            }
          </ul>
          <ng-container ngProjectAs="[dlgFoot]"><button type="button" class="btn sm" style="margin-left:auto" (click)="CloseDrawer()">Close</button></ng-container>
        </mjc-dlg>
      }
    }

    <ng-template #tileTpl let-space let-size="size"><span [class]="'tile ' + TileOf(space) + ' ' + size" aria-hidden="true"><mjc-icon [Name]="TileIconOf(space)" /></span></ng-template>

    <ng-template #treeNodeTpl let-space let-depth="depth">
      <li>
        <div class="tree-row" [style.padding-left.px]="depth * 14">
          @if (ChildrenOf(space).length) {
            <button type="button" class="tree-tw" [attr.aria-expanded]="IsTreeOpen(space)" [attr.aria-label]="'Toggle ' + space.name" [attr.data-testid]="'home-tree-toggle-' + space.id" (click)="ToggleTreeNode(space.id)"><mjc-icon [Name]="IsTreeOpen(space) ? 'down' : 'right'" /></button>
          } @else {
            <span class="tree-tw"></span>
          }
          <button type="button" class="rail-item" style="padding:var(--mj-space-1-5) var(--mj-space-2)" [style.color]="space.status === 'Closed' ? 'var(--mj-text-muted)' : null" [attr.data-testid]="'home-rail-space-' + space.id" (click)="SpaceSelected.emit(space.id)">
            <span class="rail-l"><ng-container *ngTemplateOutlet="tileTpl; context: { $implicit: space, size: 'sm' }" /><span class="rail-lbl">{{ space.name }}</span></span>
            <span class="row" style="gap:var(--mj-space-1-5);flex:none">
              @if (space.isSealed && ShowStaffControls) {<span class="muted" title="Sealed sub-space" [attr.data-testid]="'home-tree-sealed-' + space.id"><mjc-icon Name="eyeOff" /></span>}
              @if (space.status === 'Paused') {<span class="st-mark paused"><mjc-icon Name="pause" />Paused</span>}
              @else if (space.status === 'Closed') {<span class="st-mark closed"><mjc-icon Name="archive" />{{ space.status }}</span>}
              @else if (space.needsCount > 0) {<span class="unread-dot" [title]="NeedsBadgeText(space.needsCount)"></span><span class="sr">{{ NeedsBadgeText(space.needsCount) }}</span>}
              @else if (space.unreadCount > 0) {<span class="unread-dot" title="Unread"></span><span class="sr">Unread</span>}
            </span>
          </button>
        </div>
        @if (ChildrenOf(space).length && IsTreeOpen(space)) {
          <ul>
            @for (child of ChildrenOf(space); track child.id) {
              <ng-container *ngTemplateOutlet="treeNodeTpl; context: { $implicit: child, depth: depth + 1 }" />
            }
          </ul>
        }
      </li>
    </ng-template>

    <ng-template #taskRowTpl let-task>
      <li class="task-li"><div class="task-row">
        <label class="tick"><input type="checkbox" [checked]="IsTaskDone(task)" [disabled]="!task.canToggle" [attr.aria-label]="'Done: ' + task.title" [attr.data-testid]="'home-task-tick-' + task.id" (change)="OnTaskTick(task, $event)"></label>
        <button type="button" class="task-open" [attr.data-testid]="'home-task-open-' + task.id" (click)="TaskOpened.emit(task)">
          <span class="grow"><span class="row-title" [class.done-text]="IsTaskDone(task)" style="display:block">{{ task.title }}</span>
          <span class="t-sm muted"><strong>{{ task.spaceName }}</strong> · due {{ task.dueLabel }}@if (task.lateLabel && !IsTaskDone(task)) { · <span class="late">{{ task.lateLabel }}</span>}@if (task.signoffLabel && !IsTaskDone(task)) { · {{ task.signoffLabel }}}</span></span>
          @if (task.isBlocked && !IsTaskDone(task)) {<span class="chip err">Blocked</span>}
        </button>
      </div></li>
    </ng-template>

    <ng-template #fileRowTpl let-file let-testId="testId">
      <li><button type="button" class="row-main" [attr.data-testid]="testId" (click)="FileOpened.emit(file)">
        <span [class]="'ftype ' + FileBadge(file).Class">{{ FileBadge(file).Label }}</span>
        <span class="grow"><span class="row-title" style="display:block">@if (ShowStaffControls && file.band === 'Team') {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ file.title }}</span><span class="t-sm muted"><strong>{{ file.spaceName }}</strong> · {{ file.folder }} · {{ file.meta }}</span></span>
        @if (ShowStaffControls && file.band === 'Team') {<span class="chip team"><mjc-icon Name="lock" /> Team</span>}
        @else if (ShowStaffControls && file.band === 'Shared') {<span class="chip shared"><mjc-icon Name="eye" /> Shared</span>}
      </button></li>
    </ng-template>

    <ng-template #needsRowTpl let-item let-closeFirst="closeFirst">
      <li>
        <span class="row-main"><mjc-icon [Name]="NeedsIconOf(item)" /><span class="grow"><span class="row-title" style="display:block">{{ item.label }}</span><span class="t-sm muted"><strong>{{ item.spaceName }}</strong> · {{ item.sub }}</span></span></span>
        <span class="row-side"><button type="button" class="btn sm" [class.primary]="IsNeedsPrimary(item)" [attr.data-testid]="(closeFirst ? 'home-drawer-needs-action-' : 'home-needs-action-') + item.id" (click)="OnNeedsAction(item, closeFirst)">{{ item.actionLabel }}</button></span>
      </li>
    </ng-template>

    <ng-template #waitRowTpl let-item let-closeFirst="closeFirst">
      <li><button type="button" class="row-main" [attr.data-testid]="(closeFirst ? 'home-drawer-waiting-item-' : 'home-waiting-item-') + item.id" (click)="OnWaitingOpen(item, closeFirst)"><mjc-icon Name="tasks" /><span class="grow"><span class="row-title" style="display:block">{{ item.title }}</span><span class="t-sm muted"><strong>{{ item.spaceName }}</strong> · Waiting for {{ item.waitingFor }} to sign off · due {{ item.dueLabel }}</span></span></button></li>
    </ng-template>

    <ng-template #meetingRowTpl let-meeting let-closeFirst="closeFirst">
      <li><button type="button" class="row-main" [attr.data-testid]="(closeFirst ? 'home-drawer-meeting-' : 'home-meeting-') + meeting.id" (click)="OnMeetingOpen(meeting, closeFirst)">
        <span class="grow"><span class="row-title" style="display:block">{{ meeting.title }}</span><span class="t-sm muted"><strong>{{ meeting.spaceName }}</strong> · {{ meeting.whenLabel }} · {{ meeting.whereLabel }}</span></span>
        @if (meeting.band === 'Team') {<span class="chip team"><mjc-icon Name="lock" /> Team</span>}
      </button></li>
    </ng-template>

    <ng-template #starredRowTpl let-space let-testId="testId" let-closeFirst="closeFirst">
      <li><button type="button" class="row-main" [attr.data-testid]="testId" (click)="OnStarredOpen(space.id, closeFirst)">
        <ng-container *ngTemplateOutlet="tileTpl; context: { $implicit: space, size: 'sm' }" />
        <span class="grow"><span class="row-title" style="display:block">{{ space.name }}</span><span class="t-sm muted">{{ ParentSpaceName(space) || space.typeLabel }}</span></span>
        @if (space.unreadCount > 0) {<span class="unread-dot" title="Unread"></span>}
      </button></li>
    </ng-template>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabDec11HomeComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly toasts = inject(CollabToastService);

  @Input() public GreetingName = '';
  @Input() public GreetingPrefix = 'Good afternoon';
  @Input() public ShowStaffControls = false;
  @Input() public CanCreateSpace = false;
  @Input() public set Spaces(value: ReadonlyArray<CollabDec11HomeSpace>) {
    this.spaces = value ?? [];
    this.indexSpaces();
  }
  public get Spaces(): ReadonlyArray<CollabDec11HomeSpace> {
    return this.spaces;
  }
  @Input() public NeedsItems: ReadonlyArray<CollabDec11HomeNeedsItem> = [];
  @Input() public WaitingItems: ReadonlyArray<CollabDec11HomeWaitingItem> = [];
  @Input() public ComingMeetings: ReadonlyArray<CollabDec11HomeMeetingItem> = [];
  @Input() public set MyTasks(value: ReadonlyArray<CollabDec11HomeTaskItem>) {
    this.myTasks = value ?? [];
    this.dropSettledOverrides();
  }
  public get MyTasks(): ReadonlyArray<CollabDec11HomeTaskItem> {
    return this.myTasks;
  }
  @Input() public RecentFiles: ReadonlyArray<CollabDec11HomeFileItem> = [];
  @Input() public SinceItems: ReadonlyArray<CollabDec11HomeSinceItem> = [];
  /** When the person last visited, shown at the end of the since bar. */
  @Input() public SinceTimestampLabel = '';
  @Input() public ActiveTab: CollabDec11HomeTab = 'brief';
  /** The space the person was last in: its chain opens in the Spaces tree. */
  @Input() public set ActiveSpaceId(value: string | null) {
    this.activeSpaceId = value ?? null;
    this.indexSpaces();
  }
  public get ActiveSpaceId(): string | null {
    return this.activeSpaceId;
  }
  /** The person's page width; the tab row's toggle names the other choice. */
  @Input() public PageWidth: CollabDec11HomePageWidth = 'center';
  /** The firm's name: the lock mark on a Team file reads "<firm> team only", and an internal space's card names it. */
  @Input() public FirmName = '';

  @Output() public ActiveTabChanged = new EventEmitter<CollabDec11HomeTab>();
  @Output() public SpaceSelected = new EventEmitter<string>();
  @Output() public NewSpaceRequested = new EventEmitter<void>();
  @Output() public JumpRequested = new EventEmitter<void>();
  @Output() public AssistantRequested = new EventEmitter<void>();
  /** No longer emitted: Home has no profile tab. Kept so existing hosts compile. */
  @Output() public OpenProfileRequested = new EventEmitter<void>();
  @Output() public NeedsActionClicked = new EventEmitter<CollabDec11HomeNeedsItem>();
  @Output() public TaskOpened = new EventEmitter<CollabDec11HomeTaskItem>();
  /** A task's done box was ticked or cleared (also fired again by the toast's Undo). The host flips its status. */
  @Output() public TaskToggled = new EventEmitter<string>();
  /** No longer emitted: Home has no bulk selection. Kept so existing hosts compile. */
  @Output() public TasksBulkDone = new EventEmitter<string[]>();
  @Output() public FileOpened = new EventEmitter<CollabDec11HomeFileItem>();
  @Output() public MeetingOpened = new EventEmitter<CollabDec11HomeMeetingItem>();
  @Output() public SinceItemClicked = new EventEmitter<CollabDec11HomeSinceItem>();
  /** The tab row's Full width / Centered button. The host flips the page width and confirms it. */
  @Output() public PageWidthToggled = new EventEmitter<void>();
  /** The phone bar's Spaces button. The host opens its space picker. */
  @Output() public SpacesRequested = new EventEmitter<void>();

  public readonly listLimit = BRIEF_LIST_LIMIT;
  public readonly comingLimit = BRIEF_COMING_UP_LIMIT;
  public readonly starredLimit = BRIEF_STARRED_LIMIT;

  public SelectedNeedsKind: '' | CollabDec11NeedsKind = '';
  public ShowWaiting = false;
  public TaskFilterQuery = '';
  public ShowDoneTasks = false;
  public FileFilterQuery = '';
  public OnlyMyFiles = false;
  public OpenDrawerName: HomeDrawer = '';

  private spaces: ReadonlyArray<CollabDec11HomeSpace> = [];
  private myTasks: ReadonlyArray<CollabDec11HomeTaskItem> = [];
  private activeSpaceId: string | null = null;
  private roots: CollabDec11HomeSpace[] = [];
  private readonly spacesById = new UUIDMap<CollabDec11HomeSpace>();
  private readonly childrenById = new UUIDMap<CollabDec11HomeSpace[]>();
  private readonly activeChainIds = new UUIDSet();
  private readonly openedTreeIds = new UUIDSet();
  private readonly closedTreeIds = new UUIDSet();
  private readonly doneOverrides = new UUIDMap<boolean>();

  public get GreetingHeadline(): string {
    const clean = this.GreetingName.trim();
    const prefix = this.GreetingPrefix.trim() || 'Good afternoon';
    return clean ? `${prefix}, ${clean}` : prefix;
  }

  // ---- Rail ----

  public get RootSpaces(): CollabDec11HomeSpace[] {
    return this.roots;
  }

  public ChildrenOf(space: CollabDec11HomeSpace): CollabDec11HomeSpace[] {
    return this.childrenById.Get(space.id) ?? [];
  }

  public IsTreeOpen(space: CollabDec11HomeSpace): boolean {
    if (this.closedTreeIds.Has(space.id)) return false;
    return this.openedTreeIds.Has(space.id) || this.activeChainIds.Has(space.id);
  }

  public ToggleTreeNode(spaceId: string): void {
    const space = this.spacesById.Get(spaceId);
    if (space && this.IsTreeOpen(space)) {
      this.openedTreeIds.Delete(spaceId);
      this.closedTreeIds.Add(spaceId);
    } else {
      this.closedTreeIds.Delete(spaceId);
      this.openedTreeIds.Add(spaceId);
    }
    this.cdr.markForCheck();
  }

  public NeedsBadgeText(count: number): string {
    return `${count} ${count === 1 ? 'needs' : 'need'} you`;
  }

  public TileOf(space: CollabDec11HomeSpace): TileTint {
    return TileTintOf(space.typeLabel);
  }

  public TileIconOf(space: CollabDec11HomeSpace): CollabIconName {
    const type = space.typeLabel.trim().toLowerCase();
    if (type.includes('relationship') || type.includes('client')) return 'building';
    if (type.includes('engagement')) return 'brief';
    if (type.includes('committee')) return 'gavel';
    if (type.includes('cohort')) return 'cap';
    return 'layers';
  }

  public get StarredSpaces(): CollabDec11HomeSpace[] {
    return this.spaces.filter((s) => s.isStarred);
  }

  public get VisibleStarredSpaces(): CollabDec11HomeSpace[] {
    return this.StarredSpaces.slice(0, BRIEF_STARRED_LIMIT);
  }

  public ParentSpaceName(space: CollabDec11HomeSpace): string {
    return space.parentId ? (this.spacesById.Get(space.parentId)?.name ?? '') : '';
  }

  public SpaceCardSubtitle(space: CollabDec11HomeSpace): string {
    const parentName = this.ParentSpaceName(space);
    return parentName ? `in ${parentName}` : space.orgLabel || this.FirmName;
  }

  public get RecentlyActiveSpaces(): CollabDec11HomeSpace[] {
    return this.spaces
      .filter((s) => s.status === 'Active')
      .sort((a, b) => (a.freshnessDays ?? Number.MAX_SAFE_INTEGER) - (b.freshnessDays ?? Number.MAX_SAFE_INTEGER))
      .slice(0, BRIEF_ACTIVE_SPACES_LIMIT);
  }

  // ---- Brief ----

  /** Every item waiting on the person, most urgent first; a starred space wins a tie. */
  public get RankedNeedsItems(): CollabDec11HomeNeedsItem[] {
    const starred = new UUIDSet();
    for (const s of this.spaces) if (s.isStarred) starred.Add(s.id);
    const rankOf = (n: CollabDec11HomeNeedsItem): number => n.rank ?? NEEDS_KIND_RANK[n.kind];
    const starOf = (n: CollabDec11HomeNeedsItem): number => (starred.Has(n.spaceId) ? 1 : 0);
    return [...this.NeedsItems].sort((a, b) => rankOf(a) - rankOf(b) || starOf(b) - starOf(a));
  }

  public get AvailableNeedsKinds(): NeedsKindOption[] {
    return NEEDS_KIND_OPTIONS.filter((opt) => this.NeedsItems.some((item) => item.kind === opt.kind));
  }

  public get SelectedNeedsKindLabel(): string {
    return NEEDS_KIND_OPTIONS.find((opt) => opt.kind === this.SelectedNeedsKind)?.label ?? '';
  }

  public get FilteredNeedsItems(): CollabDec11HomeNeedsItem[] {
    const ranked = this.RankedNeedsItems;
    return this.SelectedNeedsKind ? ranked.filter((item) => item.kind === this.SelectedNeedsKind) : ranked;
  }

  public get VisibleNeedsItems(): CollabDec11HomeNeedsItem[] {
    return this.FilteredNeedsItems.slice(0, BRIEF_LIST_LIMIT);
  }

  public get VisibleWaitingItems(): CollabDec11HomeWaitingItem[] {
    return this.WaitingItems.slice(0, BRIEF_LIST_LIMIT);
  }

  public get VisibleSinceItems(): CollabDec11HomeSinceItem[] {
    return this.SinceItems.slice(0, BRIEF_SINCE_LIMIT);
  }

  /** Upcoming meetings this viewer may see: Team meetings stay with staff. */
  public get AudienceMeetings(): CollabDec11HomeMeetingItem[] {
    return this.ShowStaffControls ? [...this.ComingMeetings] : this.ComingMeetings.filter((m) => m.band !== 'Team');
  }

  public get VisibleComingMeetings(): CollabDec11HomeMeetingItem[] {
    return this.AudienceMeetings.slice(0, BRIEF_COMING_UP_LIMIT);
  }

  public NeedsIconOf(item: CollabDec11HomeNeedsItem): CollabIconName {
    switch (item.kind) {
      case 'seat':
        return 'users';
      case 'task':
        return 'tasks';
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

  public IsNeedsPrimary(item: CollabDec11HomeNeedsItem): boolean {
    return item.primary ?? (item.kind === 'signoff' || item.kind === 'seat');
  }

  public SelectNeedsKind(kind: '' | CollabDec11NeedsKind): void {
    this.SelectedNeedsKind = kind;
    this.cdr.markForCheck();
  }

  public SelectHomeList(list: 'needs' | 'wait'): void {
    this.ShowWaiting = list === 'wait';
    this.cdr.markForCheck();
  }

  public OnNeedsAction(item: CollabDec11HomeNeedsItem, closeFirst?: boolean): void {
    if (closeFirst) this.CloseDrawer();
    this.NeedsActionClicked.emit(item);
  }

  public OnWaitingOpen(item: CollabDec11HomeWaitingItem, closeFirst?: boolean): void {
    if (closeFirst) this.CloseDrawer();
    this.OpenWaitingItem(item);
  }

  public OnMeetingOpen(meeting: CollabDec11HomeMeetingItem, closeFirst?: boolean): void {
    if (closeFirst) this.CloseDrawer();
    this.MeetingOpened.emit(meeting);
  }

  public OnStarredOpen(spaceId: string, closeFirst?: boolean): void {
    if (closeFirst) this.CloseDrawer();
    this.SpaceSelected.emit(spaceId);
  }

  public OpenWaitingItem(item: CollabDec11HomeWaitingItem): void {
    const existing = this.myTasks.find((t) => UUIDsEqual(t.id, item.id));
    if (existing) {
      this.TaskOpened.emit(existing);
      return;
    }
    this.TaskOpened.emit({
      id: item.id,
      spaceId: item.spaceId,
      spaceName: item.spaceName,
      title: item.title,
      dueLabel: item.dueLabel,
      dueBucket: 'Later',
      lateLabel: null,
      isDone: false,
      isBlocked: false,
      signoffLabel: `Waiting for ${item.waitingFor} to sign off`,
      canToggle: false,
    });
  }

  // ---- Drawers ----

  public OpenDrawer(drawer: Exclude<HomeDrawer, ''>): void {
    this.OpenDrawerName = drawer;
    this.cdr.markForCheck();
  }

  public CloseDrawer(): void {
    this.OpenDrawerName = '';
    this.cdr.markForCheck();
  }

  // ---- My tasks ----

  public IsTaskDone(task: CollabDec11HomeTaskItem): boolean {
    return this.doneOverrides.Get(task.id) ?? task.isDone;
  }

  public get OpenTasksCount(): number {
    return this.myTasks.filter((t) => !this.IsTaskDone(t)).length;
  }

  public get GroupedOpenTasks(): TaskBucketGroup[] {
    const q = this.TaskFilterQuery.trim().toLowerCase();
    const open = this.myTasks.filter(
      (t) => !this.IsTaskDone(t) && (!q || t.title.toLowerCase().includes(q) || t.spaceName.toLowerCase().includes(q)),
    );
    return TASK_DUE_BUCKETS.map((bucket) => ({ bucket, items: open.filter((t) => t.dueBucket === bucket) })).filter(
      (g) => g.items.length > 0,
    );
  }

  public get DoneTasks(): CollabDec11HomeTaskItem[] {
    return this.myTasks.filter((t) => this.IsTaskDone(t));
  }

  public get VisibleDoneTasks(): CollabDec11HomeTaskItem[] {
    return this.DoneTasks.slice(0, HOME_DONE_TASKS_LIMIT);
  }

  /** The done box: completes or reopens the task, and offers Undo. */
  public OnTaskTick(task: CollabDec11HomeTaskItem, event: Event): void {
    const box = event.target as HTMLInputElement;
    if (!task.canToggle) {
      box.checked = this.IsTaskDone(task);
      return;
    }
    const nowDone = box.checked;
    this.setTaskDone(task.id, nowDone);
    this.toasts.Show(nowDone ? 'Task completed' : 'Task reopened', () => {
      this.setTaskDone(task.id, !nowDone);
      this.toasts.Show(nowDone ? 'Task reopened' : 'Task completed');
    });
  }

  public OnTaskFilterInput(event: Event): void {
    this.TaskFilterQuery = (event.target as HTMLInputElement).value;
    this.cdr.markForCheck();
  }

  public OnShowDoneChange(event: Event): void {
    this.ShowDoneTasks = (event.target as HTMLInputElement).checked;
    this.cdr.markForCheck();
  }

  // ---- Recent files ----

  /** Files this viewer may see: Team files stay with staff. */
  public get AudienceVisibleFiles(): CollabDec11HomeFileItem[] {
    return this.ShowStaffControls ? [...this.RecentFiles] : this.RecentFiles.filter((f) => f.band !== 'Team');
  }

  public get PinnedFiles(): CollabDec11HomeFileItem[] {
    return this.AudienceVisibleFiles.filter((f) => f.isPinned);
  }

  public get FilteredRecentFiles(): CollabDec11HomeFileItem[] {
    const q = this.FileFilterQuery.trim().toLowerCase();
    return this.AudienceVisibleFiles.filter(
      (f) =>
        (!this.OnlyMyFiles || f.isMine) &&
        (!q || f.title.toLowerCase().includes(q) || f.spaceName.toLowerCase().includes(q)),
    ).slice(0, HOME_RECENT_FILES_LIMIT);
  }

  public FileBadge(file: CollabDec11HomeFileItem): { Label: string; Class: string } {
    return file.kind === 'other' ? { Label: 'FILE', Class: 'ft-doc' } : FileBadgeOf(file.kind);
  }

  public get TeamOnlyTitle(): string {
    const firm = this.FirmName.trim();
    return firm ? `${firm} team only` : 'Team only';
  }

  public OnFileFilterInput(event: Event): void {
    this.FileFilterQuery = (event.target as HTMLInputElement).value;
    this.cdr.markForCheck();
  }

  public OnOnlyMyFilesChange(event: Event): void {
    this.OnlyMyFiles = (event.target as HTMLInputElement).checked;
    this.cdr.markForCheck();
  }

  // ---- Tabs and phone bar ----

  public SelectTab(tab: CollabDec11HomeTab): void {
    this.ActiveTab = tab;
    this.ActiveTabChanged.emit(tab);
    this.cdr.markForCheck();
  }

  public get PhoneNavItems(): PhoneNavItem[] {
    return [
      { id: 'brief', label: 'Brief', icon: 'home', count: this.NeedsItems.length },
      { id: 'tasks', label: 'My tasks', icon: 'tasks', count: this.OpenTasksCount },
      { id: 'files', label: 'Recent files', icon: 'folder', count: 0 },
      { id: 'spaces', label: 'Spaces', icon: 'layers', count: 0 },
    ];
  }

  /**
   * A tick shows at once; the host's data takes over once it agrees (or the task leaves the list).
   * ponytail: if the host's save fails, the tick stays shown until this view is rebuilt; drop overrides on a host error
   * signal if that matters.
   */
  private dropSettledOverrides(): void {
    for (const [taskId, done] of Array.from(this.doneOverrides)) {
      const task = this.myTasks.find((t) => UUIDsEqual(t.id, taskId));
      if (!task || task.isDone === done) this.doneOverrides.Delete(taskId);
    }
  }

  private setTaskDone(taskId: string, done: boolean): void {
    this.doneOverrides.Set(taskId, done);
    this.TaskToggled.emit(taskId);
    this.cdr.markForCheck();
  }

  /** Builds the parent/child index for the tree and the chain of the active space, which starts open. */
  private indexSpaces(): void {
    this.spacesById.Clear();
    this.childrenById.Clear();
    this.activeChainIds.Clear();
    for (const s of this.spaces) this.spacesById.Set(s.id, s);
    this.roots = [];
    for (const s of this.spaces) {
      const hasParent = s.parentId != null && !UUIDsEqual(s.parentId, s.id) && this.spacesById.Has(s.parentId);
      if (hasParent && s.parentId != null) {
        const siblings = this.childrenById.Get(s.parentId) ?? [];
        siblings.push(s);
        this.childrenById.Set(s.parentId, siblings);
      } else {
        this.roots.push(s);
      }
    }
    let cursor = this.activeSpaceId ? this.spacesById.Get(this.activeSpaceId) : undefined;
    while (cursor && !this.activeChainIds.Has(cursor.id)) {
      this.activeChainIds.Add(cursor.id);
      cursor = cursor.parentId ? this.spacesById.Get(cursor.parentId) : undefined;
    }
  }
}

import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent, type CollabIconName } from './icon.component';
import { sanitizeMeetingJoinUrl } from './space-meetings-data';
import type { FileKind, SpaceBand } from './types';
import { AvatarTintOf, FileBadgeOf, InitialsOf } from './ui-helpers';

export type CollabMeetingFilter = 'all' | 'starred' | 'upcoming' | 'past';

export type CollabMeetingLocationKind = 'Microsoft Teams' | 'Zoom' | 'On site' | string;

export interface CollabMeetingAgendaItem {
  Id: string;
  Title: string;
  DurationMinutes?: number | null;
  OwnerName?: string;
  Completed: boolean;
}

export interface CollabMeetingLinkedDocument {
  Id: string;
  Title: string;
  Kind: FileKind;
  Band: SpaceBand;
  UpdatedLabel?: string;
  FileId?: string | null;
  /** The folder the file sits in, shown as "<folder> · Open file". */
  Folder?: string | null;
}

/** A participant's answer as the meeting drawer shows it. */
export type CollabMeetingRsvp = 'Organizer' | 'Accepted' | 'Tentative' | 'Declined' | 'No response' | 'Attended';

/** One person invited to a meeting. */
export interface CollabMeetingParticipant {
  Id: string;
  PersonId?: string | null;
  Name: string;
  /** Job title and organisation, as "Partner · Meridian". */
  Subtitle?: string | null;
  /** Someone from outside the firm; staff viewers see the outside ring on the avatar. */
  IsExternal?: boolean;
  Rsvp: CollabMeetingRsvp;
}

/** What the host knows about a person beyond the meeting record: job title, organisation, inside or outside the firm. */
export interface CollabMeetingPersonInfo {
  PersonId: string;
  Title?: string | null;
  OrgName?: string | null;
  IsExternal?: boolean;
}

/** Whether a meeting is on the participants' Outlook calendars. */
export interface CollabMeetingCalendarState {
  MeetingId: string;
  OnCalendar: boolean;
}

export interface CollabMeetingDrawerItem {
  Id: string;
  Title: string;
  IsUpcoming: boolean;
  IsStarred?: boolean;
  LocationKind: CollabMeetingLocationKind;
  LocationDetail?: string;
  JoinUrl?: string | null;
  Band: SpaceBand;
  WhenLabel: string;
  HostName: string;
  Agenda: readonly CollabMeetingAgendaItem[];
  PrepNotes?: string | null;
  Summary?: string | null;
  LinkedDocument?: CollabMeetingLinkedDocument | null;
  LinkedDocuments?: readonly CollabMeetingLinkedDocument[];
  /** Everyone invited. Undefined until the meeting's details have loaded. */
  Participants?: readonly CollabMeetingParticipant[];
  /** True when on the participants' Outlook calendars, false when listed here only, null or undefined when unknown. */
  OnCalendar?: boolean | null;
}

export interface CollabMeetingAgendaToggleEvent {
  MeetingId: string;
  AgendaItemId: string;
  Completed: boolean;
  Item: CollabMeetingAgendaItem;
}

/** Fail-closed filter removing Team meetings whenever Team visibility is absent or Client Preview is on. */
export function filterVisibleMeetings(
  meetings: readonly CollabMeetingDrawerItem[],
  canSeeTeam: boolean,
): CollabMeetingDrawerItem[] {
  if (canSeeTeam) {
    return [...meetings];
  }
  return meetings.filter((m) => m.Band !== 'Team');
}

/** Collects and band-filters linked documents attached to a meeting. */
export function getVisibleMeetingDocuments(
  meeting: CollabMeetingDrawerItem | null,
  canSeeTeam: boolean,
): CollabMeetingLinkedDocument[] {
  if (!meeting) {
    return [];
  }
  const all: CollabMeetingLinkedDocument[] = [];
  if (meeting.LinkedDocument) {
    all.push(meeting.LinkedDocument);
  }
  if (meeting.LinkedDocuments) {
    for (const doc of meeting.LinkedDocuments) {
      if (!all.some((existing) => UUIDsEqual(existing.Id, doc.Id))) {
        all.push(doc);
      }
    }
  }
  if (canSeeTeam) {
    return all;
  }
  return all.filter((doc) => doc.Band !== 'Team');
}

/** Where a meeting happens, as the design writes it: "Zoom", "Microsoft Teams", "On site · Dayton DC". */
export function meetingWhereLabel(kind: CollabMeetingLocationKind, detail?: string | null): string {
  const extra = (detail ?? '').trim();
  return extra && extra.toLowerCase() !== kind.toLowerCase() ? `${kind} · ${extra}` : kind;
}

interface MeetingFilterNavItem {
  Id: CollabMeetingFilter;
  Label: string;
  Icon: CollabIconName;
  Count: number;
}

/** The Meetings view's narrow rail: All meetings, Starred, Coming up and Past, each with its count. */
@Component({
  selector: 'mjc-meeting-rail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabIconComponent],
  template: `
    <aside class="ctx-rail narrow" aria-label="Meeting filters" data-testid="meeting-rail">
      <div class="rail-head"><span>Show</span></div>
      @for (item of filterItems; track item.Id) {
        <button
          type="button"
          class="rail-item"
          [attr.aria-current]="ActiveFilter === item.Id ? 'page' : null"
          [attr.data-testid]="'mr-filter-' + item.Id"
          (click)="selectFilter(item.Id)"
        ><span class="rail-l"><mjc-icon [Name]="item.Icon" /><span>{{ item.Label }}</span></span><span class="tab-cnt" [attr.data-testid]="'mr-count-' + item.Id">{{ item.Count }}</span></button>
      }
    </aside>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabMeetingRailComponent {
  @Input() public Meetings: readonly CollabMeetingDrawerItem[] = [];
  @Input() public ActiveFilter: CollabMeetingFilter = 'all';
  @Input() public SearchQuery = '';
  @Input() public IsCalendarSynced = false;
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  @Input() public CanWrite = true;

  @Output() public FilterChanged = new EventEmitter<CollabMeetingFilter>();
  @Output() public SearchQueryChanged = new EventEmitter<string>();
  @Output() public OpenIntegrations = new EventEmitter<void>();
  @Output() public AskInGeneralRequested = new EventEmitter<void>();

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get visibleMeetings(): CollabMeetingDrawerItem[] {
    return filterVisibleMeetings(this.Meetings ?? [], this.canSeeTeam);
  }

  public get filterItems(): readonly MeetingFilterNavItem[] {
    const list = this.visibleMeetings;
    return [
      { Id: 'all', Label: 'All meetings', Icon: 'cal', Count: list.length },
      { Id: 'starred', Label: 'Starred', Icon: 'star', Count: list.filter((m) => !!m.IsStarred).length },
      { Id: 'upcoming', Label: 'Coming up', Icon: 'brief', Count: list.filter((m) => m.IsUpcoming).length },
      { Id: 'past', Label: 'Past', Icon: 'file', Count: list.filter((m) => !m.IsUpcoming).length },
    ];
  }

  public selectFilter(filter: CollabMeetingFilter): void {
    this.ActiveFilter = filter;
    this.FilterChanged.emit(filter);
  }
}

/**
 * The meeting drawer: Coming up / Past and Team only chips; When, Where and Host; whether the meeting is on Outlook
 * calendars (staff can send invites when it is not); participants with their answers; the agenda checklist;
 * prep notes or the summary with the linked notes file; and "Discuss in General".
 */
@Component({
  selector: 'mjc-space-meeting-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabDialogComponent, CollabIconComponent],
  template: `
    @if (Open && accessibleMeeting; as meeting) {
      <mjc-dlg #dlg Mode="drawer" [Title]="meeting.Title" (Closed)="CloseRequested.emit()" data-testid="space-meeting-drawer">
        <div class="row" style="flex-wrap:wrap;gap:var(--mj-space-1-5)">
          <span class="chip" [class.brand]="meeting.IsUpcoming" data-testid="md-timeframe-badge">{{ meeting.IsUpcoming ? 'Coming up' : 'Past' }}</span>
          @if (meeting.Band === 'Team') {
            <span class="chip team" data-testid="md-team-chip"><mjc-icon Name="lock" /> Team only</span>
          }
        </div>
        <dl class="facts" data-testid="md-facts">
          <dt>When</dt><dd class="fw6" data-testid="md-when">{{ meeting.WhenLabel }}</dd>
          <dt>Where</dt><dd data-testid="md-where">{{ whereOf(meeting) }}@if (safeJoinUrl(meeting); as joinUrl) {&ngsp;·&ngsp;<a [href]="joinUrl" target="_blank" rel="noopener noreferrer" data-testid="md-join-link" style="color:var(--mj-text-link);font-weight:600">Join meeting</a>}</dd>
          <dt>Host</dt><dd data-testid="md-host"><span class="av {{ hostTintOf(meeting) }} sm" aria-hidden="true">{{ initialsOf(meeting.HostName) }}</span><span>{{ meeting.HostName }}</span></dd>
        </dl>
        @if (meeting.OnCalendar != null) {
          <div class="aud-note" [class.ext]="!meeting.OnCalendar" data-testid="md-calendar-note"><mjc-icon Name="cal" /><span class="grow">@if (meeting.OnCalendar) {On each participant's Outlook calendar. Changes made in Outlook show up here.} @else {Listed here only. Nobody has a calendar invite yet.}</span>@if (!meeting.OnCalendar && isStaffViewer && canWrite) {<button type="button" class="btn sm" data-testid="md-send-invites-btn" (click)="SendInvitesRequested.emit(meeting)">Send invites</button>}</div>
        }
        <section class="col" style="gap:var(--mj-space-1-5)" data-testid="md-participants-section">
          <h3 class="sec-title"><mjc-icon Name="users" /><span>Participants ({{ participantsOf(meeting).length }})</span></h3>
          <ul class="ver-list in-drawer">
            @for (p of participantsOf(meeting); track p.Id) {
              <li [attr.data-testid]="'md-participant-' + p.Id"><span class="av {{ tintOf(p) }} sm" [class.ext]="p.IsExternal && isStaffViewer" aria-hidden="true">{{ initialsOf(p.Name) }}</span><span class="grow t-sm"><span class="fw6">{{ p.Name }}</span>@if (p.Subtitle) {<span class="muted" style="display:block">{{ p.Subtitle }}</span>}</span><span class="chip" [class.ok]="p.Rsvp === 'Accepted' || p.Rsvp === 'Attended'" [class.brand]="p.Rsvp === 'Organizer'">{{ p.Rsvp }}</span></li>
            }
          </ul>
        </section>
        <section class="col" style="gap:var(--mj-space-1-5)" data-testid="md-agenda-section">
          <h3 class="sec-title" data-testid="md-agenda-heading"><mjc-icon Name="tasks" /><span>Agenda ({{ coveredCount(meeting) }} of {{ meeting.Agenda.length }} covered)</span></h3>
          <div class="check-list">
            @for (item of meeting.Agenda; track item.Id) {
              <label class="row t-sm" style="cursor:pointer" [attr.data-testid]="'md-agenda-item-' + item.Id"><input type="checkbox" [checked]="item.Completed" [disabled]="!canWrite" [attr.data-testid]="'md-agenda-checkbox-' + item.Id" (change)="onAgendaToggle(meeting, item)"><span [class.done-text]="item.Completed">{{ item.Title }}</span></label>
            }
          </div>
        </section>
        @if (notesOf(meeting) || visibleDocuments.length > 0) {
          <section class="col" data-testid="md-notes-section">
            <h3 class="sec-title"><mjc-icon Name="file" /><span>{{ meeting.IsUpcoming ? 'Prep notes' : 'Summary' }}</span></h3>
            @if (notesOf(meeting); as notes) {
              <div class="doc-preview">{{ notes }}</div>
            }
            @for (doc of visibleDocuments; track doc.Id) {
              <button type="button" class="card pad row link-card" [attr.data-testid]="'md-doc-card-' + doc.Id" (click)="DocumentClicked.emit(doc)"><span class="ftype {{ badgeOf(doc).Class }} sm">{{ badgeOf(doc).Label }}</span><span class="grow" style="min-width:0"><span class="fw6 t-sm ellipsis" style="display:block">{{ doc.Title }}</span><span class="t-xs muted">{{ doc.Folder ? doc.Folder + ' · ' : '' }}Open file</span></span></button>
            }
          </section>
        }
        <ng-container ngProjectAs="[dlgFoot]">
          <button type="button" class="btn primary sm" data-testid="md-discuss-btn" (click)="DiscussRequested.emit(meeting)"><mjc-icon Name="chat" /><span>Discuss in General</span></button>
          <button type="button" class="btn sm" style="margin-left:auto" data-testid="md-close-btn" (click)="dlg.Close()">Close</button>
        </ng-container>
      </mjc-dlg>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabSpaceMeetingDrawerComponent {
  @Input() public Open = true;
  @Input() public Meeting: CollabMeetingDrawerItem | null = null;
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  @Input() public ReadOnly = false;

  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public AgendaItemToggled = new EventEmitter<CollabMeetingAgendaToggleEvent>();
  @Output() public DocumentClicked = new EventEmitter<CollabMeetingLinkedDocument>();
  @Output() public DiscussRequested = new EventEmitter<CollabMeetingDrawerItem>();
  /** Staff asked to put a listed-only meeting on every participant's Outlook calendar. */
  @Output() public SendInvitesRequested = new EventEmitter<CollabMeetingDrawerItem>();

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get isStaffViewer(): boolean {
    return this.IsStaff && !this.IsClientPreview;
  }

  public get canWrite(): boolean {
    return !this.ReadOnly && !this.IsClientPreview;
  }

  public get accessibleMeeting(): CollabMeetingDrawerItem | null {
    if (!this.Meeting) {
      return null;
    }
    if (this.Meeting.Band === 'Team' && !this.canSeeTeam) {
      return null;
    }
    return this.Meeting;
  }

  public get visibleDocuments(): CollabMeetingLinkedDocument[] {
    return getVisibleMeetingDocuments(this.accessibleMeeting, this.canSeeTeam);
  }

  public whereOf(meeting: CollabMeetingDrawerItem): string {
    return meetingWhereLabel(meeting.LocationKind, meeting.LocationDetail);
  }

  public safeJoinUrl(meeting: CollabMeetingDrawerItem): string | null {
    return sanitizeMeetingJoinUrl(meeting.JoinUrl);
  }

  public participantsOf(meeting: CollabMeetingDrawerItem): readonly CollabMeetingParticipant[] {
    return meeting.Participants ?? [];
  }

  /** The host's avatar colour: the organizer's, so it matches the participant list, else from the host's name. */
  public hostTintOf(meeting: CollabMeetingDrawerItem): string {
    const host = this.participantsOf(meeting).find((p) => p.Rsvp === 'Organizer');
    return host ? this.tintOf(host) : AvatarTintOf(meeting.HostName);
  }

  public coveredCount(meeting: CollabMeetingDrawerItem): number {
    return meeting.Agenda.filter((item) => item.Completed).length;
  }

  public notesOf(meeting: CollabMeetingDrawerItem): string {
    return ((meeting.IsUpcoming ? meeting.PrepNotes : meeting.Summary) ?? '').trim();
  }

  public tintOf(person: CollabMeetingParticipant): string {
    return AvatarTintOf(person.PersonId || person.Name);
  }

  public initialsOf(name: string): string {
    return InitialsOf(name);
  }

  public badgeOf(doc: CollabMeetingLinkedDocument): { Label: string; Class: string } {
    return FileBadgeOf(doc.Kind);
  }

  public onAgendaToggle(meeting: CollabMeetingDrawerItem, item: CollabMeetingAgendaItem): void {
    if (!this.canWrite) {
      return;
    }
    this.AgendaItemToggled.emit({
      MeetingId: meeting.Id,
      AgendaItemId: item.Id,
      Completed: !item.Completed,
      Item: item,
    });
  }
}

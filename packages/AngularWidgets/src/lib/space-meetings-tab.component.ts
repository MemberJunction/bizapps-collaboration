import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Inject,
    Input,
    OnChanges,
    OnDestroy,
    Optional,
    Output,
    SimpleChanges,
} from '@angular/core';
import { type IMetadataProvider, type IRunViewProvider, LogError, Metadata } from '@memberjunction/core';
import { NormalizeUUID, RegisterClassEx, UUIDsEqual } from '@memberjunction/global';
import type { AttendeeModel } from '@mj-biz-apps/tasks-ng-widgets';
import { BaseSpaceTab } from './base-space-tab';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import {
    type CollabMeetingAgendaItem,
    type CollabMeetingAgendaToggleEvent,
    type CollabMeetingCalendarState,
    type CollabMeetingDrawerItem,
    type CollabMeetingFilter,
    type CollabMeetingLocationKind,
    type CollabMeetingParticipant,
    type CollabMeetingPersonInfo,
    type CollabMeetingRsvp,
    CollabMeetingRailComponent,
    CollabSpaceMeetingDrawerComponent,
    meetingWhereLabel,
} from './space-meeting-drawer.component';
import {
    clearSpaceMeetingsCache,
    filterSpaceMeetings,
    getCachedSpaceMeetings,
    invalidateSpaceMeetingsCache,
    isUpcomingMeeting,
    loadSpaceMeetingDetail,
    loadSpaceMeetingsWithRollup,
    primeSpaceMeetingsCache,
    sanitizeMeetingJoinUrl,
    type SpaceMeetingCardItem,
    type SpaceMeetingDetailBundle,
    type SpaceMeetingsCacheKeyOptions,
    updateAgendaItemLiveState,
} from './space-meetings-data';
import { CollabToastService } from './toast';
import { AvatarTintOf, InitialsOf } from './ui-helpers';

export type {
    RawSpaceMeetingLinkRow,
    RawSpaceMeetingRow,
    SpaceChildSummary,
    SpaceMeetingCardItem,
    SpaceMeetingDetailBundle,
    SpaceMeetingsBandFilter,
    SpaceMeetingsCacheKeyOptions,
    SpaceMeetingsFilterMode,
    SpaceMeetingsLoadOptions,
    SpaceMeetingsLoadResult,
} from './space-meetings-data';
export {
    buildMeetingIcsContent,
    clearSpaceMeetingsCache,
    computeMeetingPermissions,
    filterSpaceMeetings,
    getCachedSpaceMeetings,
    invalidateSpaceMeetingsCache,
    isUpcomingMeeting,
    loadSpaceChildSpaces,
    loadSpaceMeetingDetail,
    loadSpaceMeetingsWithRollup,
    primeSpaceMeetingsCache,
    resolveViewerPersonId,
    sanitizeMeetingJoinUrl,
    saveAgendaItemDraft,
    saveAttendeeResponse,
    saveMeetingFollowUpDraft,
    saveMeetingNoteDraft,
    saveMeetingStatusTransition,
    toMeetingRow,
    updateAgendaItemLiveState,
} from './space-meetings-data';

export type MeetingDrawerSection = 'all' | 'agenda' | 'people' | 'notes' | 'followups';

export type SpaceMeetingsExternalFilter = 'all' | 'upcoming' | 'past' | 'starred' | 'recording' | '';

/** Who a new meeting invites: everyone in the space, the firm's team only, or one group (`g:<group id>`). */
export type NewSpaceMeetingAudience = 'all' | 'staff' | `g:${string}`;

/** A group the Schedule meeting dialog offers as its participants. */
export interface SpaceMeetingAudienceGroup {
    Id: string;
    Name: string;
    MemberCount: number;
}

export interface NewSpaceMeetingDraft {
    Name: string;
    Description: string;
    StartsAt: string;
    EndsAt: string;
    TimeZone: string;
    LocationType: 'Virtual' | 'InPerson' | 'Hybrid';
    Location: string;
    VideoJoinURL: string;
    Visibility: 'Standard' | 'Private';
    /** Who is invited. 'staff' goes with `Visibility = 'Private'`. */
    Audience?: NewSpaceMeetingAudience;
    /** Send Outlook calendar invites to the participants. */
    SendCalendarInvites?: boolean;
    /** One agenda item per line of the dialog's Agenda box. */
    AgendaItems?: string[];
}

export function validateNewSpaceMeetingDraft(
    draft: NewSpaceMeetingDraft,
): { valid: true } | { valid: false; error: string } {
    if (!(draft.Name ?? '').trim()) {
        return { valid: false, error: 'Meeting title is required.' };
    }
    if (!(draft.TimeZone ?? '').trim()) {
        return { valid: false, error: 'Time zone is required.' };
    }
    const startMs = new Date(draft.StartsAt).getTime();
    const endMs = new Date(draft.EndsAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
        return { valid: false, error: 'Start and end times are required.' };
    }
    if (endMs <= startMs) {
        return { valid: false, error: 'End time must be after start time.' };
    }
    const rawJoinUrl = (draft.VideoJoinURL ?? '').trim();
    if (rawJoinUrl && (/[\u0000-\u001f\u007f]/.test(rawJoinUrl) || !sanitizeMeetingJoinUrl(rawJoinUrl))) {
        return { valid: false, error: 'Meeting link must be a valid http:// or https:// URL.' };
    }
    return { valid: true };
}

export function meetingVisibilityToSpaceBand(
    visibility: 'Standard' | 'Private' | undefined,
): 'Shared' | 'Team' {
    return visibility === 'Private' ? 'Team' : 'Shared';
}

function toLocalDatetimeInputValue(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createDefaultSpaceMeetingDraft(now: Date = new Date()): NewSpaceMeetingDraft {
    const start = new Date(now.getTime());
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    return {
        Name: '',
        Description: '',
        StartsAt: toLocalDatetimeInputValue(start),
        EndsAt: toLocalDatetimeInputValue(end),
        TimeZone: tz,
        LocationType: 'Virtual',
        Location: '',
        VideoJoinURL: '',
        Visibility: 'Standard',
    };
}

/**
 * Loads meetings linked to `spaceId` via `MJ_BizApps_Tasks: Meeting Links` and attaches
 * bound `SpaceChat` threads (`Subject = 'meeting:<MeetingID>'`).
 */
export async function loadSpaceMeetingCards(
    spaceId: string,
    provider?: IRunViewProvider | null,
    canSeeTeamSide = false,
    userId?: string,
): Promise<SpaceMeetingCardItem[]> {
    const allowTeam = canSeeTeamSide === true;
    const directKey: SpaceMeetingsCacheKeyOptions = {
        UserId: userId,
        CanSeeTeamSide: allowTeam,
        IncludeSubSpaces: false,
    };
    const directCached = getCachedSpaceMeetings(spaceId, directKey);
    if (directCached) {
        const rows = await directCached;
        return rows.filter(
            (m) =>
                (!m.SpaceID || UUIDsEqual(m.SpaceID, spaceId)) &&
                (allowTeam || m.Visibility !== 'Private'),
        );
    }
    const rollupKey: SpaceMeetingsCacheKeyOptions = {
        UserId: userId,
        CanSeeTeamSide: allowTeam,
        IncludeSubSpaces: true,
    };
    const rollupCached = getCachedSpaceMeetings(spaceId, rollupKey);
    if (rollupCached) {
        const rows = await rollupCached;
        return rows.filter(
            (m) =>
                (!m.SpaceID || UUIDsEqual(m.SpaceID, spaceId)) &&
                (allowTeam || m.Visibility !== 'Private'),
        );
    }
    const result = await loadSpaceMeetingsWithRollup(spaceId, provider, {
        IncludeSubSpaces: false,
        CanSeeTeamSide: allowTeam,
        ...(userId !== undefined ? { CurrentUserId: userId } : {}),
    });
    primeSpaceMeetingsCache(spaceId, result.Meetings, directKey);
    return result.Meetings;
}

/** A participant's answer as the design shows it: the organizer, who attended a past meeting, otherwise the RSVP. */
function meetingRsvpOf(attendee: AttendeeModel, past: boolean): CollabMeetingRsvp {
    if (attendee.role === 'Organizer') return 'Organizer';
    const attended = attendee.attendanceStatus === 'Present' || attendee.attendanceStatus === 'Late' || attendee.attendanceStatus === 'LeftEarly';
    if (past && attended) return 'Attended';
    return attendee.responseStatus === 'None' ? 'No response' : attendee.responseStatus;
}

/** The design's Where choices in the Schedule meeting dialog. */
type ScheduleWhere = 'Microsoft Teams' | 'Zoom' | 'On site';

/**
 * The Meetings view of a space: the narrow filter rail (All meetings, Starred, Coming up, Past) and the main pane with
 * the client note, the calendar-not-connected note, search, Coming up and Past meeting cards, the meeting drawer and
 * the Schedule meeting dialog.
 */
@RegisterClassEx(BaseSpaceTab, {
    key: 'collaboration:meetings',
    priority: -1,
    metadata: {
        spaceTypes: ['*'],
        slot: 'tab',
        sortKey: 45,
        contributionKey: 'meetings',
        label: 'Meetings',
        icon: 'fa-solid fa-calendar-days',
    },
})
@Component({
    selector: 'mjc-space-meetings-tab',
    standalone: true,
    imports: [CollabIconComponent, CollabDialogComponent, CollabMeetingRailComponent, CollabSpaceMeetingDrawerComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mjc-meeting-rail
            [Meetings]="DrawerItems"
            [ActiveFilter]="railFilter"
            [IsStaff]="effectiveCanSeeTeam"
            [CanSeeTeamSide]="effectiveCanSeeTeam"
            [IsClientPreview]="IsClientPreview"
            [CanWrite]="CanWrite"
            (FilterChanged)="setMeetFilter($event)"
        />
        <main class="main-pane" data-testid="space-meetings-tab">
            <div class="container">
                @if (!effectiveCanSeeTeam) {
                    <div class="since-bar" data-testid="meetings-client-notice"><span>{{ FirmName || 'The team' }} schedules meetings for this space. Need to add or reschedule one? Ask <strong>{{ LeadName || 'the team' }}</strong>.</span>@if (CanWrite && !IsClientPreview) {<button type="button" class="btn ghost sm" data-testid="meetings-ask-general-btn" (click)="AskInGeneralRequested.emit()">Ask in General</button>}</div>
                }
                <div class="toolbar" data-testid="meetings-toolbar">
                    <div class="toolbar-l">
                        @if (ShowToolbarSearch) {
                            <input #meetQ class="input" id="meet-q" style="min-width:200px" placeholder="Search meetings…" aria-label="Search meetings" data-testid="meetings-search-input" [value]="SearchQuery" (input)="onSearchInput(meetQ.value)">
                        }
                        <div class="seg show-narrow" role="group" aria-label="Filter meetings">
                            @for (opt of segOptions; track opt.Id) {
                                <button type="button" class="seg-btn" [attr.aria-pressed]="railFilter === opt.Id" [attr.data-testid]="'meetings-filter-' + opt.Id" (click)="setMeetFilter(opt.Id)">{{ opt.Label }}</button>
                            }
                        </div>
                        <span class="t-sm muted" data-testid="meetings-count">{{ FilteredMeetings.length }} meetings</span>
                    </div>
                </div>
                @for (sec of cardSections; track sec.Key) {
                    @if (sec.Items.length > 0) {
                    <section [attr.data-testid]="'meetings-' + sec.Key + '-section'">
                        <div class="sec-head"><h2 class="sec-title">{{ sec.Title }} ({{ sec.Items.length }})</h2></div>
                        <div class="cols even">
                            @for (m of sec.Items; track m.ID) {
                                <article class="card meet-card" [attr.data-testid]="'meeting-card-' + m.ID">
                                    <div class="meet-card-top">
                                        <div class="row" style="gap:var(--mj-space-2);flex-wrap:wrap"><span class="t-sm fw6 secondary">{{ formatCardWhen(m) }}</span>@if (m.Visibility === 'Private' && effectiveCanSeeTeam) {<span class="chip team" [attr.data-testid]="'meeting-team-chip-' + m.ID"><mjc-icon Name="lock" /> Team only</span>}</div>
                                        <button type="button" class="icon-btn" [attr.aria-pressed]="isMeetingStarred(m)" [style.color]="isMeetingStarred(m) ? 'var(--mj-status-warning)' : 'var(--mj-text-muted)'" [attr.aria-label]="'Star ' + m.Name" [attr.data-testid]="'meeting-star-' + m.ID" (click)="onToggleStar($event, m)"><mjc-icon [Name]="isMeetingStarred(m) ? 'starFill' : 'star'" /></button>
                                    </div>
                                    <button type="button" class="meet-card-btn" [attr.data-testid]="'meeting-card-open-' + m.ID" (click)="openMeetingDrawer(m)">
                                        <span class="fw7" style="font-size:var(--mj-text-base)">{{ m.Name }}</span>
                                        <span class="t-sm muted">{{ formatCardWhere(m) }} · Host: {{ hostNameOf(m) }}</span>
                                        <span class="row" style="margin-top:var(--mj-space-0-5)"><span class="av-stack">@for (p of cardAvatars(m); track p.Id) {<span class="av {{ tintOf(p) }} xs" [class.ext]="p.IsExternal && effectiveCanSeeTeam" aria-hidden="true">{{ initialsOf(p.Name) }}</span>}</span><span class="t-sm muted">{{ invitedCount(m) }} invited{{ calendarStateOf(m) === false ? ' · not on calendars yet' : '' }}</span></span>
                                        <span class="row" style="width:100%;justify-content:space-between;margin-top:var(--mj-space-1)"><span class="t-sm muted">{{ agendaItemCount(m) }} agenda items</span><span class="t-sm fw6" style="color:var(--mj-text-link)">Open details</span></span>
                                    </button>
                                </article>
                            }
                        </div>
                    </section>
                    }
                }
                @if (FilteredMeetings.length === 0) {
                    @if (IsLoading) {
                        <div class="card pad" data-testid="meetings-loading"><p class="fw6">Loading meetings…</p></div>
                    } @else {
                        <div class="card pad" data-testid="meetings-empty"><p class="fw6">No meetings match.</p></div>
                    }
                }
            </div>
        </main>

        @if (!UseExternalDrawer && SelectedDrawerItem) {
            <mjc-space-meeting-drawer
                [Meeting]="SelectedDrawerItem"
                [IsStaff]="effectiveCanSeeTeam"
                [CanSeeTeamSide]="effectiveCanSeeTeam"
                [IsClientPreview]="IsClientPreview"
                [ReadOnly]="!CanWrite || IsClientPreview"
                (CloseRequested)="closeMeetingDrawer()"
                (AgendaItemToggled)="onDrawerAgendaToggled($event)"
                (DiscussRequested)="onDrawerDiscuss()"
                (SendInvitesRequested)="SendInvitesRequested.emit($event)"
            />
        }

        @if (IsScheduleDialogOpen) {
            <mjc-dlg #scheduleDlg Mode="modal" [Locked]="IsSubmitting" Title="Schedule meeting" data-testid="schedule-meeting-dialog" (Closed)="closeScheduleDialog()" (Submitted)="submitScheduleDialog()">
                @if (ScheduleError) {
                    <div class="aud-note ext" role="alert" data-testid="schedule-meeting-error"><mjc-icon Name="warn" /><span class="grow">{{ ScheduleError }}</span></div>
                }
                <div class="form-field"><label for="nm-t">Title</label><input #nmT class="input" id="nm-t" required placeholder="e.g., Phase 2 kickoff" autofocus data-testid="schedule-meeting-title" [value]="Draft.Name" (input)="Draft.Name = nmT.value"></div>
                <div class="cols even" style="gap:var(--mj-space-2-5)">
                    <div class="form-field"><label for="nm-w">When</label><input #nmW class="input" id="nm-w" type="datetime-local" data-testid="schedule-meeting-when" [value]="Draft.StartsAt" (change)="setScheduleStart(nmW.value)"></div>
                    <div class="form-field"><label for="nm-p">Where</label><select #nmP class="select" id="nm-p" data-testid="schedule-meeting-where" (change)="setScheduleWhere(nmP.value)">
                        @for (w of whereOptions; track w) {<option [selected]="ScheduleWhereChoice === w">{{ w }}</option>}
                    </select></div>
                </div>
                <div class="form-field"><label for="nm-link">Meeting link (optional)</label><input #nmLink class="input" id="nm-link" type="url" placeholder="https://teams.microsoft.com/… or Zoom / Google Meet link" data-testid="schedule-meeting-link" [value]="Draft.VideoJoinURL" (input)="Draft.VideoJoinURL = nmLink.value"></div>
                <div class="form-field"><label for="nm-who">Participants</label><select #nmWho class="select" id="nm-who" data-testid="schedule-meeting-who" (change)="setScheduleAudience(nmWho.value)">
                    @if (allowsStandard) {<option value="all" [selected]="ScheduleAudience === 'all'">Everyone in {{ SpaceName || 'this space' }}{{ PeopleCount != null ? ' (' + PeopleCount + ')' : '' }}</option>}
                    @if (allowsPrivate) {<option value="staff" [selected]="ScheduleAudience === 'staff'">{{ FirmName ? FirmName + ' team only' : 'Team only' }}{{ StaffCount != null ? ' (' + StaffCount + ')' : '' }}</option>}
                    @if (allowsStandard) {
                        @for (g of AudienceGroups; track g.Id) {<option [value]="'g:' + g.Id" [selected]="ScheduleAudience === 'g:' + g.Id">{{ g.Name }} ({{ g.MemberCount }})</option>}
                    }
                </select></div>
                <label class="row t-sm" style="cursor:pointer"><input #nmCal type="checkbox" id="nm-cal" data-testid="schedule-meeting-cal" [checked]="Draft.SendCalendarInvites !== false" (change)="Draft.SendCalendarInvites = nmCal.checked"><span>Download .ics calendar file</span></label>
                <div class="form-field"><label for="nm-a">Agenda (one item per line)</label><textarea #nmA class="textarea" id="nm-a" placeholder="Kickoff goals&#10;Roles and timeline" data-testid="schedule-meeting-agenda" [value]="scheduleAgendaText" (input)="scheduleAgendaText = nmA.value"></textarea></div>
                <ng-container ngProjectAs="[dlgFoot]">
                    <button type="submit" class="btn primary sm" data-testid="schedule-meeting-submit" [disabled]="IsSubmitting">Schedule</button>
                    <button type="button" class="btn sm" data-testid="schedule-meeting-cancel" [disabled]="IsSubmitting" (click)="scheduleDlg.Close()">Cancel</button>
                </ng-container>
            </mjc-dlg>
        }
    `,
    styles: [':host { display: contents; }'],
})
export class SpaceMeetingsTabComponent extends BaseSpaceTab implements OnChanges, OnDestroy {
    @Input() public Title = 'Meetings';
    @Input() public Subtitle = 'Agendas, live sessions, notes, and follow-up discussions in this space';
    @Input() public SpaceName = '';
    @Input() public CanSchedule = false;
    @Input() public CanSeeTeamSide = false;
    @Input() public IncludeSubSpaces = true;
    @Input() public ShowOpenFormButton = false;
    @Input() public CurrentUserId = '';
    /** Viewer's PersonID from the host, avoiding a duplicate People RunView lookup. */
    @Input() public CurrentPersonId: string | null = null;
    /** Pre-resolved descendant spaces from the host's already-loaded Spaces list, avoiding BFS Spaces queries. */
    @Input() public ChildSpaces?: ReadonlyArray<{ ID: string; Name: string; ParentID: string | null }>;
    /** Preloaded meetings for `PreloadedMeetingsSpaceId`, avoiding redundant queries when switching to the Meetings tab. */
    @Input() public PreloadedMeetings: readonly SpaceMeetingCardItem[] | null = null;
    @Input() public PreloadedMeetingsSpaceId: string | null = null;
    @Input() public DefaultBand: 'Shared' | 'Team' = 'Shared';
    @Input() public AllowedBands: readonly ('Shared' | 'Team')[] = ['Shared', 'Team'];
    @Input() public IsLoading = false;
    @Input() public Meetings: SpaceMeetingCardItem[] = [];
    @Input() public UseExternalDrawer = false;
    @Input() public IsCalendarSynced = false;
    @Input() public ShowSyncButton = false;
    @Input() public ShowToolbarSearch = true;
    /** Staff previewing the client view: hides the calendar note and the write actions. */
    @Input() public IsClientPreview = false;
    /** The viewer may post and tick agenda items here (false in a closed space or for read-only members). */
    @Input() public CanWrite = true;
    /** The firm's name, as in "<Firm> schedules meetings for this space" and "<Firm> team only". */
    @Input() public FirmName = '';
    /** The staff lead clients are told to ask about meetings. */
    @Input() public LeadName = '';
    /** People in the space, for "Everyone in <space> (<n>)". Null hides the count. */
    @Input() public PeopleCount: number | null = null;
    /** The firm's people in the space, for "<Firm> team only (<n>)". Null hides the count. */
    @Input() public StaffCount: number | null = null;
    /** Groups the Schedule meeting dialog offers as participants. */
    @Input() public AudienceGroups: readonly SpaceMeetingAudienceGroup[] = [];

    /** Filter from the host's rail: 'upcoming', 'past', 'starred', 'all', or 'recording'. '' leaves the tab's own filter. */
    @Input()
    public set ExternalFilter(value: SpaceMeetingsExternalFilter) {
        this.externalFilter = value ?? '';
        if (this.externalFilter) {
            this.meetFilter = this.externalFilter;
        }
    }
    public get ExternalFilter(): SpaceMeetingsExternalFilter {
        return this.externalFilter;
    }

    /** Search text from the host. Replaces the tab's own search text. */
    @Input()
    public set ExternalSearchQuery(value: string) {
        this.externalSearchQuery = value ?? '';
        this.SearchQuery = this.externalSearchQuery;
    }
    public get ExternalSearchQuery(): string {
        return this.externalSearchQuery;
    }

    /** Job title, organisation and inside/outside the firm for meeting participants, keyed by person. */
    @Input()
    public set MeetingPeople(value: readonly CollabMeetingPersonInfo[]) {
        this.meetingPeople = value ?? [];
        this.emitMeetingsChanged();
    }
    public get MeetingPeople(): readonly CollabMeetingPersonInfo[] {
        return this.meetingPeople;
    }

    /** Which meetings are on the participants' Outlook calendars. A meeting not listed shows no calendar note. */
    @Input()
    public set MeetingCalendarStates(value: readonly CollabMeetingCalendarState[]) {
        this.meetingCalendarStates = value ?? [];
        this.emitMeetingsChanged();
    }
    public get MeetingCalendarStates(): readonly CollabMeetingCalendarState[] {
        return this.meetingCalendarStates;
    }

    @Output() public ScheduleMeetingRequested = new EventEmitter<string>();
    @Output() public CreateMeetingRequested = new EventEmitter<NewSpaceMeetingDraft>();
    @Output() public OpenMeetingRequested = new EventEmitter<SpaceMeetingCardItem>();
    @Output() public OpenMeetingChatRequested = new EventEmitter<SpaceMeetingCardItem>();
    @Output() public OpenTaskRequested = new EventEmitter<string>();
    @Output() public MeetingsChanged = new EventEmitter<CollabMeetingDrawerItem[]>();
    @Output() public MeetingDrawerRequested = new EventEmitter<CollabMeetingDrawerItem>();
    @Output() public OpenIntegrationsRequested = new EventEmitter<void>();
    @Output() public AskInGeneralRequested = new EventEmitter<void>();
    @Output() public StarToggled = new EventEmitter<{
        meeting: SpaceMeetingCardItem;
        starred: boolean;
    }>();
    /** The rail or the filter buttons picked a filter. Lets a host keep its own filter state in step. */
    @Output() public FilterChanged = new EventEmitter<CollabMeetingFilter>();
    /** The search box changed. Lets a host keep its own search text in step. */
    @Output() public SearchQueryChanged = new EventEmitter<string>();
    /** Staff asked, in the tab's own drawer, to put a listed-only meeting on every participant's Outlook calendar. */
    @Output() public SendInvitesRequested = new EventEmitter<CollabMeetingDrawerItem>();

    public SearchQuery = '';
    public IsScheduleDialogOpen = false;
    public IsSubmitting = false;
    public ScheduleError = '';
    public Draft: NewSpaceMeetingDraft = createDefaultSpaceMeetingDraft();
    public SelectedMeeting: SpaceMeetingCardItem | null = null;
    /** Every meeting the viewer may see, as the rail and drawer show them. */
    public DrawerItems: CollabMeetingDrawerItem[] = [];
    public SelectedDrawerItem: CollabMeetingDrawerItem | null = null;

    public readonly segOptions: ReadonlyArray<{ Id: CollabMeetingFilter; Label: string }> = [
        { Id: 'all', Label: 'All' },
        { Id: 'upcoming', Label: 'Coming up' },
        { Id: 'past', Label: 'Past' },
        { Id: 'starred', Label: 'Starred' },
    ];
    public readonly whereOptions: readonly ScheduleWhere[] = ['Microsoft Teams', 'Zoom', 'On site'];
    public scheduleAgendaText = '';

    private externalFilter: SpaceMeetingsExternalFilter = '';
    private externalSearchQuery = '';
    private meetFilter: CollabMeetingFilter | 'recording' = 'all';
    private meetingPeople: readonly CollabMeetingPersonInfo[] = [];
    private meetingCalendarStates: readonly CollabMeetingCalendarState[] = [];
    private hasExplicitMeetings = false;
    private loadToken = 0;
    private detailToken = 0;
    private detailCache = new Map<string, SpaceMeetingDetailBundle>();
    private starredState = new Map<string, boolean>();
    private destroyed = false;

    constructor(
        @Optional() @Inject(ChangeDetectorRef) private readonly cdr?: ChangeDetectorRef,
        @Optional() @Inject(CollabToastService) private readonly toast?: CollabToastService,
    ) {
        super();
    }

    public ngOnDestroy(): void {
        this.destroyed = true;
    }

    public get effectiveCanSeeTeam(): boolean {
        return this.CanSeeTeamSide && !this.IsClientPreview;
    }

    public get EffectiveAllowedBands(): readonly ('Shared' | 'Team')[] {
        if (!this.effectiveCanSeeTeam) {
            return ['Shared'];
        }
        return this.AllowedBands.length > 0 ? this.AllowedBands : ['Shared', 'Team'];
    }

    public get allowsStandard(): boolean {
        return this.EffectiveAllowedBands.includes('Shared');
    }

    public get allowsPrivate(): boolean {
        return this.effectiveCanSeeTeam && this.EffectiveAllowedBands.includes('Team');
    }

    /** The filter the rail and the filter buttons show as current. */
    public get railFilter(): CollabMeetingFilter {
        return this.meetFilter === 'recording' ? 'all' : this.meetFilter;
    }

    public get VisibleMeetings(): SpaceMeetingCardItem[] {
        return filterSpaceMeetings(this.Meetings, { CanSeeTeamSide: this.effectiveCanSeeTeam, FilterMode: 'all' });
    }

    public get UpcomingMeetings(): SpaceMeetingCardItem[] {
        return filterSpaceMeetings(this.Meetings, { CanSeeTeamSide: this.effectiveCanSeeTeam, FilterMode: 'upcoming' });
    }

    public get PastMeetings(): SpaceMeetingCardItem[] {
        return filterSpaceMeetings(this.Meetings, { CanSeeTeamSide: this.effectiveCanSeeTeam, FilterMode: 'past' });
    }

    public get FilteredMeetings(): SpaceMeetingCardItem[] {
        const filter = this.meetFilter;
        const list = filterSpaceMeetings(this.Meetings, {
            CanSeeTeamSide: this.effectiveCanSeeTeam,
            FilterMode: filter === 'upcoming' || filter === 'past' ? filter : 'all',
            SearchQuery: this.SearchQuery,
        });
        if (filter === 'starred') return list.filter((m) => this.isMeetingStarred(m));
        if (filter === 'recording') return list.filter((m) => Boolean(m.HasRecording));
        return list;
    }

    public get FilteredUpcomingMeetings(): SpaceMeetingCardItem[] {
        return this.FilteredMeetings.filter((m) => isUpcomingMeeting(m));
    }

    public get FilteredPastMeetings(): SpaceMeetingCardItem[] {
        return this.FilteredMeetings
            .filter((m) => !isUpcomingMeeting(m))
            .sort((a, b) => new Date(b.StartsAt).getTime() - new Date(a.StartsAt).getTime());
    }

    /** The design's two card sections, in order. */
    public get cardSections(): ReadonlyArray<{ Key: 'upcoming' | 'past'; Title: string; Items: SpaceMeetingCardItem[] }> {
        return [
            { Key: 'upcoming', Title: 'Coming up', Items: this.FilteredUpcomingMeetings },
            { Key: 'past', Title: 'Past', Items: this.FilteredPastMeetings },
        ];
    }

    public get ScheduleWhereChoice(): ScheduleWhere {
        if (this.Draft.LocationType === 'InPerson') return 'On site';
        return this.Draft.Location === 'Zoom' ? 'Zoom' : 'Microsoft Teams';
    }

    public get ScheduleAudience(): NewSpaceMeetingAudience {
        return this.Draft.Audience ?? (this.Draft.Visibility === 'Private' ? 'staff' : 'all');
    }

    public bandOf(meeting: SpaceMeetingCardItem): 'Shared' | 'Team' {
        return meetingVisibilityToSpaceBand(meeting.Visibility);
    }

    public setMeetFilter(filter: CollabMeetingFilter): void {
        this.meetFilter = filter;
        this.FilterChanged.emit(filter);
        this.cdr?.markForCheck();
    }

    public onSearchInput(value: string): void {
        this.SearchQuery = value;
        this.SearchQueryChanged.emit(value);
        this.cdr?.markForCheck();
    }

    public isMeetingStarred(meeting: SpaceMeetingCardItem): boolean {
        const key = NormalizeUUID(meeting.ID);
        if (this.starredState.has(key)) {
            return Boolean(this.starredState.get(key));
        }
        return Boolean(meeting.IsStarred);
    }

    public onToggleStar(event: Event, meeting: SpaceMeetingCardItem): void {
        event.stopPropagation();
        const next = !this.isMeetingStarred(meeting);
        this.starredState.set(NormalizeUUID(meeting.ID), next);
        this.StarToggled.emit({ meeting, starred: next });
        this.emitMeetingsChanged();
        this.cdr?.markForCheck();
    }

    public formatCardWhen(meeting: SpaceMeetingCardItem): string {
        const start = new Date(meeting.StartsAt);
        if (!Number.isFinite(start.getTime())) {
            return meeting.StartsAt || '';
        }
        // "Thu Oct 9", as the design writes it (the locale format puts a comma after the weekday).
        const datePart = start.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
        const timePart = start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        return `${datePart} · ${timePart}`;
    }

    public formatCardWhere(meeting: SpaceMeetingCardItem): string {
        return meetingWhereLabel(this.resolveDrawerLocationKind(meeting), meeting.Location);
    }

    public hostNameOf(meeting: SpaceMeetingCardItem): string {
        return meeting.OrganizerName?.trim() || 'Organizer';
    }

    public agendaItemCount(meeting: SpaceMeetingCardItem): number {
        const detail = this.detailCache.get(NormalizeUUID(meeting.ID));
        return detail ? detail.AgendaItems.length : (meeting.AgendaItems?.length ?? meeting.AgendaCount ?? 0);
    }

    public invitedCount(meeting: SpaceMeetingCardItem): number {
        return meeting.AttendeeCount ?? this.detailCache.get(NormalizeUUID(meeting.ID))?.Attendees.length ?? 0;
    }

    /** The first five participants, once the meeting's details have loaded. */
    public cardAvatars(meeting: SpaceMeetingCardItem): CollabMeetingParticipant[] {
        return (this.participantsOf(meeting) ?? []).slice(0, 5);
    }

    public calendarStateOf(meeting: SpaceMeetingCardItem): boolean | null {
        return this.meetingCalendarStates.find((s) => UUIDsEqual(s.MeetingId, meeting.ID))?.OnCalendar ?? null;
    }

    public tintOf(person: CollabMeetingParticipant): string {
        return AvatarTintOf(person.PersonId || person.Name);
    }

    public initialsOf(name: string): string {
        return InitialsOf(name);
    }

    public onScheduleClick(): void {
        this.ScheduleMeetingRequested.emit(this.SpaceId);
        if (this.CreateMeetingRequested.observed) {
            this.openScheduleDialog();
        }
    }

    public openScheduleDialog(): void {
        this.Draft = { ...createDefaultSpaceMeetingDraft(), Visibility: this.startVisibility(), SendCalendarInvites: true };
        this.scheduleAgendaText = '';
        this.ScheduleError = '';
        this.IsSubmitting = false;
        this.IsScheduleDialogOpen = true;
        this.cdr?.markForCheck();
    }

    public closeScheduleDialog(): void {
        if (this.IsSubmitting) return;
        this.IsScheduleDialogOpen = false;
        this.ScheduleError = '';
        this.cdr?.markForCheck();
    }

    /** Moves the start and keeps the meeting's length (an hour when the end was not after the start). */
    public setScheduleStart(value: string): void {
        const lengthMs = new Date(this.Draft.EndsAt).getTime() - new Date(this.Draft.StartsAt).getTime();
        const start = new Date(value);
        this.Draft.StartsAt = value;
        if (Number.isFinite(start.getTime())) {
            const keepMs = Number.isFinite(lengthMs) && lengthMs > 0 ? lengthMs : 60 * 60 * 1000;
            this.Draft.EndsAt = toLocalDatetimeInputValue(new Date(start.getTime() + keepMs));
        }
    }

    public setScheduleWhere(value: string): void {
        this.Draft.LocationType = value === 'On site' ? 'InPerson' : 'Virtual';
        this.Draft.Location = value === 'Zoom' ? 'Zoom' : '';
    }

    public setScheduleAudience(value: string): void {
        const audience: NewSpaceMeetingAudience = value === 'staff' ? 'staff' : value.startsWith('g:') ? `g:${value.slice(2)}` : 'all';
        this.Draft.Audience = audience;
        this.Draft.Visibility = audience === 'staff' ? 'Private' : 'Standard';
    }

    public submitScheduleDialog(): void {
        if (this.IsSubmitting) return;
        const check = validateNewSpaceMeetingDraft(this.Draft);
        if (check.valid === false) {
            this.ScheduleError = check.error;
            this.cdr?.markForCheck();
            return;
        }
        const visibility: 'Standard' | 'Private' =
            !this.effectiveCanSeeTeam || !this.allowsPrivate ? 'Standard' : this.Draft.Visibility;
        this.ScheduleError = '';
        this.IsSubmitting = true;
        this.cdr?.markForCheck();
        this.CreateMeetingRequested.emit({
            Name: this.Draft.Name.trim(),
            Description: this.Draft.Description.trim(),
            StartsAt: new Date(this.Draft.StartsAt).toISOString(),
            EndsAt: new Date(this.Draft.EndsAt).toISOString(),
            TimeZone: this.Draft.TimeZone.trim(),
            LocationType: this.Draft.LocationType,
            Location: this.Draft.Location.trim(),
            VideoJoinURL: sanitizeMeetingJoinUrl(this.Draft.VideoJoinURL) ?? '',
            Visibility: visibility,
            Audience: visibility === 'Private' ? 'staff' : this.ScheduleAudience === 'staff' ? 'all' : this.ScheduleAudience,
            SendCalendarInvites: this.Draft.SendCalendarInvites !== false,
            AgendaItems: this.scheduleAgendaText.split('\n').map((line) => line.trim()).filter((line) => line.length > 0),
        });
    }

    public completeSchedule(): void {
        const wasOpen = this.IsScheduleDialogOpen;
        this.IsSubmitting = false;
        this.IsScheduleDialogOpen = false;
        this.ScheduleError = '';
        if (wasOpen) this.toast?.Show('Meeting scheduled');
        this.cdr?.markForCheck();
    }

    public failSchedule(errorMessage: string): void {
        this.IsSubmitting = false;
        this.ScheduleError = errorMessage || 'Meeting scheduling refused.';
        this.cdr?.markForCheck();
    }

    public ngOnChanges(changes: SimpleChanges): void {
        if (changes['Meetings'] && changes['Meetings'].currentValue !== undefined) {
            this.hasExplicitMeetings = true;
            const liveIds = new Set(this.Meetings.map((m) => NormalizeUUID(m.ID)));
            for (const key of this.detailCache.keys()) {
                if (!liveIds.has(key)) {
                    this.detailCache.delete(key);
                }
            }
            this.emitMeetingsChanged();
        }
        if (changes['SpaceId']) {
            this.starredState.clear();
            this.detailCache.clear();
            this.closeMeetingDrawer();
        }
        if ((changes['SpaceId'] || changes['IncludeSubSpaces'] || changes['PreloadedMeetings'] || changes['PreloadedMeetingsSpaceId']) && !this.hasExplicitMeetings) {
            const hasMatchingPreload =
                this.IncludeSubSpaces !== false &&
                this.PreloadedMeetings != null &&
                !!this.PreloadedMeetingsSpaceId &&
                UUIDsEqual(this.PreloadedMeetingsSpaceId, this.SpaceId);
            if (hasMatchingPreload) {
                this.Meetings = [...this.PreloadedMeetings!];
                this.IsLoading = false;
                this.emitMeetingsChanged();
                this.cdr?.markForCheck();
            } else if (changes['SpaceId'] || changes['IncludeSubSpaces']) {
                void this.loadForSpace(this.SpaceId);
            }
        }
        if (changes['CanSeeTeamSide'] || changes['IsClientPreview']) {
            if (!this.effectiveCanSeeTeam && this.SelectedMeeting?.Visibility === 'Private') {
                this.closeMeetingDrawer();
            }
            const changedAfterInit =
                Boolean(changes['CanSeeTeamSide'] && !changes['CanSeeTeamSide'].firstChange) ||
                Boolean(changes['IsClientPreview'] && !changes['IsClientPreview'].firstChange);
            if (!changes['Meetings'] && (this.Meetings.length > 0 || changedAfterInit)) {
                this.emitMeetingsChanged();
            }
        }
    }

    public async loadForSpace(spaceId: string): Promise<void> {
        const cleanId = (spaceId ?? '').trim();
        if (!cleanId) {
            this.Meetings = [];
            this.detailCache.clear();
            this.emitMeetingsChanged();
            this.cdr?.markForCheck();
            return;
        }
        const token = ++this.loadToken;
        const allowTeam = this.effectiveCanSeeTeam;
        const userId = this.effectiveUserId();
        this.IsLoading = true;
        this.cdr?.markForCheck();
        try {
            const loaded = await loadSpaceMeetingsWithRollup(cleanId, this.RunViewToUse, {
                IncludeSubSpaces: this.IncludeSubSpaces,
                CurrentUserId: userId,
                ...(this.CurrentPersonId !== null ? { CurrentPersonId: this.CurrentPersonId } : {}),
                ...(this.ChildSpaces !== undefined ? { ChildSpaces: this.ChildSpaces } : {}),
                CanSeeTeamSide: allowTeam,
                RootSpaceName: this.SpaceName,
            });
            if (this.destroyed || token !== this.loadToken || !UUIDsEqual(this.SpaceId, cleanId)) return;
            this.detailCache.clear();
            this.Meetings = loaded.Meetings;
            primeSpaceMeetingsCache(cleanId, loaded.Meetings, {
                UserId: userId,
                CanSeeTeamSide: allowTeam,
                IncludeSubSpaces: this.IncludeSubSpaces,
            });
            this.emitMeetingsChanged();
        } catch (error: unknown) {
            LogError(`Meetings failed to load: ${error instanceof Error ? error.message : String(error)}`);
            if (!this.destroyed && token === this.loadToken) this.toast?.Show('Meetings could not be loaded.');
        } finally {
            if (!this.destroyed && token === this.loadToken) {
                this.IsLoading = false;
                this.cdr?.markForCheck();
            }
        }
    }

    private startVisibility(): 'Standard' | 'Private' {
        if (!this.effectiveCanSeeTeam) return 'Standard';
        const allowed = this.EffectiveAllowedBands;
        const startBand = allowed.includes(this.DefaultBand) ? this.DefaultBand : (allowed[0] ?? 'Shared');
        return startBand === 'Team' ? 'Private' : 'Standard';
    }

    private effectiveUserId(): string {
        // global-provider-ok: fallback when the host passes no CurrentUserId, as before this view was restyled.
        return (this.CurrentUserId || Metadata.Provider?.CurrentUser?.ID || '').trim();
    }

    private effectiveMetadataProvider(): IMetadataProvider | null {
        const prov = this.ProviderToUse as IMetadataProvider | null | undefined;
        // global-provider-ok: fallback when the component has no provider of its own.
        return prov ?? Metadata.Provider ?? null;
    }

    public openMeetingDrawer(meeting: SpaceMeetingCardItem): void {
        if (!this.effectiveCanSeeTeam && meeting.Visibility === 'Private') {
            return;
        }
        if (this.UseExternalDrawer) {
            this.MeetingDrawerRequested.emit(this.toDrawerItem(meeting));
            if (!this.hasExplicitMeetings && !this.detailCache.has(NormalizeUUID(meeting.ID))) {
                void this.refreshMeetingDetail(meeting, true);
            }
            return;
        }
        this.SelectedMeeting = meeting;
        this.SelectedDrawerItem = this.toDrawerItem(meeting);
        this.cdr?.markForCheck();
        void this.refreshMeetingDetail(meeting);
    }

    public closeMeetingDrawer(): void {
        this.detailToken += 1;
        this.SelectedMeeting = null;
        this.SelectedDrawerItem = null;
        this.cdr?.markForCheck();
    }

    /** "Discuss in General" in the tab's own drawer: closes it and asks the host for the General topic. */
    public onDrawerDiscuss(): void {
        this.closeMeetingDrawer();
        this.AskInGeneralRequested.emit();
    }

    /** Ticks or unticks an agenda item in the tab's own drawer and saves it to the meeting's agenda. */
    public async onDrawerAgendaToggled(event: CollabMeetingAgendaToggleEvent): Promise<void> {
        const meeting = this.SelectedMeeting;
        const spaceId = this.SpaceId;
        if (!meeting || !this.CanWrite || this.IsClientPreview) return;
        const res = await updateAgendaItemLiveState(
            event.AgendaItemId,
            event.Completed ? 'Done' : 'Planned',
            undefined,
            this.effectiveMetadataProvider(),
        );
        if (this.destroyed || !UUIDsEqual(this.SpaceId, spaceId) || !this.SelectedMeeting || !UUIDsEqual(this.SelectedMeeting.ID, meeting.ID)) {
            return;
        }
        if (!res.ok) {
            LogError(`Agenda item ${event.AgendaItemId} was not saved: ${res.error ?? 'unknown error'}`);
            this.toast?.Show(res.error ?? 'Could not update the agenda item.');
            this.cdr?.markForCheck();
            return;
        }
        await this.refreshMeetingDetail(meeting);
    }

    public async refreshMeetingDetail(meeting: SpaceMeetingCardItem, externalOnly = false): Promise<void> {
        const token = ++this.detailToken;
        const spaceId = this.SpaceId;
        const allowTeam = this.effectiveCanSeeTeam;
        try {
            const bundle = await loadSpaceMeetingDetail(meeting, this.RunViewToUse, {
                CurrentUserId: this.effectiveUserId(),
                CanSeeTeamSide: allowTeam,
                RootSpaceId: spaceId,
            });
            if (this.destroyed || token !== this.detailToken || !UUIDsEqual(this.SpaceId, spaceId)) return;
            this.detailCache.set(NormalizeUUID(bundle.Meeting.ID), bundle);
            this.patchLocalMeeting(bundle.Meeting);
            this.emitMeetingsChanged();
        } catch (error: unknown) {
            LogError(`Meeting details failed to load: ${error instanceof Error ? error.message : String(error)}`);
            if (!this.destroyed && token === this.detailToken && !externalOnly && !this.UseExternalDrawer) {
                this.toast?.Show('Meeting details could not be loaded.');
            }
        } finally {
            if (!this.destroyed) {
                this.cdr?.markForCheck();
            }
        }
    }

    private patchLocalMeeting(updated: SpaceMeetingCardItem): void {
        this.Meetings = this.Meetings.map((m) => (UUIDsEqual(m.ID, updated.ID) ? { ...m, ...updated } : m));
        if (this.SelectedMeeting && UUIDsEqual(this.SelectedMeeting.ID, updated.ID)) {
            this.SelectedMeeting = { ...this.SelectedMeeting, ...updated };
        }
    }

    private emitMeetingsChanged(): void {
        this.DrawerItems = this.VisibleMeetings.map((m) => this.toDrawerItem(m));
        if (this.SelectedMeeting) {
            const selectedId = this.SelectedMeeting.ID;
            this.SelectedDrawerItem = this.DrawerItems.find((d) => UUIDsEqual(d.Id, selectedId)) ?? null;
        }
        this.MeetingsChanged.emit(this.DrawerItems);
    }

    private participantsOf(meeting: SpaceMeetingCardItem): CollabMeetingParticipant[] | undefined {
        const detail = this.detailCache.get(NormalizeUUID(meeting.ID));
        const rawAttendees = detail?.Attendees ?? meeting.Attendees;
        if (!rawAttendees) return undefined;
        const past = !isUpcomingMeeting(meeting);
        return rawAttendees
            .map((a): CollabMeetingParticipant => {
                const info = a.personId ? this.meetingPeople.find((p) => UUIDsEqual(p.PersonId, a.personId)) : undefined;
                const subtitle = [info?.Title?.split(' · ')[0], info?.OrgName].filter((part) => !!part).join(' · ');
                return { Id: a.id, PersonId: a.personId, Name: a.name, Subtitle: subtitle || null, IsExternal: info?.IsExternal ?? false, Rsvp: meetingRsvpOf(a, past) };
            })
            .sort((x, y) => Number(y.Rsvp === 'Organizer') - Number(x.Rsvp === 'Organizer'));
    }

    private toDrawerItem(meeting: SpaceMeetingCardItem): CollabMeetingDrawerItem {
        const detail = this.detailCache.get(NormalizeUUID(meeting.ID));
        const agenda: CollabMeetingAgendaItem[] = detail
            ? detail.AgendaItems.map((item) => ({
                  Id: item.id,
                  Title: item.name,
                  DurationMinutes: item.durationMinutes ?? null,
                  OwnerName: item.presenterName ?? undefined,
                  Completed: item.status === 'Done',
              }))
            : meeting.AgendaItems
              ? [...meeting.AgendaItems]
              : [];
        const prepNotes = detail?.Notes.find((n) => n.kind === 'Notes')?.body ?? meeting.Description ?? null;
        const summary = detail?.Notes.find((n) => n.kind === 'Summary')?.body ?? null;

        return {
            Id: meeting.ID,
            Title: meeting.Name,
            IsUpcoming: isUpcomingMeeting(meeting),
            IsStarred: this.isMeetingStarred(meeting),
            LocationKind: this.resolveDrawerLocationKind(meeting),
            LocationDetail: meeting.Location?.trim() || undefined,
            JoinUrl: sanitizeMeetingJoinUrl(meeting.VideoJoinURL),
            Band: this.bandOf(meeting),
            WhenLabel: this.formatCardWhen(meeting),
            HostName: this.hostNameOf(meeting),
            Agenda: agenda,
            PrepNotes: prepNotes,
            Summary: summary,
            Participants: this.participantsOf(meeting),
            OnCalendar: this.calendarStateOf(meeting),
        };
    }

    private resolveDrawerLocationKind(meeting: SpaceMeetingCardItem): CollabMeetingLocationKind {
        const url = (meeting.VideoJoinURL ?? '').toLowerCase();
        const loc = (meeting.Location ?? '').toLowerCase();
        if (url.includes('zoom') || loc.includes('zoom')) {
            return 'Zoom';
        }
        if (meeting.LocationType === 'InPerson') {
            return 'On site';
        }
        if (meeting.LocationType === 'Phone') {
            return 'Phone';
        }
        if (meeting.LocationType === 'Hybrid') {
            return 'Hybrid';
        }
        return 'Microsoft Teams';
    }

    public isUpcoming(meeting: SpaceMeetingCardItem): boolean {
        return isUpcomingMeeting(meeting);
    }
}

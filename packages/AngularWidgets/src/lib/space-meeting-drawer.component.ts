import { ChangeDetectionStrategy, Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import { CollabBandChipComponent } from './band-chip.component';
import { CollabFileIconComponent } from './file-icon.component';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { FileKind, SpaceBand } from './types';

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
      if (!all.some((existing) => existing.Id === doc.Id)) {
        all.push(doc);
      }
    }
  }
  if (canSeeTeam) {
    return all;
  }
  return all.filter((doc) => doc.Band !== 'Team');
}

interface MeetingFilterNavItem {
  Id: CollabMeetingFilter;
  Label: string;
  IconClass: string;
  Count: number;
}

/**
 * Dec 11 contextual left filter rail for Meetings: All, Starred, Coming up, Past with live counts,
 * search input, Outlook/Teams sync status button, and Client "Ask in General" notice bar.
 */
@Component({
  selector: 'mjc-meeting-rail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, MJButtonDirective],
  template: `
    <nav class="mjc-meeting-rail" aria-label="Meeting filters" data-testid="meeting-rail">
      <div class="mr-search-wrap">
        <i class="fa-solid fa-magnifying-glass mr-search-icon" aria-hidden="true"></i>
        <input
          type="search"
          class="mj-input mr-search-input"
          placeholder="Search meetings…"
          aria-label="Search meetings"
          data-testid="mr-search-input"
          [ngModel]="SearchQuery"
          (ngModelChange)="onSearchInput($event)"
        />
      </div>

      <div class="mr-filter-list" role="tablist" aria-label="Meeting categories">
        @for (item of filterItems; track item.Id) {
          <button
            type="button"
            role="tab"
            class="mr-filter-btn"
            [class.active]="ActiveFilter === item.Id"
            [attr.aria-selected]="ActiveFilter === item.Id"
            [attr.data-testid]="'mr-filter-' + item.Id"
            (click)="selectFilter(item.Id)"
          >
            <span class="mr-filter-left">
              <i [class]="item.IconClass" aria-hidden="true"></i>
              <span>{{ item.Label }}</span>
            </span>
            <span class="mr-filter-count" [attr.data-testid]="'mr-count-' + item.Id">
              {{ item.Count }}
            </span>
          </button>
        }
      </div>

      <div class="mr-divider"></div>

      <!-- Outlook / Teams Integration Status Button -->
      <button
        type="button"
        class="mr-integration-btn"
        [class.is-synced]="IsCalendarSynced"
        data-testid="mr-integrations-btn"
        (click)="OpenIntegrations.emit()"
      >
        <i
          [class]="IsCalendarSynced ? 'fa-solid fa-circle-check mr-sync-ok' : 'fa-solid fa-plug mr-sync-off'"
          aria-hidden="true"
        ></i>
        <span>{{ IsCalendarSynced ? 'Outlook / Teams synced' : 'Connect Outlook / Teams' }}</span>
      </button>

      <!-- Client Notice Bar (clients who can write) -->
      @if (showClientNotice) {
        <div class="mr-client-notice" role="note" data-testid="mr-client-notice">
          <p class="mr-client-notice-text">
            Need to schedule or change a meeting? Let the team know in General.
          </p>
          <button
            type="button"
            mjButton
            Variant="secondary"
            Size="sm"
            data-testid="mr-ask-in-general-btn"
            (click)="AskInGeneralRequested.emit()"
          >
            <i class="fa-regular fa-comments" aria-hidden="true"></i>
            <span>Ask in General</span>
          </button>
        </div>
      }
    </nav>
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        font-family: var(--mj-font-family);
        color: var(--mj-text-primary);
      }

      .mjc-meeting-rail {
        width: 240px;
        max-width: 100%;
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
        padding: var(--mj-space-3);
        border-right: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        box-sizing: border-box;
      }

      .mr-search-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }

      .mr-search-icon {
        position: absolute;
        left: var(--mj-space-2-5);
        color: var(--mj-text-muted);
        font-size: var(--mj-text-xs);
        pointer-events: none;
      }

      .mr-search-input {
        width: 100%;
        padding-left: var(--mj-space-7);
        box-sizing: border-box;
      }

      .mr-filter-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
      }

      .mr-filter-btn {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
        width: 100%;
        padding: var(--mj-space-2) var(--mj-space-2-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid transparent;
        background: transparent;
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        cursor: pointer;
        text-align: left;
        transition: background-color var(--mj-transition-fast), color var(--mj-transition-fast);
      }

      .mr-filter-btn:hover {
        background: var(--mj-bg-surface-hover);
        color: var(--mj-text-primary);
      }

      .mr-filter-btn.active {
        background: color-mix(in srgb, var(--mj-brand-primary) 10%, var(--mj-bg-surface));
        border-color: color-mix(in srgb, var(--mj-brand-primary) 30%, var(--mj-border-default));
        color: var(--mj-brand-primary);
      }

      .mr-filter-left {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-2);
      }

      .mr-filter-count {
        font-variant-numeric: tabular-nums;
        padding: 1px var(--mj-space-1-5);
        border-radius: var(--mj-radius-pill);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-secondary);
      }

      .mr-divider {
        height: 1px;
        background: var(--mj-border-subtle);
      }

      .mr-integration-btn {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
        width: 100%;
        padding: var(--mj-space-2) var(--mj-space-2-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-card);
        color: var(--mj-text-primary);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        cursor: pointer;
        text-align: left;
      }

      .mr-integration-btn:hover {
        border-color: var(--mj-brand-primary);
        background: var(--mj-bg-surface-hover);
      }

      .mr-integration-btn.is-synced {
        border-color: var(--mj-status-success-border);
        background: var(--mj-status-success-bg);
        color: var(--mj-status-success-text);
      }

      .mr-sync-ok {
        color: var(--mj-status-success);
      }

      .mr-sync-off {
        color: var(--mj-text-muted);
      }

      .mr-client-notice {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mjc-shared-border);
        background: var(--mjc-shared-bg);
      }

      .mr-client-notice-text {
        margin: 0;
        font-size: var(--mj-text-xs);
        line-height: var(--mj-leading-normal);
        color: var(--mjc-shared-strong);
      }
    `,
  ],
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
      { Id: 'all', Label: 'All meetings', IconClass: 'fa-solid fa-calendar-days', Count: list.length },
      { Id: 'starred', Label: 'Starred', IconClass: 'fa-solid fa-star', Count: list.filter((m) => !!m.IsStarred).length },
      { Id: 'upcoming', Label: 'Coming up', IconClass: 'fa-solid fa-clock', Count: list.filter((m) => m.IsUpcoming).length },
      { Id: 'past', Label: 'Past', IconClass: 'fa-solid fa-clock-rotate-left', Count: list.filter((m) => !m.IsUpcoming).length },
    ];
  }

  public get showClientNotice(): boolean {
    return (!this.IsStaff || this.IsClientPreview) && this.CanWrite;
  }

  public selectFilter(filter: CollabMeetingFilter): void {
    this.ActiveFilter = filter;
    this.FilterChanged.emit(filter);
  }

  public onSearchInput(query: string): void {
    this.SearchQuery = query;
    this.SearchQueryChanged.emit(query);
  }
}

/**
 * Dec 11 slide-over Meeting Inspection Drawer (460px desktop / bottom sheet mobile).
 * Displays Coming up/Past, location, Team-only lock chip, When + Host, interactive checkable Agenda (N),
 * Prep notes / Meeting summary, band-respecting linked document cards, and "Discuss in General".
 */
@Component({
  selector: 'mjc-space-meeting-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CollabBandChipComponent, CollabFileIconComponent, MJButtonDirective],
  template: `
    @if (Open && accessibleMeeting; as meeting) {
      <div
        class="mjc-md-backdrop"
        data-testid="meeting-drawer-backdrop"
        (click)="onBackdropClick($event)"
      >
        <section
          class="mjc-md-sheet"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="'Meeting: ' + meeting.Title"
          data-testid="space-meeting-drawer"
          (click)="$event.stopPropagation()"
        >
          <!-- Header -->
          <header class="md-header">
            <div class="md-header-top">
              <div class="md-badges">
                <span
                  class="md-time-badge"
                  [class.is-upcoming]="meeting.IsUpcoming"
                  [class.is-past]="!meeting.IsUpcoming"
                  data-testid="md-timeframe-badge"
                >
                  {{ meeting.IsUpcoming ? 'Coming up' : 'Past' }}
                </span>

                <span class="md-location-chip" data-testid="md-location-chip">
                  <i [class]="locationIconClass(meeting.LocationKind)" aria-hidden="true"></i>
                  <span>{{ meeting.LocationKind }}</span>
                </span>

                @if (meeting.Band === 'Team') {
                  <mjc-band-chip
                    Band="Team"
                    Label="Team only"
                    Size="sm"
                    data-testid="md-team-chip"
                  />
                }
              </div>

              <button
                type="button"
                class="md-close-btn"
                aria-label="Close meeting drawer"
                data-testid="md-close-btn"
                (click)="CloseRequested.emit()"
              >
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
              </button>
            </div>

            <h2 class="md-title" data-testid="md-title">{{ meeting.Title }}</h2>
          </header>

          <!-- Body -->
          <div class="md-body">
            <!-- When + Host -->
            <div class="md-meta-grid" data-testid="md-meta-grid">
              <div class="md-meta-item">
                <span class="md-meta-label">When</span>
                <span class="md-meta-value" data-testid="md-when">{{ meeting.WhenLabel }}</span>
              </div>
              <div class="md-meta-item">
                <span class="md-meta-label">Host</span>
                <span class="md-meta-value" data-testid="md-host">{{ meeting.HostName }}</span>
              </div>
              @if (meeting.LocationDetail) {
                <div class="md-meta-item md-meta-span">
                  <span class="md-meta-label">Location</span>
                  <span class="md-meta-value">{{ meeting.LocationDetail }}</span>
                </div>
              }
            </div>

            <!-- Interactive Checkable Agenda -->
            <section class="md-section" aria-label="Meeting agenda" data-testid="md-agenda-section">
              <h3 class="md-section-title" data-testid="md-agenda-heading">
                Agenda ({{ meeting.Agenda.length }})
              </h3>

              @if (meeting.Agenda.length === 0) {
                <div class="md-empty-note">No agenda items added yet.</div>
              } @else {
                <div class="md-agenda-list">
                  @for (item of meeting.Agenda; track item.Id) {
                    <label
                      class="md-agenda-row"
                      [class.is-completed]="item.Completed"
                      [attr.data-testid]="'md-agenda-item-' + item.Id"
                    >
                      <input
                        type="checkbox"
                        class="mj-checkbox"
                        [checked]="item.Completed"
                        [disabled]="ReadOnly"
                        [attr.aria-label]="'Toggle agenda item: ' + item.Title"
                        [attr.data-testid]="'md-agenda-checkbox-' + item.Id"
                        (change)="onAgendaToggle(meeting, item)"
                      />
                      <span class="md-agenda-main">
                        <span class="md-agenda-title">{{ item.Title }}</span>
                        @if (item.OwnerName || item.DurationMinutes != null) {
                          <span class="md-agenda-sub">
                            @if (item.OwnerName) {
                              <span>{{ item.OwnerName }}</span>
                            }
                            @if (item.OwnerName && item.DurationMinutes != null) {
                              <span> · </span>
                            }
                            @if (item.DurationMinutes != null) {
                              <span>{{ item.DurationMinutes }} min</span>
                            }
                          </span>
                        }
                      </span>
                    </label>
                  }
                </div>
              }
            </section>

            <!-- Prep Notes / Meeting Summary -->
            @if (meeting.PrepNotes) {
              <section class="md-section" aria-label="Prep notes" data-testid="md-prep-notes">
                <h3 class="md-section-title">Prep notes</h3>
                <div class="md-notes-box">{{ meeting.PrepNotes }}</div>
              </section>
            }

            @if (meeting.Summary) {
              <section class="md-section" aria-label="Meeting summary" data-testid="md-summary">
                <h3 class="md-section-title">Meeting summary</h3>
                <div class="md-notes-box">{{ meeting.Summary }}</div>
              </section>
            }

            <!-- Band-respecting Linked Documents -->
            @if (visibleDocuments.length > 0) {
              <section class="md-section" aria-label="Linked documents" data-testid="md-linked-docs">
                <h3 class="md-section-title">
                  {{ visibleDocuments.length === 1 ? 'Linked document' : 'Linked documents' }}
                </h3>
                <div class="md-doc-list">
                  @for (doc of visibleDocuments; track doc.Id) {
                    <button
                      type="button"
                      class="md-doc-card"
                      [attr.data-testid]="'md-doc-card-' + doc.Id"
                      [attr.data-band]="doc.Band"
                      (click)="DocumentClicked.emit(doc)"
                    >
                      <mjc-file-icon [Kind]="doc.Kind" Size="sm" />
                      <div class="md-doc-info">
                        <span class="md-doc-title">{{ doc.Title }}</span>
                        @if (doc.UpdatedLabel) {
                          <span class="md-doc-meta">{{ doc.UpdatedLabel }}</span>
                        }
                      </div>
                      <mjc-band-chip [Band]="doc.Band" Size="sm" />
                      <i class="fa-solid fa-arrow-up-right-from-square md-doc-open" aria-hidden="true"></i>
                    </button>
                  }
                </div>
              </section>
            }
          </div>

          <!-- Footer -->
          <footer class="md-footer">
            <button
              type="button"
              mjButton
              Variant="primary"
              Size="md"
              data-testid="md-discuss-btn"
              (click)="DiscussRequested.emit(meeting)"
            >
              <i class="fa-regular fa-comments" aria-hidden="true"></i>
              <span>Discuss in General</span>
            </button>
          </footer>
        </section>
      </div>
    }
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        font-family: var(--mj-font-family);
        color: var(--mj-text-primary);
      }

      .mjc-md-backdrop {
        position: fixed;
        inset: 0;
        background: var(--mj-bg-overlay);
        z-index: var(--mj-z-drawer);
        display: flex;
        justify-content: flex-end;
      }

      .mjc-md-sheet {
        width: 460px;
        max-width: 100%;
        height: 100%;
        background: var(--mj-bg-surface);
        border-left: 1px solid var(--mj-border-default);
        box-shadow: var(--mj-shadow-2xl);
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
      }

      @media (max-width: 719px) {
        .mjc-md-backdrop {
          align-items: flex-end;
          justify-content: center;
        }

        .mjc-md-sheet {
          width: 100%;
          height: 85vh;
          border-left: none;
          border-top: 1px solid var(--mj-border-default);
          border-radius: var(--mj-radius-xl) var(--mj-radius-xl) 0 0;
        }
      }

      .md-header {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2-5);
        padding: var(--mj-space-4);
        border-bottom: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
      }

      .md-header-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--mj-space-2);
      }

      .md-badges {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-1-5);
      }

      .md-time-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
      }

      .md-time-badge.is-upcoming {
        background: var(--mj-status-info-bg);
        color: var(--mj-status-info-text);
        border: 1px solid var(--mj-status-info-border);
      }

      .md-time-badge.is-past {
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-secondary);
        border: 1px solid var(--mj-border-default);
      }

      .md-location-chip {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1);
        padding: 2px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-medium);
        background: var(--mj-bg-surface);
        color: var(--mj-text-secondary);
        border: 1px solid var(--mj-border-default);
      }

      .md-close-btn {
        width: 28px;
        height: 28px;
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface);
        color: var(--mj-text-secondary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
      }

      .md-close-btn:hover {
        color: var(--mj-text-primary);
        border-color: var(--mj-border-strong);
      }

      .md-title {
        margin: 0;
        font-size: var(--mj-text-lg);
        font-weight: var(--mj-font-bold);
        color: var(--mj-text-primary);
        line-height: var(--mj-leading-snug);
      }

      .md-body {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: var(--mj-space-4);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-4);
      }

      .md-meta-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: var(--mj-space-3);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-sunken);
      }

      .md-meta-item {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .md-meta-span {
        grid-column: 1 / -1;
      }

      .md-meta-label {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-muted);
      }

      .md-meta-value {
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-medium);
        color: var(--mj-text-primary);
      }

      .md-section {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .md-section-title {
        margin: 0;
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-bold);
        color: var(--mj-text-secondary);
        text-transform: uppercase;
        letter-spacing: var(--mj-tracking-wide);
      }

      .md-empty-note {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .md-agenda-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
      }

      .md-agenda-row {
        display: flex;
        align-items: flex-start;
        gap: var(--mj-space-2-5);
        padding: var(--mj-space-2) var(--mj-space-2-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
        cursor: pointer;
      }

      .md-agenda-row.is-completed .md-agenda-title {
        text-decoration: line-through;
        color: var(--mj-text-muted);
      }

      .md-agenda-main {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1 1 auto;
      }

      .md-agenda-title {
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-medium);
        color: var(--mj-text-primary);
      }

      .md-agenda-sub {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .md-notes-box {
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-sunken);
        font-size: var(--mj-text-sm);
        line-height: var(--mj-leading-relaxed);
        color: var(--mj-text-secondary);
        white-space: pre-wrap;
      }

      .md-doc-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .md-doc-card {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2-5);
        width: 100%;
        padding: var(--mj-space-2-5) var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-card);
        color: var(--mj-text-primary);
        text-align: left;
        cursor: pointer;
        transition: border-color var(--mj-transition-fast), background-color var(--mj-transition-fast);
      }

      .md-doc-card:hover {
        border-color: var(--mj-brand-primary);
        background: var(--mj-bg-surface-hover);
      }

      .md-doc-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        flex: 1 1 auto;
      }

      .md-doc-title {
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-semibold);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .md-doc-meta {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .md-doc-open {
        color: var(--mj-text-muted);
        font-size: var(--mj-text-xs);
      }

      .md-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: var(--mj-space-3) var(--mj-space-4);
        border-top: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-card);
      }
    `,
  ],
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

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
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

  @HostListener('document:keydown.escape')
  public onEscapeKey(): void {
    if (this.Open && this.accessibleMeeting) {
      this.CloseRequested.emit();
    }
  }

  public onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.CloseRequested.emit();
    }
  }

  public locationIconClass(kind: CollabMeetingLocationKind): string {
    const normalized = (kind || '').toLowerCase();
    if (normalized.includes('teams') || normalized.includes('zoom') || normalized.includes('virtual')) {
      return 'fa-solid fa-video';
    }
    if (normalized.includes('site') || normalized.includes('person') || normalized.includes('room')) {
      return 'fa-solid fa-location-dot';
    }
    return 'fa-solid fa-calendar-day';
  }

  public onAgendaToggle(meeting: CollabMeetingDrawerItem, item: CollabMeetingAgendaItem): void {
    if (this.ReadOnly) {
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

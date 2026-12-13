import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import { CollabBandChipComponent } from './band-chip.component';
import { CollabFileIconComponent } from './file-icon.component';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { FileKind, SpaceBand } from './types';

export interface CollabScopedFileItem {
  Id: string;
  Name: string;
  Kind: FileKind;
  Band: SpaceBand;
  SpaceName?: string;
  UpdatedLabel?: string;
  FileId?: string | null;
}

export type CollabChatReadonlyState = 'preview' | 'paused' | 'closed' | 'viewer';

/**
 * Fail-closed file scope filter for a chat thread.
 * A Shared thread (or any non-staff / client-preview viewer) sees ONLY Shared files.
 * A Team thread viewed by entitled staff sees both Team and Shared files.
 */
export function filterScopedFilesForThread(
  files: readonly CollabScopedFileItem[],
  threadBand: SpaceBand,
  canSeeTeam: boolean,
): CollabScopedFileItem[] {
  if (threadBand === 'Team' && canSeeTeam) {
    return [...files];
  }
  return files.filter((file) => file.Band === 'Shared');
}

/**
 * Dec 11 collapsible right panel showing the exact files Space Assistant can cite in the active chat thread.
 */
@Component({
  selector: 'mjc-chat-files-scope-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CollabBandChipComponent, CollabFileIconComponent],
  template: `
    <aside
      class="mjc-files-scope-panel"
      [class.is-collapsed]="IsCollapsed"
      aria-label="Files in scope"
      data-testid="chat-files-scope-panel"
    >
      <header class="fsp-header">
        <button
          type="button"
          class="fsp-toggle-btn"
          data-testid="fsp-collapse-toggle"
          [attr.aria-expanded]="!IsCollapsed"
          (click)="toggleCollapsed()"
        >
          <span class="fsp-title-group">
            <i class="fa-solid fa-folder-open fsp-head-icon" aria-hidden="true"></i>
            <span class="fsp-title" data-testid="fsp-title">
              Files in scope ({{ scopedFiles.length }})
            </span>
          </span>
          <i
            [class]="IsCollapsed ? 'fa-solid fa-chevron-left' : 'fa-solid fa-chevron-right'"
            class="fsp-chevron"
            aria-hidden="true"
          ></i>
        </button>
      </header>

      @if (!IsCollapsed) {
        <div class="fsp-body">
          <div
            class="fsp-scope-badge"
            [class.is-shared]="!showsTeamFiles"
            [class.is-team]="showsTeamFiles"
            data-testid="fsp-scope-label"
          >
            <i [class]="showsTeamFiles ? 'fa-solid fa-lock-open' : 'fa-solid fa-shield-halved'" aria-hidden="true"></i>
            <span>{{ scopeLabel }}</span>
          </div>

          <p class="fsp-helper">
            Space Assistant can cite these files when answering in this conversation.
          </p>

          @if (scopedFiles.length === 0) {
            <div class="fsp-empty" data-testid="fsp-empty">
              <i class="fa-regular fa-file-lines" aria-hidden="true"></i>
              <span>No files are currently in scope for this conversation.</span>
            </div>
          } @else {
            <div class="fsp-list" role="list" aria-label="In-scope files">
              @for (file of scopedFiles; track file.Id) {
                <button
                  type="button"
                  role="listitem"
                  class="fsp-file-row"
                  [attr.data-testid]="'fsp-file-' + file.Id"
                  [attr.data-band]="file.Band"
                  (click)="FileSelected.emit(file)"
                >
                  <mjc-file-icon [Kind]="file.Kind" Size="sm" />
                  <div class="fsp-file-info">
                    <span class="fsp-file-name">{{ file.Name }}</span>
                    @if (file.SpaceName || file.UpdatedLabel) {
                      <span class="fsp-file-meta">
                        @if (file.SpaceName) {
                          <span>{{ file.SpaceName }}</span>
                        }
                        @if (file.SpaceName && file.UpdatedLabel) {
                          <span> · </span>
                        }
                        @if (file.UpdatedLabel) {
                          <span>{{ file.UpdatedLabel }}</span>
                        }
                      </span>
                    }
                  </div>
                  <mjc-band-chip [Band]="file.Band" Size="sm" />
                </button>
              }
            </div>
          }
        </div>
      }
    </aside>
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        font-family: var(--mj-font-family);
        color: var(--mj-text-primary);
      }

      .mjc-files-scope-panel {
        width: 280px;
        max-width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        border-left: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        box-sizing: border-box;
      }

      .mjc-files-scope-panel.is-collapsed {
        width: auto;
      }

      .fsp-header {
        border-bottom: 1px solid var(--mj-border-subtle);
      }

      .fsp-toggle-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
        padding: var(--mj-space-3) var(--mj-space-3-5);
        border: none;
        background: var(--mj-bg-surface-card);
        color: var(--mj-text-primary);
        cursor: pointer;
        text-align: left;
      }

      .fsp-toggle-btn:hover {
        background: var(--mj-bg-surface-hover);
      }

      .fsp-title-group {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-2);
        min-width: 0;
      }

      .fsp-head-icon {
        color: var(--mj-brand-primary);
        font-size: var(--mj-text-xs);
      }

      .fsp-title {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-bold);
        white-space: nowrap;
      }

      .fsp-chevron {
        color: var(--mj-text-muted);
        font-size: var(--mj-text-xs);
      }

      .fsp-body {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: var(--mj-space-3);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2-5);
      }

      .fsp-scope-badge {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5);
        align-self: flex-start;
        padding: var(--mj-space-1) var(--mj-space-2-5);
        border-radius: var(--mj-radius-pill);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
      }

      .fsp-scope-badge.is-shared {
        color: var(--mjc-shared-strong);
        background: var(--mjc-shared-bg);
        border: 1px solid var(--mjc-shared-border);
      }

      .fsp-scope-badge.is-team {
        color: var(--mjc-team-strong);
        background: var(--mjc-team-bg);
        border: 1px solid var(--mjc-team-border);
      }

      .fsp-helper {
        margin: 0;
        font-size: var(--mj-text-xs);
        line-height: var(--mj-leading-normal);
        color: var(--mj-text-muted);
      }

      .fsp-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: var(--mj-space-1-5);
        padding: var(--mj-space-5) var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px dashed var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-muted);
        font-size: var(--mj-text-xs);
      }

      .fsp-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
      }

      .fsp-file-row {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
        width: 100%;
        padding: var(--mj-space-2);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
        color: var(--mj-text-primary);
        text-align: left;
        cursor: pointer;
        transition: border-color var(--mj-transition-fast), background-color var(--mj-transition-fast);
      }

      .fsp-file-row:hover {
        border-color: var(--mj-brand-primary);
        background: var(--mj-bg-surface-hover);
      }

      .fsp-file-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        flex: 1 1 auto;
      }

      .fsp-file-name {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .fsp-file-meta {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ],
})
export class CollabChatFilesScopePanelComponent {
  @Input() public Files: readonly CollabScopedFileItem[] = [];
  @Input() public ThreadBand: SpaceBand = 'Shared';
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  @Input() public IsCollapsed = false;

  @Output() public FileSelected = new EventEmitter<CollabScopedFileItem>();
  @Output() public CollapsedChanged = new EventEmitter<boolean>();

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get showsTeamFiles(): boolean {
    return this.ThreadBand === 'Team' && this.canSeeTeam;
  }

  public get scopeLabel(): string {
    return this.showsTeamFiles ? 'Team + Shared files' : 'Shared files only';
  }

  public get scopedFiles(): CollabScopedFileItem[] {
    return filterScopedFilesForThread(this.Files ?? [], this.ThreadBand, this.canSeeTeam);
  }

  public toggleCollapsed(): void {
    this.IsCollapsed = !this.IsCollapsed;
    this.CollapsedChanged.emit(this.IsCollapsed);
  }
}

/**
 * Dec 11 read-only composer banner helper for preview, paused, closed, and viewer states.
 */
@Component({
  selector: 'mjc-chat-readonly-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MJButtonDirective],
  template: `
    <div
      class="mjc-readonly-bar"
      [class]="'ro-state-' + State"
      role="status"
      data-testid="chat-readonly-bar"
      [attr.data-state]="State"
    >
      <div class="ro-content">
        <i [class]="iconClass" class="ro-icon" aria-hidden="true"></i>
        <div class="ro-text">
          <span class="ro-title">{{ stateTitle }}</span>
          <span class="ro-message">{{ resolvedMessage }}</span>
        </div>
      </div>

      @if (ActionLabel) {
        <button
          type="button"
          mjButton
          Variant="outline"
          Size="sm"
          data-testid="ro-action-btn"
          (click)="ActionClicked.emit()"
        >
          {{ ActionLabel }}
        </button>
      }
    </div>
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        font-family: var(--mj-font-family);
      }

      .mjc-readonly-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-3);
        flex-wrap: wrap;
        padding: var(--mj-space-2-5) var(--mj-space-3-5);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-secondary);
      }

      .mjc-readonly-bar.ro-state-preview {
        border-color: var(--mjc-shared-border);
        background: var(--mjc-shared-bg);
        color: var(--mjc-shared-strong);
      }

      .mjc-readonly-bar.ro-state-paused {
        border-color: var(--mj-status-warning-border);
        background: var(--mj-status-warning-bg);
        color: var(--mj-status-warning-text);
      }

      .mjc-readonly-bar.ro-state-closed {
        border-color: var(--mj-border-strong);
        background: var(--mj-bg-surface-sunken);
        color: var(--mj-text-secondary);
      }

      .mjc-readonly-bar.ro-state-viewer {
        border-color: var(--mj-status-info-border);
        background: var(--mj-status-info-bg);
        color: var(--mj-status-info-text);
      }

      .ro-content {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2-5);
        min-width: 0;
        flex: 1 1 220px;
      }

      .ro-icon {
        font-size: var(--mj-text-sm);
        flex-shrink: 0;
      }

      .ro-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .ro-title {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-bold);
      }

      .ro-message {
        font-size: var(--mj-text-xs);
        line-height: var(--mj-leading-normal);
      }
    `,
  ],
})
export class CollabChatReadonlyBarComponent {
  @Input() public State: CollabChatReadonlyState = 'viewer';
  @Input() public CustomMessage = '';
  @Input() public SpaceName = '';
  @Input() public ActionLabel = '';

  @Output() public ActionClicked = new EventEmitter<void>();

  public get iconClass(): string {
    switch (this.State) {
      case 'preview':
        return 'fa-solid fa-eye';
      case 'paused':
        return 'fa-solid fa-pause-circle';
      case 'closed':
        return 'fa-solid fa-box-archive';
      case 'viewer':
        return 'fa-solid fa-lock';
    }
  }

  public get stateTitle(): string {
    switch (this.State) {
      case 'preview':
        return 'Client preview mode';
      case 'paused':
        return 'Space paused';
      case 'closed':
        return 'Space closed';
      case 'viewer':
        return 'View-only access';
    }
  }

  public get resolvedMessage(): string {
    if (this.CustomMessage.trim()) {
      return this.CustomMessage.trim();
    }
    const label = this.SpaceName.trim() || 'This space';
    switch (this.State) {
      case 'preview':
        return 'Posting is disabled while previewing as an outside member.';
      case 'paused':
        return `${label} is paused. New messages are disabled until it resumes.`;
      case 'closed':
        return `${label} is closed. Conversations remain read-only for the record.`;
      case 'viewer':
        return 'You have view-only access in this conversation.';
    }
  }
}

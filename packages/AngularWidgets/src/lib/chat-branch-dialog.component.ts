import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  MJButtonDirective,
  MJDialogActionsComponent,
  MJDialogComponent,
} from '@memberjunction/ng-ui-components';
import { CollabBandChipComponent } from './band-chip.component';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { SpaceBand } from './types';

export interface CollabChatBranchSubmitEvent {
  SourceMessageId: string;
  SourceThreadTitle: string;
  SourceBand: SpaceBand;
  Title: string;
  TargetBand: SpaceBand;
}

/**
 * Computes the allowed target audience bands when branching a message.
 * Strictly prohibits Team -> Shared widening; allows Shared -> Team narrowing only for staff with Team visibility.
 */
export function resolveAllowedBranchBands(
  sourceBand: SpaceBand,
  canSeeTeam: boolean,
): readonly SpaceBand[] {
  if (sourceBand === 'Team') {
    return ['Team'];
  }
  return canSeeTeam ? ['Shared', 'Team'] : ['Shared'];
}

/**
 * Enforces the branch audience invariant fail-closed even against programmatic tampering.
 */
export function resolveEffectiveBranchBand(
  sourceBand: SpaceBand,
  requestedBand: SpaceBand,
  canSeeTeam: boolean,
): SpaceBand {
  if (sourceBand === 'Team') {
    return 'Team';
  }
  const allowed = resolveAllowedBranchBands(sourceBand, canSeeTeam);
  return allowed.includes(requestedBand) ? requestedBand : 'Shared';
}

/**
 * Dec 11 Follow up / Branch conversation modal.
 * Quotes the source message in a sunken surface card and strictly forbids Team -> Shared widening.
 */
@Component({
  selector: 'mjc-chat-branch-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    CollabBandChipComponent,
    MJButtonDirective,
    MJDialogComponent,
    MJDialogActionsComponent,
  ],
  template: `
    @if (Visible) {
      <mj-dialog
        [Visible]="true"
        Title="Follow up in new conversation"
        [Width]="520"
        [Closeable]="!IsSubmitting"
        (Close)="onCancel()"
      >
        <div class="mjc-branch-dialog" data-testid="chat-branch-dialog">
          <!-- Quoted Source Message (sunken surface, no thick left border) -->
          <div class="bd-quote-card" data-testid="bd-quote-card">
            <div class="bd-quote-head">
              <span class="bd-quote-from" data-testid="bd-quote-from">
                <i class="fa-solid fa-code-branch" aria-hidden="true"></i>
                <span>From {{ SourceThreadTitle || 'General' }}</span>
              </span>
              <mjc-band-chip [Band]="SourceBand" Size="sm" />
            </div>
            @if (SourceAuthorName) {
              <div class="bd-quote-author">{{ SourceAuthorName }}</div>
            }
            <p class="bd-quote-body" data-testid="bd-quote-body">{{ SourceMessageText }}</p>
          </div>

          <!-- New Conversation Title -->
          <div class="bd-field">
            <label class="bd-label" for="bd-branch-title">Follow-up title *</label>
            <input
              id="bd-branch-title"
              type="text"
              class="mj-input"
              data-testid="bd-title-input"
              [(ngModel)]="titleDraft"
              [disabled]="IsSubmitting"
              placeholder="e.g. Follow up on Q3 audit evidence"
              (keydown.enter)="onSubmit()"
            />
          </div>

          <!-- Audience Band Selector -->
          <div class="bd-field">
            <span class="bd-label" id="bd-audience-label">Who can see this follow-up</span>

            @if (isLockedToTeam) {
              <div class="bd-locked-band" data-testid="bd-team-locked">
                <div class="bd-locked-row">
                  <mjc-band-chip Band="Team" Label="Team only" Size="md" />
                  <span class="bd-locked-tag">
                    <i class="fa-solid fa-lock" aria-hidden="true"></i>
                    Locked to Team
                  </span>
                </div>
                <p class="bd-locked-notice" role="status" data-testid="bd-team-lock-notice">
                  Team-only messages cannot be branched into a Shared conversation.
                </p>
              </div>
            } @else {
              <div class="bd-band-options" role="radiogroup" aria-labelledby="bd-audience-label" data-testid="bd-band-options">
                <button
                  type="button"
                  role="radio"
                  class="bd-band-card"
                  data-testid="bd-option-shared"
                  [class.selected]="effectiveTargetBand === 'Shared'"
                  [attr.aria-checked]="effectiveTargetBand === 'Shared'"
                  [disabled]="IsSubmitting"
                  (click)="selectBand('Shared')"
                >
                  <div class="bd-band-card-head">
                    <mjc-band-chip Band="Shared" Label="Shared" Size="sm" />
                    <span class="bd-band-card-title">Keep Shared</span>
                  </div>
                  <span class="bd-band-card-desc">
                    Everyone in this space can see and join this follow-up.
                  </span>
                </button>

                @if (canNarrowToTeam) {
                  <button
                    type="button"
                    role="radio"
                    class="bd-band-card"
                    data-testid="bd-option-team"
                    [class.selected]="effectiveTargetBand === 'Team'"
                    [attr.aria-checked]="effectiveTargetBand === 'Team'"
                    [disabled]="IsSubmitting"
                    (click)="selectBand('Team')"
                  >
                    <div class="bd-band-card-head">
                      <mjc-band-chip Band="Team" Label="Team only" Size="sm" />
                      <span class="bd-band-card-title">Narrow to Team only</span>
                    </div>
                    <span class="bd-band-card-desc">
                      Keep this follow-up internal to staff and hide it from outside members.
                    </span>
                  </button>
                }
              </div>
            }
          </div>
        </div>

        <mj-dialog-actions>
          <button
            type="button"
            mjButton
            Variant="primary"
            Size="md"
            data-testid="bd-submit-btn"
            [disabled]="!canSubmit"
            (click)="onSubmit()"
          >
            {{ IsSubmitting ? 'Creating…' : 'Start follow-up' }}
          </button>
          <button
            type="button"
            mjButton
            Variant="secondary"
            Size="md"
            data-testid="bd-cancel-btn"
            [disabled]="IsSubmitting"
            (click)="onCancel()"
          >
            Cancel
          </button>
        </mj-dialog-actions>
      </mj-dialog>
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

      .mjc-branch-dialog {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-4);
      }

      .bd-quote-card {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface-sunken);
      }

      .bd-quote-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
      }

      .bd-quote-from {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .bd-quote-author {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
      }

      .bd-quote-body {
        margin: 0;
        font-size: var(--mj-text-sm);
        line-height: var(--mj-leading-normal);
        color: var(--mj-text-secondary);
        white-space: pre-wrap;
      }

      .bd-field {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
      }

      .bd-label {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .bd-locked-band {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mjc-team-border);
        background: var(--mjc-team-bg);
      }

      .bd-locked-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
      }

      .bd-locked-tag {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .bd-locked-notice {
        margin: 0;
        font-size: var(--mj-text-xs);
        line-height: var(--mj-leading-normal);
        color: var(--mj-text-secondary);
      }

      .bd-band-options {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: var(--mj-space-2-5);
      }

      .bd-band-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--mj-space-1-5);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-primary);
        text-align: left;
        cursor: pointer;
        transition: border-color var(--mj-transition-fast), background-color var(--mj-transition-fast);
      }

      .bd-band-card:hover:not(:disabled) {
        border-color: var(--mj-border-strong);
        background: var(--mj-bg-surface-hover);
      }

      .bd-band-card.selected {
        border-color: var(--mj-brand-primary);
        background: color-mix(in srgb, var(--mj-brand-primary) 7%, var(--mj-bg-surface));
      }

      .bd-band-card-head {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
      }

      .bd-band-card-title {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
      }

      .bd-band-card-desc {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-secondary);
        line-height: var(--mj-leading-normal);
      }
    `,
  ],
})
export class CollabChatBranchDialogComponent {
  @Input() public Visible = true;
  @Input() public SourceMessageId = '';
  @Input() public SourceThreadTitle = '';
  @Input() public SourceAuthorName = '';
  @Input() public SourceMessageText = '';
  @Input() public IsStaff = true;
  @Input() public CanSeeTeamSide = true;
  @Input() public IsClientPreview = false;
  @Input() public IsSubmitting = false;

  @Input()
  public set SourceBand(val: SpaceBand) {
    this._sourceBand = val === 'Team' ? 'Team' : 'Shared';
    this.selectedBand = this._sourceBand;
  }
  public get SourceBand(): SpaceBand {
    return this._sourceBand;
  }
  private _sourceBand: SpaceBand = 'Shared';

  @Input()
  public set InitialTitle(val: string) {
    this._initialTitle = val ?? '';
    this.titleDraft = this._initialTitle;
  }
  public get InitialTitle(): string {
    return this._initialTitle;
  }
  private _initialTitle = '';

  @Output() public BranchSubmitted = new EventEmitter<CollabChatBranchSubmitEvent>();
  @Output() public Cancelled = new EventEmitter<void>();

  public titleDraft = '';
  public selectedBand: SpaceBand = 'Shared';

  public get canSeeTeam(): boolean {
    return this.IsStaff && this.CanSeeTeamSide && !this.IsClientPreview;
  }

  public get isLockedToTeam(): boolean {
    return this._sourceBand === 'Team';
  }

  public get canNarrowToTeam(): boolean {
    return this._sourceBand === 'Shared' && this.canSeeTeam;
  }

  public get effectiveTargetBand(): SpaceBand {
    return resolveEffectiveBranchBand(this._sourceBand, this.selectedBand, this.canSeeTeam);
  }

  public get canSubmit(): boolean {
    return !this.IsSubmitting && this.titleDraft.trim().length > 0;
  }

  public selectBand(band: SpaceBand): void {
    this.selectedBand = resolveEffectiveBranchBand(this._sourceBand, band, this.canSeeTeam);
  }

  public onSubmit(): void {
    if (!this.canSubmit) {
      return;
    }
    const targetBand = resolveEffectiveBranchBand(this._sourceBand, this.selectedBand, this.canSeeTeam);
    this.BranchSubmitted.emit({
      SourceMessageId: this.SourceMessageId,
      SourceThreadTitle: this.SourceThreadTitle,
      SourceBand: this._sourceBand,
      Title: this.titleDraft.trim(),
      TargetBand: targetBand,
    });
  }

  public onCancel(): void {
    if (this.IsSubmitting) {
      return;
    }
    this.Cancelled.emit();
  }
}

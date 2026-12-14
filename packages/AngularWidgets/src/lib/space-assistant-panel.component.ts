import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UUIDsEqual } from '@memberjunction/global';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import { CollabBandChipComponent } from './band-chip.component';
import { COLLAB_TOKENS_CSS } from './tokens';
import type { SpaceBand } from './types';

export type CollabAssistantScopeMode = 'this-space' | 'sub-spaces';

export interface CollabAssistantSourceReceipt {
  Id: string;
  Title: string;
  Band: SpaceBand;
  SpaceName?: string;
  Excerpt?: string;
  FileId?: string | null;
}

export interface CollabAssistantPlanStep {
  Id: string;
  Title: string;
  Detail?: string;
}

export interface CollabAssistantMessage {
  Id: string;
  Role: 'user' | 'assistant';
  Text: string;
  Timestamp?: string;
  Sources?: readonly CollabAssistantSourceReceipt[];
  PlanSteps?: readonly CollabAssistantPlanStep[];
  PlanStatus?: 'pending' | 'approved' | 'adjusted';
}

export interface CollabAssistantSpaceOption {
  Id: string;
  Name: string;
  Subtitle?: string;
  SubSpaceCount?: number;
  ClientLabel?: string;
  IsMixedSpace?: boolean;
  ExcludedSubSpaceNames?: readonly string[];
}

export interface CollabAssistantSendEvent {
  Text: string;
  SpaceId: string | null;
  ScopeMode: CollabAssistantScopeMode;
  ClientSafeMode: boolean;
  PlanFirst: boolean;
}

/** Fail-closed receipt filter: never lets Team receipts surface in client, preview, or Client-safe mode. */
export function filterAssistantReceiptsForViewer(
  receipts: readonly CollabAssistantSourceReceipt[],
  allowTeam: boolean,
): CollabAssistantSourceReceipt[] {
  if (allowTeam) {
    return [...receipts];
  }
  return receipts.filter((r) => r.Band !== 'Team');
}

/** Formats the explicit excluded sub-spaces notice text. */
export function formatExcludedSubSpacesNotice(names: readonly string[]): string {
  const cleaned = names.map((n) => n.trim()).filter((n) => n.length > 0);
  if (cleaned.length === 0) {
    return '';
  }
  if (cleaned.length === 1) {
    return `${cleaned[0]} is excluded by its space settings.`;
  }
  return `${cleaned.join(', ')} are excluded by their space settings.`;
}

/**
 * Dec 11 Private 1:1 Space Assistant Push Panel.
 * 390px desktop push panel, overlay at 720–1359px, full-screen mobile below 720px.
 * Enforces one-space-at-a-time grounding, Client-safe source isolation, excluded sub-space notices,
 * and staff-only Plan-first approval controls.
 */
@Component({
  selector: 'mjc-space-assistant-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CollabBandChipComponent, MJButtonDirective],
  template: `
    @if (Open) {
      <aside
        class="mjc-assistant-panel"
        [class.is-overlay]="LayoutMode === 'overlay'"
        role="complementary"
        aria-label="Space Assistant"
        data-testid="space-assistant-panel"
      >
        <!-- Private Indigo Header -->
        <header class="ap-header" data-testid="ap-header">
          <div class="ap-header-main">
            <span class="ap-avatar-badge" aria-hidden="true">
              <i class="fa-solid fa-sparkles"></i>
            </span>
            <div class="ap-title-group">
              <div class="ap-title-row">
                <h2 class="ap-title">Space Assistant</h2>
                <span class="ap-only-you-badge" data-testid="ap-only-you-badge">
                  <i class="fa-solid fa-user-lock" aria-hidden="true"></i>
                  <span>Only you</span>
                </span>
                @if (ClientSafeMode) {
                  <span class="ap-client-safe-chip" data-testid="ap-client-safe-chip">
                    <i class="fa-solid fa-shield-check" aria-hidden="true"></i>
                    <span>Client-safe</span>
                  </span>
                }
              </div>
              @if (activeSpaceName) {
                <div class="ap-space-subtitle">
                  <span>{{ activeSpaceName }}</span>
                  @if (OpenedFromHome && SelectedSpaceId) {
                    <button
                      type="button"
                      class="ap-change-space-btn"
                      data-testid="ap-change-space-btn"
                      (click)="requestSpaceChange()"
                    >
                      Change
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <button
            type="button"
            class="ap-close-btn"
            aria-label="Close Space Assistant"
            data-testid="ap-close-btn"
            (click)="CloseRequested.emit()"
          >
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </header>

        <!-- Disabled / Unavailable Banner -->
        @if (isDisabled) {
          <div class="ap-disabled-banner" role="alert" data-testid="ap-disabled-banner">
            <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
            <span>{{ DisabledReason }}</span>
          </div>
        }

        <!-- Home Space Picker (when opened from Home without a space chosen) -->
        @if (needsSpaceSelection) {
          <div class="ap-home-picker" data-testid="ap-home-space-picker">
            <p class="ap-picker-prompt">
              Which space should the Assistant look in? Answers stay grounded in one space at a time so two clients never mix.
            </p>
            <div class="ap-space-list" role="list" aria-label="Choose a space">
              @for (space of SpaceOptions; track space.Id) {
                <button
                  type="button"
                  role="listitem"
                  class="ap-space-option"
                  [attr.data-testid]="'ap-space-option-' + space.Id"
                  [disabled]="isDisabled"
                  (click)="selectSpace(space)"
                >
                  <div class="ap-space-option-main">
                    <span class="ap-space-option-name">{{ space.Name }}</span>
                    @if (space.Subtitle) {
                      <span class="ap-space-option-sub">{{ space.Subtitle }}</span>
                    }
                  </div>
                  <i class="fa-solid fa-chevron-right ap-space-chevron" aria-hidden="true"></i>
                </button>
              }
            </div>
          </div>
        } @else {
          <!-- Scope & Source Controls -->
          @if (!isDisabled) {
            <section class="ap-controls" aria-label="Assistant scope controls" data-testid="ap-scope-controls">
              <!-- Looking in -->
              <div class="ap-control-row">
                <span class="ap-control-label">Looking in</span>
                <div class="ap-seg" role="group" aria-label="Looking in scope">
                  <button
                    type="button"
                    class="ap-seg-btn"
                    data-testid="ap-scope-this-space"
                    [class.active]="ScopeMode === 'this-space'"
                    [attr.aria-pressed]="ScopeMode === 'this-space'"
                    (click)="setScopeMode('this-space')"
                  >
                    {{ activeSpaceName || 'This space' }} only
                  </button>
                  @if (effectiveSubSpaceCount > 0) {
                    <button
                      type="button"
                      class="ap-seg-btn"
                      data-testid="ap-scope-sub-spaces"
                      [class.active]="ScopeMode === 'sub-spaces'"
                      [attr.aria-pressed]="ScopeMode === 'sub-spaces'"
                      (click)="setScopeMode('sub-spaces')"
                    >
                      {{ activeSpaceName || 'This space' }} &amp; {{ effectiveSubSpaceCount }} {{ effectiveSubSpaceCount === 1 ? 'sub-space' : 'sub-spaces' }}
                    </button>
                  }
                </div>
              </div>

              <!-- Explicit Excluded Sub-spaces Notice -->
              @if (excludedNoticeText) {
                <div class="ap-exclusion-notice" role="status" data-testid="ap-excluded-subspaces-notice">
                  <i class="fa-solid fa-ban" aria-hidden="true"></i>
                  <span>{{ excludedNoticeText }}</span>
                </div>
              }

              <!-- Sources (staff in mixed spaces only) -->
              @if (showSourceControls) {
                <div class="ap-control-row" data-testid="ap-sources-control">
                  <span class="ap-control-label">Sources</span>
                  <div class="ap-seg" role="group" aria-label="Source audience filter">
                    <button
                      type="button"
                      class="ap-seg-btn"
                      data-testid="ap-sources-team-shared"
                      [class.active]="!ClientSafeMode"
                      [attr.aria-pressed]="!ClientSafeMode"
                      (click)="setClientSafeMode(false)"
                    >
                      Team + Shared
                    </button>
                    <button
                      type="button"
                      class="ap-seg-btn"
                      data-testid="ap-sources-client-only"
                      [class.active]="ClientSafeMode"
                      [attr.aria-pressed]="ClientSafeMode"
                      (click)="setClientSafeMode(true)"
                    >
                      {{ effectiveClientLabel }} only
                    </button>
                  </div>
                </div>
              }

              <!-- Client-safe Shared Teal Banner -->
              @if (showSourceControls && ClientSafeMode) {
                <div class="ap-client-safe-banner" role="status" data-testid="ap-client-safe-banner">
                  <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
                  <span>
                    Client-safe mode is on. Team files are excluded so answers match what {{ effectiveClientLabel }} can see.
                  </span>
                </div>
              }

              <!-- Plan first checkbox (staff only) -->
              @if (showStaffControls) {
                <label class="ap-plan-first-row" data-testid="ap-plan-first-control">
                  <input
                    type="checkbox"
                    class="mj-checkbox"
                    [checked]="PlanFirst"
                    data-testid="ap-plan-first-checkbox"
                    (change)="onPlanFirstToggle($event)"
                  />
                  <span>Plan first</span>
                </label>
              }
            </section>
          }

          <!-- Message Stream -->
          <div class="ap-messages" role="log" aria-live="polite" data-testid="ap-messages">
            @if (Messages.length === 0) {
              <div class="ap-empty-thread">
                <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>
                <p>Ask a question grounded in {{ activeSpaceName || 'this space' }}. Only you can see this conversation.</p>
              </div>
            } @else {
              @for (msg of Messages; track msg.Id) {
                <article
                  class="ap-message"
                  [class.is-user]="msg.Role === 'user'"
                  [class.is-assistant]="msg.Role === 'assistant'"
                  [attr.data-testid]="'ap-message-' + msg.Id"
                >
                  <div class="ap-message-meta">
                    <span class="ap-message-author">
                      {{ msg.Role === 'user' ? 'You' : 'Space Assistant' }}
                    </span>
                    @if (msg.Timestamp) {
                      <span class="ap-message-time">{{ msg.Timestamp }}</span>
                    }
                  </div>
                  <div class="ap-message-body">{{ msg.Text }}</div>

                  <!-- Pending Plan Steps (Staff only) -->
                  @if (showStaffControls && msg.Role === 'assistant' && hasPendingPlan(msg)) {
                    <div class="ap-plan-card" [attr.data-testid]="'ap-plan-' + msg.Id">
                      <div class="ap-plan-title">
                        <i class="fa-solid fa-list-ol" aria-hidden="true"></i>
                        <span>Proposed plan</span>
                      </div>
                      <ol class="ap-plan-list">
                        @for (step of msg.PlanSteps ?? []; track step.Id) {
                          <li class="ap-plan-step">
                            <span class="ap-plan-step-title">{{ step.Title }}</span>
                            @if (step.Detail) {
                              <span class="ap-plan-step-detail">{{ step.Detail }}</span>
                            }
                          </li>
                        }
                      </ol>
                      <div class="ap-plan-actions">
                        <button
                          type="button"
                          mjButton
                          Variant="primary"
                          Size="sm"
                          [attr.data-testid]="'ap-plan-approve-' + msg.Id"
                          (click)="PlanApproved.emit(msg.Id)"
                        >
                          Go ahead
                        </button>
                        <button
                          type="button"
                          mjButton
                          Variant="outline"
                          Size="sm"
                          [attr.data-testid]="'ap-plan-adjust-' + msg.Id"
                          (click)="PlanAdjusted.emit(msg.Id)"
                        >
                          Adjust
                        </button>
                      </div>
                    </div>
                  }

                  <!-- Expandable Source Receipts (<details>) -->
                  @if (msg.Role === 'assistant' && visibleReceiptsFor(msg).length > 0) {
                    <details class="ap-receipts" [attr.data-testid]="'ap-receipts-' + msg.Id">
                      <summary class="ap-receipts-summary" [attr.data-testid]="'ap-receipts-summary-' + msg.Id">
                        <i class="fa-solid fa-book-open" aria-hidden="true"></i>
                        <span>{{ receiptSummaryLabel(msg) }}</span>
                      </summary>
                      <div class="ap-receipts-list">
                        @for (source of visibleReceiptsFor(msg); track source.Id) {
                          <button
                            type="button"
                            class="ap-receipt-row"
                            [attr.data-testid]="'ap-receipt-row-' + source.Id"
                            (click)="SourceClicked.emit(source)"
                          >
                            <div class="ap-receipt-row-main">
                              <span class="ap-receipt-title">{{ source.Title }}</span>
                              @if (source.SpaceName) {
                                <span class="ap-receipt-space">{{ source.SpaceName }}</span>
                              }
                            </div>
                            <mjc-band-chip [Band]="source.Band" Size="sm" />
                          </button>
                        }
                      </div>
                    </details>
                  }
                </article>
              }
            }
          </div>
        }

        <!-- Composer -->
        <footer class="ap-composer" data-testid="ap-composer">
          <textarea
            class="mj-textarea ap-composer-input"
            rows="2"
            [(ngModel)]="draftText"
            [disabled]="isComposerDisabled"
            [placeholder]="composerPlaceholder"
            aria-label="Message Space Assistant"
            data-testid="ap-composer-input"
            (keydown)="onComposerKeydown($event)"
          ></textarea>
          <div class="ap-composer-footer">
            <span class="ap-composer-hint">Enter to send · Shift+Enter for new line</span>
            <button
              type="button"
              mjButton
              Variant="primary"
              Size="sm"
              data-testid="ap-send-btn"
              [disabled]="!canSend"
              (click)="sendDraft()"
            >
              <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
              <span>{{ IsSending ? 'Sending…' : 'Send' }}</span>
            </button>
          </div>
        </footer>
      </aside>
    }
  `,
  styles: [
    COLLAB_TOKENS_CSS,
    `
      :host {
        display: block;
        --ap-private: var(--mjc-private);
        --ap-private-bg: var(--mjc-private-bg);
        --ap-private-border: var(--mjc-private-border);
      }

      .mjc-assistant-panel {
        width: 390px;
        max-width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        background: var(--mj-bg-surface);
        border-left: 1px solid var(--mj-border-default);
        color: var(--mj-text-primary);
        font-family: var(--mj-font-family);
        box-sizing: border-box;
      }

      .mjc-assistant-panel.is-overlay {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        z-index: var(--mj-z-drawer);
        box-shadow: var(--mj-shadow-2xl);
      }

      @media (max-width: 1359px) and (min-width: 720px) {
        .mjc-assistant-panel {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          width: 390px;
          z-index: var(--mj-z-drawer);
          box-shadow: var(--mj-shadow-2xl);
        }
      }

      @media (max-width: 719px) {
        .mjc-assistant-panel {
          position: fixed;
          inset: 0;
          width: 100%;
          z-index: var(--mj-z-drawer);
          border-left: none;
        }
      }

      .ap-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--mj-space-2);
        padding: var(--mj-space-3-5) var(--mj-space-4);
        background: var(--ap-private-bg);
        border-bottom: 1px solid var(--ap-private-border);
      }

      .ap-header-main {
        display: flex;
        align-items: flex-start;
        gap: var(--mj-space-2-5);
        min-width: 0;
        flex: 1 1 auto;
      }

      .ap-avatar-badge {
        width: 32px;
        height: 32px;
        border-radius: var(--mj-radius-md);
        background: var(--ap-private);
        color: var(--mjc-on-private);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: var(--mj-text-sm);
        flex-shrink: 0;
      }

      .ap-title-group {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
        min-width: 0;
      }

      .ap-title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--mj-space-1-5);
      }

      .ap-title {
        margin: 0;
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-bold);
        color: var(--mj-text-primary);
      }

      .ap-only-you-badge {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1);
        padding: 1px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mjc-private-ink);
        background: color-mix(in srgb, var(--ap-private) 12%, var(--mj-bg-surface));
        border: 1px solid var(--ap-private-border);
      }

      .ap-client-safe-chip {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1);
        padding: 1px var(--mj-space-2);
        border-radius: var(--mj-radius-pill);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mjc-shared);
        background: var(--mjc-shared-bg);
        border: 1px solid var(--mjc-shared-border);
      }

      .ap-space-subtitle {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
        font-size: var(--mj-text-xs);
        color: var(--mj-text-secondary);
      }

      .ap-change-space-btn {
        border: none;
        background: transparent;
        padding: 0;
        color: var(--mjc-private-ink);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        cursor: pointer;
        text-decoration: underline;
      }

      .ap-close-btn {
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

      .ap-close-btn:hover {
        color: var(--mj-text-primary);
        border-color: var(--mj-border-strong);
      }

      .ap-disabled-banner {
        display: flex;
        align-items: flex-start;
        gap: var(--mj-space-2);
        margin: var(--mj-space-3) var(--mj-space-4) 0;
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-status-warning-border);
        background: var(--mj-status-warning-bg);
        color: var(--mj-status-warning-text);
        font-size: var(--mj-text-xs);
        line-height: var(--mj-leading-normal);
      }

      .ap-home-picker {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: var(--mj-space-4);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
      }

      .ap-picker-prompt {
        margin: 0;
        font-size: var(--mj-text-sm);
        line-height: var(--mj-leading-relaxed);
        color: var(--mj-text-secondary);
      }

      .ap-space-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .ap-space-option {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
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

      .ap-space-option:hover:not(:disabled) {
        border-color: var(--ap-private);
        background: var(--ap-private-bg);
      }

      .ap-space-option-main {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .ap-space-option-name {
        font-size: var(--mj-text-sm);
        font-weight: var(--mj-font-semibold);
      }

      .ap-space-option-sub {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .ap-space-chevron {
        color: var(--mj-text-muted);
        font-size: var(--mj-text-xs);
      }

      .ap-controls {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2-5);
        padding: var(--mj-space-3) var(--mj-space-4);
        border-bottom: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-sunken);
      }

      .ap-control-row {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
      }

      .ap-control-label {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
      }

      .ap-seg {
        display: inline-flex;
        gap: var(--mj-space-1);
        padding: 2px;
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
      }

      .ap-seg-btn {
        flex: 1 1 0;
        padding: var(--mj-space-1) var(--mj-space-2);
        border-radius: var(--mj-radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        cursor: pointer;
      }

      .ap-seg-btn.active {
        background: var(--ap-private-bg);
        border-color: var(--ap-private-border);
        color: var(--mjc-private-ink);
      }

      .ap-exclusion-notice {
        display: flex;
        align-items: flex-start;
        gap: var(--mj-space-2);
        padding: var(--mj-space-2) var(--mj-space-2-5);
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        color: var(--mj-text-secondary);
        font-size: var(--mj-text-xs);
      }

      .ap-client-safe-banner {
        display: flex;
        align-items: flex-start;
        gap: var(--mj-space-2);
        padding: var(--mj-space-2) var(--mj-space-2-5);
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mjc-shared-border);
        background: var(--mjc-shared-bg);
        color: var(--mjc-shared-strong);
        font-size: var(--mj-text-xs);
        line-height: var(--mj-leading-normal);
      }

      .ap-plan-first-row {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-2);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-medium);
        color: var(--mj-text-secondary);
        cursor: pointer;
      }

      .ap-messages {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: var(--mj-space-4);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-3);
      }

      .ap-empty-thread {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: var(--mj-space-2);
        padding: var(--mj-space-6) var(--mj-space-4);
        color: var(--mj-text-muted);
        font-size: var(--mj-text-sm);
      }

      .ap-empty-thread p {
        margin: 0;
      }

      .ap-message {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1-5);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--mj-border-subtle);
      }

      .ap-message.is-user {
        background: var(--ap-private-bg);
        border-color: var(--ap-private-border);
      }

      .ap-message.is-assistant {
        background: var(--mj-bg-surface-sunken);
      }

      .ap-message-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: var(--mj-text-xs);
      }

      .ap-message-author {
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
      }

      .ap-message-time {
        color: var(--mj-text-muted);
      }

      .ap-message-body {
        font-size: var(--mj-text-sm);
        line-height: var(--mj-leading-relaxed);
        white-space: pre-wrap;
        color: var(--mj-text-primary);
      }

      .ap-plan-card {
        margin-top: var(--mj-space-2);
        padding: var(--mj-space-3);
        border-radius: var(--mj-radius-md);
        border: 1px solid var(--ap-private-border);
        background: var(--mj-bg-surface);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .ap-plan-title {
        display: inline-flex;
        align-items: center;
        gap: var(--mj-space-1-5);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mjc-private-ink);
      }

      .ap-plan-list {
        margin: 0;
        padding-left: var(--mj-space-4);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
        font-size: var(--mj-text-xs);
      }

      .ap-plan-step-title {
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-primary);
      }

      .ap-plan-step-detail {
        display: block;
        color: var(--mj-text-secondary);
      }

      .ap-plan-actions {
        display: flex;
        align-items: center;
        gap: var(--mj-space-2);
      }

      .ap-receipts {
        margin-top: var(--mj-space-1);
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
      }

      .ap-receipts-summary {
        display: flex;
        align-items: center;
        gap: var(--mj-space-1-5);
        padding: var(--mj-space-1-5) var(--mj-space-2-5);
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        color: var(--mj-text-secondary);
        cursor: pointer;
        list-style: none;
      }

      .ap-receipts-list {
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-1);
        padding: var(--mj-space-1-5) var(--mj-space-2) var(--mj-space-2);
        border-top: 1px solid var(--mj-border-subtle);
      }

      .ap-receipt-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
        width: 100%;
        padding: var(--mj-space-1-5) var(--mj-space-2);
        border-radius: var(--mj-radius-sm);
        border: 1px solid var(--mj-border-subtle);
        background: var(--mj-bg-surface-card);
        color: var(--mj-text-primary);
        text-align: left;
        cursor: pointer;
      }

      .ap-receipt-row:hover {
        border-color: var(--mj-brand-primary);
        background: var(--mj-bg-surface-hover);
      }

      .ap-receipt-row-main {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .ap-receipt-title {
        font-size: var(--mj-text-xs);
        font-weight: var(--mj-font-semibold);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ap-receipt-space {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }

      .ap-composer {
        padding: var(--mj-space-3) var(--mj-space-4);
        border-top: 1px solid var(--mj-border-default);
        background: var(--mj-bg-surface);
        display: flex;
        flex-direction: column;
        gap: var(--mj-space-2);
      }

      .ap-composer-input {
        width: 100%;
        resize: vertical;
        min-height: 54px;
        box-sizing: border-box;
      }

      .ap-composer-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--mj-space-2);
      }

      .ap-composer-hint {
        font-size: var(--mj-text-xs);
        color: var(--mj-text-muted);
      }
    `,
  ],
})
export class CollabSpaceAssistantPanelComponent {
  @Input() public Open = true;
  @Input() public LayoutMode: 'push' | 'overlay' = 'push';
  @Input() public SpaceName = '';
  @Input() public SelectedSpaceId: string | null = null;
  @Input() public OpenedFromHome = false;
  @Input() public SpaceOptions: readonly CollabAssistantSpaceOption[] = [];
  @Input() public SubSpaceCount = 0;
  @Input() public ExcludedSubSpaceNames: readonly string[] = [];
  @Input() public IsStaff = true;
  @Input() public IsClientPreview = false;
  @Input() public IsMixedSpace = true;
  @Input() public ClientLabel = 'Client';
  @Input() public ScopeMode: CollabAssistantScopeMode = 'this-space';
  @Input() public ClientSafeMode = false;
  @Input() public PlanFirst = false;
  @Input() public DisabledReason: string | null = null;
  @Input() public IsSending = false;
  @Input() public Messages: readonly CollabAssistantMessage[] = [];

  @Output() public CloseRequested = new EventEmitter<void>();
  @Output() public SpaceSelected = new EventEmitter<CollabAssistantSpaceOption>();
  @Output() public SpaceChangeRequested = new EventEmitter<void>();
  @Output() public ScopeModeChanged = new EventEmitter<CollabAssistantScopeMode>();
  @Output() public ClientSafeModeChanged = new EventEmitter<boolean>();
  @Output() public PlanFirstChanged = new EventEmitter<boolean>();
  @Output() public PlanApproved = new EventEmitter<string>();
  @Output() public PlanAdjusted = new EventEmitter<string>();
  @Output() public SourceClicked = new EventEmitter<CollabAssistantSourceReceipt>();
  @Output() public MessageSent = new EventEmitter<CollabAssistantSendEvent>();

  public draftText = '';

  public get isDisabled(): boolean {
    return (this.DisabledReason ?? '').trim().length > 0;
  }

  public get needsSpaceSelection(): boolean {
    return this.OpenedFromHome && !this.SelectedSpaceId;
  }

  public get selectedSpaceOption(): CollabAssistantSpaceOption | null {
    if (!this.SelectedSpaceId) {
      return null;
    }
    return this.SpaceOptions.find((s) => UUIDsEqual(s.Id, this.SelectedSpaceId)) ?? null;
  }

  public get activeSpaceName(): string {
    return this.selectedSpaceOption?.Name ?? this.SpaceName;
  }

  public get effectiveSubSpaceCount(): number {
    return this.selectedSpaceOption?.SubSpaceCount ?? this.SubSpaceCount;
  }

  public get effectiveExcludedNames(): readonly string[] {
    if (this.ExcludedSubSpaceNames.length > 0) {
      return this.ExcludedSubSpaceNames;
    }
    return this.selectedSpaceOption?.ExcludedSubSpaceNames ?? [];
  }

  public get excludedNoticeText(): string {
    return formatExcludedSubSpacesNotice(this.effectiveExcludedNames);
  }

  public get showStaffControls(): boolean {
    return this.IsStaff && !this.IsClientPreview;
  }

  public get effectiveIsMixedSpace(): boolean {
    return this.selectedSpaceOption?.IsMixedSpace ?? this.IsMixedSpace;
  }

  public get showSourceControls(): boolean {
    return this.showStaffControls && this.effectiveIsMixedSpace;
  }

  public get effectiveClientLabel(): string {
    const label = this.selectedSpaceOption?.ClientLabel ?? this.ClientLabel;
    return label.trim() || 'Client';
  }

  public get allowTeamReceipts(): boolean {
    return this.showStaffControls && !this.ClientSafeMode;
  }

  public get isComposerDisabled(): boolean {
    return this.isDisabled || this.IsSending || this.needsSpaceSelection;
  }

  public get canSend(): boolean {
    return !this.isComposerDisabled && this.draftText.trim().length > 0;
  }

  public get composerPlaceholder(): string {
    if (this.isDisabled) {
      return 'Space Assistant is currently unavailable';
    }
    if (this.needsSpaceSelection) {
      return 'Choose a space above to start asking…';
    }
    return `Ask about ${this.activeSpaceName || 'this space'}…`;
  }

  public selectSpace(option: CollabAssistantSpaceOption): void {
    if (this.isDisabled) {
      return;
    }
    this.SelectedSpaceId = option.Id;
    this.SpaceSelected.emit(option);
  }

  public requestSpaceChange(): void {
    this.SelectedSpaceId = null;
    this.SpaceChangeRequested.emit();
  }

  public setScopeMode(mode: CollabAssistantScopeMode): void {
    this.ScopeMode = mode;
    this.ScopeModeChanged.emit(mode);
  }

  public setClientSafeMode(enabled: boolean): void {
    if (!this.showSourceControls) {
      return;
    }
    this.ClientSafeMode = enabled;
    this.ClientSafeModeChanged.emit(enabled);
  }

  public onPlanFirstToggle(event: Event): void {
    if (!this.showStaffControls) {
      return;
    }
    const target = event.target as HTMLInputElement | null;
    const checked = target ? target.checked : !this.PlanFirst;
    this.PlanFirst = checked;
    this.PlanFirstChanged.emit(checked);
  }

  public hasPendingPlan(msg: CollabAssistantMessage): boolean {
    return (msg.PlanSteps?.length ?? 0) > 0 && (msg.PlanStatus == null || msg.PlanStatus === 'pending');
  }

  public visibleReceiptsFor(msg: CollabAssistantMessage): CollabAssistantSourceReceipt[] {
    return filterAssistantReceiptsForViewer(msg.Sources ?? [], this.allowTeamReceipts);
  }

  public receiptSummaryLabel(msg: CollabAssistantMessage): string {
    const visible = this.visibleReceiptsFor(msg);
    const sharedCount = visible.filter((r) => r.Band === 'Shared').length;
    const teamCount = visible.filter((r) => r.Band === 'Team').length;
    const noun = visible.length === 1 ? 'source' : 'sources';
    if (!this.showStaffControls) {
      return `Used ${visible.length} ${noun} · Inspect`;
    }
    return `Used ${visible.length} ${noun} (${sharedCount} Shared, ${teamCount} Team) · Inspect`;
  }

  public onComposerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendDraft();
    }
  }

  public sendDraft(): void {
    if (!this.canSend) {
      return;
    }
    const text = this.draftText.trim();
    this.MessageSent.emit({
      Text: text,
      SpaceId: this.SelectedSpaceId,
      ScopeMode: this.ScopeMode,
      ClientSafeMode: this.showStaffControls ? this.ClientSafeMode : true,
      PlanFirst: this.showStaffControls ? this.PlanFirst : false,
    });
    this.draftText = '';
  }
}

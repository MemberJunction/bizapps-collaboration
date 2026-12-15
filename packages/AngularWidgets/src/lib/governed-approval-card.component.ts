import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { MJButtonDirective } from '@memberjunction/ng-ui-components';
import type { ApprovalAudienceBand } from '@mj-biz-apps/collaboration-core';
import { COLLAB_TOKENS_CSS } from './tokens';

export type GovernedApprovalRiskClass = 'Read' | 'LowWrite' | 'ElevatedWrite' | 'Destructive';

export interface GovernedApprovalCardModel {  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
  readonly taskId: string;
  readonly title: string;
  readonly flowName: string;
  readonly targetSystemName: string;
  readonly riskClass: GovernedApprovalRiskClass;
  readonly audienceBand: ApprovalAudienceBand;
  readonly blastRadiusCount: number;
  readonly maxBlastRadiusCount?: number | null;
  readonly monthlySpendDeltaUsd?: number | null;
  readonly beforeStateSummary: string;
  readonly intendedDiffSummary: string;
  readonly rollbackRecipe?: string | null;
  readonly requestedByName?: string | null;
}

export interface GovernedApprovalDecisionEvent {  // case-violation-ok-legacy-back-compat: Published exported type contract — preserved for zero-breakage rollout
  readonly taskId: string;
  readonly outcome: 'Approved' | 'Rejected';
}

/**
 * Compact ~30-second executive review card for governed operational flow approvals
 * (`TaskDecision` routed via `Team | Shared | Tiered` audience bands).
 * Displays risk tier, blast radius, monthly spend delta, intended diff, optional rollback
 * recipe, and signatory-gated Approve/Reject buttons.
 */
@Component({
  selector: 'mjc-governed-approval-card',
  standalone: true,
  imports: [MJButtonDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (Item) {
      <article class="gov-card" [attr.data-risk]="Item.riskClass">
        <header class="gov-header">
          <div class="gov-title-wrap">
            <span class="gov-system">{{ Item.targetSystemName }} · {{ Item.flowName }}</span>
            <h4 class="gov-title">{{ Item.title }}</h4>
          </div>
          <div class="gov-badges">
            <span class="gov-pill" [class]="riskClassSlug(Item.riskClass)">{{ Item.riskClass }}</span>
            <span class="gov-pill band">{{ Item.audienceBand }}</span>
          </div>
        </header>

        <section class="gov-metrics" aria-label="Impact summary">
          <div class="gov-metric">
            <span class="gov-metric-label">Blast Radius</span>
            <span class="gov-metric-value">
              {{ Item.blastRadiusCount }}@if (Item.maxBlastRadiusCount != null) { / {{ Item.maxBlastRadiusCount }} max}
            </span>
          </div>
          @if (Item.monthlySpendDeltaUsd != null) {
            <div class="gov-metric">
              <span class="gov-metric-label">Monthly Spend Delta</span>
              <span class="gov-metric-value" [class.savings]="Item.monthlySpendDeltaUsd < 0" [class.cost]="Item.monthlySpendDeltaUsd > 0">
                {{ formatSpendDelta(Item.monthlySpendDeltaUsd) }}
              </span>
            </div>
          }
          @if (Item.requestedByName) {
            <div class="gov-metric">
              <span class="gov-metric-label">Requested By</span>
              <span class="gov-metric-value">{{ Item.requestedByName }}</span>
            </div>
          }
        </section>

        <section class="gov-diff">
          <div class="gov-diff-row">
            <span class="gov-diff-label">Before</span>
            <span class="gov-diff-text">{{ Item.beforeStateSummary }}</span>
          </div>
          <div class="gov-diff-row">
            <span class="gov-diff-label">Intended Change</span>
            <span class="gov-diff-text">{{ Item.intendedDiffSummary }}</span>
          </div>
        </section>

        @if (Item.rollbackRecipe) {
          <details class="gov-rollback">
            <summary>Rollback recipe</summary>
            <p class="gov-rollback-body">{{ Item.rollbackRecipe }}</p>
          </details>
        }

        <footer class="gov-actions">
          @if (CanApprove) {
            <button
              type="button"
              mjButton
              Variant="primary"
              Size="sm"
              [disabled]="Busy"
              (click)="emitDecision('Approved')">
              Approve
            </button>
            <button
              type="button"
              mjButton
              Variant="danger"
              Size="sm"
              [disabled]="Busy"
              (click)="emitDecision('Rejected')">
              Reject
            </button>
          } @else {
            <span class="gov-signatory-note">Authorized signatory required to approve or reject</span>
          }
        </footer>
      </article>
    }
  `,
  styles: [COLLAB_TOKENS_CSS, `
    :host {
      display: block;
      color: var(--mj-text-primary);
      font-family: var(--mj-font-family, Inter, sans-serif);
      line-height: var(--mjc-line-height);
    }

    .gov-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 12px;
      background: var(--mj-bg-surface);
      border: 1px solid var(--mj-border-default);
      box-shadow: var(--mj-shadow-sm);
    }

    .gov-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }

    .gov-title-wrap {
      min-width: 0;
      flex: 1;
    }

    .gov-system {
      display: block;
      font-size: 11px;
      color: var(--mj-text-muted);
      margin-bottom: 2px;
    }

    .gov-title {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: var(--mj-text-primary);
    }

    .gov-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .gov-pill {
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      background: var(--mj-bg-surface-sunken);
      color: var(--mj-text-secondary);
    }

    .gov-pill.risk-read {
      background: var(--mj-status-info-bg);
      color: var(--mj-status-info-text);
    }

    .gov-pill.risk-lowwrite {
      background: var(--mj-status-success-bg);
      color: var(--mj-status-success-text);
    }

    .gov-pill.risk-elevatedwrite {
      background: var(--mj-status-warning-bg);
      color: var(--mj-status-warning-text);
    }

    .gov-pill.risk-destructive {
      background: var(--mj-status-error-bg);
      color: var(--mj-status-error-text);
    }

    .gov-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--mj-bg-surface-sunken);
    }

    .gov-metric {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .gov-metric-label {
      font-size: 11px;
      color: var(--mj-text-muted);
    }

    .gov-metric-value {
      font-size: 13px;
      font-weight: 600;
      color: var(--mj-text-primary);
    }

    .gov-metric-value.savings {
      color: var(--mj-status-success-text);
    }

    .gov-metric-value.cost {
      color: var(--mj-status-warning-text);
    }

    .gov-diff {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
    }

    .gov-diff-row {
      display: flex;
      gap: 8px;
    }

    .gov-diff-label {
      min-width: 108px;
      font-weight: 600;
      color: var(--mj-text-secondary);
    }

    .gov-diff-text {
      color: var(--mj-text-primary);
      flex: 1;
    }

    .gov-rollback {
      font-size: 12px;
      color: var(--mj-text-secondary);
    }

    .gov-rollback summary {
      cursor: pointer;
      font-weight: 600;
      color: var(--mj-brand-primary);
    }

    .gov-rollback-body {
      margin: 6px 0 0;
      padding: 8px 10px;
      border-radius: 6px;
      background: var(--mj-bg-surface-sunken);
      color: var(--mj-text-primary);
    }

    .gov-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .gov-signatory-note {
      font-size: 12px;
      color: var(--mj-text-muted);
    }
  `],
})
export class CollabGovernedApprovalCardComponent {
  @Input() public Item: GovernedApprovalCardModel | null = null;
  @Input() public CanApprove = false;
  @Input() public Busy = false;

  @Output() public DecisionRequested = new EventEmitter<GovernedApprovalDecisionEvent>();

  public riskClassSlug(risk: GovernedApprovalRiskClass): string {  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    return `risk-${risk.toLowerCase()}`;
  }

  public formatSpendDelta(deltaUsd: number): string {  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    if (deltaUsd === 0) {
      return '$0/mo';
    }
    const sign = deltaUsd < 0 ? '-' : '+';
    return `${sign}$${Math.abs(deltaUsd).toFixed(2)}/mo`;
  }

  public emitDecision(outcome: 'Approved' | 'Rejected'): void {  // case-violation-ok-legacy-back-compat: Published public API / selector binding — preserved for zero-breakage rollout
    if (!this.Item || !this.CanApprove || this.Busy) {
      return;
    }
    this.DecisionRequested.emit({ taskId: this.Item.taskId, outcome });
  }
}

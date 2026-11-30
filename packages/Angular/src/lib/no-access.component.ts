import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MJEmptyStateComponent } from '@memberjunction/ng-ui-components';
import {
  MJBadgeComponent,
  MJCardBodyDirective,
  MJCardComponent,
  MJCardFooterDirective,
  MJCardHeaderDirective,
  MJIconComponent,
  MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { lockoutMessage } from '@mj-biz-apps/collaboration-core';

/**
 * Branded no-access empty state component shown when a signed-in user opens a space
 * where they hold no active seat. Composes `@memberjunction/ui-primitives-core/angular`
 * surface/card/badge/icon primitives around MemberJunction's `<mj-empty-state>`.
 */
@Component({
  selector: 'mjc-no-access',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MJEmptyStateComponent,
    MJSurfaceComponent,
    MJCardComponent,
    MJCardHeaderDirective,
    MJCardBodyDirective,
    MJCardFooterDirective,
    MJBadgeComponent,
    MJIconComponent,
  ],
  template: `
    <mj-surface class="no-access-surface" Level="sunken" Padding="lg" Radius="none">
      <mj-card class="no-access-card" Level="elevated" Elevation="md" Padding="lg" Gap="md" Tone="neutral">
        <div mjCardHeader class="no-access-card-header">
          <div class="no-access-header-leading">
            <span class="no-access-lock-icon" aria-hidden="true">
              <i class="fa-solid fa-lock"></i>
            </span>
            <mj-icon Name="alert-triangle" Size="sm" Tone="warning" AriaLabel="Restricted access notice" />
          </div>
          <mj-badge
            Tone="warning"
            Variant="subtle"
            Size="sm"
            Pill
            Icon="alert-triangle"
            AriaLabel="Access Restricted"
          >
            Restricted
          </mj-badge>
        </div>
        <div mjCardBody class="no-access-container">
          <mj-empty-state
            [Icon]="'fa-solid fa-lock'"
            [Title]="'Access Restricted'"
            [Message]="message"
          />
        </div>
        @if (Seats.length > 0) {
          <div mjCardFooter class="no-access-card-footer">
            <span class="no-access-seats-summary">
              <i class="fa-solid fa-users" aria-hidden="true"></i>
              {{ seatsSummaryLabel }}
            </span>
            <mj-badge Tone="neutral" Variant="outline" Size="xs" Pill>
              Seat verification
            </mj-badge>
          </div>
        }
      </mj-card>
    </mj-surface>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 400px;
      width: 100%;
      height: 100%;
      background: var(--mj-bg-surface);
    }
    .no-access-surface {
      width: 100%;
      height: 100%;
      min-height: 400px;
      align-items: center;
      justify-content: center;
    }
    .no-access-card {
      width: 100%;
      max-width: 520px;
    }
    .no-access-card-header {
      width: 100%;
    }
    .no-access-header-leading {
      display: inline-flex;
      align-items: center;
      gap: var(--mj-space-2);
    }
    .no-access-lock-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: var(--mj-radius-md);
      background: var(--mj-status-warning-bg);
      color: var(--mj-status-warning-text);
      border: 1px solid var(--mj-status-warning-border);
      font-size: var(--mj-text-sm);
    }
    .no-access-container {
      width: 100%;
      padding: var(--mj-space-2) 0;
    }
    .no-access-card-footer {
      width: 100%;
    }
    .no-access-seats-summary {
      display: inline-flex;
      align-items: center;
      gap: var(--mj-space-2);
      font-size: var(--mj-text-xs);
      color: var(--mj-text-secondary);
    }
  `],
})
export class CollaborationNoAccessComponent {
  @Input() Seats: readonly { spaceName: string; status: string }[] = [];
  @Input() CustomMessage?: string;

  get message(): string {
    if (this.CustomMessage) {
      return this.CustomMessage;
    }
    return lockoutMessage(this.Seats);
  }

  get seatsSummaryLabel(): string {
    const count = this.Seats.length;
    return `${count} ${count === 1 ? 'seat record' : 'seat records'} checked`;
  }
}

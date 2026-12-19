import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MJEmptyStateComponent } from '@memberjunction/ng-ui-components';
import { lockoutMessage } from '@mj-biz-apps/collaboration-core';

/**
 * Branded no-access empty state component shown when a signed-in user opens a space
 * where they hold no active seat. Built using MemberJunction's canonical <mj-empty-state>.
 */
@Component({
  selector: 'mjc-no-access',
  standalone: true,
  imports: [CommonModule, MJEmptyStateComponent],
  template: `
    <div class="no-access-container">
      <mj-empty-state
        [Icon]="'fa-solid fa-lock'"
        [Title]="'Access Restricted'"
        [Message]="message"
      >
      </mj-empty-state>
    </div>
  `,
  styles: [`
    :host {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      align-self: stretch;
      justify-self: stretch;
      place-self: stretch;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      box-sizing: border-box;
      background: var(--mj-bg-surface);
    }
    .no-access-container {
      width: min(100%, 480px);
      margin: auto;
      padding: var(--mj-space-6);
      text-align: center;
    }
  `]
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
}


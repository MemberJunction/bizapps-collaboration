import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { stripCitationMarkdown } from '@mj-biz-apps/collaboration-core';
import { CollabIconComponent } from './icon.component';
import { FileBadgeOf } from './ui-helpers';
import type { SpaceBand, SpaceChatAnswerSourceReceipt } from './types';

export { stripCitationMarkdown };

/**
 * Fail-closed UI audience guard: a Shared chat must never display a Team receipt chip or inspector row.
 */
export function canDisplaySourceReceiptInAudience(
  receipt: Pick<SpaceChatAnswerSourceReceipt, 'band'>,
  audienceBand: SpaceBand,
): boolean {
  if (audienceBand === 'Shared') {
    return receipt.band === 'Shared';
  }
  return receipt.band === 'Shared' || receipt.band === 'Team';
}

/**
 * Orders receipts deterministically: cited sources first (by citationOrdinal), then supplied sources
 * (by retrievalRank, then sequence).
 */
export function sortAnswerSourceReceipts(
  receipts: readonly SpaceChatAnswerSourceReceipt[],
): SpaceChatAnswerSourceReceipt[] {
  return [...receipts].sort((a, b) => {
    if (a.wasCited !== b.wasCited) return a.wasCited ? -1 : 1;
    const ordA = a.citationOrdinal ?? Number.MAX_SAFE_INTEGER;
    const ordB = b.citationOrdinal ?? Number.MAX_SAFE_INTEGER;
    if (ordA !== ordB) return ordA - ordB;
    const rankA = a.retrievalRank ?? Number.MAX_SAFE_INTEGER;
    const rankB = b.retrievalRank ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;
    return a.sequence - b.sequence;
  });
}

/**
 * The "Used N sources · Inspect" receipt under an Assistant answer: a disclosure listing every source the answer drew on,
 * each opening its file. Team sources are never listed in a Shared conversation.
 */
@Component({
  selector: 'mjc-answer-source-receipts',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabIconComponent],
  template: `
    @if (visibleReceipts.length > 0) {
      <details class="receipt-box" data-testid="answer-source-receipts" [attr.data-message-id]="MessageId">
        <summary data-testid="answer-receipt-summary"><mjc-icon Name="shield" /><span>Used <strong>{{ CountLabel }} {{ visibleReceipts.length === 1 ? 'source' : 'sources' }}</strong></span><span style="margin-left:auto;color:var(--mj-text-link);font-weight:600">Inspect</span></summary>
        <div class="receipt-list">
          @for (receipt of visibleReceipts; track receipt.id) {
            <button type="button" class="receipt-item" data-testid="answer-receipt-row" [attr.data-receipt-id]="receipt.id" [attr.data-band]="receipt.band" (click)="onOpenReceipt(receipt)"><span [class]="'ftype ' + badgeOf(receipt).Class + ' sm'">{{ badgeOf(receipt).Label }}</span><span class="fw6 ellipsis">@if (IsStaff && receipt.band === 'Team') {<span class="muted" style="margin-right:var(--mj-space-1-5)" [title]="TeamOnlyTitle"><mjc-icon Name="lock" /></span><span class="sr">Team only. </span>}{{ cleanTitle(receipt.sourceTitle) }}</span></button>
          }
        </div>
      </details>
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabAnswerSourceReceiptsComponent {
  @Input() public MessageId = '';
  @Input() public AudienceBand: SpaceBand = 'Shared';
  @Input() public Receipts: readonly SpaceChatAnswerSourceReceipt[] = [];
  /** Staff see the count split by band ("2 Shared, 1 Team") and a lock on Team sources; everyone else sees a plain count. */
  @Input() public IsStaff = false;
  /** The staff organization's name, for the Team lock's tooltip ("<name> team only"). */
  @Input() public StaffOrgName = '';
  @Output() public ReceiptOpenRequested = new EventEmitter<SpaceChatAnswerSourceReceipt>();

  public get visibleReceipts(): SpaceChatAnswerSourceReceipt[] {
    return sortAnswerSourceReceipts(
      this.Receipts.filter((receipt) => canDisplaySourceReceiptInAudience(receipt, this.AudienceBand)),
    );
  }

  /** The design's count: "3" for a client, "2 Shared, 1 Team" for staff. */
  public get CountLabel(): string {
    const visible = this.visibleReceipts;
    if (!this.IsStaff) return `${visible.length}`;
    const team = visible.filter((receipt) => receipt.band === 'Team').length;
    return `${visible.length - team} Shared${team ? `, ${team} Team` : ''}`;
  }

  public get TeamOnlyTitle(): string {
    const org = this.StaffOrgName.trim();
    return org ? `${org} team only` : 'Team only';
  }

  public onOpenReceipt(receipt: SpaceChatAnswerSourceReceipt): void {
    this.ReceiptOpenRequested.emit(receipt);
  }

  public cleanTitle(title: string): string {
    return stripCitationMarkdown(title) || 'Untitled source';
  }

  public badgeOf(receipt: SpaceChatAnswerSourceReceipt): { Label: string; Class: string } {
    return FileBadgeOf(this.cleanTitle(receipt.sourceTitle));
  }
}

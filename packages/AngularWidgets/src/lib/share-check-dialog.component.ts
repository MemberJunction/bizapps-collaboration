import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import type { FileKind, FindingModel, RecipientPersonModel } from './types';
import { CollabShareCheckComponent } from './share-check.component';

/** The Share check as a modal: "Share with {client}". Render it while open; it emits the person's choice. */
@Component({
  selector: 'mjc-share-check-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CollabShareCheckComponent],
  template: `
    <mjc-share-check
      [Framed]="true"
      [Title]="Title"
      [ItemName]="ItemName"
      [Kind]="Kind"
      [ClientOrgName]="ClientOrgName"
      [RecipientCount]="RecipientCount"
      [AudienceHeader]="AudienceHeader"
      [AudienceStaffSub]="AudienceStaffSub"
      [Recipients]="Recipients"
      [ReviewHeader]="ReviewHeader"
      [ReviewSub]="ReviewSub"
      [Findings]="Findings"
      [ReviewCompleted]="ReviewCompleted"
      [NotifyRecipients]="NotifyRecipients"
      [AuthorName]="AuthorName"
      [Timestamp]="Timestamp"
      [AgentName]="AgentName"
      (ApplyFixRequested)="ApplyFixRequested.emit($event)"
      (ShareRequested)="ShareRequested.emit($event)"
      (CancelRequested)="CancelRequested.emit()"
    />
  `,
  styles: [':host { display: contents; }'],
})
export class CollabShareCheckDialogComponent {
  @Input() public Title = '';
  @Input() public ItemName = '';
  @Input() public Kind: FileKind = 'doc';
  @Input() public ClientOrgName = '';
  @Input() public RecipientCount = 0;
  @Input() public AudienceHeader = '';
  @Input() public AudienceStaffSub = '';
  @Input() public Recipients: RecipientPersonModel[] = [];
  @Input() public ReviewHeader = '';
  @Input() public ReviewSub = '';
  @Input() public Findings: FindingModel[] = [];
  @Input() public ReviewCompleted = false;
  @Input() public NotifyRecipients = true;
  @Input() public AuthorName = '';
  @Input() public Timestamp = '';
  @Input() public AgentName = '';

  @Output() public ApplyFixRequested = new EventEmitter<FindingModel>();
  @Output() public ShareRequested = new EventEmitter<{ applyFixes: boolean; notify: boolean }>();
  @Output() public CancelRequested = new EventEmitter<void>();
}

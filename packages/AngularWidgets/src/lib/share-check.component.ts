import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { FindingModel, FileKind, RecipientPersonModel } from './types';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';

/**
 * The Share check: what moves to Shared, the phrases the check flagged with the wording that replaces each one, and what
 * sharing does. Every flagged phrase starts ticked; Share applies the ticked ones and shares. Framed (the default), it is its
 * own modal; unframed, it renders the body only, for a host that supplies the frame.
 */
@Component({
  selector: 'mjc-share-check',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, CollabDialogComponent, CollabIconComponent],
  template: `
    <ng-template #body>
      <p><strong>{{ ItemName }}</strong> moves from Team only to Shared.</p>
      @if (Findings.length > 0) {
        <div class="card warn-card pad" style="padding:var(--mj-space-3) var(--mj-space-3-5)" data-testid="share-check-flagged">
          <p class="fw7 t-sm row"><mjc-icon Name="warn" /><span>Assistant found {{ Findings.length }} {{ Findings.length === 1 ? 'phrase' : 'phrases' }} to fix first</span></p>
          <p class="t-sm secondary" style="margin-top:var(--mj-space-1)">{{ ReviewSub || 'Review each change before sharing.' }}</p>
        </div>
        <div class="col" style="gap:var(--mj-space-2-5)">
          @for (fix of Findings; track fix.id; let i = $index) {
            <div>
              <label class="row t-sm fw6" style="cursor:pointer"><input type="checkbox" data-fix [checked]="IsFixChecked(fix)" (change)="onFixToggled(fix, $event)"> Phrase {{ i + 1 }}: apply anonymized wording</label>
              <div class="fix-box"><div><span class="t-xs muted" style="display:block">Says now</span><del>{{ fix.originalPhrase }}</del></div><div><span class="t-xs muted" style="display:block">Becomes</span><ins>{{ fix.suggestedPhrase }}</ins></div></div>
            </div>
          }
        </div>
      } @else if (ReviewCompleted) {
        <p class="row t-sm" data-testid="share-check-clear"><mjc-icon Name="check" /><span>{{ ReviewSub || 'No internal-only language flagged in this file.' }}</span></p>
      } @else {
        <p class="row t-sm" data-testid="share-check-pending"><mjc-icon Name="info" /><span>{{ ReviewSub || 'Not reviewed. No policy check has run on this item.' }}</span></p>
      }
      <ul style="list-style:disc;padding-left:var(--mj-space-5);font-size:var(--mj-text-sm);line-height:1.65" class="secondary">
        <li><strong>{{ RecipientCount }} {{ ClientOrgName }} people</strong> will be able to open this file.</li>
        <li>{{ AgentName || 'Space Assistant' }} may cite it in shared conversations.</li>
        <li>Recorded in the audit log under {{ AuthorName }}.</li>
      </ul>
    </ng-template>

    @if (Framed) {
      <mjc-dlg #dlg Mode="modal" [Title]="dialogTitle" (Closed)="onCancel()" (Submitted)="onShare()" data-testid="share-check-dialog">
        <ng-container *ngTemplateOutlet="body" />
        <ng-container ngProjectAs="[dlgFoot]">
          <button type="submit" class="btn shared-cta sm" data-testid="share-check-submit">{{ dialogTitle }}</button>
          <button type="button" class="btn sm" data-act="dlg-close" autofocus (click)="dlg.Close()">Cancel</button>
        </ng-container>
      </mjc-dlg>
    } @else {
      <ng-container *ngTemplateOutlet="body" />
    }
  `,
  styles: [':host { display: contents; }'],
})
export class CollabShareCheckComponent {
  /**
   * True (the default) when the component is its own modal, with its title, Share and Cancel. False renders the body only;
   * the host's frame then calls `onShare` and `onCancel`.
   */
  @Input() public Framed = true;
  @Input() public Title = '';
  @Input() public ItemName = '';
  @Input() public Kind: FileKind = 'doc';
  @Input() public ClientOrgName = '';
  @Input() public AgentName = '';
  @Input() public RecipientCount = 0;
  @Input() public AudienceHeader = '';
  @Input() public AudienceStaffSub = '';
  @Input() public Recipients: RecipientPersonModel[] = [];
  @Input() public ReviewHeader = '';
  /** The check's own summary: under the flagged-phrases heading, or the check's state while nothing is flagged. */
  @Input() public ReviewSub = '';
  private findingsValue: FindingModel[] = [];

  @Input()
  public get Findings(): FindingModel[] {
    return this.findingsValue;
  }
  public set Findings(value: FindingModel[]) {
    this.findingsValue = value ?? [];
    this.unticked.clear();
  }
  /** True only when a policy review ran and found nothing; with no review, the dialog says it wasn't reviewed. */
  @Input() public ReviewCompleted = false;
  @Input() public NotifyRecipients = true;
  @Input() public AuthorName = '';
  @Input() public Timestamp = '';

  @Output() public ApplyFixRequested = new EventEmitter<FindingModel>();
  @Output() public ShareRequested = new EventEmitter<{ applyFixes: boolean; notify: boolean }>();
  @Output() public CancelRequested = new EventEmitter<void>();

  /** Findings the person unticked: their wording stays as it is. */
  private readonly unticked = new Set<string>();

  public get dialogTitle(): string {
    const client = this.ClientOrgName.trim();
    return client ? `Share with ${client}` : this.Title || 'Share';
  }

  public IsFixChecked(fix: FindingModel): boolean {
    return fix.status !== 'Dismissed' && !this.unticked.has(fix.id);
  }

  public onFixToggled(fix: FindingModel, event: Event): void {
    if ((event.target as HTMLInputElement).checked) this.unticked.delete(fix.id);
    else this.unticked.add(fix.id);
  }

  /** Each ticked phrase is applied, then the item is shared: with fixes when any were ticked, as is when none were. */
  public onShare(): void {
    const ticked = this.Findings.filter((fix) => this.IsFixChecked(fix));
    for (const fix of ticked) {
      if (fix.status === 'Flagged') this.ApplyFixRequested.emit(fix);
    }
    this.ShareRequested.emit({ applyFixes: ticked.length > 0, notify: this.NotifyRecipients });
  }

  public onApplyFix(fix: FindingModel): void {
    this.ApplyFixRequested.emit(fix);
  }

  public onCancel(): void {
    this.CancelRequested.emit();
  }
}

import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnInit, Output, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LogError } from '@memberjunction/core';
import { UUIDsEqual } from '@memberjunction/global';
import type { SpaceMemberModel } from './types';
import { CollabDialogComponent } from './dialog.component';
import { CollabIconComponent } from './icon.component';
import { CollabToastService } from './toast';
import { PeopleSharesEmail, type CollabPeopleSubTeam } from './space-people.component';

/**
 * "Email people in <space>": picks an audience (whole team, either side, a sub-team, one person) and opens a new
 * message in the person's own mail app. People who do not share their email address are left out and named.
 */
@Component({
  selector: 'mjc-people-email-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CollabDialogComponent, CollabIconComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" [Title]="'Email people in ' + SpaceName" (Closed)="Closed.emit()">
      <ng-container ngProjectAs="[dlgMark]"><mjc-icon Name="mail" /></ng-container>
      <div class="form-field"><label for="em-to">To</label><select class="select" id="em-to" data-testid="email-to" [(ngModel)]="target">
          <optgroup label="Teams"><option value="all">Whole project team ({{ Everyone.length }})</option><option value="staff">{{ FirmName }} team ({{ Staff.length }})</option>@if (Outside.length) {<option value="out">{{ ClientOrgName }} team ({{ Outside.length }})</option>}</optgroup>
          @if (SubTeams.length) {<optgroup label="Sub-teams">@for (g of SubTeams; track g.id) {<option [value]="'g:' + g.id">{{ g.name }} ({{ GroupPeople(g).length }})</option>}</optgroup>}
          <optgroup label="One person">@for (p of Everyone; track p.id) {<option [value]="'p:' + p.id">{{ p.name }} · {{ p.band === 'Shared' ? ClientOrgName : FirmName }}</option>}</optgroup>
        </select></div>
      <div class="aud-note" [class.ext]="OutsideRecipients > 0" role="status" data-testid="email-audience">
        @if (OutsideRecipients > 0) {<mjc-icon Name="eye" /><span><strong>External audience.</strong> {{ OutsideRecipients }} of {{ Addressed.length }} {{ Addressed.length === 1 ? 'recipient' : 'recipients' }} outside {{ FirmName }} ({{ ClientOrgName }}).</span>}
        @else {<mjc-icon Name="lock" /><span>{{ FirmName }} only. {{ Addressed.length }} {{ Addressed.length === 1 ? 'recipient' : 'recipients' }}, nobody outside the firm.</span>}
      </div>
      <p class="t-sm muted" data-testid="email-left-out" [hidden]="!LeftOut.length">{{ LeftOutText }}</p>
      <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="em-bcc" data-testid="email-bcc" [(ngModel)]="bcc"><span>Put everyone in Bcc, so recipients do not see each other</span></label>
      <p class="t-sm muted">This opens a new message in your own mail app. You write and send it there, so it comes from you and replies come back to you.</p>
      <ng-container ngProjectAs="[dlgFoot]"><a class="btn primary sm" id="em-open" data-testid="email-open" [href]="MailtoHref" [attr.aria-disabled]="Addressed.length ? null : 'true'" (click)="OnOpen($event)"><mjc-icon Name="mail" /><span id="em-go">Open in mail app ({{ Addressed.length }})</span></a><button type="button" class="btn sm" id="em-copy" data-testid="email-copy" (click)="OnCopy()">Copy addresses</button><button type="button" class="btn sm" style="margin-left:auto" (click)="dlg.Close()">Cancel</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabPeopleEmailDialogComponent implements OnInit {
  private readonly toasts = inject(CollabToastService);

  /** The audience to start on: `all`, `staff`, `out`, `g:<sub-team id>` or `p:<member id>`. Empty or `all` starts on the firm's team when there are outside people. */
  @Input() Target = '';
  @Input() Members: ReadonlyArray<SpaceMemberModel> = [];
  @Input() SpaceName = '';
  @Input() SubTeams: ReadonlyArray<CollabPeopleSubTeam> = [];
  @Input() FirmName = '';
  @Input() ClientOrgName = '';
  /** Where Copy addresses writes. */
  @Input() Clipboard: Pick<Clipboard, 'writeText'> | null = null;

  @Output() Closed = new EventEmitter<void>();

  @ViewChild(CollabDialogComponent) private dialog?: CollabDialogComponent;

  public target = 'all';
  public bcc = true;

  public ngOnInit(): void {
    this.target = !this.Target || this.Target === 'all' ? (this.Outside.length ? 'staff' : 'all') : this.Target;
  }

  public get Everyone(): SpaceMemberModel[] {
    return this.Members.filter((m) => m.status === 'Active');
  }

  public get Staff(): SpaceMemberModel[] {
    return this.Everyone.filter((m) => m.band === 'Team');
  }

  public get Outside(): SpaceMemberModel[] {
    return this.Everyone.filter((m) => m.band === 'Shared');
  }

  public GroupPeople(g: CollabPeopleSubTeam): SpaceMemberModel[] {
    return this.Everyone.filter((m) => g.memberUserIds.some((id) => UUIDsEqual(id, m.userId)));
  }

  /** Everyone the chosen audience names, whether or not they share an email address. */
  public get Recipients(): SpaceMemberModel[] {
    const t = this.target;
    if (t === 'staff') return this.Staff;
    if (t === 'out') return this.Outside;
    if (t.startsWith('g:')) {
      const g = this.SubTeams.find((x) => UUIDsEqual(x.id, t.slice(2)));
      return g ? this.GroupPeople(g) : [];
    }
    if (t.startsWith('p:')) return this.Everyone.filter((m) => UUIDsEqual(m.id, t.slice(2)));
    return this.Everyone;
  }

  /** Contact privacy: only people who share their email address are addressed. */
  public get Addressed(): SpaceMemberModel[] {
    return this.Recipients.filter(PeopleSharesEmail);
  }

  public get LeftOut(): SpaceMemberModel[] {
    return this.Recipients.filter((m) => !PeopleSharesEmail(m));
  }

  public get LeftOutText(): string {
    const left = this.LeftOut;
    return left.length ? `Left out: ${left.map((p) => p.name).join(', ')} (${left.length === 1 ? 'does' : 'do'} not share an email address).` : '';
  }

  public get OutsideRecipients(): number {
    return this.Addressed.filter((m) => m.band === 'Shared').length;
  }

  private get addresses(): string[] {
    return this.Addressed.map((m) => m.email.trim());
  }

  public get MailtoHref(): string {
    const list = encodeURIComponent(this.addresses.join(','));
    const subject = `subject=${encodeURIComponent(this.SpaceName + ': ')}`;
    return this.bcc ? `mailto:?bcc=${list}&${subject}` : `mailto:${list}?${subject}`;
  }

  public OnOpen(event: Event): void {
    const count = this.addresses.length;
    if (!count) {
      event.preventDefault();
      return;
    }
    this.dialog?.Close();
    this.toasts.Show(`Opening your mail app with ${count} ${count === 1 ? 'address' : 'addresses'}`);
  }

  public async OnCopy(): Promise<void> {
    const list = this.addresses;
    try {
      if (!this.Clipboard) throw new Error('this page has no clipboard access');
      await this.Clipboard.writeText(list.join('; '));
      this.toasts.Show(`Copied ${list.length} ${list.length === 1 ? 'address' : 'addresses'}`);
    } catch (error: unknown) {
      LogError(`Copy addresses failed: ${error instanceof Error ? error.message : String(error)}`);
      this.toasts.Show('Could not copy here. Use Open in mail app instead.');
    }
  }
}

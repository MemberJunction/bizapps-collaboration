import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CollabDialogComponent } from './dialog.component';
import { CollabToastService } from './toast';

/** What an outside person chose to show on their first visit. `phone` is left out when they skipped. */
export interface CollabPeopleWelcomeChoice {
  showEmail: boolean;
  showPhone: boolean;
  phone?: string;
}

/**
 * First visit of an outside person: before they start, they choose what the other people in the space can see about
 * them. Email and phone stay hidden unless they turn them on.
 */
@Component({
  selector: 'mjc-people-welcome-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CollabDialogComponent],
  template: `
    <mjc-dlg #dlg Mode="modal" [Title]="'Welcome to ' + SpaceName + (FirstName ? ', ' + FirstName : '')" (Closed)="Closed.emit()" (Submitted)="OnSave()">
      <p>You were invited by {{ InvitedBy || 'the team' }}. Before you start, choose what the other people in this space can see about you.</p>
      <div class="form-field"><span class="fw6 t-sm">Name</span><span>{{ DisplayName }}{{ OrgName ? ' · ' + OrgName : '' }}</span></div>
      <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="wl-se" data-testid="welcome-show-email" [(ngModel)]="showEmail"> Show my email ({{ Email }})</label>
      <div class="form-field"><label for="wl-ph">Phone number (optional)</label><input class="input" id="wl-ph" data-testid="welcome-phone" type="tel" autocomplete="tel" placeholder="Leave blank to skip" [ngModel]="phone" (ngModelChange)="OnPhone($event)"></div>
      <label class="row t-sm" style="cursor:pointer"><input type="checkbox" id="wl-sp" data-testid="welcome-show-phone" [(ngModel)]="showPhone"> Show my phone number</label>
      <p class="t-sm muted">Both are off unless you turn them on. People can always message you here. Change this any time from your picture at the top right.</p>
      <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="welcome-save">Save and continue</button><button type="button" class="btn sm" id="wl-skip" data-testid="welcome-skip" (click)="OnSkip()">Skip for now</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabPeopleWelcomeDialogComponent {
  private readonly toasts = inject(CollabToastService);

  @Input() SpaceName = '';
  @Input() FirstName = '';
  @Input() DisplayName = '';
  /** The person's own organisation. */
  @Input() OrgName = '';
  @Input() Email = '';
  /** Who invited them. */
  @Input() InvitedBy = '';

  /** Save and continue, or Skip for now (both hidden). */
  @Output() ChoiceMade = new EventEmitter<CollabPeopleWelcomeChoice>();
  @Output() Closed = new EventEmitter<void>();

  @ViewChild(CollabDialogComponent) private dialog?: CollabDialogComponent;

  public showEmail = false;
  public showPhone = false;
  public phone = '';

  /** Typing a number turns on Show my phone number. */
  public OnPhone(value: string): void {
    this.phone = value;
    if (value.trim()) this.showPhone = true;
  }

  public OnSave(): void {
    const phone = this.phone.trim();
    this.ChoiceMade.emit({ showEmail: this.showEmail, showPhone: this.showPhone && !!phone, phone });
    this.dialog?.Close();
    this.toasts.Show('Saved. Change it any time in Your settings.');
  }

  public OnSkip(): void {
    this.ChoiceMade.emit({ showEmail: false, showPhone: false });
    this.dialog?.Close();
    this.toasts.Show('Skipped. Your email and phone stay hidden.');
  }
}

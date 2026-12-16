import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { UUIDsEqual } from '@memberjunction/global';
import { CollabDialogComponent } from './dialog.component';
import { CollabToastService } from './toast';
import type { CollabTaskPerson } from './task-drawer.component';

/** One agreed outcome offered in the new-task dialog's Outcome picker. */
export interface CollabTaskOutcomeOption {
  Id: string;
  Title: string;
}

/** What the new-task dialog collected. The host creates the task. */
export interface CollabTaskCreateEvent {
  Title: string;
  /** The chosen owner; null when no owner list was given. */
  Owner: CollabTaskPerson | null;
  /** `yyyy-mm-dd`, or null when the date was cleared. */
  DueDate: string | null;
  /** A deliverable supports formal sign-off. */
  IsDeliverable: boolean;
  /** Who can see it. Always Team in a space with no outside people. */
  Band: 'Team' | 'Shared';
  /** Optional agreed outcome this task should be linked under. */
  OutcomeId?: string | null;
}

/** The new task's default due date is this many days out. */
const DEFAULT_DUE_DAYS = 3;

function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * New task or deliverable: title, owner, due date, optional outcome link, the deliverable switch and, in a space with
 * outside people, who can see it. Render it while open; Create task emits `Created` and closes, Cancel or a dismissal
 * emits only `Closed`.
 */
@Component({
  selector: 'mjc-task-new-dialog',
  standalone: true,
  imports: [CollabDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mjc-dlg #dlg Mode="modal" Title="New task or deliverable" (Closed)="Closed.emit()" (Submitted)="OnSubmit(dlg, title, owner, due, deliverable)">
      <div class="form-field"><label for="ntk-t">Title</label><input #title class="input" id="ntk-t" required placeholder="e.g., Confirm Phase 2 kickoff date" autofocus data-testid="task-new-title" /></div>
      <div class="cols even" style="gap:var(--mj-space-2-5)">
        <div class="form-field"><label for="ntk-w">Owner</label><select #owner class="select" id="ntk-w" data-testid="task-new-owner">@for (person of People; track $index) {<option [value]="$index">{{ person.Name }}</option>}</select></div>
        <div class="form-field"><label for="ntk-d">Due</label><input #due class="input" type="date" id="ntk-d" data-testid="task-new-due" [value]="DefaultDue" /></div>
      </div>
      @if (Outcomes.length) {
        <div class="form-field">
          <label for="ntk-o">Outcome (optional)</label>
          <select class="select" id="ntk-o" data-testid="task-new-outcome" (change)="OnOutcomeChange($event)">
            <option value="" [selected]="!SelectedOutcomeId">No outcome</option>
            @for (oc of Outcomes; track oc.Id) {
              <option [value]="oc.Id" [selected]="IsSelectedOutcome(oc.Id)">{{ oc.Title }}</option>
            }
          </select>
        </div>
      }
      <label class="row t-sm" style="cursor:pointer"><input #deliverable type="checkbox" id="ntk-k" data-testid="task-new-deliverable" /> Deliverable (supports formal sign-off)</label>
      @if (IsMixedSpace) {
        <div class="col" style="gap:var(--mj-space-1-5)" data-testid="task-new-audience"><span class="fw6 t-sm">Who can see this?</span>
          <label class="row t-sm" style="cursor:pointer"><input type="radio" name="ntk-b" value="Shared" [checked]="Band === 'Shared'" data-testid="task-new-shared" (change)="Band = 'Shared'" /> Shared with {{ ClientOrgName || 'the client' }}</label>
          <label class="row t-sm" style="cursor:pointer"><input type="radio" name="ntk-b" value="Team" [checked]="Band === 'Team'" data-testid="task-new-team" (change)="Band = 'Team'" /> {{ FirmName ? FirmName + ' team only' : 'Team only' }}</label></div>
      }
      <ng-container ngProjectAs="[dlgFoot]"><button type="submit" class="btn primary sm" data-testid="task-new-create">Create task</button><button type="button" class="btn sm" data-testid="task-new-cancel" (click)="dlg.Close()">Cancel</button></ng-container>
    </mjc-dlg>
  `,
  styles: [':host { display: contents; }'],
})
export class CollabTaskNewDialogComponent {
  private readonly toasts = inject(CollabToastService);

  /** Who can own the task: the space's staff, then its outside members. The first is preselected. */
  @Input() public People: ReadonlyArray<CollabTaskPerson> = [];
  /** Agreed outcomes in this space that the new task can be linked under. */
  @Input() public Outcomes: ReadonlyArray<CollabTaskOutcomeOption> = [];
  /** Outcome preselected when opened from an outcome card or drawer. */
  @Input()
  public set DefaultOutcomeId(value: string | null) {
    this.SelectedOutcomeId = (value ?? '').trim();
  }
  /** The space has people from outside the firm, so the dialog asks who can see the task. */
  @Input() public IsMixedSpace = true;
  @Input() public ClientOrgName = '';
  @Input() public FirmName = '';

  @Output() public Created = new EventEmitter<CollabTaskCreateEvent>();
  @Output() public Closed = new EventEmitter<void>();

  public readonly DefaultDue = isoDaysFromToday(DEFAULT_DUE_DAYS);
  /** The audience picked in a space with outside people. */
  public Band: 'Team' | 'Shared' = 'Shared';
  public SelectedOutcomeId = '';

  public IsSelectedOutcome(id: string): boolean {
    return Boolean(this.SelectedOutcomeId) && UUIDsEqual(this.SelectedOutcomeId, id);
  }

  public OnOutcomeChange(event: Event): void {
    this.SelectedOutcomeId = (event.target as HTMLSelectElement).value;
  }

  public OnSubmit(
    dialog: CollabDialogComponent,
    title: HTMLInputElement,
    owner: HTMLSelectElement,
    due: HTMLInputElement,
    deliverable: HTMLInputElement,
  ): void {
    const name = title.value.trim();
    if (!name) {
      title.focus();
      return;
    }
    const outcomeId = this.SelectedOutcomeId.trim();
    dialog.Close();
    this.Created.emit({
      Title: name,
      Owner: this.People[Number(owner.value)] ?? null,
      DueDate: due.value || null,
      IsDeliverable: deliverable.checked,
      Band: this.IsMixedSpace ? this.Band : 'Team',
      ...(outcomeId ? { OutcomeId: outcomeId } : {}),
    });
    this.toasts.Show('Task created');
  }
}
